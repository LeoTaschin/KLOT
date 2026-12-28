import { decode } from 'base64-arraybuffer'
import * as FileSystem from 'expo-file-system/legacy'

import { uploadAvatarData } from './avatarStorage'

/** Envia a foto local para o Storage e devolve a URL pública. */
export async function uploadAvatar(userId: string, uri: string): Promise<string> {
  const base64 = await FileSystem.readAsStringAsync(uri, {
    encoding: 'base64' as FileSystem.EncodingType,
  })
  const ext = uri.split('.').pop()?.split('?')[0]?.toLowerCase() ?? 'jpg'
  return uploadAvatarData(userId, decode(base64), ext)
}
