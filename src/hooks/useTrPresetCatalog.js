import { useMemo, useState } from 'react'
import { useData } from '../context/DataContext'
import { CATEGORIES } from '../lib/categories'
import { applyDifficultyToElements, sumSeriesDifficulty } from '../lib/difficulty'
import {
  automaticRoutineIds,
  categoryRank,
  matchesPresetQuery,
} from '../lib/presetCatalog'
import { isTrRoutine } from '../lib/routines'
import { nextSortOrder, reorderGroup } from '../lib/presetOrder'
import { cloneElements } from '../lib/seriesEditor'
import { normalizeTrScore } from '../lib/trScores'

const normalizeElement = (element) => ({
  name: element?.name || '',
  code: element?.code || '',
  dd: element?.dd || '',
  direction: element?.direction || '',
  // A confirmação de "não é repetição" tem de sobreviver à gravação,
  // senão a regra volta a zerar a DD na ficha.
  repeatConfirmed: element?.repeatConfirmed === true,
  ddBeforeRepeat: element?.ddBeforeRepeat || '',
})

const emptyElements = () => cloneElements([])

const emptyForm = () => ({
  id: null,
  division: 'Base',
  category: CATEGORIES[0],
  code: '',
  label: '',
  execTarget: '',
  note: '',
  notes: '',
  isActive: true,
  sortOrder: 0,
  elements: emptyElements(),
  score: normalizeTrScore(null),
})

export function useTrPresetCatalog() {
  const { routines, season, jumpCatalog, saveTrPreset, deleteTrPreset } = useData()
  const [query, setQuery] = useState('')
  const [editing, setEditing] = useState(null)
  const [busy, setBusy] = useState(false)
  const [formError, setFormError] = useState('')
  const [notice, setNotice] = useState('')

  const fromRoutine = (routine) => ({
    id: routine.id,
    division: routine.division || 'Base',
    category: routine.category || CATEGORIES[0],
    code: routine.code || '',
    label: routine.label || '',
    execTarget: routine.exec_target || '',
    note: routine.note || '',
    notes: routine.notes || '',
    isActive: routine.is_active !== false,
    sortOrder: routine.sort_order || 0,
    elements: applyDifficultyToElements('TR', cloneElements(routine.elements), {
      catalog: jumpCatalog,
    }).map(normalizeElement),
    score: normalizeTrScore(routine),
  })

  const presets = useMemo(
    () =>
      routines
        .filter(isTrRoutine)
        .sort(
          (a, b) =>
            String(a.division).localeCompare(String(b.division)) ||
            categoryRank(a.category) - categoryRank(b.category) ||
            (a.sort_order || 0) - (b.sort_order || 0) ||
            String(a.label).localeCompare(String(b.label)),
        ),
    [routines],
  )

  // Série escolhida automaticamente pela ficha em cada divisão/escalão.
  const automaticIds = useMemo(
    () => automaticRoutineIds(routines.filter(isTrRoutine)),
    [routines],
  )

  const filtered = useMemo(
    () =>
      presets.filter((preset) =>
        matchesPresetQuery(preset, query, { includeElements: true }),
      ),
    [presets, query],
  )

  const startCreate = () => {
    setEditing(emptyForm())
    setFormError('')
    setNotice('')
  }

  const startEdit = (routine) => {
    setEditing(fromRoutine(routine))
    setFormError('')
    setNotice('')
  }

  const cancelEdit = () => {
    setEditing(null)
    setFormError('')
  }

  const persist = async (form) => {
    setBusy(true)
    setFormError('')
    setNotice('')
    try {
      const elements = applyDifficultyToElements('TR', form.elements, {
        catalog: jumpCatalog,
      }).map(normalizeElement)
      // Série nova: fica na última posição do seu grupo (Divisão + Escalão).
      const sortOrder = form.id
        ? form.sortOrder
        : nextSortOrder(
            presets.filter(
              (preset) => preset.division === form.division && preset.category === form.category,
            ),
          )
      await saveTrPreset({
        id: form.id || undefined,
        seasonId: season?.id,
        division: form.division,
        category: form.category,
        code: form.code,
        label: form.label,
        dd: sumSeriesDifficulty(elements),
        execTarget: form.execTarget,
        note: form.note,
        notes: form.notes,
        isActive: form.isActive,
        sortOrder,
        elements,
        score: form.score,
      })
      setNotice(form.id ? 'Série TR atualizada.' : 'Série TR adicionada ao catálogo.')
      setEditing(null)
    } catch (err) {
      setFormError(err?.message || 'Não foi possível guardar a série TR.')
    } finally {
      setBusy(false)
    }
  }

  // Reordena a série dentro do seu grupo (Divisão + Escalão) e reatribui
  // posições 1..N a todos os membros.
  const move = async (routine, delta) => {
    if (busy) return
    const updates = reorderGroup(presets, routine.id, delta, ['division', 'category'])
    if (!updates) return
    setBusy(true)
    setFormError('')
    setNotice('')
    try {
      for (const { id, sortOrder } of updates) {
        const target = presets.find((preset) => preset.id === id)
        if (!target || (target.sort_order || 0) === sortOrder) continue
        await saveTrPreset({ ...fromRoutine(target), sortOrder })
      }
      setNotice('Ordem das séries atualizada.')
    } catch (err) {
      setFormError(err?.message || 'Não foi possível reordenar as séries.')
    } finally {
      setBusy(false)
    }
  }

  const save = (event) => {
    event?.preventDefault()
    if (!editing) return
    if (!String(editing.label || '').trim()) {
      setFormError('Indica o nome da série.')
      return
    }
    persist(editing)
  }

  const toggleActive = (routine) =>
    persist({
      ...fromRoutine(routine),
      isActive: routine.is_active === false,
    })

  const remove = async (routine) => {
    if (!window.confirm(`Apagar a série "${routine.label}" do catálogo?`)) return
    setBusy(true)
    setFormError('')
    try {
      await deleteTrPreset(routine.id)
      setNotice('Série TR apagada.')
    } catch (err) {
      setFormError(err?.message || 'Não foi possível apagar a série TR.')
    } finally {
      setBusy(false)
    }
  }

  return {
    presets,
    automaticIds,
    filtered,
    query,
    setQuery,
    editing,
    setEditing,
    busy,
    formError,
    notice,
    startCreate,
    startEdit,
    cancelEdit,
    save,
    move,
    toggleActive,
    remove,
  }
}
