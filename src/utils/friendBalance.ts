// Saldo entre o usuário logado e um amigo.
//
// Pagamentos são registrados como um expense de categoria 'pagamento' cujo payer
// é quem pagou, com um split paid=false para quem recebeu. As dívidas originais
// não são marcadas como pagas, então o valor devido só existe no saldo líquido:
// (tudo que o amigo me deve) - (tudo que devo ao amigo), pagamentos inclusos.

export const PAYMENT_CATEGORY = 'pagamento'

/** Split em aberto, como retornado por `expense_splits` com `expenses!inner`. */
export interface OpenSplit {
  id: string
  amount: number | string
  expenses: {
    title: string
    category: string | null
    date: string
  }
}

/** Parte de uma dívida que ainda falta quitar. */
export interface OutstandingDebt {
  id: string
  title: string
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
        date: debt.expenses.date,
        amount: (original - covered) / 100,
        originalAmount: original / 100,
      })
    }
  }

  return {
    total: totalCents / 100,
    debts: outstanding,
    overpaid: Math.max(totalCents - debtCents, 0) / 100,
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

/** Soma em centavos inteiros os itens selecionados. */
export function sumAmounts(items: { amount: number }[]): number {
  return items.reduce((sum, item) => sum + toCents(item.amount), 0) / 100
}
