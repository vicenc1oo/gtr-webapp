import { currentSeasonStartYear } from './seasons'

// Escalões etários e idade. O escalão é sempre derivado do ano de nascimento;
// o antigo campo `age_at_season` nunca entra no cálculo.

export const CATEGORIES = ['Infantis', 'Iniciados', 'Juvenis', 'Juniores', 'Seniores']

// Diferença entre o ano de referência da época e o ano de nascimento.
// Limites: 2017+ Infantis, 2015-16 Iniciados, 2013-14 Juvenis,
// 2011-12 Juniores, 2010 ou antes Seniores (época 2026/27).
const categoryFromYearDifference = (difference) => {
  if (difference <= 9) return 'Infantis'
  if (difference <= 11) return 'Iniciados'
  if (difference <= 13) return 'Juvenis'
  if (difference <= 15) return 'Juniores'
  return 'Seniores'
}

export const ageToCategory = (age) => {
  const n = Number.parseInt(String(age ?? '').replace(/[^\d]/g, ''), 10)
  if (Number.isNaN(n) || n <= 0) return null
  return categoryFromYearDifference(n)
}

export function birthYearToCategory(birthYear, referenceYear = currentSeasonStartYear()) {
  const year = Number.parseInt(String(birthYear ?? '').replace(/[^\d]/g, ''), 10)
  if (Number.isNaN(year) || year < 1900 || year > 2100) return null
  return categoryFromYearDifference(referenceYear - year)
}

// Idade à data de hoje, a partir da data de nascimento (ISO ou DD/MM/AAAA).
export function calculateAge({ birthDate, birthRaw, today = new Date() } = {}) {
  let year
  let month
  let day

  const iso = String(birthDate || '').match(/^(\d{4})-(\d{2})-(\d{2})/)
  if (iso) {
    year = Number(iso[1])
    month = Number(iso[2])
    day = Number(iso[3])
  } else {
    const br = String(birthRaw || '').match(/^(\d{1,2})\/(\d{1,2})\/(\d{4})$/)
    if (!br) return null
    day = Number(br[1])
    month = Number(br[2])
    year = Number(br[3])
  }

  if (!year || !month || !day || month > 12 || day > 31) return null

  const reference = today instanceof Date ? today : new Date(today)
  if (Number.isNaN(reference.getTime())) return null

  const currentMonth = reference.getMonth() + 1
  let age = reference.getFullYear() - year
  if (currentMonth < month || (currentMonth === month && reference.getDate() < day)) age -= 1

  return age >= 0 && age <= 120 ? age : null
}

export function calculateAutoCategory({ birth, name, fallback, referenceYear = currentSeasonStartYear() } = {}) {
  const yearMatch =
    String(birth || '').match(/(19\d{2}|20\d{2})/) ||
    String(name || '').match(/(19\d{2}|20\d{2})/)

  if (yearMatch) {
    const category = birthYearToCategory(Number(yearMatch[1]), referenceYear)
    if (category) return category
  }

  return fallback || 'Infantis'
}
