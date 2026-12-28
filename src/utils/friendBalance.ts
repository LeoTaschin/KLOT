// Saldo entre o usuário logado e um amigo.
//
// Pagamentos são registrados como um expense de categoria 'pagamento' cujo payer
// é quem pagou, com um split paid=false para quem recebeu. As dívidas originais
// não são marcadas como pagas, então o valor devido só existe no saldo líquido:
// (tudo que o amigo me deve) - (tudo que devo ao amigo), pagamentos inclusos.

import type { DebtDetail } from '../components/DebtDetailItem'

export const PAYMENT_CATEGORY = 'pagamento'

/** Split em aberto, como retornado por `expense_splits` com `expenses!inner`. */
export interface OpenSplit {
  id: string
  amount: number | string
  expenses: {
    title: string
    category: string | null
    date: string
    group_id?: string | null
  }
}

/** Split em aberto com a outra pessoa envolvida, seja quem deve ou quem pagou. */
export interface PersonSplit extends OpenSplit {
  personId: string
}

/** Parte de uma dívida que ainda falta quitar. */
export interface OutstandingDebt {
  id: string
  title: string
  category: string | null
  groupId: string | null
  date: string
  /** Quanto ainda falta desta dívida. */
  amount: number
  /** Valor original, antes dos descontos. */
  originalAmount: number
}

export interface OutstandingSide {
  /** Saldo líquido neste sentido; 0 quando não há nada a pagar/cobrar. */
  total: number
  /** Dívidas ainda não cobertas. A soma delas com `overpaid` é sempre `total`. */
  debts: OutstandingDebt[]
  /** Parte do saldo que vem de pagamento a mais, e não de uma dívida. */
  overpaid: number
  /** Data do último pagamento, quando há `overpaid`. */
  overpaidDate?: string
  /** Se pagamentos ou dívidas no sentido oposto reduziram as dívidas. */
  hasDiscount: boolean
}

export interface FriendBalance {
  /** Positivo: o amigo me deve. Negativo: eu devo ao amigo. */
  net: number
  toPay: OutstandingSide
  toCharge: OutstandingSide
}

// Contas em centavos inteiros, para não sobrar resíduo de ponto flutuante.
const toCents = (value: number | string) => Math.round(Number(value) * 100)

const sumCents = (splits: OpenSplit[]) =>
  splits.reduce((sum, split) => sum + toCents(split.amount), 0)

function outstandingSide(splits: OpenSplit[], netCents: number): OutstandingSide {
  const totalCents = Math.max(netCents, 0)
  const debts = splits
    .filter((split) => split.expenses.category !== PAYMENT_CATEGORY)
    .sort((a, b) => new Date(a.expenses.date).getTime() - new Date(b.expenses.date).getTime())

  const debtCents = sumCents(debts)
  // O banco não diz qual dívida cada pagamento quitou: abate das mais antigas.
  let discount = Math.max(debtCents - totalCents, 0)
  const hasDiscount = discount > 0
  const outstanding: OutstandingDebt[] = []

  for (const debt of debts) {
    const original = toCents(debt.amount)
    const covered = Math.min(original, discount)
    discount -= covered
    if (original > covered) {
      outstanding.push({
        id: debt.id,
        title: debt.expenses.title,
        category: debt.expenses.category,
        groupId: debt.expenses.group_id ?? null,
        date: debt.expenses.date,
        amount: (original - covered) / 100,
        originalAmount: original / 100,
      })
    }
  }

  const overpaidCents = Math.max(totalCents - debtCents, 0)
  const lastPayment = splits
    .filter((split) => split.expenses.category === PAYMENT_CATEGORY)
    .map((split) => split.expenses.date)
    .sort((a, b) => new Date(b).getTime() - new Date(a).getTime())[0]

  return {
    total: totalCents / 100,
    debts: outstanding,
    overpaid: overpaidCents / 100,
    ...(overpaidCents > 0 && { overpaidDate: lastPayment }),
    hasDiscount,
  }
}

/**
 * @param theyOwe splits em aberto do amigo em expenses que eu paguei
 * @param iOwe splits em aberto meus em expenses que o amigo pagou
 */
export function computeFriendBalance(theyOwe: OpenSplit[], iOwe: OpenSplit[]): FriendBalance {
  const netCents = sumCents(theyOwe) - sumCents(iOwe)
  return {
    net: netCents / 100,
    toPay: outstandingSide(iOwe, -netCents),
    toCharge: outstandingSide(theyOwe, netCents),
  }
}

/** Saldo separado por pessoa: um pagamento só abate dívidas com quem pagou ou recebeu. */
export function computeBalancesByPerson(
  theyOwe: PersonSplit[],
  iOwe: PersonSplit[]
): Map<string, FriendBalance> {
  const ids = new Set([...theyOwe, ...iOwe].map((split) => split.personId))
  return new Map(
    [...ids].map((id) => [
      id,
      computeFriendBalance(
        theyOwe.filter((split) => split.personId === id),
        iOwe.filter((split) => split.personId === id)
      ),
    ])
  )
}

/** Totais a receber e a pagar, somando o saldo líquido de cada pessoa. */
export function sumBalances(balances: Iterable<FriendBalance>): { toCharge: number; toPay: number } {
  const all = [...balances]
  return {
    toCharge: sumAmounts(all.map((b) => ({ amount: b.toCharge.total }))),
    toPay: sumAmounts(all.map((b) => ({ amount: b.toPay.total }))),
  }
}

/** Linhas para as listas de dívidas. A soma delas é sempre o saldo líquido com a pessoa. */
export function toDebtDetails(
  balance: FriendBalance,
  person: { id: string; name: string; avatarUrl: string | null },
  groupNames: Record<string, string> = {}
): DebtDetail[] {
  const rows = (side: OutstandingSide, direction: DebtDetail['direction']): DebtDetail[] => {
    const base = { personName: person.name, avatarUrl: person.avatarUrl, direction }
    const items: DebtDetail[] = side.debts.map((debt) => ({
      ...base,
      id: debt.id,
      title: debt.title,
      category: debt.category ?? 'outro',
      amount: debt.amount,
      originalAmount: debt.originalAmount,
      groupId: debt.groupId,
      groupName: debt.groupId ? (groupNames[debt.groupId] ?? null) : null,
      date: debt.date,
    }))
    if (side.overpaid > 0 && side.overpaidDate) {
      items.push({
        ...base,
        id: `overpaid-${person.id}`,
        title: 'Diferença a devolver',
        category: PAYMENT_CATEGORY,
        amount: side.overpaid,
        groupId: null,
        groupName: null,
        date: side.overpaidDate,
      })
    }
    return items
  }

  return [...rows(balance.toCharge, 'credit'), ...rows(balance.toPay, 'owe')]
}

/** Soma em centavos inteiros os itens selecionados. */
export function sumAmounts(items: { amount: number }[]): number {
  return items.reduce((sum, item) => sum + toCents(item.amount), 0) / 100
}
