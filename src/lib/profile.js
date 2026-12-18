import {
  emptyElements,
  findAthleteOverride,
  getDmtMeta,
  getDmtPresets,
  getTrPresets,
  isTrRoutine,
  parseDivision,
  resolveDmtRoutine,
  resolveTrRoutine,
} from './rules'
import {
  applyDifficultyToElements,
  formatDifficulty,
  sumSeriesDifficulty,
} from './difficulty'
import {
  DMT_ELEMENT_KEYS,
  applyDmtDifficulties,
  dmtElementsFromRoutine,
  formatDmtDifficulty,
  sumDmtSeriesDifficulty,
} from './dmtDifficulty'
import { getEliteClass } from './elite'
import { cleanDmtExtras } from './dmtExtras'
import { cloneElements, isEmptyCustom, isExtraSeriesSlot } from './seriesEditor'
import { normalizeTrScore } from './trScores'

const DEFAULT_TR_PROGRESS = [
  { element: 'Consistência e deslocamento na cruz (F1)', status: 'Consolidado', notes: '' },
  { element: 'Elementos de ligação / Piruetas', status: 'Em evolução', notes: '' },
  { element: 'Saída / Elemento terminal F2', status: 'Não iniciado', notes: '' },
]

const hasText = (value) => String(value ?? '').trim().length > 0

function blankDmtRoutine(passport) {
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
    elements: DMT_ELEMENT_KEYS.map((key) => ({ key, name: '', code: '', dd: '' })),
    jumpDifficulties: { mount: '', spotter: '', dismount: '' },
    pass: passport,
  }
}

function withDmtDifficulties(routine, catalog = [], category = '') {
  const elements = applyDmtDifficulties(dmtElementsFromRoutine(routine), {
    catalog,
    category,
  })
  const calculated = elements.some(
    (element) => element.ddSource === 'catalog' || element.ddSource === 'calculated',
  )
  return {
    ...routine,
    elements,
    mount: elements[0]?.name || routine?.mount || '',
    spotter: elements[1]?.name || routine?.spotter || '',
    dismount: elements[2]?.name || routine?.dismount || '',
    dd: calculated ? sumDmtSeriesDifficulty(elements) : formatDifficulty(routine?.dd),
    jumpDifficulties: Object.fromEntries(
      DMT_ELEMENT_KEYS.map((key, index) => [key, formatDmtDifficulty(elements[index]?.dd)]),
    ),
  }
}

// Uma secção desaparece quando o ginasta não compete nesse aparelho.
// Sem divisão definida mantém-se visível (é o caso “A definir”).
function competesInApparatus(...raws) {
  const given = raws.map((raw) => String(raw ?? '').trim()).filter(Boolean)
  if (!given.length) return true
  return given.some((raw) => parseDivision(raw).competes !== false)
}

function withTrDifficulty(series, catalog = [], sex = '') {
  const elements = applyDifficultyToElements('TR', series?.elements, { catalog })
  return {
    ...series,
    elements,
    dd: sumSeriesDifficulty(elements, { sex }),
  }
}

// Séries extra ficam no perfil do ginasta (jsonb). O registo guarda apenas o
// código do preset e/ou os dados personalizados; a DD é sempre recalculada.
function resolveTrExtraSeries(record, index, routines, catalog, sex) {
  const key = isExtraSeriesSlot(record?.key) ? record.key : `trExtra${index + 1}`
  const preset = record?.presetId
    ? routines.find((item) => item.code === record.presetId && isTrRoutine(item))
    : null
  const custom = record?.customData
  const source = preset || custom || {}

  return {
    key,
    id: preset?.id || null,
    code: record?.presetId || '',
    label: custom?.label || preset?.label || '',
    execTarget: custom?.execTarget || preset?.exec_target || '',
    note: custom?.note || preset?.note || '',
    score: normalizeTrScore(custom || preset || {}),
    presetId: record?.presetId || '',
    isCustom: !preset,
    isCleared: false,
    ...withTrDifficulty(
      {
        ...(preset || {}),
        elements: cloneElements(source.elements),
      },
      catalog,
      sex,
    ),
  }
}

