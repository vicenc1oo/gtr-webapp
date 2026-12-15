// Listas de presets disponíveis no editor e nota final alvo (DMT).

import { parseDivision } from './divisions'
import { sortByPresetOrder } from './presetCatalog'
import { filterRoutines, findAthleteOverride, isClearedSeries, isTrRoutine } from './routines'

function mergePresets(...groups) {
  const seen = new Set()
  return groups.flat().filter((preset) => {
    if (!preset?.code || seen.has(preset.code)) return false
    seen.add(preset.code)
    return true
  })
}

export function getTrPresets(routines, athlete) {
  const division = parseDivision(athlete.tr1_raw).key
  const category = athlete.autoCategory ?? athlete.index_category
  const trRoutines = routines.filter(isTrRoutine)
  const primary = filterRoutines(trRoutines, { division, category })
  const secondary = filterRoutines(trRoutines, {
    division: division === 'Base' ? '1ª' : 'Base',
    category,
  })
  // Presets personalizados pertencem ao ginasta/divisão/escalão, não ao slot
  // onde foram criados: ficam disponíveis em F1, F2 e 2.º Plano.
  const custom = filterRoutines(trRoutines, {
    division,
    category,
    includeCustom: true,
  }).filter((preset) => preset.is_custom)
  return mergePresets(primary, secondary, custom)
}

export function getDmtPresets(routines, athlete, passport) {
  const division = parseDivision(athlete.dmt1_raw).key
  const category = athlete.autoCategory ?? athlete.index_category
  const dmtRoutines = routines.filter((routine) => Boolean(routine?.pass))
  const official = filterRoutines(dmtRoutines, { division, category, pass: passport })
  const custom = filterRoutines(dmtRoutines, {
    division,
    category,
    pass: passport,
    includeCustom: true,
  }).filter((preset) => preset.is_custom)
  return mergePresets(official, custom)
}

// Precedência da nota final alvo:
//   1. valor escrito pelo treinador no perfil do ginasta;
//   2. meta personalizada numa das passagens (F1 ou F2);
//   3. meta do preset selecionado;
//   4. meta da divisão/escalão (preset automático).
export function getDmtMeta(routines, athlete, overrides = [], profileRow = null) {
  const explicit = String(profileRow?.dmt_target_score ?? '').trim()
  if (explicit) return explicit

  const division = parseDivision(athlete.dmt1_raw).key
  const category = athlete.autoCategory ?? athlete.index_category
  const slots = ['dmtF1', 'dmtF2']
  const athleteOverrides = slots.map((slot) => findAthleteOverride(athlete, overrides, slot))

  for (const override of athleteOverrides) {
    const customData = override?.custom_data
    if (!isClearedSeries(customData) && customData && typeof customData === 'object' && customData.meta) {
      return customData.meta
    }
  }

  const dmtRoutines = routines.filter((routine) => Boolean(routine?.pass) && routine?.meta)
  // Respeitar a escolha de cada slot (F1 pode apontar para o preset de F2).
  for (const override of athleteOverrides) {
    const selected = dmtRoutines.find((item) => item.code === override?.preset_code)
    if (selected?.meta) return selected.meta
  }

  return (
    sortByPresetOrder(dmtRoutines).find(
      (item) => item.division === division && item.category === category,
    )?.meta || ''
  )
}
