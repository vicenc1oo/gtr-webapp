// Enriquecimento comum de atletas: idade, escalão automático e divisões.
// Partilhado entre o bootstrap (lib/data.js) e as mutações (DataContext),
// para que um atleta editado tenha exactamente os mesmos campos derivados
// de um atleta carregado da base de dados.

import { normalizeAthleteDivisions } from './elite'
import { calculateAge, calculateAutoCategory } from './rules'
import { currentSeasonStartYear } from './seasons'

// Aceita o objecto `season` ou apenas a string start_date.
export function getReferenceYear(season) {
  const start = typeof season === 'string' ? season : season?.start_date
  return start ? Number(start.slice(0, 4)) : currentSeasonStartYear()
}

// Resolve um ginasta pelo UUID interno ou pelo slug legível do URL.
export function resolveAthlete(athletes, key) {
  if (!key) return null
  return (athletes || []).find((athlete) => athlete.id === key || athlete.slug === key) || null
}

// Caminho canónico da ficha: usa o slug quando existe, com fallback ao UUID.
export function athletePath(athlete) {
  const key = athlete?.slug || athlete?.id
  return key ? `/ginasta/${key}` : '/'
}

export function enrichAthlete(athlete, referenceYear) {
  if (!athlete) return athlete
  return normalizeAthleteDivisions({
    ...athlete,
    age: calculateAge({ birthDate: athlete.birth_date, birthRaw: athlete.birth_raw }),
    autoCategory: calculateAutoCategory({
      birth: athlete.birth_raw,
      name: athlete.name,
      fallback: athlete.index_category,
      referenceYear,
    }),
  })
}
