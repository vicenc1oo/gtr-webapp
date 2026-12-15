import { useState } from 'react'
import { useData } from '../context/DataContext'
import { buildSkillDiff, mergeCatalogWithMarks } from '../lib/trainingSkills'

// Estado de edição e persistência das marcações de saltos de um ginasta.
export function useAthleteSkillsEditor({ athleteId, groups, skills, marks, notes, load }) {
  const { saveAthleteSkills, saveAthleteSkillNote } = useData()
  const [editing, setEditing] = useState(false)
  const [draft, setDraft] = useState(null)
  const [saving, setSaving] = useState(false)
  const [actionError, setActionError] = useState('')

  const startEdit = () => {
    setDraft(mergeCatalogWithMarks(groups, skills, marks, notes, { includeUnmarked: true }))
    setEditing(true)
    setActionError('')
  }

  const cancelEdit = () => {
    setDraft(null)
    setEditing(false)
    setActionError('')
  }

  const updateSkill = (groupId, skillId, patch) => {
    setDraft((current) =>
      current.map((group) =>
        group.id === groupId
          ? {
              ...group,
              skills: group.skills.map((skill) =>
                skill.id === skillId ? { ...skill, ...patch } : skill,
              ),
            }
          : group,
      ),
    )
  }

  const updateGroupNote = (groupId, value) => {
    setDraft((current) =>
      current.map((group) =>
        group.id === groupId ? { ...group, notes: value } : group,
      ),
    )
  }

  const save = async () => {
    if (!draft) return
    setSaving(true)
    setActionError('')
    try {
      const editedMarks = draft.flatMap((group) =>
        group.skills.map((skill) => ({
          skill_id: skill.id,
          to_train: !!skill.to_train,
          performs: !!skill.performs,
          note: skill.note || '',
        })),
      )
      const { toUpsert, toDelete } = buildSkillDiff(marks, editedMarks)
      const deleteRows = toDelete.map((skill_id) => ({
        skill_id,
        to_train: false,
        performs: false,
        note: '',
      }))
      await saveAthleteSkills(athleteId, [...toUpsert, ...deleteRows])

      for (const group of draft) {
        const originalNote = notes.find((item) => item.group_id === group.id)?.notes || ''
        if ((group.notes || '') !== originalNote) {
          await saveAthleteSkillNote(athleteId, group.id, group.notes || '')
        }
      }

      await load()
      setEditing(false)
      setDraft(null)
    } catch (err) {
      setActionError(err?.message || 'Não foi possível guardar os saltos.')
    } finally {
      setSaving(false)
    }
  }

  return {
    editing,
    draft,
    saving,
    actionError,
    startEdit,
    cancelEdit,
    updateSkill,
    updateGroupNote,
    save,
  }
}
