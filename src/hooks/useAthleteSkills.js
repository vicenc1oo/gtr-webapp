import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { useData } from '../context/DataContext'
import {
  buildGroupToggleRows,
  buildSkillExportRows,
  mergeCatalogWithMarks,
  summarizeSkills,
} from '../lib/trainingSkills'

// Carrega as marcações e notas de um ginasta e deriva as vistas usadas na UI
// e na exportação. As linhas de exportação são publicadas numa ref (não em
// estado do pai) para evitar o ciclo render → efeito → setState → render.
export function useAthleteSkills({ athleteId, groups, skills, exportRowsRef }) {
  const { fetchAthleteSkills, fetchAthleteSkillNotes, saveAthleteSkills } = useData()
  const [marks, setMarks] = useState([])
  // Espelho das marcações para que cliques rápidos não usem um snapshot antigo.
  const marksRef = useRef([])
  const [notes, setNotes] = useState([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [quickError, setQuickError] = useState('')
  const [savingSkillId, setSavingSkillId] = useState('')
  const [savingGroupId, setSavingGroupId] = useState('')

  useEffect(() => {
    marksRef.current = marks
  }, [marks])

  const load = useCallback(async () => {
    if (!athleteId) return
    setLoading(true)
    setError('')
    try {
      const [m, n] = await Promise.all([
        fetchAthleteSkills(athleteId),
        fetchAthleteSkillNotes(athleteId),
      ])
      marksRef.current = m
      setMarks(m)
      setNotes(n)
    } catch (err) {
      setError(err?.message || 'Não foi possível carregar os saltos.')
    } finally {
      setLoading(false)
    }
  }, [athleteId, fetchAthleteSkills, fetchAthleteSkillNotes])

  useEffect(() => {
    load()
  }, [load])

  // Alternância directa (sem abrir o editor) para treinadores/admin.
  // Actualiza a UI de imediato e grava apenas a linha do salto clicado.
  const toggleMark = useCallback(
    async (skillId, field) => {
      if (!athleteId) return
      const current = marksRef.current.find((item) => item.skill_id === skillId) || {}
      const row = {
        athlete_id: athleteId,
        skill_id: skillId,
        to_train: current.to_train === true,
        performs: current.performs === true,
        note: current.note || '',
      }
      row[field] = !row[field]

      const next = marksRef.current.some((item) => item.skill_id === skillId)
        ? marksRef.current.map((item) => (item.skill_id === skillId ? { ...item, ...row } : item))
        : [...marksRef.current, row]
      marksRef.current = next
      setMarks(next)
      setQuickError('')
      setSavingSkillId(skillId)

      try {
        await saveAthleteSkills(athleteId, [row])
      } catch (err) {
        const previous = next.filter((item) => item.skill_id !== skillId)
        if (current.skill_id) previous.push(current)
        marksRef.current = previous
        setMarks(previous)
        setQuickError(err?.message || 'Não foi possível guardar a marcação.')
      } finally {
        setSavingSkillId('')
      }
    },
    [athleteId, saveAthleteSkills],
  )

  // Marca o salto principal (grupo): passa o estado escolhido a todas as
  // progressões do grupo. Actualização optimista com reversão em caso de erro.
  const toggleGroupMark = useCallback(
    async (groupId, field) => {
      if (!athleteId) return
      const previous = marksRef.current
      const { rows } = buildGroupToggleRows(skills, previous, groupId, field)
      if (!rows.length) return

      const incoming = new Map(rows.map((row) => [row.skill_id, row]))
      const next = previous.map((mark) =>
        incoming.has(mark.skill_id) ? { ...mark, ...incoming.get(mark.skill_id) } : mark,
      )
      const existing = new Set(next.map((mark) => mark.skill_id))
      for (const row of rows) if (!existing.has(row.skill_id)) next.push(row)

      marksRef.current = next
      setMarks(next)
      setQuickError('')
      setSavingGroupId(groupId)
      try {
        await saveAthleteSkills(athleteId, rows)
      } catch (err) {
        marksRef.current = previous
        setMarks(previous)
        setQuickError(err?.message || 'Não foi possível guardar a marcação.')
      } finally {
        setSavingGroupId('')
      }
    },
    [athleteId, skills, saveAthleteSkills],
  )

  // O catálogo completo entra no merge para que o total de progressões de
  // cada salto principal seja correcto. A exportação mostra todas as
  // progressões dos grupos com marcas, independentemente do filtro da UI.
  const merged = useMemo(
    () => mergeCatalogWithMarks(groups, skills, marks, notes, { includeUnmarked: true }),
    [groups, skills, marks, notes],
  )
  const exportRows = useMemo(
    () => buildSkillExportRows(merged, { includeAllProgressions: true }),
    [merged],
  )
  const summary = useMemo(() => summarizeSkills(marks), [marks])

  useEffect(() => {
    if (exportRowsRef) exportRowsRef.current = exportRows
  }, [exportRows, exportRowsRef])

  return {
    marks,
    notes,
    loading,
    error,
    quickError,
    savingSkillId,
    savingGroupId,
    toggleMark,
    toggleGroupMark,
    merged,
    summary,
    load,
  }
}
