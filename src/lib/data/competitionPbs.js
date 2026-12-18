// Personal bests de competição (TR e DMT): versões imutáveis das séries e
// gravação/remoção dos PBs ligados a essas versões.

import {
  normalizeCompetitionPb,
  normalizeCompetitionPbHistoryRow,
} from '../competitionPbs'
import {
  COMPETITION_PBS_MIGRATION_HINT,
  isMissingTableError,
  requireSupabase,
  runWithMigrationHint,
} from './errors'

// Cria (ou reutiliza) a versão imutável da série atual do perfil.
async function ensureSeriesVersion({ athleteId, apparatus, seriesSlotKey, content }) {
  const supabase = requireSupabase()
  return runWithMigrationHint(
    () =>
      supabase.rpc('ensure_series_version', {
        p_athlete_id: athleteId,
        p_apparatus: apparatus,
        p_slot_key: seriesSlotKey,
        p_content: content,
      }),
    COMPETITION_PBS_MIGRATION_HINT,
  )
}

export async function saveCompetitionPb({
  athleteId,
  apparatus,
  slotKey,
  position = 1,
  seriesVersionId = null,
  seriesSlotKey = null,
  seriesContent = null,
  relink = false,
  name = '',
  legend = '',
  dd = null,
  exe = null,
  tof = null,
  hd = null,
  pen = 0,
  total = null,
  totalManual = false,
}) {
  const supabase = requireSupabase()
  if (!athleteId || !apparatus || !slotKey) {
    throw new Error('Dados do personal best de competição incompletos.')
  }

  let versionId = null
  if (seriesSlotKey && seriesContent) {
    if (!seriesVersionId || relink) {
      versionId = await ensureSeriesVersion({
        athleteId,
        apparatus,
        seriesSlotKey,
        content: seriesContent,
      })
    } else {
      versionId = seriesVersionId
    }
  }

  const saved = await runWithMigrationHint(
    () =>
      supabase
        .from('competition_pbs')
        .upsert(
          {
            athlete_id: athleteId,
            apparatus,
            slot_key: slotKey,
            position,
            series_version_id: versionId,
            name,
            legend,
            dd,
            exe,
            tof: apparatus === 'TR' ? tof : null,
            hd: apparatus === 'TR' ? hd : null,
            pen,
            total: totalManual ? total : null,
            total_manual: totalManual === true,
          },
          { onConflict: 'athlete_id,apparatus,slot_key' },
        )
        .select()
        .single(),
    COMPETITION_PBS_MIGRATION_HINT,
  )
  return normalizeCompetitionPb(saved)
}

export async function deleteCompetitionPb({ athleteId, apparatus, slotKey }) {
  const supabase = requireSupabase()
  await runWithMigrationHint(
    () =>
      supabase
        .from('competition_pbs')
        .delete()
        .eq('athlete_id', athleteId)
        .eq('apparatus', apparatus)
        .eq('slot_key', slotKey),
    COMPETITION_PBS_MIGRATION_HINT,
  )
}

export async function fetchCompetitionPbHistoryForAthlete(athleteId) {
  const supabase = requireSupabase()
  const { data, error } = await supabase
    .from('competition_pb_history')
    .select('*')
    .eq('athlete_id', athleteId)
    .order('changed_at', { ascending: false })
  if (error) {
    if (isMissingTableError(error)) return []
    throw error
  }
  return (data || []).map(normalizeCompetitionPbHistoryRow)
}
