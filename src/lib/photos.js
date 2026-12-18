export const PHOTO_BUCKET = 'athlete-photos'
export const MAX_PHOTO_BYTES = 5 * 1024 * 1024
const MAX_PHOTO_EDGE = 900
const PHOTO_QUALITY = 0.82
export const ALLOWED_PHOTO_TYPES = ['image/jpeg', 'image/png', 'image/webp']

export function photoStoragePath(athleteId) {
  if (!athleteId) return ''
  return `athletes/${athleteId}/profile.webp`
}

// Uma foto herdada no rollover de época aponta para a pasta da época anterior:
// só é apagável pelo ginasta a quem a pasta pertence.
export function ownsPhotoPath(path, athleteId) {
  if (!path || !athleteId) return false
  return String(path).startsWith(`athletes/${athleteId}/`)
}

export function validatePhotoFile(file) {
  if (!file) return 'Seleciona uma imagem.'
  if (!ALLOWED_PHOTO_TYPES.includes(file.type)) {
    return 'Formato não suportado. Usa JPG, PNG ou WebP.'
  }
  if (Number(file.size) > MAX_PHOTO_BYTES) {
    return 'A imagem deve ter no máximo 5 MB.'
  }
  return ''
}

// Re-codifica no browser: reduz o ficheiro e remove metadados EXIF.
export async function resizePhoto(file, options = {}) {
  const maxEdge = options.maxEdge || MAX_PHOTO_EDGE
  const quality = options.quality || PHOTO_QUALITY

  const bitmap = await createImageBitmap(file)
  const scale = Math.min(1, maxEdge / Math.max(bitmap.width, bitmap.height))
  const width = Math.max(1, Math.round(bitmap.width * scale))
  const height = Math.max(1, Math.round(bitmap.height * scale))

  const canvas = document.createElement('canvas')
  canvas.width = width
  canvas.height = height
  const context = canvas.getContext('2d')
  context.drawImage(bitmap, 0, 0, width, height)
  bitmap.close?.()

  const blob = await new Promise((resolve) => canvas.toBlob(resolve, 'image/webp', quality))
  if (!blob) throw new Error('Não foi possível processar a imagem.')
  return blob
}
