// Bootstrap da aplicação: uma única ida à base para carregar época, atletas,
// perfis, séries, overrides e catálogos. Tabelas de catálogo em falta são
// tratadas como vazias para a app continuar utilizável antes das migrations.

import { enrichAthlete, getReferenceYear } from '../athlete'
import {
  normalizeCompetitionPb,
  normalizeCompetitionPbHistoryRow,
  normalizeSeriesVersion,
} from '../competitionPbs'
import {
  DEFAULT_PB_COLUMNS,
  normalizePbColumn,
  normalizePersonalBestHistoryRow,
  normalizePersonalBestRow,
  sortPbColumns,
} from '../personalBests'
import { currentSeason } from '../seasons'
import { normalizeSkillKey } from '../trainingSkills'
import {
  CATALOG_MIGRATION_HINT,
  COMPETITION_PBS_MIGRATION_HINT,
  isMissingTableError,
  PERSONAL_BESTS_MIGRATION_HINT,
  requireSupabase,
  SKILLS_MIGRATION_HINT,
  unwrap,
} from './errors'

// seasonId: época a carregar explicitamente (seletor de épocas). Sem ele,
// carrega a época corrente — a mais recente que já começou (a transição
// acontece a 20 de agosto, data de start_date da nova época).
export async function fetchBootstrapData(seasonId) {
  const supabase = requireSupabase()

  const [
    seasonRes,
    athletesRes,
    profilesRes,
    trRes,
    dmtRes,
    overridesRes,
    catalogRes,
    skillGroupRes,
    skillRes,
    personalBestsRes,
    pbColumnsRes,
    pbHistoryRes,
    competitionPbsRes,
    seriesVersionsRes,
    competitionPbHistoryRes,
  ] = await Promise.all([
    supabase.from('seasons').select('*').order('start_date', { ascending: false }),
    supabase.from('athletes').select('*'),
    supabase.from('athlete_profiles').select('*'),
    supabase.from('tr_routines').select('*'),
    supabase.from('dmt_routines').select('*'),
    supabase.from('athlete_routine_overrides').select('*'),
    supabase.from('jump_catalog').select('*').order('code'),
    supabase.from('skill_groups').select('*').order('sort_order', { ascending: true }),
    supabase.from('skills').select('*').order('sort_order', { ascending: true }),
    supabase.from('personal_bests').select('*'),
    supabase.from('personal_best_columns').select('*').order('sort_order', { ascending: true }),
    supabase.from('personal_best_history').select('*').order('changed_at', { ascending: false }),
    supabase.from('competition_pbs').select('*'),
    supabase.from('athlete_series_versions').select('*'),
    supabase
      .from('competition_pb_history')
      .select('*')
      .order('changed_at', { ascending: false }),
  ])

  const seasons = unwrap(seasonRes)
  const season = seasonId
    ? seasons.find((item) => item.id === seasonId) || currentSeason(seasons)
    : currentSeason(seasons)
  const seasonIdResolved = season?.id || null

  const rawAthletes = unwrap(athletesRes).filter(
    (athlete) => athlete.season_id === seasonIdResolved,
  )
  const profiles = unwrap(profilesRes)
  // Séries oficiais são por época: nunca misturar épocas na resolução.
  const trRoutines = unwrap(trRes).filter((routine) => routine.season_id === seasonIdResolved)
  const dmtRoutines = unwrap(dmtRes).filter((routine) => routine.season_id === seasonIdResolved)
  const overrides = unwrap(overridesRes)
  const jumpCatalog = catalogRes.error
    ? isMissingTableError(catalogRes.error)
      ? []
      : unwrap(catalogRes)
    : catalogRes.data || []

  const catalogError = catalogRes.error
    ? isMissingTableError(catalogRes.error)
      ? CATALOG_MIGRATION_HINT
      : catalogRes.error.message || 'Erro ao carregar o catálogo.'
    : ''

  const skillCatalogMissing = isMissingTableError(skillGroupRes.error || skillRes.error)
  const skillGroups = skillCatalogMissing
    ? []
    : skillGroupRes.error
      ? unwrap(skillGroupRes)
      : skillGroupRes.data || []
  const skillsRaw = skillCatalogMissing
    ? []
    : skillRes.error
      ? unwrap(skillRes)
      : skillRes.data || []
  const skills = skillsRaw.map((skill) => ({
    ...skill,
    code_key: skill.code_key || normalizeSkillKey(skill.code),
  }))
  const skillCatalogError = skillCatalogMissing
    ? SKILLS_MIGRATION_HINT
    : (skillGroupRes.error || skillRes.error)?.message || ''

  // Os PBs são por época: os editores recebem todas as linhas visíveis pelo
  // RLS, por isso filtramos apenas os ginastas da época selecionada.
  const personalBestsMissing = isMissingTableError(personalBestsRes.error)
  const seasonAthleteIds = new Set(rawAthletes.map((athlete) => athlete.id))
  const personalBests = personalBestsMissing
    ? []
    : (personalBestsRes.error
        ? unwrap(personalBestsRes)
        : personalBestsRes.data || []
      )
        .filter((row) => seasonAthleteIds.has(row.athlete_id))
        .map(normalizePersonalBestRow)
  const personalBestsError = personalBestsMissing
    ? PERSONAL_BESTS_MIGRATION_HINT
    : personalBestsRes.error?.message || ''

  // Colunas configuráveis: se a migration 023 ainda não tiver sido aplicada
  // (ou a tabela estiver vazia), usa a configuração inicial de TOF.
  const pbColumnsMissing = isMissingTableError(pbColumnsRes.error)
  const loadedPbColumns = pbColumnsMissing
    ? []
    : (pbColumnsRes.error ? unwrap(pbColumnsRes) : pbColumnsRes.data || [])
        .map(normalizePbColumn)
  const personalBestColumns = loadedPbColumns.length
    ? sortPbColumns(loadedPbColumns)
    : sortPbColumns(DEFAULT_PB_COLUMNS.map(normalizePbColumn))

  const pbHistoryMissing = isMissingTableError(pbHistoryRes.error)
  const personalBestHistory = pbHistoryMissing || pbHistoryRes.error
    ? []
    : (pbHistoryRes.data || [])
        .filter((row) => seasonAthleteIds.has(row.athlete_id))
        .map(normalizePersonalBestHistoryRow)

  // PBs de competição (TR/DMT) e versões imutáveis das séries.
  const competitionPbsMissing = isMissingTableError(competitionPbsRes.error)
  const competitionPbs = competitionPbsMissing
    ? []
    : (competitionPbsRes.error
        ? unwrap(competitionPbsRes)
        : competitionPbsRes.data || []
      )
        .filter((row) => seasonAthleteIds.has(row.athlete_id))
        .map(normalizeCompetitionPb)
  const competitionPbsError = competitionPbsMissing
    ? COMPETITION_PBS_MIGRATION_HINT
    : competitionPbsRes.error?.message || ''

  const competitionPbHistoryMissing = isMissingTableError(competitionPbHistoryRes.error)
  const competitionPbHistory = competitionPbHistoryMissing
    ? []
    : (competitionPbHistoryRes.error
        ? unwrap(competitionPbHistoryRes)
        : competitionPbHistoryRes.data || []
      )
        .filter((row) => seasonAthleteIds.has(row.athlete_id))
        .map(normalizeCompetitionPbHistoryRow)
  const competitionPbHistoryError = competitionPbHistoryMissing
    ? COMPETITION_PBS_MIGRATION_HINT
    : competitionPbHistoryRes.error?.message || ''

  const seriesVersionsMissing = isMissingTableError(seriesVersionsRes.error)
  const seriesVersions = seriesVersionsMissing
    ? []
    : (seriesVersionsRes.error
        ? unwrap(seriesVersionsRes)
        : seriesVersionsRes.data || []
      )
        .filter((row) => seasonAthleteIds.has(row.athlete_id))
        .map(normalizeSeriesVersion)

  const referenceYear = getReferenceYear(season)
  const enrich = (athlete) => enrichAthlete(athlete, referenceYear)

  const athletes = rawAthletes.filter((athlete) => !athlete.archived_at).map(enrich)
  const archivedAthletes = rawAthletes.filter((athlete) => athlete.archived_at).map(enrich)

  return {
    season: season || null,
    seasons,
    athletes,
    archivedAthletes,
    profiles,
    routines: [...trRoutines, ...dmtRoutines],
    overrides,
    jumpCatalog,
    skillGroups,
    skills,
    personalBests,
    personalBestHistory,
    personalBestColumns,
    competitionPbs,
    competitionPbHistory,
    seriesVersions,
    catalogError,
    skillCatalogError,
    personalBestsError,
    competitionPbsError: competitionPbsError || competitionPbHistoryError,
  }
}
