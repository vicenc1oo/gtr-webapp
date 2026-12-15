// Enriquecimento comum de atletas: idade, escalão automático e divisões.
// Partilhado entre o bootstrap (lib/data.js) e as mutações (DataContext),
// para que um atleta editado tenha exactamente os mesmos campos derivados
// de um atleta carregado da base de dados.

import { normalizeAthleteDivisions } from './elite'
import { calculateAge, calculateAutoCategory } from './rules'

// Aceita o objecto `season` ou apenas a string start_date.
export function getReferenceYear(season) {
  const start = typeof season === 'string' ? season : season?.start_date
  return start ? Number(start.slice(0, 4)) : new Date().getFullYear()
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
