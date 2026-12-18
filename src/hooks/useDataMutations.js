import { useCallback, useMemo } from 'react'
import {
  archiveSkill as apiArchiveSkill,
  archiveSkillGroup as apiArchiveSkillGroup,
  createPreset as apiCreatePreset,
  deleteCompetitionPb as apiDeleteCompetitionPb,
  deleteDmtPreset as apiDeleteDmtPreset,
  deletePersonalBestColumn as apiDeletePersonalBestColumn,
  deleteJumpCatalog as apiDeleteJumpCatalog,
  deleteTrPreset as apiDeleteTrPreset,
  fetchAthleteSkills as apiFetchAthleteSkills,
  fetchAthleteSkillNotes as apiFetchAthleteSkillNotes,
  fetchCompetitionPbHistoryForAthlete as apiFetchCompetitionPbHistoryForAthlete,
  fetchPersonalBestHistoryForAthlete as apiFetchPersonalBestHistoryForAthlete,
  insertAthlete as apiInsertAthlete,
  saveAthleteSkills as apiSaveAthleteSkills,
  saveAthleteSkillNote as apiSaveAthleteSkillNote,
  saveCompetitionPb as apiSaveCompetitionPb,
  saveDmtPreset as apiSaveDmtPreset,
  saveJumpCatalog as apiSaveJumpCatalog,
  saveOverride as apiSaveOverride,
  savePersonalBest as apiSavePersonalBest,
  savePersonalBestColumns as apiSavePersonalBestColumns,
  saveSkill as apiSaveSkill,
  saveSkillGroup as apiSaveSkillGroup,
  saveTrPreset as apiSaveTrPreset,
  setAthleteArchived as apiSetAthleteArchived,
  updateAthlete as apiUpdateAthlete,
  upsertProfile as apiUpsertProfile,
} from '../lib/data'
import { enrichAthlete as enrichAthleteData, getReferenceYear } from '../lib/athlete'
import { replaceOrAppendRoutine } from '../lib/presetCatalog'
import { byCode, byCodePt, byLabel, bySortOrder } from '../context/data/state'
import { sortPbColumns } from '../lib/personalBests'

