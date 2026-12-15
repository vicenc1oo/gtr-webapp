// View-model da tabela de atletas do Mapa Geral: colunas, pesquisa,
// agrupamento por escalão/género, ordenação e contadores do topo.

import { CATEGORIES, divisionBucket, parseDivision, resolveDmtRoutine, resolveTrRoutine } from './rules'

export const COLUMNS = [
  { key: 'name', label: 'Ginasta' },
  { key: 'birth_raw', label: 'Nasc.' },
  { key: 'age', label: 'Idade' },
  { key: 'autoCategory', label: 'Escalão' },
  { key: 'trs', label: 'TRS' },
  { key: 'trDivision', label: 'Div. TR' },
  { key: 'trTeam', label: 'Equipa TR' },
  { key: 'dmtDivision', label: 'Div. DMT' },
  { key: 'dmtTeam', label: 'Equipa DMT' },
]

export const SEX_GROUPS = [
  { value: 'M', label: 'Masculinos' },
  { value: 'F', label: 'Femininos' },
]

export function buildAthleteView(athlete, routines, overrides) {
  const tr = resolveTrRoutine(athlete, routines, overrides, 'trF1')
  const dmt = resolveDmtRoutine(athlete, routines, overrides, 'F1')
  return {
    trDivision: parseDivision(athlete.tr1_raw).shortBadge,
    dmtDivision: parseDivision(athlete.dmt1_raw).shortBadge,
    trTeam: String(athlete.tr_team_number ?? '').trim(),
    dmtTeam: String(athlete.dmt_team_number ?? '').trim(),
    trLabel: tr.label,
    dmtLabel: dmt.label,
  }
}

// Quem tem "O" (ou "0") no campo TRS tem par de sincronizado fora do clube.
export const isExternalSync = (value) => ['O', '0'].includes(String(value ?? '').trim().toUpperCase())

// Nome curto "Primeiro Apelido." para colunas compactas. Ignora tokens de um
// só carácter (iniciais, marcadores) ao escolher primeiro nome e apelido.
export function shortName(name) {
  const raw = String(name ?? '').trim()
  const parts = raw.split(/\s+/).filter((part) => part.length > 1 && part !== '*')
  if (!parts.length) return raw
  if (parts.length === 1) return parts[0]
  return `${parts[0]} ${parts[parts.length - 1][0].toUpperCase()}.`
}

// Par de sincronizado (TRS): 2 ginastas com o mesmo número no campo `trs`
// e as MESMAS características — género e escalão (a divisão não importa).
// Números iguais sem escalão e género iguais são pares diferentes. Quem não
// tem par, ou tem par fora do clube ("O"/"0"), não entra no mapa.
const syncGroupKey = (athlete) => [
  athlete.sex,
  athlete.autoCategory ?? athlete.index_category,
  String(athlete.trs ?? '').trim(),
].join('|')

export function buildSyncPartnerMap(athletes, format = (item) => shortName(item.name)) {
  const groups = new Map()
  for (const athlete of athletes) {
    const key = String(athlete.trs ?? '').trim()
    if (!key || isExternalSync(key)) continue
    const groupKey = syncGroupKey(athlete)
    if (!groups.has(groupKey)) groups.set(groupKey, [])
    groups.get(groupKey).push(athlete)
  }

  const partners = new Map()
  for (const athlete of athletes) {
    const key = String(athlete.trs ?? '').trim()
    if (!key || isExternalSync(key)) continue
    const members = groups.get(syncGroupKey(athlete)) || []
    partners.set(
      athlete.id,
      members.filter((item) => item.id !== athlete.id).map(format),
    )
  }
  return partners
}

// Próximo número de par de sincronizado livre dentro de um género.
export function nextSyncPairNumber(athletes, sex) {
  const numbers = athletes
    .filter((athlete) => athlete.sex === sex)
    .map((athlete) => Number(String(athlete.trs ?? '').trim()))
    .filter((value) => Number.isInteger(value) && value > 0)
  return numbers.length ? Math.max(...numbers) + 1 : 1
}

function sortValue(athlete, key) {
  if (key === 'trDivision' || key === 'dmtDivision' || key === 'trTeam' || key === 'dmtTeam') {
    return athlete.view[key]
  }
  return athlete[key]
}

function parseBirth(raw) {
  const match = String(raw ?? '').match(/^(\d{1,2})\/(\d{1,2})\/(\d{4})$/)
  if (!match) return 0
  return Number(match[3]) * 10000 + Number(match[2]) * 100 + Number(match[1])
}

function compareValues(a, b, key) {
  if (key === 'age') return Number(a) - Number(b)
  if (key === 'birth_raw') {
    const parsedA = parseBirth(a)
    const parsedB = parseBirth(b)
    if (parsedA !== parsedB) return parsedA - parsedB
  }
  if (key === 'autoCategory') {
    const indexA = CATEGORIES.indexOf(a)
    const indexB = CATEGORIES.indexOf(b)
    if (indexA !== indexB) return indexA - indexB
  }
  return String(a ?? '').localeCompare(String(b ?? ''), 'pt', { numeric: true, sensitivity: 'base' })
}

const isEmptySortValue = (value) => value === '' || value === null || value === undefined

function sortList(list, sort) {
  return [...list].sort((a, b) => {
    const valueA = sortValue(a, sort.key)
    const valueB = sortValue(b, sort.key)
    if (isEmptySortValue(valueA) !== isEmptySortValue(valueB)) {
      return isEmptySortValue(valueA) ? 1 : -1
    }
    const result = compareValues(valueA, valueB, sort.key)
    if (result) return sort.direction === 'asc' ? result : -result
    return String(a.name).localeCompare(String(b.name), 'pt', { sensitivity: 'base' })
  })
}

export function filterAthletes(enriched, { search, category, sex }) {
  const term = search.trim().toLowerCase()
  return enriched.filter((athlete) => {
    if (category && athlete.autoCategory !== category) return false
    if (sex && athlete.sex !== sex) return false
    if (!term) return true
    return [
      athlete.name,
      athlete.autoCategory,
      athlete.trs,
      athlete.view.trTeam,
      athlete.view.dmtTeam,
      athlete.view.trDivision,
      athlete.view.dmtDivision,
      athlete.view.trLabel,
      athlete.view.dmtLabel,
    ]
      .join(' ')
      .toLowerCase()
      .includes(term)
  })
}

export function groupAthletes(filtered, sort) {
  return CATEGORIES.map((name) => {
    const sexes = SEX_GROUPS.map((group) => ({
      ...group,
      list: sortList(
        filtered.filter((item) => item.autoCategory === name && item.sex === group.value),
        sort,
      ),
    })).filter((group) => group.list.length)

    return {
      name,
      count: sexes.reduce((total, group) => total + group.list.length, 0),
      sexes,
    }
  }).filter((group) => group.sexes.length)
}

export function buildTeamStats(athletes) {
  const counts = athletes.reduce(
    (acc, athlete) => {
      const bucket = divisionBucket(athlete)
      if (bucket) acc[bucket] += 1
      return acc
    },
    { elite: 0, firstDivision: 0, base: 0 },
  )

  return {
    total: athletes.length,
    ...counts,
    categories: new Set(athletes.map((athlete) => athlete.autoCategory)).size,
  }
}
