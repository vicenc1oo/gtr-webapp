// Marcações "A treinar / Realiza" e notas por ginasta. Requer a migration 012.

import { isMissingTableError, requireSupabase, runWithMigrationHint, SKILLS_MIGRATION_HINT, touch } from './errors'

export async function fetchAthleteSkills(athleteId) {
  const supabase = requireSupabase()
  const { data, error } = await supabase
    .from('athlete_skills')
    .select('*, skills!inner(id, group_id, code, code_key, label, sort_order, archived_at, skill_groups!inner(id, code, label, apparatus, sort_order, archived_at))')
    .eq('athlete_id', athleteId)
  if (error) {
    if (isMissingTableError(error)) return []
    throw error
  }
  return (data || []).map((row) => ({
    athlete_id: row.athlete_id,
    skill_id: row.skill_id,
    to_train: row.to_train,
    performs: row.performs,
    note: row.note || '',
    updated_at: row.updated_at,
    group_id: row.skills.group_id,
    group_code: row.skills.skill_groups.code,
    group_label: row.skills.skill_groups.label,
    group_sort_order: row.skills.skill_groups.sort_order,
    skill_code: row.skills.code,
    skill_code_key: row.skills.code_key,
    skill_label: row.skills.label,
    skill_sort_order: row.skills.sort_order,
  }))
}

export async function saveAthleteSkills(athleteId, rows) {
  const supabase = requireSupabase()
  const upserts = []
  const deletes = []
  for (const row of rows || []) {
    if (row.to_train || row.performs || (row.note || '').trim()) {
      upserts.push({
        athlete_id: athleteId,
        skill_id: row.skill_id,
        to_train: !!row.to_train,
        performs: !!row.performs,
        note: row.note || '',
        updated_at: touch(),
      })
    } else {
      deletes.push(row.skill_id)
    }
  }

  if (upserts.length) {
    await runWithMigrationHint(
      () => supabase.from('athlete_skills').upsert(upserts, { onConflict: 'athlete_id,skill_id' }),
      SKILLS_MIGRATION_HINT,
    )
  }
  if (deletes.length) {
    await runWithMigrationHint(
      () => supabase.from('athlete_skills').delete().eq('athlete_id', athleteId).in('skill_id', deletes),
      SKILLS_MIGRATION_HINT,
    )
  }
  return true
}

export async function fetchAthleteSkillNotes(athleteId) {
  const supabase = requireSupabase()
  const { data, error } = await supabase
    .from('athlete_skill_notes')
    .select('*')
    .eq('athlete_id', athleteId)
  if (error) {
    if (isMissingTableError(error)) return []
    throw error
  }
  return (data || []).map((row) => ({
    athlete_id: row.athlete_id,
    group_id: row.group_id,
    notes: row.notes || '',
    updated_at: row.updated_at,
  }))
}

export async function saveAthleteSkillNote(athleteId, groupId, notes) {
  const supabase = requireSupabase()
  if (!(notes || '').trim()) {
    return runWithMigrationHint(
      () => supabase.from('athlete_skill_notes').delete().eq('athlete_id', athleteId).eq('group_id', groupId),
      SKILLS_MIGRATION_HINT,
    )
  }
  return runWithMigrationHint(
    () => supabase.from('athlete_skill_notes').upsert(
      { athlete_id: athleteId, group_id: groupId, notes, updated_at: touch() },
      { onConflict: 'athlete_id,group_id' },
    ),
    SKILLS_MIGRATION_HINT,
  )
}