// Todas as mutações da app. Cada callback actualiza o estado local com o
// resultado da API para evitar um refetch completo depois de cada acção.
export function useDataMutations({ season, setData }) {
  // Só a data primitiva entra nas dependências: trocar a identidade do objecto
  // `season` não deve recriar todas as callbacks de mutação.
  const referenceYear = getReferenceYear(season?.start_date)
  const enrichAthlete = useCallback(
    (athlete) => enrichAthleteData(athlete, referenceYear),
    [referenceYear],
  )

  const updateAthlete = useCallback(
    async (id, patch) => {
      const saved = await apiUpdateAthlete(id, patch)
      setData((current) => ({
        ...current,
        athletes: current.athletes.map((item) =>
          item.id === id ? enrichAthlete(saved) : item,
        ),
      }))
      return saved
    },
    [enrichAthlete, setData],
  )

  const insertAthlete = useCallback(
    async (payload) => {
      const saved = await apiInsertAthlete(payload)
      setData((current) => ({
        ...current,
        athletes: [...current.athletes, enrichAthlete(saved)],
      }))
      return saved
    },
    [enrichAthlete, setData],
  )

  const setArchived = useCallback(
    async (id, archived) => {
      const saved = await apiSetAthleteArchived(id, archived)
      const enriched = enrichAthlete(saved)
      setData((current) => ({
        ...current,
        athletes: archived
          ? current.athletes.filter((item) => item.id !== id)
          : [...current.athletes.filter((item) => item.id !== id), enriched],
        archivedAthletes: archived
          ? [...current.archivedAthletes.filter((item) => item.id !== id), enriched]
          : current.archivedAthletes.filter((item) => item.id !== id),
      }))
      return enriched
    },
    [enrichAthlete, setData],
  )

  const archiveAthlete = useCallback((id) => setArchived(id, true), [setArchived])
  const restoreAthlete = useCallback((id) => setArchived(id, false), [setArchived])

  const updateProfile = useCallback(async (athleteId, patch) => {
    const saved = await apiUpsertProfile(athleteId, patch)
    setData((current) => ({
      ...current,
      profiles: [
        ...current.profiles.filter((item) => item.athlete_id !== athleteId),
        saved,
      ],
    }))
    return saved
  }, [setData])

  const savePersonalBest = useCallback(async (args) => {
    const saved = await apiSavePersonalBest(args)
    const apparatus = args.apparatus || 'TR'
    let historyRows = null
    try {
      historyRows = await apiFetchPersonalBestHistoryForAthlete(args.athleteId)
    } catch {
      historyRows = null
    }
    setData((current) => {
      const remaining = current.personalBests.filter(
        (item) =>
          !(
            item.athlete_id === args.athleteId &&
            (item.apparatus || 'TR') === apparatus &&
            item.metric === args.metric
          ),
      )
      const history = historyRows
        ? [
            ...current.personalBestHistory.filter(
              (row) => row.athlete_id !== args.athleteId,
            ),
            ...historyRows,
          ]
        : current.personalBestHistory
      return {
        ...current,
        personalBests: saved ? [...remaining, saved] : remaining,
        personalBestHistory: history,
      }
    })
    return saved
  }, [setData])

  const saveCompetitionPb = useCallback(async (args) => {
    const saved = await apiSaveCompetitionPb(args)
    let historyRows = null
    try {
      historyRows = await apiFetchCompetitionPbHistoryForAthlete(args.athleteId)
    } catch {
      historyRows = null
    }
    setData((current) => {
      const remaining = current.competitionPbs.filter(
        (item) =>
          !(
            item.athlete_id === saved.athlete_id &&
            item.apparatus === saved.apparatus &&
            item.slot_key === saved.slot_key
          ),
      )
      let seriesVersions = current.seriesVersions
      if (
        saved.series_version_id &&
        !seriesVersions.some((row) => row.id === saved.series_version_id)
      ) {
        seriesVersions = [
          ...seriesVersions,
          {
            id: saved.series_version_id,
            athlete_id: saved.athlete_id,
            apparatus: saved.apparatus,
            slot_key: saved.series_version_id ? args.seriesSlotKey || '' : '',
            content: args.seriesContent || {},
            content_hash: '',
            created_at: new Date().toISOString(),
          },
        ]
      }
      const competitionPbHistory = historyRows
        ? [
            ...current.competitionPbHistory.filter(
              (row) => row.athlete_id !== args.athleteId,
            ),
            ...historyRows,
          ]
        : current.competitionPbHistory
      return {
        ...current,
        competitionPbs: [...remaining, saved],
        competitionPbHistory,
        seriesVersions,
      }
    })
    return saved
  }, [setData])

  const deleteCompetitionPb = useCallback(async (args) => {
    await apiDeleteCompetitionPb(args)
    let historyRows = null
    try {
      historyRows = await apiFetchCompetitionPbHistoryForAthlete(args.athleteId)
    } catch {
      historyRows = null
    }
    setData((current) => {
      const competitionPbHistory = historyRows
        ? [
            ...current.competitionPbHistory.filter(
              (row) => row.athlete_id !== args.athleteId,
            ),
            ...historyRows,
          ]
        : current.competitionPbHistory
      return {
        ...current,
        competitionPbHistory,
        competitionPbs: current.competitionPbs.filter(
          (item) =>
            !(
              item.athlete_id === args.athleteId &&
              item.apparatus === args.apparatus &&
              item.slot_key === args.slotKey
            ),
        ),
      }
    })
  }, [setData])

  const savePersonalBestColumns = useCallback(async (columns, removedKeys = []) => {
    for (const key of removedKeys || []) {
      await apiDeletePersonalBestColumn(key)
    }
    const saved = await apiSavePersonalBestColumns(columns)
    setData((current) => {
      const fixed = current.personalBestColumns.filter((column) => column.kind !== 'pb')
      const removed = new Set(removedKeys || [])
      return {
        ...current,
        personalBestColumns: sortPbColumns([...fixed, ...saved]),
        personalBests: current.personalBests.filter((row) => !removed.has(row.metric)),
        personalBestHistory: current.personalBestHistory.filter(
          (row) => !removed.has(row.metric),
        ),
      }
    })
    return saved
  }, [setData])

  const saveOverride = useCallback(async (args) => {
    if (!args.presetCode && !args.customData) {
      await apiSaveOverride(args)
      setData((current) => ({
        ...current,
        overrides: current.overrides.filter(
          (item) =>
            !(item.athlete_id === args.athleteId && item.slot === args.slot),
        ),
      }))
      return
    }

    const result = await apiSaveOverride(args)
    const saved = Array.isArray(result) ? null : result?.[0] || result
    setData((current) => ({
      ...current,
      overrides: [
        ...current.overrides.filter(
          (item) => !(item.athlete_id === args.athleteId && item.slot === args.slot),
        ),
        saved,
      ].filter(Boolean),
    }))
  }, [setData])

  const createPreset = useCallback(async (args) => {
    const saved = await apiCreatePreset(args)
    setData((current) => ({
      ...current,
      routines: [...current.routines, saved],
    }))
    return saved
  }, [setData])

  const saveJumpCatalog = useCallback(async (args) => {
    const saved = await apiSaveJumpCatalog(args)
    setData((current) => ({
      ...current,
      jumpCatalog: [
        ...current.jumpCatalog.filter((item) => item.id !== saved.id),
        saved,
      ].sort(byCode),
    }))
    return saved
  }, [setData])

  const deleteJumpCatalog = useCallback(async (id) => {
    await apiDeleteJumpCatalog(id)
    setData((current) => ({
      ...current,
      jumpCatalog: current.jumpCatalog.filter((item) => item.id !== id),
    }))
  }, [setData])

  const saveDmtPreset = useCallback(async (args) => {
    const saved = await apiSaveDmtPreset(args)
    if (!saved?.id) throw new Error('Não foi possível guardar a série DMT.')
    setData((current) => ({
      ...current,
      routines: replaceOrAppendRoutine(current.routines, saved),
    }))
    return saved
  }, [setData])

  const deleteDmtPreset = useCallback(async (id) => {
    await apiDeleteDmtPreset(id)
    setData((current) => ({
      ...current,
      routines: current.routines.filter((item) => item.id !== id),
    }))
  }, [setData])

  const saveTrPreset = useCallback(async (args) => {
    const saved = await apiSaveTrPreset(args)
    if (!saved?.id) throw new Error('Não foi possível guardar a série TR.')
    setData((current) => ({
      ...current,
      routines: replaceOrAppendRoutine(current.routines, saved),
    }))
    return saved
  }, [setData])

  const deleteTrPreset = useCallback(async (id) => {
    await apiDeleteTrPreset(id)
    setData((current) => ({
      ...current,
      routines: current.routines.filter((item) => item.id !== id),
    }))
  }, [setData])

  const saveSkillGroup = useCallback(async (args) => {
    const saved = await apiSaveSkillGroup(args)
    setData((current) => {
      const groups = [...current.skillGroups.filter((item) => item.id !== saved.id), saved]
      return {
        ...current,
        skillGroups: groups.sort((a, b) => bySortOrder(a, b) || byLabel(a, b)),
      }
    })
    return saved
  }, [setData])

  const saveSkill = useCallback(async (args) => {
    const saved = await apiSaveSkill(args)
    setData((current) => {
      const skills = [...current.skills.filter((item) => item.id !== saved.id), saved]
      return {
        ...current,
        skills: skills.sort((a, b) => bySortOrder(a, b) || byCodePt(a, b)),
      }
    })
    return saved
  }, [setData])

  const archiveSkillGroup = useCallback(async (id, archived) => {
    const saved = await apiArchiveSkillGroup(id, archived)
    setData((current) => ({
      ...current,
      skillGroups: current.skillGroups.map((item) => (item.id === id ? { ...item, ...saved } : item)),
    }))
    return saved
  }, [setData])

  const archiveSkill = useCallback(async (id, archived) => {
    const saved = await apiArchiveSkill(id, archived)
    setData((current) => ({
      ...current,
      skills: current.skills.map((item) => (item.id === id ? { ...item, ...saved } : item)),
    }))
    return saved
  }, [setData])

  return useMemo(
    () => ({
      updateAthlete,
      insertAthlete,
      archiveAthlete,
      restoreAthlete,
      updateProfile,
      savePersonalBest,
      saveCompetitionPb,
      deleteCompetitionPb,
      savePersonalBestColumns,
      saveOverride,
      createPreset,
      saveJumpCatalog,
      deleteJumpCatalog,
      saveDmtPreset,
      deleteDmtPreset,
      saveTrPreset,
      deleteTrPreset,
      saveSkillGroup,
      saveSkill,
      archiveSkillGroup,
      archiveSkill,
      fetchAthleteSkills: apiFetchAthleteSkills,
      fetchAthleteSkillNotes: apiFetchAthleteSkillNotes,
      fetchPersonalBestHistoryForAthlete: apiFetchPersonalBestHistoryForAthlete,
      fetchCompetitionPbHistoryForAthlete: apiFetchCompetitionPbHistoryForAthlete,
      saveAthleteSkills: apiSaveAthleteSkills,
      saveAthleteSkillNote: apiSaveAthleteSkillNote,
    }),
    [
      updateAthlete,
      insertAthlete,
      archiveAthlete,
      restoreAthlete,
      updateProfile,
      savePersonalBest,
      saveCompetitionPb,
      deleteCompetitionPb,
      savePersonalBestColumns,
      saveOverride,
      createPreset,
      saveJumpCatalog,
      deleteJumpCatalog,
      saveDmtPreset,
      deleteDmtPreset,
      saveTrPreset,
      deleteTrPreset,
      saveSkillGroup,
      saveSkill,
      archiveSkillGroup,
      archiveSkill,
    ],
  )
}
