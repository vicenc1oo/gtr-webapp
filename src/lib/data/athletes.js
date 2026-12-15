// CRUD de atletas, perfis, overrides de séries e presets personalizados.

import { emptyElements, slugify } from '../rules'
import { requireSupabase, touch, unwrap } from './errors'

export async function updateAthlete(id, patch) {
  const supabase = requireSupabase()
  return unwrap(await supabase.from('athletes').update(patch).eq('id', id).select().single())
}

export async function insertAthlete(payload) {
  const supabase = requireSupabase()
  return unwrap(await supabase.from('athletes').insert(payload).select().single())
}

export async function setAthleteArchived(id, archived) {
  const supabase = requireSupabase()
  return unwrap(
    await supabase
      .from('athletes')
      .update({ archived_at: archived ? touch() : null })
      .eq('id', id)
      .select()
      .single(),
  )
}

export async function upsertProfile(athleteId, patch) {
  const supabase = requireSupabase()
  return unwrap(
    await supabase
      .from('athlete_profiles')
      .upsert({ athlete_id: athleteId, ...patch, updated_at: touch() })
      .select()
      .single(),
  )
}

// Sem código e sem dados personalizados, a linha de override é removida.
export async function saveOverride({ athleteId, slot, presetCode, customData = null }) {
  const supabase = requireSupabase()
  if (!presetCode && !customData) {
    return unwrap(
      await supabase
        .from('athlete_routine_overrides')
        .delete()
        .eq('athlete_id', athleteId)
        .eq('slot', slot),
    )
  }

  return unwrap(
    await supabase
      .from('athlete_routine_overrides')
      .upsert(
        {
          athlete_id: athleteId,
          slot,
          preset_code: presetCode || null,
          custom_data: customData,
          updated_at: touch(),
        },
        { onConflict: 'athlete_id,slot' },
      )
      .select()
      .single(),
  )
}

export async function createPreset({
  seasonId,
  apparatus,
  division,
  category,
  slot,
  pass,
  data,
}) {
  const supabase = requireSupabase()
  const code = `custom-${slugify(data?.label || 'serie')}-${Date.now().toString(36)}`

  if (apparatus === 'TR') {
    return unwrap(
      await supabase
        .from('tr_routines')
        .insert({
          season_id: seasonId,
          division,
          category,
          slot,
          code,
          label: data.label || 'Preset personalizado',
          dd: data.dd || null,
          exec_target: data.execTarget || null,
          note: data.note || null,
          elements: Array.isArray(data.elements) ? data.elements : emptyElements(),
          is_custom: true,
        })
        .select()
        .single(),
    )
  }

  return unwrap(
    await supabase
      .from('dmt_routines')
      .insert({
        season_id: seasonId,
        division,
        category,
        pass,
        code,
        label: data.label || 'Preset personalizado',
        meta: data.meta || null,
        mount: data.mount || null,
        spotter: data.spotter || null,
        dismount: data.dismount || null,
        // Preservar códigos e DD por salto também nos presets criados na ficha.
        elements: Array.isArray(data.elements) ? data.elements : [],
        dd: data.dd || null,
        exec: data.exec || null,
        total: data.total || null,
        is_custom: true,
      })
      .select()
      .single(),
  )
}