// Séries extra de DMT no mesmo formato das de TR: { key, presetId, customData }.
// A coluna antiga `dmt_extra_passes` é convertida em memória enquanto não
// houver dados no formato novo.
function legacyDmtExtraRecords(profileRow) {
  return cleanDmtExtras(profileRow?.dmt_extra_passes).map((pass, index) => ({
    key: `dmtExtra${index + 1}`,
    presetId: '',
    customData: {
      label: pass.label || '',
      meta: '',
      exec: pass.exec || '',
      total: pass.total || '',
      dd: pass.dd || '',
      mount: pass.mount || '',
      spotter: pass.spotter || '',
      dismount: pass.dismount || '',
      elements: DMT_ELEMENT_KEYS.map((key) => ({
        key,
        name: pass[key] || '',
        code: '',
        dd: '',
        repeatConfirmed: false,
      })),
    },
  }))
}

function resolveDmtExtraSeries(record, index, routines, catalog, category) {
  const rawKey = String(record?.key || '')
  const key = /^dmtExtra\d+$/.test(rawKey) ? rawKey : `dmtExtra${index + 1}`
  const preset = record?.presetId
    ? routines.find((item) => Boolean(item?.pass) && item.code === record.presetId)
    : null
  const custom = record?.customData
  const source = preset || custom || {}

  const base = {
    key,
    id: preset?.id || null,
    code: record?.presetId || '',
    pass: preset?.pass || record?.pass || 'F2',
    label: custom?.label || preset?.label || '',
    meta: custom?.meta || preset?.meta || '',
    exec: custom?.exec || preset?.exec || '',
    total: custom?.total || preset?.total || '',
    mount: custom?.mount || preset?.mount || '',
    spotter: custom?.spotter || preset?.spotter || '',
    dismount: custom?.dismount || preset?.dismount || '',
    dd: custom?.dd || preset?.dd || '',
    presetId: record?.presetId || '',
    isCustom: !preset,
    isCleared: false,
    elements: dmtElementsFromRoutine(source),
  }

  return withDmtDifficulties(base, catalog, category)
}

function hasDmtRecords(athlete, { dmtF1, dmtF2, profileRow, overrides = [] } = {}) {
  const validRaw = [athlete?.dmt1_raw, athlete?.dmt2_raw].some((raw) => {
    const parsed = parseDivision(raw)
    return parsed.competes && hasText(raw) && !parsed.isProvisional
  })

  const hasCustomDmt = overrides.some(
    (item) =>
      item.athlete_id === athlete?.id &&
      (item.slot === 'dmtF1' || item.slot === 'dmtF2') &&
      (hasText(item.preset_code) ||
        (Boolean(item.custom_data) && item.custom_data.cleared !== true)),
  )

  const hasExtraPass = (profileRow?.dmt_extra_passes || []).some(
    (pass) =>
      hasText(pass?.label) ||
      hasText(pass?.mount) ||
      hasText(pass?.spotter) ||
      hasText(pass?.dismount),
  )

  const hasExtraSeries = (profileRow?.dmt_extra_series || []).some(
    (record) =>
      hasText(record?.presetId) ||
      (record?.customData && !isEmptyCustom(record.customData)),
  )

  const hasRoutineJumps = [dmtF1, dmtF2].some((routine) =>
    [routine?.mount, routine?.spotter, routine?.dismount].some(hasText),
  )

  return validRaw || hasCustomDmt || hasExtraPass || hasExtraSeries || hasRoutineJumps
}

