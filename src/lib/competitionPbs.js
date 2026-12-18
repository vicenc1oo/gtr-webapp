// Personal bests de competição (TR e DMT). Funções puras partilhadas entre a
// camada de dados, a UI e os testes.
//
// TR: total = tof + dd + exe + hd - pen (a execução é introduzida já duplicada).
// DMT: total = dd + exe - pen.
// A penalização é um valor único por série, em décimos (passo 0,1).

import { formatPbValue } from './personalBests'
import { resolveAthleteProfile } from './profile'

export const COMPETITION_APPARATUS = ['TR', 'DMT']
export const COMPETITION_DEFAULT_SLOTS = ['F1', 'F2']
export const COMPETITION_SLOT_PATTERN = /^F[1-9][0-9]*$/

export const COMPETITION_FIELDS = {
  TR: ['dd', 'exe', 'tof', 'hd', 'pen'],
  DMT: ['dd', 'exe', 'pen'],
}

export const COMPETITION_TOTAL_REQUIRES = {
  TR: ['dd', 'exe', 'tof', 'hd'],
  DMT: ['dd', 'exe'],
}

export const COMPETITION_FIELD_LABELS = {
  dd: 'Dificuldade (DD)',
  exe: 'Execução',
  tof: 'TOF',
  hd: 'HD',
  pen: 'Penalização',
  total: 'Total',
}

const round = (value, decimals) => {
  const factor = 10 ** decimals
  return Math.round(value * factor) / factor
}

const patternFor = (decimals) =>
  decimals > 0
    ? new RegExp(`^\\d+(?:[.,]\\d{1,${decimals}})?$`)
    : /^\d+$/

// Converte texto (vírgula ou ponto) num número com o máximo de casas pedido.
// Devolve null para vazio ou inválido.
export function parseCompetitionNumber(raw, decimals = 3) {
  if (typeof raw === 'number') return Number.isFinite(raw) ? round(raw, decimals) : null
  const text = String(raw ?? '').trim()
  if (!text || !patternFor(decimals).test(text)) return null
  const number = Number(text.replace(',', '.'))
  if (!Number.isFinite(number)) return null
  return round(number, decimals)
}

const toNumber = (value, decimals) =>
  typeof value === 'number' ? round(value, decimals) : parseCompetitionNumber(value, decimals)

export function formatCompetitionNumber(value, decimals = 3) {
  return formatPbValue(value, decimals)
}

export function validateCompetitionField(field, raw, decimals = 3) {
  const text = String(raw ?? '').trim()
  if (!text) return ''
  if (!patternFor(decimals).test(text)) {
    return decimals === 1
      ? 'Usa um número com até 1 casa decimal (passo 0,1).'
      : `Usa um número com até ${decimals} casas decimais.`
  }
  const value = parseCompetitionNumber(text, decimals)
  if (value === null) return 'Valor inválido.'
  if (value < 0) return 'O valor não pode ser negativo.'
  if (field === 'tof' && value <= 0) return 'O TOF tem de ser maior do que zero.'
  if (field === 'hd' && value > 10) return 'O HD tem de estar entre 0 e 10.'
  return ''
}

// Total automático do aparelho. Devolve null quando falta algum parâmetro
// obrigatório (nesse caso o total tem de ser introduzido manualmente).
export function computeCompetitionTotal(apparatus, { dd, exe, tof, hd, pen } = {}) {
  const penValue = toNumber(pen, 1) ?? 0
  if (apparatus === 'TR') {
    const ddValue = toNumber(dd, 3)
    const exeValue = toNumber(exe, 3)
    const tofValue = toNumber(tof, 3)
    const hdValue = toNumber(hd, 1)
    if ([ddValue, exeValue, tofValue, hdValue].some((value) => value === null)) return null
    return round(tofValue + ddValue + exeValue + hdValue - penValue, 3)
  }
  const ddValue = toNumber(dd, 3)
  const exeValue = toNumber(exe, 3)
  if ([ddValue, exeValue].some((value) => value === null)) return null
  return round(ddValue + exeValue - penValue, 3)
}

export function competitionSlotNumber(slotKey) {
  const match = COMPETITION_SLOT_PATTERN.exec(String(slotKey || ''))
  return match ? Number(slotKey.slice(1)) : 0
}

// Próximo slot livre (F3, F4…) a partir dos slots existentes e dos que estão
// a ser adicionados localmente.
export function nextCompetitionSlot(keys = []) {
  const max = (keys || []).reduce(
    (highest, key) => Math.max(highest, competitionSlotNumber(key)),
    0,
  )
  return `F${Math.max(2, max) + 1}`
}

export function normalizeSeriesVersion(row) {
  if (!row) return null
  return {
    ...row,
    apparatus: row.apparatus === 'DMT' ? 'DMT' : 'TR',
    slot_key: String(row.slot_key || ''),
    content: row.content && typeof row.content === 'object' ? row.content : {},
    content_hash: String(row.content_hash || ''),
  }
}

