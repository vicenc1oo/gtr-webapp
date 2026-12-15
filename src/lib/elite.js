import eliteData from '../data/elite.json'
import { cleanName, parseDivision, slugify } from './rules'

const buildIndex = (apparatus) => {
  const index = new Map()
  for (const [cohort, bySex] of Object.entries(eliteData[apparatus] || {})) {
    for (const names of Object.values(bySex || {})) {
      for (const name of names || []) {
        index.set(slugify(cleanName(name)), { cohort })
      }
    }
  }
  return index
}

const INDEX = {
  TR: buildIndex('TR'),
  DMT: buildIndex('DMT'),
}

function getEliteEntry(athlete, apparatus) {
  const key = slugify(cleanName(athlete?.name))
  if (!key) return null
  return INDEX[apparatus]?.get(key) || null
}

export function getEliteClass(athlete, apparatus) {
  return getEliteEntry(athlete, apparatus)?.cohort || null
}

export function getEliteDivisionCode(athlete, apparatus) {
  const cohort = getEliteClass(athlete, apparatus)
  if (cohort === 'Elite Junior') return 'EJ'
  if (cohort === 'Elite Senior') return 'E'
  return ''
}

// Segurança extra: códigos antigos "E" passam a EJ/E também em memória,
// mesmo antes da migration 004 ter sido aplicada.
export function normalizeAthleteDivisions(athlete) {
  if (!athlete) return athlete
  const normalize = (raw, apparatus) => {
    const cohort = getEliteClass(athlete, apparatus)
    if (cohort === 'Elite Junior') return 'EJ'
    if (cohort === 'Elite Senior') return 'E'

    const parsed = parseDivision(raw)
    if (parsed.isProvisional || !parsed.code) return raw || ''
    return parsed.code
  }
  return {
    ...athlete,
    tr1_raw: normalize(athlete.tr1_raw, 'TR'),
    dmt1_raw: normalize(athlete.dmt1_raw, 'DMT'),
  }
}
