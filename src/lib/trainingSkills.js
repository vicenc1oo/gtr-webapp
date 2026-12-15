// Utilitários puros para "saltos a treinar" (progressão de skills por ginasta).
//
// O catálogo (grupos + saltos) é partilhado; o estado (A treinar / Realiza)
// e as notas são por ginasta. As chaves estáveis são usadas pelo importador
// Excel e pela app, de modo a permitir reimportação sem perda de dados.

import { groupCategory, hasMarkedSkills } from './skillCategories'

const normText = (value) =>
  String(value ?? '')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .trim()
    .replace(/\s+/g, ' ')

export function slugifyGroupLabel(label) {
  return normText(label)
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
}

export function normalizeSkillKey(value) {
  // Mantém ';', '"' e parênteses: distinguem variantes como 41o e 41<.
  return normText(value).toUpperCase().replace(/\s*\*+\s*$/, '').trim()
}

export function summarizeSkills(marks) {
  const list = Array.isArray(marks) ? marks : []
  let toTrain = 0
  let performs = 0
  const groups = new Set()
  for (const item of list) {
    if (item?.to_train) toTrain += 1
    if (item?.performs) performs += 1
    if (item?.group_id || item?.group_code) groups.add(item.group_id || item.group_code)
  }
  return { total: list.length, toTrain, performs, groups: groups.size }
}

export function groupSkillsByGroup(skills, groups) {
  const groupMap = new Map()
  for (const group of groups || []) {
    groupMap.set(group.id, { ...group, skills: [] })
  }
  for (const skill of skills || []) {
    const bucket = groupMap.get(skill.group_id)
    if (bucket) bucket.skills.push(skill)
    else groupMap.set(skill.group_id, { id: skill.group_id, label: skill.group_label || '', skills: [skill] })
  }
  return [...groupMap.values()]
    .filter((group) => (group.skills || []).length > 0)
    .sort((a, b) => (a.sort_order ?? 0) - (b.sort_order ?? 0) || String(a.label || '').localeCompare(String(b.label || ''), 'pt'))
}

// Junta o catálogo com as marcas de um ginasta, devolvendo grupos com
// a lista de saltos e o estado de cada um. Por omissão mostra só os marcados.
export function mergeCatalogWithMarks(groups, skills, marks, notes, { includeUnmarked = false } = {}) {
  const markMap = new Map()
  for (const mark of marks || []) {
    markMap.set(mark.skill_id, mark)
  }
  const noteMap = new Map()
  for (const item of notes || []) {
    noteMap.set(item.group_id, item.notes || '')
  }

  return groupSkillsByGroup(skills, groups).map((group) => {
    const groupMarks = group.skills
      .map((skill) => {
        const mark = markMap.get(skill.id) || {}
        const toTrain = mark.to_train === true
        const performs = mark.performs === true
        return {
          ...skill,
          group_label: group.label,
          group_code: group.code,
          to_train: toTrain,
          performs,
          note: mark.note || '',
          marked: toTrain || performs || Boolean(mark.note),
        }
      })
      .filter((skill) => includeUnmarked || skill.marked)

    return {
      ...group,
      notes: noteMap.get(group.id) || '',
      skills: groupMarks,
      toTrainCount: groupMarks.filter((skill) => skill.to_train).length,
      performsCount: groupMarks.filter((skill) => skill.performs).length,
    }
  }).filter((group) => group.skills.length > 0)
}

// Calcula o diff entre o estado actual (após edição) e o original, devolvendo
// a lista de linhas a gravar e a lista de skill_ids a apagar.
export function buildSkillDiff(originalMarks, editedMarks) {
  const originalMap = new Map((originalMarks || []).map((item) => [item.skill_id, item]))
  const toUpsert = []
  const toDelete = []

  for (const item of editedMarks || []) {
    const original = originalMap.get(item.skill_id)
    const changed =
      !original ||
      original.to_train !== item.to_train ||
      original.performs !== item.performs ||
      (original.note || '') !== (item.note || '')

    if (item.to_train || item.performs || (item.note || '').trim()) {
      if (changed) toUpsert.push(item)
    } else if (original) {
      toDelete.push(item.skill_id)
    }
  }

  for (const [skillId] of originalMap) {
    if (!(editedMarks || []).some((item) => item.skill_id === skillId)) {
      toDelete.push(skillId)
    }
  }

  return { toUpsert, toDelete }
}

// Linhas compactas para exportação Word/PDF: uma entrada por grupo com
// pelo menos uma marca. Por omissão só exporta os saltos marcados; com
// `includeAllProgressions` o grupo mantém esse critério de entrada mas mostra
// todas as progressões do catálogo, incluindo as sem marca.
export function buildSkillExportRows(groups, { includeAllProgressions = false } = {}) {
  const rows = []
  for (const group of groups || []) {
    if (!hasMarkedSkills(group)) continue
    const allSkills = group.skills || []
    const marked = allSkills.filter((skill) => skill.to_train || skill.performs)
    const exported = includeAllProgressions ? allSkills : marked
    rows.push({
      group: group.label,
      category: groupCategory(group),
      notes: group.notes || '',
      skills: exported.map((skill) => ({
        code: skill.code,
        label: skill.label || '',
        to_train: skill.to_train,
        performs: skill.performs,
        note: skill.note || '',
      })),
      toTrainCount: marked.filter((skill) => skill.to_train).length,
      performsCount: marked.filter((skill) => skill.performs).length,
    })
  }
  return rows
}

// Linhas a gravar quando se marca o grupo (salto principal) directamente.
// Todas as progressões do grupo passam para o novo valor do campo escolhido;
// se já havia alguma marcada, o clique desmarca todas.
export function buildGroupToggleRows(catalogSkills, marks, groupId, field) {
  const groupSkills = (catalogSkills || []).filter(
    (skill) => skill.group_id === groupId && !skill.archived_at,
  )
  const markMap = new Map((marks || []).map((mark) => [mark.skill_id, mark]))
  const isActive = (mark) => (field === 'performs' ? mark?.performs === true : mark?.to_train === true)
  // "A treinar" é activo se qualquer progressão estiver a treinar; "Realiza"
  // só é activo se todas as progressões realizarem, para combinar com o
  // estado apresentado no salto principal.
  const groupIsActive =
    groupSkills.length > 0 &&
    (field === 'performs'
      ? groupSkills.every((skill) => isActive(markMap.get(skill.id)))
      : groupSkills.some((skill) => isActive(markMap.get(skill.id))))
  const nextValue = !groupIsActive

  return {
    value: nextValue,
    rows: groupSkills.map((skill) => {
      const mark = markMap.get(skill.id) || {}
      return {
        skill_id: skill.id,
        to_train: mark.to_train === true,
        performs: mark.performs === true,
        note: mark.note || '',
        [field]: nextValue,
      }
    }),
  }
}

export function skillStatusBadge(skill) {
  if (skill?.performs) return 'Realiza'
  if (skill?.to_train) return 'A treinar'
  return ''
}