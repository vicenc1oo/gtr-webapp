// Personal bests de TOF (TR). Funções puras partilhadas entre a camada de
// dados, a UI e os testes. Os valores são guardados em segundos com até 3
// casas decimais; a UI aceita vírgula ou ponto e mostra vírgula.

import { CATEGORIES, slugify } from './rules'

export const PB_APPARATUS = 'TR'

export const PB_APPARATUS_OPTIONS = [
  { value: 'TR', label: 'TR' },
  { value: 'DMT', label: 'DMT' },
]

// Colunas iniciais da tabela. A configuração real vive na tabela
// `personal_best_columns` e é gerida pelos admins.
export const DEFAULT_PB_COLUMNS = [
  { key: 'name', kind: 'athlete', label: 'Ginasta', field: 'name', apparatus: null, unit: null, decimals: 3, sort_order: 10, visible: true },
  { key: 'category', kind: 'athlete', label: 'Escalão', field: 'category', apparatus: null, unit: null, decimals: 3, sort_order: 20, visible: true },
  { key: 'sex', kind: 'athlete', label: 'Género', field: 'sex', apparatus: null, unit: null, decimals: 3, sort_order: 30, visible: true },
  { key: 'tof_real', kind: 'pb', label: 'TOF real', field: null, apparatus: 'TR', unit: 's', decimals: 3, sort_order: 40, visible: true },
  { key: 'tof_crono', kind: 'pb', label: 'Cronómetro', field: null, apparatus: 'TR', unit: 's', decimals: 3, sort_order: 50, visible: true },
]

export const PB_ATHLETE_FIELDS = [
  { value: 'name', label: 'Nome do ginasta' },
  { value: 'category', label: 'Escalão' },
  { value: 'sex', label: 'Género' },
  { value: 'updated_at', label: 'Data de atualização' },
]

const clampDecimals = (value) => {
  const number = Number(value)
  if (!Number.isInteger(number)) return 3
  return Math.min(3, Math.max(0, number))
}

const valuePattern = (decimals) =>
  decimals > 0
    ? new RegExp(`^\\d+(?:[.,]\\d{1,${decimals}})?$`)
    : /^\d+$/

const MAX_PB_VALUE = 9999.999

// Devolve o número (segundos) ou null se o texto estiver vazio/inválido.
export function parsePbValue(raw, decimals = 3) {
  const maxDecimals = clampDecimals(decimals)
  const text = String(raw ?? '').trim()
  if (!text || !valuePattern(maxDecimals).test(text)) return null
  const number = Number(text.replace(',', '.'))
  if (!Number.isFinite(number) || number <= 0 || number > MAX_PB_VALUE) return null
  const factor = 10 ** maxDecimals
  return Math.round(number * factor) / factor
}

export function validatePbValue(raw, decimals = 3) {
  const maxDecimals = clampDecimals(decimals)
  const text = String(raw ?? '').trim()
  if (!text) return 'Introduz um valor.'
  if (!valuePattern(maxDecimals).test(text)) {
    return maxDecimals > 0
      ? `Usa um número com até ${maxDecimals} ${maxDecimals === 1 ? 'casa decimal' : 'casas decimais'} (ex.: ${formatPbValue(18.425, maxDecimals)}).`
      : 'Usa um número inteiro.'
  }
  const number = Number(text.replace(',', '.'))
  if (!Number.isFinite(number) || number <= 0) return 'O valor tem de ser maior do que zero.'
  if (number > MAX_PB_VALUE) return 'O valor é demasiado alto.'
  return ''
}

// Formata para leitura/edição: 18.4 -> "18,4", 18.425 -> "18,425".
export function formatPbValue(value, decimals = 3) {
  if (value === null || value === undefined || value === '') return ''
  const number = typeof value === 'number' ? value : Number(String(value).replace(',', '.'))
  if (!Number.isFinite(number)) return ''
  const maxDecimals = clampDecimals(decimals)
  const fixed = number.toFixed(maxDecimals).replace(/0+$/, '').replace(/\.$/, '')
  return fixed.replace('.', ',')
}

// Aceita ISO (YYYY-MM-DD) e devolve DD/MM/AAAA.
export function formatPbDate(iso) {
  if (!iso) return '—'
  const text = String(iso).slice(0, 10)
  const [year, month, day] = text.split('-')
  if (!year || !month || !day) return String(iso)
  return `${day}/${month}/${year}`
}

export function formatPbUpdatedAt(value) {
  if (!value) return '—'
  const date = new Date(value)
  if (Number.isNaN(date.getTime())) return '—'
  return new Intl.DateTimeFormat('pt-PT', {
    dateStyle: 'short',
    timeStyle: 'short',
  }).format(date)
}

