// CRUD das séries DMT geridas no catálogo.

import { slugify } from '../format'
import { requireSupabase, touch, unwrap } from './errors'

const ELEMENT_KEYS = ['mount', 'spotter', 'dismount']

export async function saveDmtPreset({
  id,
  seasonId,
  division,
  category,
  pass,
  code,
  label,
  meta = '',
  elements = [],
  dd = '',
  exec = '',
  total = '',
  notes = '',
  isActive = true,
  sortOrder = 0,
}) {
  const supabase = requireSupabase()
  const jumps = ELEMENT_KEYS.map((key, index) => ({
    key,
    name: elements[index]?.name || '',
    code: elements[index]?.code || '',
    dd: elements[index]?.dd || '',
  }))

  const payload = {
    division,
    category,
    pass,
    code: String(code || '').trim() || `custom-${slugify(label || 'serie')}-${Date.now().toString(36)}`,
    label: String(label || '').trim() || 'Série DMT',
    meta: String(meta || '').trim() || null,
    elements: jumps,
    mount: jumps[0].name || null,
    spotter: jumps[1].name || null,
    dismount: jumps[2].name || null,
    dd: String(dd || '').trim() || null,
    exec: String(exec || '').trim() || null,
    total: String(total || '').trim() || null,
    notes: String(notes || '').trim() || null,
    is_active: isActive !== false,
    sort_order: Number(sortOrder) || 0,
    updated_at: touch(),
  }
  if (!id) payload.season_id = seasonId

  return unwrap(
    await (id
      ? supabase.from('dmt_routines').update(payload).eq('id', id).select().single()
      : supabase.from('dmt_routines').insert(payload).select().single()),
  )
}

export async function deleteDmtPreset(id) {
  const supabase = requireSupabase()
  return unwrap(await supabase.from('dmt_routines').delete().eq('id', id))
}
