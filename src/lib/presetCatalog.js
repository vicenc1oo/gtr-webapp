// Utilitários partilhados pelos catálogos de séries TR e DMT: pesquisa,
// ordenação, marcação da série automática e atualização da lista de rotinas.

import { CATEGORIES } from './categories'

// Escalões fora da lista ficam no fim em vez de aparecerem em primeiro
// (`indexOf` devolveria -1).
export function categoryRank(category) {
  const index = CATEGORIES.indexOf(category)
  return index === -1 ? CATEGORIES.length : index
}

// Pesquisa livre por código, nome, divisão, escalão, observações e metadados.
// Os elementos (TR) só entram quando o catálogo o pede, para não tornar a
// pesquisa DMT mais lenta sem necessidade.
export function matchesPresetQuery(preset, query, { includeElements = false } = {}) {
  const term = String(query ?? '').trim().toLowerCase()
  if (!term) return true

  const parts = [
    preset?.code,
    preset?.label,
    preset?.division,
    preset?.category,
    preset?.note,
    preset?.notes,
    preset?.meta,
  ]

  if (includeElements) {
    for (const element of preset?.elements || []) {
      parts.push(element?.code, element?.name)
    }
  }

  return parts.join(' ').toLowerCase().includes(term)
}

// Ordenação estável por `sort_order`. Séries sem ordem definida mantêm a ordem
// em que chegaram da base — que é a usada pela seleção automática da ficha.
export function sortByPresetOrder(routines = []) {
  return [...routines].sort((a, b) => (a?.sort_order ?? 0) - (b?.sort_order ?? 0))
}

// Ids das séries que a ficha escolhe automaticamente para cada
// divisão/escalão: a primeira série ativa e não personalizada, na mesma ordem
// usada por `resolveTrRoutine`/`resolveDmtRoutine`.
export function automaticRoutineIds(routines = []) {
  const first = new Map()
  for (const routine of sortByPresetOrder(routines)) {
    if (!routine || routine.is_custom || routine.is_active === false) continue
    const key = `${routine.division || ''}|${routine.category || ''}`
    if (!first.has(key)) first.set(key, routine.id)
  }
  return new Set(first.values())
}

// Atualiza a rotina guardada sem mudar a posição na lista. A seleção automática
// usa a ordem da lista, por isso reenviar uma série editada para o fim mudaria
// a série automática dos ginastas.
export function replaceOrAppendRoutine(routines, saved) {
  const index = routines.findIndex((item) => item.id === saved.id)
  if (index === -1) return [...routines, saved]
  return routines.map((item, position) => (position === index ? saved : item))
}
