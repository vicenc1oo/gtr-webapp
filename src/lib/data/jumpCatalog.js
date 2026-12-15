// Catálogo de saltos com dificuldade (DD). Requer a migration 010.

import { normalizeTrCatalogKey } from '../trDifficulty'
import {
  CATALOG_MIGRATION_HINT,
  requireSupabase,
  runWithMigrationHint,
  touch,
} from './errors'

export async function saveJumpCatalog({
  id,
  apparatus = 'TR',
  code,
  name = '',
  dd,
  notes = '',
}) {
  const supabase = requireSupabase()

  const rawCode = String(code ?? '').trim()
  const codeKey = normalizeTrCatalogKey(rawCode)
  if (!codeKey) throw new Error('O código é obrigatório.')

  const numericDd = Number(dd)
  if (!Number.isFinite(numericDd) || numericDd < 0) {
    throw new Error('A DD é obrigatória.')
  }

  const payload = {
    apparatus,
    code: rawCode,
    code_key: codeKey,
    name: String(name ?? '').trim() || null,
    dd: numericDd,
    notes: String(notes ?? '').trim() || null,
    updated_at: touch(),
  }

  if (id) {
    return runWithMigrationHint(
      () => supabase.from('jump_catalog').update(payload).eq('id', id).select().single(),
      CATALOG_MIGRATION_HINT,
    )
  }

  return runWithMigrationHint(
    () => supabase.from('jump_catalog').insert(payload).select().single(),
    CATALOG_MIGRATION_HINT,
  )
}

export async function deleteJumpCatalog(id) {
  const supabase = requireSupabase()
  return runWithMigrationHint(
    () => supabase.from('jump_catalog').delete().eq('id', id),
    CATALOG_MIGRATION_HINT,
  )
}
