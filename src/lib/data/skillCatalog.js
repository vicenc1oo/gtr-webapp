// Catálogo partilhado de grupos e saltos a treinar. Requer a migration 012.

import { normalizeSkillKey } from '../trainingSkills'
import { normalizeSkillCategory } from '../skillCategories'
import {
  isMissingColumnError,
  requireSupabase,
  runWithMigrationHint,
  SKILL_CATEGORY_MIGRATION_HINT,
  SKILLS_MIGRATION_HINT,
  touch,
} from './errors'

export async function saveSkillGroup(payload) {
  const supabase = requireSupabase()
  const data = {
    apparatus: payload.apparatus || 'TR',
    code: payload.code,
    label: payload.label,
    category: normalizeSkillCategory(payload.category),
    sort_order: payload.sort_order ?? 0,
    archived_at: payload.archived ? touch() : null,
    updated_at: touch(),
  }
  const write = () =>
    payload.id
      ? supabase.from('skill_groups').update(data).eq('id', payload.id).select().single()
      : supabase.from('skill_groups').insert(data).select().single()

  try {
    return await runWithMigrationHint(write, SKILLS_MIGRATION_HINT)
  } catch (error) {
    if (isMissingColumnError(error)) {
      throw new Error(SKILL_CATEGORY_MIGRATION_HINT, { cause: error })
    }
    throw error
  }
}

export async function saveSkill(payload) {
  const supabase = requireSupabase()
  const data = {
    group_id: payload.group_id,
    code: payload.code,
    code_key: normalizeSkillKey(payload.code),
    label: payload.label || '',
    sort_order: payload.sort_order ?? 0,
    archived_at: payload.archived ? touch() : null,
    updated_at: touch(),
  }
  if (payload.id) {
    return runWithMigrationHint(
      () => supabase.from('skills').update(data).eq('id', payload.id).select().single(),
      SKILLS_MIGRATION_HINT,
    )
  }
  return runWithMigrationHint(
    () => supabase.from('skills').insert(data).select().single(),
    SKILLS_MIGRATION_HINT,
  )
}

export async function archiveSkillGroup(id, archived) {
  const supabase = requireSupabase()
  return runWithMigrationHint(
    () => supabase
      .from('skill_groups')
      .update({ archived_at: archived ? touch() : null, updated_at: touch() })
      .eq('id', id)
      .select()
      .single(),
    SKILLS_MIGRATION_HINT,
  )
}

export async function archiveSkill(id, archived) {
  const supabase = requireSupabase()
  return runWithMigrationHint(
    () => supabase
      .from('skills')
      .update({ archived_at: archived ? touch() : null, updated_at: touch() })
      .eq('id', id)
      .select()
      .single(),
    SKILLS_MIGRATION_HINT,
  )
}
