import { computeFriendBalance, type FriendBalance, type OpenSplit } from '../utils/friendBalance'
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
