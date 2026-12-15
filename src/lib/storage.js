import { supabase } from './supabase'
import { PHOTO_BUCKET, photoStoragePath } from './photos'

const signedUrlCache = new Map()

function requireSupabase() {
  if (!supabase) throw new Error('Supabase não está configurado.')
  return supabase
}

export async function uploadAthletePhoto(athleteId, blob) {
  const client = requireSupabase()
  const path = photoStoragePath(athleteId)
  const { error } = await client.storage
    .from(PHOTO_BUCKET)
    .upload(path, blob, { upsert: true, contentType: 'image/webp' })
  if (error) throw error
  signedUrlCache.delete(path)
  return path
}

export async function deleteAthletePhoto(path) {
  if (!path) return
  const client = requireSupabase()
  const { error } = await client.storage.from(PHOTO_BUCKET).remove([path])
  if (error) throw error
  signedUrlCache.delete(path)
}

export async function getAthletePhotoUrl(path, expiresIn = 3600) {
  if (!path) return ''
  const cached = signedUrlCache.get(path)
  if (cached && cached.expiresAt > Date.now() + 60_000) return cached.url

  const client = requireSupabase()
  const { data, error } = await client.storage
    .from(PHOTO_BUCKET)
    .createSignedUrl(path, expiresIn)
  if (error) throw error

  signedUrlCache.set(path, {
    url: data.signedUrl,
    expiresAt: Date.now() + expiresIn * 1000,
  })
  return data.signedUrl
}

function blobToDataUrl(blob) {
  return new Promise((resolve, reject) => {
    const reader = new FileReader()
    reader.onload = () => resolve(reader.result)
    reader.onerror = () => reject(new Error('Não foi possível ler a imagem.'))
    reader.readAsDataURL(blob)
  })
}

export async function photoToDataUrl(path) {
  const url = await getAthletePhotoUrl(path)
  if (!url) return ''
  const response = await fetch(url)
  if (!response.ok) throw new Error('Não foi possível carregar a fotografia.')
  return blobToDataUrl(await response.blob())
}