const maybeNumber = (value) => {
  if (value === null || value === undefined || value === '') return null
  const number = typeof value === 'number' ? value : Number(String(value).replace(',', '.'))
  return Number.isFinite(number) ? number : null
}

export function normalizeCompetitionPb(row) {
  if (!row) return null
  return {
    ...row,
    apparatus: row.apparatus === 'DMT' ? 'DMT' : 'TR',
    slot_key: String(row.slot_key || 'F1'),
    position: Number.isFinite(Number(row.position)) ? Number(row.position) : 1,
    series_version_id: row.series_version_id || null,
    name: String(row.name || ''),
    legend: String(row.legend || ''),
    dd: maybeNumber(row.dd),
    exe: maybeNumber(row.exe),
    tof: maybeNumber(row.tof),
    hd: maybeNumber(row.hd),
    pen: maybeNumber(row.pen) ?? 0,
    total: maybeNumber(row.total),
    total_manual: row.total_manual === true,
  }
}

export function getCompetitionPb(rows, athleteId, apparatus, slotKey) {
  const found = (rows || []).find(
    (row) =>
      row.athlete_id === athleteId &&
      row.apparatus === apparatus &&
      row.slot_key === slotKey,
  )
  return found ? normalizeCompetitionPb(found) : null
}

export function getAthleteCompetitionPbs(rows, athleteId, apparatus) {
  return (rows || [])
    .filter((row) => row.athlete_id === athleteId && row.apparatus === apparatus)
    .map(normalizeCompetitionPb)
    .sort(
      (a, b) =>
        a.position - b.position ||
        competitionSlotNumber(a.slot_key) - competitionSlotNumber(b.slot_key),
    )
}

export function getSeriesVersionById(rows, versionId) {
  if (!versionId) return null
  const found = (rows || []).find((row) => row.id === versionId)
  return found ? normalizeSeriesVersion(found) : null
}

export function normalizeCompetitionPbHistoryRow(row) {
  if (!row) return null
  return {
    ...row,
    apparatus: row.apparatus === 'DMT' ? 'DMT' : 'TR',
    slot_key: String(row.slot_key || ''),
    previous_data:
      row.previous_data && typeof row.previous_data === 'object' ? row.previous_data : null,
    new_data: row.new_data && typeof row.new_data === 'object' ? row.new_data : null,
  }
}

export function getCompetitionPbHistory(rows, athleteId, apparatus, slotKey) {
  return (rows || [])
    .filter(
      (row) =>
        row.athlete_id === athleteId &&
        (row.apparatus || 'TR') === apparatus &&
        row.slot_key === slotKey,
    )
    .map(normalizeCompetitionPbHistoryRow)
    .sort((a, b) => String(b.changed_at || '').localeCompare(String(a.changed_at || '')))
}

const historyFields = (apparatus) =>
  apparatus === 'TR'
    ? [
        { key: 'name', label: 'Nome' },
        { key: 'legend', label: 'Legenda' },
        { key: 'series', label: 'Série' },
        { key: 'dd', label: 'DD', decimals: 3 },
        { key: 'exe', label: 'Execução', decimals: 3 },
        { key: 'tof', label: 'TOF', decimals: 3 },
        { key: 'hd', label: 'HD', decimals: 1 },
        { key: 'pen', label: 'Penalização', decimals: 1 },
        { key: 'total', label: 'Total', decimals: 3 },
      ]
    : [
        { key: 'name', label: 'Nome' },
        { key: 'legend', label: 'Legenda' },
        { key: 'series', label: 'Série' },
        { key: 'dd', label: 'DD', decimals: 3 },
        { key: 'exe', label: 'Execução', decimals: 3 },
        { key: 'pen', label: 'Penalização', decimals: 1 },
        { key: 'total', label: 'Total', decimals: 3 },
      ]

function snapshotDisplayValue(data, field) {
  if (!data) return ''
  if (field.key === 'name' || field.key === 'legend') {
    return String(data[field.key] || '').trim()
  }
  if (field.key === 'series') {
    if (!data.series_version_id && !data.series_slot_key && !data.series_label) return ''
    return [data.series_slot_key, data.series_label].filter(Boolean).join(' · ')
  }
  const raw = data[field.key]
  if (raw === null || raw === undefined || raw === '') return ''
  const number =
    typeof raw === 'number' ? raw : Number(String(raw).replace(',', '.'))
  if (!Number.isFinite(number)) return String(raw)
  const formatted = formatCompetitionNumber(number, field.decimals ?? 3)
  if (field.key === 'total' && data.total_manual === true) return `${formatted} (manual)`
  return formatted
}

// Linhas de resumo de uma fotografia (usada em registos e remoções).
export function competitionHistorySnapshotRows(apparatus, data) {
  return historyFields(apparatus).map((field) => ({
    key: field.key,
    label: field.label,
    value: snapshotDisplayValue(data, field) || '—',
  }))
}