// Data local de hoje em ISO (YYYY-MM-DD), usada para pré-preencher a data
// da marca ao registar um PB novo.
export function todayIsoDate(now = new Date()) {
  const date = now instanceof Date ? now : new Date(now)
  if (Number.isNaN(date.getTime())) return ''
  const pad = (value) => String(value).padStart(2, '0')
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`
}

export function normalizePersonalBestHistoryRow(row) {
  if (!row) return null
  const parseValue = (raw) => {
    if (raw === null || raw === undefined || raw === '') return null
    const number = typeof raw === 'number' ? raw : Number(String(raw).replace(',', '.'))
    return Number.isFinite(number) ? number : null
  }
  return {
    ...row,
    apparatus: row.apparatus || PB_APPARATUS,
    previous_value: parseValue(row.previous_value),
    value: parseValue(row.value),
    achieved_on: row.achieved_on || null,
  }
}

// Histórico de um PB concreto, do mais recente para o mais antigo.
export function getPersonalBestHistory(rows, athleteId, metric, apparatus = PB_APPARATUS) {
  return (rows || [])
    .filter(
      (row) =>
        row.athlete_id === athleteId &&
        (row.apparatus || PB_APPARATUS) === apparatus &&
        row.metric === metric,
    )
    .map(normalizePersonalBestHistoryRow)
    .sort((a, b) => String(b.changed_at || '').localeCompare(String(a.changed_at || '')))
}

export function normalizePersonalBestRow(row) {
  if (!row) return null
  const rawValue = row.value
  const value = typeof rawValue === 'number'
    ? rawValue
    : Number(String(rawValue ?? '').replace(',', '.'))
  return {
    ...row,
    apparatus: row.apparatus || PB_APPARATUS,
    value: Number.isFinite(value) ? value : null,
    achieved_on: row.achieved_on || null,
  }
}

export function normalizePbColumn(row) {
  if (!row) return null
  const kind = row.kind === 'pb' ? 'pb' : 'athlete'
  return {
    ...row,
    key: String(row.key || ''),
    kind,
    label: String(row.label || row.key || ''),
    field: kind === 'athlete' ? row.field || null : null,
    apparatus: kind === 'pb' ? row.apparatus || PB_APPARATUS : null,
    unit: row.unit ? String(row.unit) : null,
    decimals: clampDecimals(row.decimals),
    sort_order: Number(row.sort_order) || 0,
    visible: row.visible !== false,
  }
}

export function sortPbColumns(columns) {
  return [...(columns || [])]
    .map(normalizePbColumn)
    .filter(Boolean)
    .sort(
      (a, b) =>
        a.sort_order - b.sort_order ||
        a.key.localeCompare(b.key, 'pt', { sensitivity: 'base' }),
    )
}

export function visiblePbColumns(columns) {
  const list = columns && columns.length ? columns : DEFAULT_PB_COLUMNS
  return sortPbColumns(list).filter((column) => column.visible)
}

export function pbColumnLabel(column) {
  if (!column) return ''
  return column.label
}

// Gera uma chave única para uma nova coluna de PB a partir do rótulo.
export function makePbColumnKey(label, existingKeys = []) {
  const taken = new Set([...existingKeys, ...DEFAULT_PB_COLUMNS.map((column) => column.key)])
  const base = slugify(label).replace(/-/g, '_') || 'pb'
  let key = base
  let suffix = 2
  while (taken.has(key)) {
    key = `${base}_${suffix}`
    suffix += 1
  }
  return key
}

export function getPersonalBest(rows, athleteId, metric, apparatus = PB_APPARATUS) {
  if (!Array.isArray(rows)) return null
  const found = rows.find(
    (row) =>
      row.athlete_id === athleteId &&
      (row.apparatus || PB_APPARATUS) === apparatus &&
      row.metric === metric,
  )
  return found ? normalizePersonalBestRow(found) : null
}

export function getAthletePersonalBests(rows, athleteId, apparatus = PB_APPARATUS) {
  return Object.fromEntries(
    DEFAULT_PB_COLUMNS.filter((column) => column.kind === 'pb').map(({ key }) => [
      key,
      getPersonalBest(rows, athleteId, key, apparatus),
    ]),
  )
}

export function getAthletePersonalBestsForColumns(rows, athleteId, pbColumns = []) {
  return Object.fromEntries(
    (pbColumns || []).map((column) => [
      column.key,
      getPersonalBest(rows, athleteId, column.key, column.apparatus),
    ]),
  )
}

// Data/hora da atualização mais recente dos PBs do ginasta.
export function latestPersonalBestUpdate(rows, athleteId, apparatus = PB_APPARATUS) {
  const timestamps = (rows || [])
    .filter(
      (row) =>
        row.athlete_id === athleteId &&
        (row.apparatus || PB_APPARATUS) === apparatus &&
        row.updated_at,
    )
    .map((row) => row.updated_at)
    .sort()
  return timestamps.at(-1) || null
}

export function latestAnyPersonalBestUpdate(rows, athleteId) {
  const timestamps = (rows || [])
    .filter((row) => row.athlete_id === athleteId && row.updated_at)
    .map((row) => row.updated_at)
    .sort()
  return timestamps.at(-1) || null
}

export function shouldWarnLowerPb(current, nextValue) {
  return Boolean(
    current &&
      Number.isFinite(current.value) &&
      Number.isFinite(nextValue) &&
      nextValue < current.value,
  )
}

export function filterPersonalBestAthletes(athletes, { search = '', category = '', sex = '' } = {}) {
  const term = search.trim().toLowerCase()
  return (athletes || []).filter((athlete) => {
    if (category && athlete.autoCategory !== category) return false
    if (sex && athlete.sex !== sex) return false
    if (!term) return true
    return [athlete.name, athlete.autoCategory, athlete.birth_raw]
      .join(' ')
      .toLowerCase()
      .includes(term)
  })
}

// Ordena por escalão (ordem oficial), género e nome.
export function sortPersonalBestAthletes(athletes) {
  return [...(athletes || [])].sort((a, b) => {
    const catA = CATEGORIES.indexOf(a.autoCategory)
    const catB = CATEGORIES.indexOf(b.autoCategory)
    const normalizedA = catA === -1 ? CATEGORIES.length : catA
    const normalizedB = catB === -1 ? CATEGORIES.length : catB
    if (normalizedA !== normalizedB) return normalizedA - normalizedB
    if (a.sex !== b.sex) return String(a.sex).localeCompare(String(b.sex))
    return String(a.name).localeCompare(String(b.name), 'pt', { sensitivity: 'base' })
  })
}
