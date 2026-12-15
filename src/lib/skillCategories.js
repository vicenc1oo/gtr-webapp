// Classificação manual dos grupos do catálogo de saltos a treinar.
//
// A categoria é escolhida pelo admin no catálogo (um grupo = uma progressão).
// Não há inferência automática: os códigos importados do Excel são demasiado
// inconsistentes para decidir de forma fiável. Grupos por classificar ficam
// num bucket próprio, visível na ficha e na exportação, para não perder dados.

export const SKILL_CATEGORIES = [
  { id: 'simples', label: 'Simples' },
  { id: 'multiplo', label: 'Múltiplos' },
  { id: 'triplo', label: 'Triplos' },
]

export const UNCATEGORIZED_ID = ''
export const UNCATEGORIZED_LABEL = 'Por classificar'

export function normalizeSkillCategory(value) {
  return SKILL_CATEGORIES.some((item) => item.id === value) ? value : UNCATEGORIZED_ID
}

export function skillCategoryLabel(value) {
  const id = normalizeSkillCategory(value)
  if (id === UNCATEGORIZED_ID) return UNCATEGORIZED_LABEL
  return SKILL_CATEGORIES.find((item) => item.id === id).label
}

export function groupCategory(group) {
  return normalizeSkillCategory(group?.category)
}

// Grupos (já com as suas marcas) agrupados pela categoria escolhida no catálogo.
export function bucketSkillGroups(groups) {
  const buckets = new Map(SKILL_CATEGORIES.map((item) => [item.id, []]))
  buckets.set(UNCATEGORIZED_ID, [])
  for (const group of groups || []) {
    const bucket = buckets.get(groupCategory(group))
    if (bucket) bucket.push(group)
  }
  return buckets
}

// Lista plana de saltos marcados, com o nome do grupo e a categoria, usada
// pela vista compacta. Saltos com nota mas sem estado não entram na lista.
export function flattenMarkedSkills(groups) {
  const rows = []
  for (const group of groups || []) {
    const category = groupCategory(group)
    for (const skill of group.skills || []) {
      if (!skill.to_train && !skill.performs) continue
      rows.push({
        ...skill,
        group_id: group.id,
        group_label: group.label,
        category,
      })
    }
  }
  return rows
}

export function countSkillsByCategory(skills) {
  const counts = Object.fromEntries(
    [...SKILL_CATEGORIES.map((item) => item.id), UNCATEGORIZED_ID].map((id) => [id, 0]),
  )
  for (const skill of skills || []) {
    const id = normalizeSkillCategory(skill.category)
    if (id in counts) counts[id] += 1
  }
  return counts
}

export function countGroupsByCategory(groups) {
  const counts = Object.fromEntries(
    [...SKILL_CATEGORIES.map((item) => item.id), UNCATEGORIZED_ID].map((id) => [id, 0]),
  )
  for (const group of groups || []) {
    const id = groupCategory(group)
    if (id in counts) counts[id] += 1
  }
  return counts
}

// Estado agregado do grupo: "A treinar" aparece quando qualquer progressão
// está a treinar, mas "Realiza" só quando todas as progressões realizam.
// Assim, marcar uma única progressão como realizada não apresenta o salto
// principal como realizado.
export function groupMarkSummary(group) {
  const skills = group?.skills || []
  const marked = skills.filter((skill) => skill.to_train || skill.performs)
  return {
    markedCount: marked.length,
    total: skills.length,
    toTrain: marked.some((skill) => skill.to_train),
    performs: skills.length > 0 && skills.every((skill) => skill.performs),
  }
}

export function hasMarkedSkills(group) {
  return (group?.skills || []).some((skill) => skill.to_train || skill.performs)
}

// Filtros rápidos dos totais da ficha. "Realiza" usa qualquer progressão
// marcada para bater com o número apresentado no botão; o estado do salto
// principal (todas as progressões) continua a ser calculado à parte.
export const SKILL_FILTERS = {
  ALL: 'all',
  TO_TRAIN: 'toTrain',
  PERFORMS: 'performs',
}

export function filterGroupsByMark(groups, filter) {
  const list = groups || []
  if (filter === SKILL_FILTERS.TO_TRAIN) {
    return list.filter((group) => (group?.skills || []).some((skill) => skill.to_train))
  }
  if (filter === SKILL_FILTERS.PERFORMS) {
    return list.filter((group) => (group?.skills || []).some((skill) => skill.performs))
  }
  return list
}
