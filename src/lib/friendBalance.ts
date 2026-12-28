import {
  computeBalancesByPerson,
  computeFriendBalance,
  type FriendBalance,
  type OpenSplit,
} from '../utils/friendBalance'
import { supabase } from './supabase'

export interface FriendSplit extends OpenSplit {
  expenses: OpenSplit['expenses'] & { group_id: string | null }
}

export interface FriendBalanceData extends FriendBalance {
  theyOwe: FriendSplit[]
  iOwe: FriendSplit[]
}

async function fetchOpenSplits(debtorId: string, creditorId: string): Promise<FriendSplit[]> {
  const { data, error } = await supabase
    .from('expense_splits')
    .select('id, amount, expenses!inner(id, title, category, date, payer_id, group_id)')
    .eq('user_id', debtorId)
    .eq('paid', false)
    .eq('expenses.payer_id', creditorId)

  // Sem um dos lados o saldo sairia errado, então a falha não pode virar lista vazia.
  if (error) throw error
  return (data ?? []) as unknown as FriendSplit[]
}

/** Busca os dois sentidos e calcula o saldo líquido. Lança erro se um deles falhar. */
export async function fetchFriendBalance(userId: string, friendId: string): Promise<FriendBalanceData> {
  const [theyOwe, iOwe] = await Promise.all([
    fetchOpenSplits(friendId, userId),
    fetchOpenSplits(userId, friendId),
  ])
  return { ...computeFriendBalance(theyOwe, iOwe), theyOwe, iOwe }
}

/** Saldo líquido com cada pessoa que tem lançamentos em aberto com o usuário. */
export async function fetchAllBalances(userId: string): Promise<Map<string, FriendBalance>> {
  const columns = 'id, amount, user_id, expenses!inner(id, title, category, date, payer_id, group_id)'
  const [theyOweRes, iOweRes] = await Promise.all([
    supabase
      .from('expense_splits')
      .select(columns)
      .eq('paid', false)
      .eq('expenses.payer_id', userId)
      .neq('user_id', userId),
    supabase
      .from('expense_splits')
      .select(columns)
      .eq('paid', false)
      .eq('user_id', userId)
      .neq('expenses.payer_id', userId),
  ])

  if (theyOweRes.error) throw theyOweRes.error
  if (iOweRes.error) throw iOweRes.error

  return computeBalancesByPerson(
    (theyOweRes.data ?? []).map((r: any) => ({ ...r, personId: r.user_id })),
    (iOweRes.data ?? []).map((r: any) => ({ ...r, personId: r.expenses.payer_id }))
  )
}
