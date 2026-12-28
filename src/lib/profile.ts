import { supabase } from './supabase'

/**
 * Chave PIX do próprio usuário ou de um amigo; null se não houver ou se não for amigo.
 * A coluna não é legível direto na tabela, para não expor a chave a desconhecidos.
 */
export async function fetchPixKey(userId: string): Promise<string | null> {
  const { data, error } = await supabase.rpc('get_pix_key', { p_user_id: userId })
  if (error) throw error
  return data || null
}

interface NewProfile {
  id: string
  email: string
  name: string
  username: string
  date_of_birth: string
  avatar_url?: string // omitido quando não há foto nova, para não apagar a que já existe
}

/**
 * Grava o perfil no fim do cadastro. A linha pode já existir, sem username.
 * Não usa upsert: ele exigiria permissão de leitura em colunas privadas, como o e-mail.
 */
export async function saveNewProfile({ id, ...fields }: NewProfile): Promise<void> {
  const { data, error } = await supabase.from('profiles').update(fields).eq('id', id).select('id')
  if (error) throw error
  if (data.length > 0) return

  const { error: insertError } = await supabase.from('profiles').insert({ id, ...fields })
  if (insertError) throw insertError
}
