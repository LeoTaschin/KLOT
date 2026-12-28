import { uploadAvatarData } from './avatarStorage'

const SIZE = 512

function loadImage(uri: string): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const image = new Image()
    image.onload = () => resolve(image)
    image.onerror = () => reject(new Error('Este arquivo não é uma imagem compatível.'))
    image.src = uri
  })
}

/**
 * O navegador não oferece o recorte do expo-image-picker (allowsEditing) nem a
 * compressão. Recorta o centro em um quadrado e converte para JPEG antes de enviar.
 */
export async function uploadAvatar(userId: string, uri: string): Promise<string> {
  const image = await loadImage(uri)
  const side = Math.min(image.naturalWidth, image.naturalHeight)

  const canvas = document.createElement('canvas')
  canvas.width = SIZE
  canvas.height = SIZE
  const context = canvas.getContext('2d')
  if (!context) throw new Error('Não foi possível processar a imagem.')

  // JPEG não tem transparência
  context.fillStyle = '#FFFFFF'
  context.fillRect(0, 0, SIZE, SIZE)
  context.drawImage(
    image,
    (image.naturalWidth - side) / 2,
    (image.naturalHeight - side) / 2,
    side,
    side,
    0,
    0,
    SIZE,
    SIZE,
  )

  const blob = await new Promise<Blob | null>((resolve) =>
    canvas.toBlob(resolve, 'image/jpeg', 0.85),
  )
  if (!blob) throw new Error('Não foi possível processar a imagem.')

  return uploadAvatarData(userId, blob, 'jpg')
}
