import { useMemo, useState } from 'react'
import { useData } from '../context/DataContext'
import { slugifyGroupLabel } from '../lib/trainingSkills'
import { normalizeSkillCategory, skillCategoryLabel } from '../lib/skillCategories'

const emptyGroup = () => ({
  id: null,
  code: '',
  label: '',
  category: '',
  sort_order: '',
  archived: false,
})
const emptySkill = (groupId) => ({
  id: null,
  group_id: groupId,
  code: '',
  label: '',
  sort_order: '',
  archived: false,
})

// Estado e operações do catálogo partilhado de grupos/saltos a treinar.
export function useSkillCatalog() {
  const {
    skillGroups,
    skills,
    skillCatalogError,
    saveSkillGroup,
    saveSkill,
    archiveSkillGroup,
    archiveSkill,
  } = useData()

  const [query, setQuery] = useState('')
  const [groupForm, setGroupForm] = useState(null)
  const [skillForm, setSkillForm] = useState(null)
  const [expanded, setExpanded] = useState(() => new Set())
  const [busy, setBusy] = useState(false)
  const [formError, setFormError] = useState('')
  const [notice, setNotice] = useState('')

  const visibleGroups = useMemo(() => {
    const term = query.trim().toLowerCase()
    return (skillGroups || []).filter((group) => {
      if (!term) return true
      const skillText = (skills || [])
        .filter((skill) => skill.group_id === group.id)
        .map((skill) => `${skill.code} ${skill.label}`)
        .join(' ')
      return `${group.label} ${group.code} ${skillCategoryLabel(group.category)} ${skillText}`
        .toLowerCase()
        .includes(term)
    })
  }, [skillGroups, skills, query])

  const skillsForGroup = (groupId) =>
    (skills || [])
      .filter((skill) => skill.group_id === groupId)
      .sort(
        (a, b) =>
          (a.sort_order ?? 0) - (b.sort_order ?? 0) ||
          String(a.code).localeCompare(String(b.code), 'pt'),
      )

  const toggle = (id) => {
    setExpanded((current) => {
      const next = new Set(current)
      if (next.has(id)) next.delete(id)
      else next.add(id)
      return next
    })
  }

  const clearMessages = () => {
    setFormError('')
    setNotice('')
  }

  const startCreateGroup = () => {
    setGroupForm(emptyGroup())
    clearMessages()
  }

  const startEditGroup = (group) => {
    setGroupForm({
      id: group.id,
      code: group.code || '',
      label: group.label || '',
      category: normalizeSkillCategory(group.category),
      sort_order: group.sort_order ?? '',
      archived: Boolean(group.archived_at),
    })
    clearMessages()
  }

  const saveGroup = async (event) => {
    event.preventDefault()
    if (!groupForm) return
    const code = groupForm.code.trim() || slugifyGroupLabel(groupForm.label)
    const label = groupForm.label.trim()
    if (!code || !label) {
      setFormError('Indica o código e o nome do grupo.')
      return
    }
    setBusy(true)
    setFormError('')
    try {
      // Grupo novo sem ordem definida: fica na última posição da lista.
      const sortOrder = groupForm.sort_order === ''
        ? groupForm.id
          ? undefined
          : (skillGroups || []).reduce((max, group) => Math.max(max, group.sort_order ?? 0), 0) + 1
        : Number(groupForm.sort_order)
      await saveSkillGroup({
        id: groupForm.id || undefined,
        apparatus: 'TR',
        code,
        label,
        category: normalizeSkillCategory(groupForm.category),
        sort_order: sortOrder,
        archived: groupForm.archived,
      })
      setNotice(groupForm.id ? 'Grupo atualizado.' : 'Grupo adicionado.')
      setGroupForm(null)
    } catch (err) {
      setFormError(err?.message || 'Não foi possível guardar o grupo.')
    } finally {
      setBusy(false)
    }
  }

  const startCreateSkill = (groupId) => {
    setSkillForm(emptySkill(groupId))
    clearMessages()
  }

  const startEditSkill = (skill) => {
    setSkillForm({
      id: skill.id,
      group_id: skill.group_id,
      code: skill.code || '',
      label: skill.label || '',
      sort_order: skill.sort_order ?? '',
      archived: Boolean(skill.archived_at),
    })
    clearMessages()
  }

  const saveSkillForm = async (event) => {
    event.preventDefault()
    if (!skillForm) return
    const code = skillForm.code.trim()
    if (!code) {
      setFormError('Indica o código do salto.')
      return
    }
    setBusy(true)
    setFormError('')
    try {
      // Salto novo sem ordem definida: fica na última posição do grupo.
      const sortOrder = skillForm.sort_order === ''
        ? skillForm.id
          ? undefined
          : (skills || [])
              .filter((skill) => skill.group_id === skillForm.group_id)
              .reduce((max, skill) => Math.max(max, skill.sort_order ?? 0), 0) + 1
        : Number(skillForm.sort_order)
      await saveSkill({
        id: skillForm.id || undefined,
        group_id: skillForm.group_id,
        code,
        label: skillForm.label,
        sort_order: sortOrder,
        archived: skillForm.archived,
      })
      setNotice(skillForm.id ? 'Salto atualizado.' : 'Salto adicionado.')
      setSkillForm(null)
    } catch (err) {
      setFormError(err?.message || 'Não foi possível guardar o salto.')
    } finally {
      setBusy(false)
    }
  }

  // Reordena os grupos (arrasto ou setas): move `delta` posições na lista
  // ordenada e reatribui sort_order 1..N a todos.
  const moveGroup = async (group, delta) => {
    if (busy || !group) return
    const ordered = [...(skillGroups || [])].sort(
      (a, b) => (a.sort_order ?? 0) - (b.sort_order ?? 0),
    )
    const from = ordered.findIndex((item) => item.id === group.id)
    const to = from + delta
    if (from === -1 || to < 0 || to >= ordered.length || from === to) return
    const reordered = [...ordered]
    const [moved] = reordered.splice(from, 1)
    reordered.splice(to, 0, moved)
    setBusy(true)
    setFormError('')
    setNotice('')
    try {
      for (let position = 0; position < reordered.length; position += 1) {
        const target = reordered[position]
        const nextSort = position + 1
        if ((target.sort_order ?? 0) === nextSort) continue
        await saveSkillGroup({
          id: target.id,
          apparatus: target.apparatus || 'TR',
          code: target.code,
          label: target.label,
          category: normalizeSkillCategory(target.category),
          sort_order: nextSort,
          archived: Boolean(target.archived_at),
        })
      }
      setNotice('Ordem dos grupos atualizada.')
    } catch (err) {
      setFormError(err?.message || 'Não foi possível reordenar os grupos.')
    } finally {
      setBusy(false)
    }
  }

  // Arrasto: converte o par origem → alvo num delta sobre a lista completa.
  const moveGroupTo = async (sourceId, targetId) => {
    const ordered = [...(skillGroups || [])].sort(
      (a, b) => (a.sort_order ?? 0) - (b.sort_order ?? 0),
    )
    const from = ordered.findIndex((item) => item.id === sourceId)
    const to = ordered.findIndex((item) => item.id === targetId)
    if (from === -1 || to === -1 || from === to) return
    return moveGroup(ordered[from], to - from)
  }

  const archive = async (archived, id, type) => {
    setBusy(true)
    setFormError('')
    setNotice('')
    try {
      if (type === 'group') await archiveSkillGroup(id, archived)
      else await archiveSkill(id, archived)
      setNotice(archived ? 'Arquivado.' : 'Restaurado.')
    } catch (err) {
      setFormError(err?.message || 'Não foi possível arquivar.')
    } finally {
      setBusy(false)
    }
  }

  return {
    skillCatalogError,
    query,
    setQuery,
    groupForm,
    setGroupForm,
    skillForm,
    setSkillForm,
    expanded,
    busy,
    formError,
    notice,
    visibleGroups,
    skillsForGroup,
    toggle,
    startCreateGroup,
    startEditGroup,
    saveGroup,
    startCreateSkill,
    startEditSkill,
    saveSkillForm,
    moveGroup,
    moveGroupTo,
    archive,
  }
}