// Campos que mudaram entre duas fotografias, com valor anterior e novo.
export function competitionHistoryChanges(apparatus, previous, next) {
  const changes = []
  for (const field of historyFields(apparatus)) {
    const before = snapshotDisplayValue(previous, field)
    const after = snapshotDisplayValue(next, field)
    if (before !== after) {
      changes.push({
        key: field.key,
        label: field.label,
        previous: before || '—',
        next: after || '—',
      })
    }
  }
  return changes
}

// JSON estável (chaves ordenadas) para comparar o conteúdo de uma versão
// guardada com a série atual do perfil.
export function stableJson(value) {
  if (Array.isArray(value)) return `[${value.map(stableJson).join(',')}]`
  if (value && typeof value === 'object') {
    const keys = Object.keys(value).sort()
    return `{${keys
      .filter((key) => value[key] !== undefined)
      .map((key) => `${JSON.stringify(key)}:${stableJson(value[key])}`)
      .join(',')}}`
  }
  return JSON.stringify(value ?? null)
}

export function seriesContentMatches(version, content) {
  if (!version || !content) return false
  return stableJson(version.content) === stableJson(content)
}

const cleanElements = (elements, keys) =>
  (Array.isArray(elements) ? elements : [])
    .map((element) => {
      const clean = {}
      for (const key of keys) {
        clean[key] = String(element?.[key] ?? '').trim()
      }
      return clean
    })
    .filter((element) => keys.some((key) => element[key]))

// Fotografia resolvida de uma série do perfil, guardada numa versão imutável.
export function seriesSnapshot(apparatus, series) {
  if (!series || series.isCleared) return null
  if (apparatus === 'DMT') {
    const elements = cleanElements(series.elements, ['key', 'name', 'code', 'dd'])
    return {
      label: String(series.label || ''),
      meta: String(series.meta || ''),
      dd: String(series.dd ?? ''),
      exec: String(series.exec || ''),
      total: String(series.total || ''),
      elements,
    }
  }
  const elements = cleanElements(series.elements, ['name', 'code', 'dd', 'direction'])
  return {
    label: String(series.label || ''),
    dd: String(series.dd ?? ''),
    execTarget: String(series.execTarget || ''),
    note: String(series.note || ''),
    elements,
  }
}

export function isSeriesEmpty(apparatus, series) {
  const content = seriesSnapshot(apparatus, series)
  if (!content) return true
  return (
    !content.label &&
    !content.meta &&
    !content.exec &&
    !content.total &&
    !content.execTarget &&
    !content.note &&
    content.elements.length === 0
  )
}

// Séries do perfil disponíveis para ligar a um PB: F1, F2 (e 2.º Plano em TR)
// e séries extra. Cada opção identifica o slot do perfil.
export function profileSeriesOptions(apparatus, profile) {
  if (!profile) return []
  const fixed =
    apparatus === 'DMT'
      ? [
          { key: 'dmtF1', label: 'F1', series: profile.dmtF1 },
          { key: 'dmtF2', label: 'F2', series: profile.dmtF2 },
        ]
      : [
          { key: 'trF1', label: 'F1', series: profile.trF1 },
          { key: 'trF2', label: 'F2', series: profile.trF2 },
          { key: 'trPlan2', label: '2.º Plano', series: profile.trPlan2 },
        ]
  const extras = apparatus === 'DMT' ? profile.dmtExtraSeries : profile.trExtraSeries
  const extraOptions = (Array.isArray(extras) ? extras : []).map((series, index) => {
    const match = /Extra(\d+)$/.exec(String(series?.key || ''))
    const number = match ? Number(match[1]) : index + 1
    return {
      key: series?.key || `${apparatus === 'DMT' ? 'dmt' : 'tr'}Extra${number}`,
      label: `Série extra ${number}`,
      series,
    }
  })
  return [...fixed, ...extraOptions]
    .filter((option) => !isSeriesEmpty(apparatus, option.series))
    .map((option) => {
      const content = seriesSnapshot(apparatus, option.series)
      const name = option.series?.label || option.label
      return {
        key: option.key,
        label: `${option.label} · ${name}`,
        shortLabel: option.label,
        name,
        series: option.series,
        content,
      }
    })
}

// Resolve as séries atuais de um ginasta (perfil, overrides, presets,
// catálogo) e devolve as opções prontas para o seletor do PB.
export function resolveCompetitionSeriesOptions(
  athlete,
  profileRow,
  { routines = [], overrides = [], jumpCatalog = [] } = {},
) {
  if (!athlete) return { TR: [], DMT: [] }
  const resolved = resolveAthleteProfile(athlete, {
    routines,
    overrides,
    profileRow,
    jumpCatalog,
  })
  return {
    TR: profileSeriesOptions('TR', resolved),
    DMT: profileSeriesOptions('DMT', resolved),
  }
}
