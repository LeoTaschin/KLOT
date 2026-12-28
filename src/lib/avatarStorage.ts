import { supabase } from './supabase'

export async function uploadAvatarData(
  userId: string,
  data: ArrayBuffer | Blob,
  ext: string,
): Promise<string> {
  const path = `${userId}/avatar.${ext}`
  const contentType = `image/${ext === 'jpg' ? 'jpeg' : ext}`

  const { error } = await supabase.storage
    .from('avatars')
    .upload(path, data, { contentType, upsert: true })
  if (error) throw error

  const { data: { publicUrl } } = supabase.storage.from('avatars').getPublicUrl(path)
  // Evita que a foto anterior continue aparecendo por causa do cache
  return `${publicUrl}?t=${Date.now()}`
}
