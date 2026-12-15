import { createClient } from '@supabase/supabase-js'

// Aceita apenas a Project URL (https://<ref>.supabase.co). Se alguém colar o
// endpoint REST/Auth/Storage por engano, removemos o sufixo para evitar erros
// PGRST125 ("Invalid path specified in request URL").
const rawUrl = (import.meta.env.VITE_SUPABASE_URL || '').trim()
const url = rawUrl
  .replace(/\/+$/, '')
  .replace(/\/(rest|auth|storage|realtime)\/v1$/i, '')
  .replace(/\/+$/, '')
if (rawUrl && rawUrl !== url) {
  console.warn('VITE_SUPABASE_URL incluía um caminho de API; usa apenas a Project URL:', url)
}

const anonKey = (
  import.meta.env.VITE_SUPABASE_ANON_KEY || import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY || ''
).trim()

export const isSupabaseConfigured = Boolean(
  url &&
    anonKey &&
    !url.includes('SEU_PROJETO') &&
    !anonKey.includes('COPIAR_DAQUI'),
)

export const supabase = isSupabaseConfigured
  ? createClient(url, anonKey, {
      auth: {
        persistSession: true,
        autoRefreshToken: true,
        detectSessionInUrl: true,
      },
    })
  : null

export function getMissingConfig() {
  const missing = []
  if (!url || url.includes('SEU_PROJETO')) missing.push('VITE_SUPABASE_URL')
  if (!anonKey || anonKey.includes('COPIAR_DAQUI')) {
    missing.push('VITE_SUPABASE_ANON_KEY (ou VITE_SUPABASE_PUBLISHABLE_KEY)')
  }
  return missing
}
