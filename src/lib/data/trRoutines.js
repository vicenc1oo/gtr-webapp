// CRUD das séries TR geridas no catálogo.

import { slugify } from '../format'
import { normalizeTrScore } from '../trScores'
import { requireSupabase, touch, unwrap } from './errors'

// Constrói o payload da tabela `tr_routines`. É puro para poder ser testado
// sem Supabase. Ao editar, `is_custom` e `slot` existentes são preservados.
export function buildTrPresetPayload({
  id,
  seasonId,
  division,
  category,
  code,
  label,
  dd = '',
  execTarget = '',
  note = '',
  notes = '',
  elements = [],
  score = {},
  isActive = true,
  sortOrder = 0,
}) {
  const trimmedLabel = String(label || '').trim() || 'Série TR'
  const payload = {
    division,
    category,
    code:
      String(code || '').trim() ||
      `custom-${slugify(trimmedLabel)}-${Date.now().toString(36)}`,
    label: trimmedLabel,
    dd: String(dd || '').trim() || null,
    exec_target: String(execTarget || '').trim() || null,
    note: String(note || '').trim() || null,
    notes: String(notes || '').trim() || null,
    elements: Array.isArray(elements) ? elements : [],
    score: normalizeTrScore(score),
    is_active: isActive !== false,
    sort_order: Number(sortOrder) || 0,
    updated_at: touch(),
  }

  if (!id) {
    payload.season_id = seasonId
    // Série normal do catálogo (não é um preset criado na ficha).
    payload.is_custom = false
  }

  return payload
}

export async function saveTrPreset(args) {
  const supabase = requireSupabase()
  const payload = buildTrPresetPayload(args)

  return unwrap(
    await (args.id
      ? supabase.from('tr_routines').update(payload).eq('id', args.id).select().single()
      : supabase.from('tr_routines').insert(payload).select().single()),
  )
}

export async function deleteTrPreset(id) {
  const supabase = requireSupabase()
  return unwrap(await supabase.from('tr_routines').delete().eq('id', id))
}