export function resolveAthleteProfile(athlete, { routines, overrides, profileRow, jumpCatalog = [] }) {
  const overrideFor = (slot) => findAthleteOverride(athlete, overrides, slot)

  const rawTrF1 = resolveTrRoutine(athlete, routines, overrides, 'trF1')
  const rawTrF2 = resolveTrRoutine(athlete, routines, overrides, 'trF2')
  const rawTrPlan2 = resolveTrRoutine(athlete, routines, overrides, 'trPlan2')
  const rawDmtF1 = resolveDmtRoutine(athlete, routines, overrides, 'F1')
  const rawDmtF2 = resolveDmtRoutine(athlete, routines, overrides, 'F2')

  const showTrSection = competesInApparatus(athlete?.tr1_raw, athlete?.tr2_raw)
  const showDmtSection = competesInApparatus(athlete?.dmt1_raw, athlete?.dmt2_raw)
  const recordsDmt =
    showDmtSection &&
    hasDmtRecords(athlete, {
      dmtF1: rawDmtF1,
      dmtF2: rawDmtF2,
      profileRow,
      overrides,
    })

  const trF1 = withTrDifficulty(rawTrF1, jumpCatalog, athlete?.sex)
  const trF2 = withTrDifficulty(rawTrF2, jumpCatalog, athlete?.sex)
  const trPlan2 = withTrDifficulty(rawTrPlan2, jumpCatalog, athlete?.sex)
  const category = athlete?.autoCategory ?? athlete?.index_category
  const dmtF1 = recordsDmt ? withDmtDifficulties(rawDmtF1, jumpCatalog, category) : blankDmtRoutine('F1')
  const dmtF2 = recordsDmt ? withDmtDifficulties(rawDmtF2, jumpCatalog, category) : blankDmtRoutine('F2')

  const dmtExtraRecords =
    Array.isArray(profileRow?.dmt_extra_series) && profileRow.dmt_extra_series.length
      ? profileRow.dmt_extra_series
      : legacyDmtExtraRecords(profileRow)

  const trProgress =
    Array.isArray(profileRow?.tr_progress) && profileRow.tr_progress.length
      ? profileRow.tr_progress
      : DEFAULT_TR_PROGRESS.map((item) => ({ ...item }))
  const dmtProgress =
    Array.isArray(profileRow?.dmt_progress) && profileRow.dmt_progress.length
      ? profileRow.dmt_progress.map((item, index) =>
          index === 0
            ? { ...item, element: `Entrada (${dmtF1.mount || 'Mount'})` }
            : index === 1
              ? { ...item, element: `Saída (${dmtF1.dismount || 'Dismount'})` }
              : item,
        )
      : [
          { element: `Entrada (${dmtF1.mount || 'Mount'})`, status: 'Consolidado', notes: '' },
          { element: `Saída (${dmtF1.dismount || 'Dismount'})`, status: 'Em evolução', notes: '' },
        ]

  return {
    photo: athlete.photo_path || '',
    sex: athlete?.sex || '',
    category,
    links: Array.isArray(profileRow?.links) ? profileRow.links : [],
    elite: {
      TR: getEliteClass(athlete, 'TR'),
      DMT: getEliteClass(athlete, 'DMT'),
    },
    showTrSection,
    showDmtSection,
    hasDmtRecords: recordsDmt,
    trF1: {
      presetId: overrideFor('trF1')?.preset_code || trF1.code || '',
      isCleared: overrideFor('trF1')?.custom_data?.cleared === true,
      ...trF1,
      elements: Array.isArray(trF1.elements) ? trF1.elements : emptyElements(),
    },
    trF2: {
      presetId: overrideFor('trF2')?.preset_code || trF2.code || '',
      isCleared: overrideFor('trF2')?.custom_data?.cleared === true,
      ...trF2,
      elements: Array.isArray(trF2.elements) ? trF2.elements : emptyElements(),
    },
    trPlan2: {
      presetId: overrideFor('trPlan2')?.preset_code || trPlan2.code || '',
      isCleared: overrideFor('trPlan2')?.custom_data?.cleared === true,
      ...trPlan2,
      elements: Array.isArray(trPlan2.elements) ? trPlan2.elements : emptyElements(),
    },
    trExtraSeries: showTrSection && Array.isArray(profileRow?.tr_extra_series)
      ? profileRow.tr_extra_series.map((record, index) =>
          resolveTrExtraSeries(record, index, routines, jumpCatalog, athlete?.sex),
        )
      : [],
    dmtMeta: recordsDmt ? getDmtMeta(routines, athlete, overrides, profileRow) : '',
    dmtTarget: String(profileRow?.dmt_target_score ?? '').trim(),
    dmtF1: {
      presetId: overrideFor('dmtF1')?.preset_code || dmtF1.code || '',
      isCleared: overrideFor('dmtF1')?.custom_data?.cleared === true,
      ...dmtF1,
    },
    dmtF2: {
      presetId: overrideFor('dmtF2')?.preset_code || dmtF2.code || '',
      isCleared: overrideFor('dmtF2')?.custom_data?.cleared === true,
      ...dmtF2,
    },
    dmtExtraSeries: recordsDmt
      ? dmtExtraRecords.map((record, index) =>
          resolveDmtExtraSeries(record, index, routines, jumpCatalog, category),
        )
      : [],
    dmtExtraPasses: recordsDmt ? cleanDmtExtras(profileRow?.dmt_extra_passes) : [],
    trProgress,
    dmtProgress,
    observations: profileRow?.observations || '',
    trPresets: getTrPresets(routines, athlete),
    dmtPresets: {
      F1: getDmtPresets(routines, athlete, 'F1'),
      F2: getDmtPresets(routines, athlete, 'F2'),
    },
  }
}
