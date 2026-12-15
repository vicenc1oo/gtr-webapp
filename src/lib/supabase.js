import { createClient } from '@supabase/supabase-js'

const url = import.meta.env.VITE_SUPABASE_URL
const anonKey =
  import.meta.env.VITE_SUPABASE_ANON_KEY || import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY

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
