// Resolução das séries de TR e DMT a partir de divisão/escalão, presets
// oficiais e eventuais overrides personalizados do ginasta.

import { parseDivision } from './divisions'
import { sortByPresetOrder } from './presetCatalog'
import { normalizeTrScore } from './trScores'

export const emptyElements = () =>
  Array.from({ length: 10 }, () => ({ name: '', code: '', dd: '' }))

export const CLEARED_SERIES = { cleared: true }

export const isClearedSeries = (customData) =>
  Boolean(customData && typeof customData === 'object' && customData.cleared === true)

export function filterRoutines(
  routines,
  { division, category, pass: passValue, includeCustom = false } = {},
) {
  return routines.filter((routine) => {
    if (!includeCustom && routine.is_custom) return false
    if (routine.is_active === false) return false
    if (division && routine.division !== division) return false
    if (category && routine.category !== category) return false
    if (passValue && routine.pass !== passValue) return false
    return true
  })
}

// As séries DMT também passaram a ter `elements`. O que distingue o aparelho
// é a passagem (F1/F2), que só existe nas rotinas de DMT.
export const isTrRoutine = (routine) =>
  Boolean(routine && !routine.pass && Array.isArray(routine.elements))

// Um override pertence sempre a um ginasta específico. Procurar apenas pelo
// slot aplicaria a alteração de um ginasta a todos os outros.
export function findAthleteOverride(athlete, overrides, slot) {
  return overrides.find(
    (item) => item.athlete_id === athlete?.id && item.slot === slot,
  )
}

export function resolveTrRoutine(athlete, routines, overrides, slot = 'trF1') {
  const fallbackDivision = parseDivision(athlete.tr1_raw).key
  const category = athlete.autoCategory ?? athlete.index_category
  const trRoutines = routines.filter(isTrRoutine)
  const available = sortByPresetOrder(
    filterRoutines(trRoutines, { division: fallbackDivision, category }),
  )
  const override = findAthleteOverride(athlete, overrides, slot)
  const isF1 = slot === 'trF1'
  const preset = override?.preset_code
    ? trRoutines.find((item) => item.code === override.preset_code) ||
      (isF1 ? available[0] : null)
    : isF1
      ? available[0]
      : null

  const customData = override?.custom_data
  if (isClearedSeries(customData)) {
    return {
      id: null,
      code: '',
      label: '',
      dd: '',
      execTarget: '',
      note: '',
      score: normalizeTrScore(null),
      elements: emptyElements(),
      isCustom: false,
      isCleared: true,
    }
  }
  if (customData && Array.isArray(customData.elements) && customData.elements.length === 10) {
    return {
      ...preset,
      id: preset?.id || null,
      code: override?.preset_code || '',
      isCustom: true,
      label: customData.label || (isF1 ? 'Série Personalizada (Admin)' : 'Série Facultativa'),
      dd: customData.dd ?? preset?.dd ?? '',
      execTarget: customData.execTarget ?? preset?.exec_target ?? '',
      note: customData.note ?? preset?.note ?? '',
      score: normalizeTrScore(customData || preset),
      elements: customData.elements,
    }
  }

  if (!preset) {
    return {
      id: null,
      code: '',
      label: '',
      dd: '',
      execTarget: '',
      note: isF1 ? 'Ainda não existem séries oficiais importadas para esta divisão/escalão.' : '',
      score: normalizeTrScore(customData),
      elements: emptyElements(),
      isCustom: false,
    }
  }

  return {
    ...preset,
    isCustom: false,
    execTarget: preset.exec_target,
    score: normalizeTrScore(customData || preset),
    elements: Array.isArray(preset.elements) ? preset.elements : emptyElements(),
  }
}

export function resolveDmtRoutine(athlete, routines, overrides, passport = 'F1') {
  const division = parseDivision(athlete.dmt1_raw).key
  const category = athlete.autoCategory ?? athlete.index_category
  const dmtRoutines = routines.filter((routine) => routine && !isTrRoutine(routine))
  const available = sortByPresetOrder(
    filterRoutines(dmtRoutines, {
      division,
      category,
      pass: passport,
    }),
  )
  const slot = passport === 'F1' ? 'dmtF1' : 'dmtF2'
  const override = findAthleteOverride(athlete, overrides, slot)
  const preset = override?.preset_code
    ? dmtRoutines.find(
        (item) => item.pass === passport && item.code === override.preset_code,
      ) || available[0]
    : available[0]
  const customData = override?.custom_data

  if (isClearedSeries(customData)) {
    return {
      id: null,
      code: '',
      label: '',
      meta: '',
      mount: '',
      spotter: '',
      dismount: '',
      dd: '',
      exec: '',
      total: '',
      isCustom: false,
      isCleared: true,
    }
  }

  if (customData && typeof customData === 'object') {
    return {
      ...preset,
      ...customData,
      isCustom: true,
      code: override?.preset_code || preset?.code || '',
      label: customData.label || preset?.label || `Passagem ${passport}`,
    }
  }

  if (!preset) {
    return {
      id: null,
      code: '',
      label: `Passagem ${passport} não configurada`,
      meta: '',
      mount: '',
      spotter: '',
      dismount: '',
      dd: '',
      exec: '',
      total: '',
      isCustom: false,
    }
  }

  return { ...preset, isCustom: false }
}
