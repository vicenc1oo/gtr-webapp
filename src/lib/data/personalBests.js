// Personal bests de TOF (TR): gravação direta e remoção (limpar PB).
// Requer a migration 022.

import {
  normalizePbColumn,
  normalizePersonalBestHistoryRow,
  normalizePersonalBestRow,
  PB_APPARATUS,
  sortPbColumns,
} from '../personalBests'
import {
  isMissingTableError,
  PERSONAL_BESTS_MIGRATION_HINT,
  requireSupabase,
  runWithMigrationHint,
  touch,
} from './errors'

export async function savePersonalBest({
  athleteId,
  apparatus = PB_APPARATUS,
  metric,
  value,
  achievedOn = null,
}) {
  const supabase = requireSupabase()
  if (!athleteId || !metric) throw new Error('Dados do personal best incompletos.')

  // Valor vazio significa limpar o registo.
  if (value === null || value === undefined || value === '') {
    await runWithMigrationHint(
      () =>
        supabase
          .from('personal_bests')
          .delete()
          .eq('athlete_id', athleteId)
          .eq('apparatus', apparatus)
          .eq('metric', metric),
      PERSONAL_BESTS_MIGRATION_HINT,
    )
    return null
  }

  const saved = await runWithMigrationHint(
    () =>
      supabase
        .from('personal_bests')
        .upsert(
          {
            athlete_id: athleteId,
            apparatus,
            metric,
            value,
            achieved_on: achievedOn || null,
            updated_at: touch(),
          },
          { onConflict: 'athlete_id,apparatus,metric' },
        )
        .select()
        .single(),
    PERSONAL_BESTS_MIGRATION_HINT,
  )
  return normalizePersonalBestRow(saved)
}

// Guarda a configuração completa das colunas (upsert por key). Só o admin
// pode escrever; o RLS garante a permissão. As linhas novas são inseridas e
// as existentes atualizadas pela mesma chamada.
export async function fetchPersonalBestHistoryForAthlete(athleteId) {
  const supabase = requireSupabase()
  const { data, error } = await supabase
    .from('personal_best_history')
    .select('*')
    .eq('athlete_id', athleteId)
    .order('changed_at', { ascending: false })
  if (error) {
    if (isMissingTableError(error)) return []
    throw error
  }
  return (data || []).map(normalizePersonalBestHistoryRow)
}

export async function deletePersonalBestColumn(key) {
  const supabase = requireSupabase()
  if (!key) throw new Error('Coluna inválida.')
  await runWithMigrationHint(
    () => supabase.rpc('delete_personal_best_column', { p_key: key }),
    PERSONAL_BESTS_MIGRATION_HINT,
  )
}

export async function savePersonalBestColumns(columns) {
  const supabase = requireSupabase()
  const rows = (columns || []).map((column, index) => {
    const normalized = normalizePbColumn(column)
    return {
      key: normalized.key,
      kind: normalized.kind,
      label: normalized.label.trim(),
      field: normalized.kind === 'athlete' ? normalized.field : null,
      apparatus: normalized.kind === 'pb' ? normalized.apparatus : null,
      unit: null,
      decimals: 3,
      sort_order: normalized.sort_order || index * 10,
      visible: normalized.visible,
      updated_at: touch(),
    }
  })
  if (!rows.length) return []
  const saved = await runWithMigrationHint(
    () =>
      supabase
        .from('personal_best_columns')
        .upsert(rows, { onConflict: 'key' })
        .select(),
    PERSONAL_BESTS_MIGRATION_HINT,
  )
  return sortPbColumns(saved)
}
