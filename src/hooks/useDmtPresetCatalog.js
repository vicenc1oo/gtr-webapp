import { useMemo, useState } from 'react'
import { useData } from '../context/DataContext'
import { CATEGORIES } from '../lib/categories'
import { applyDmtDifficulties, dmtElementsFromRoutine, sumDmtSeriesDifficulty } from '../lib/dmtDifficulty'
import { nextSortOrder, reorderGroup } from '../lib/presetOrder'
import { categoryRank, matchesPresetQuery } from '../lib/presetCatalog'

const emptyElements = () =>
  ['mount', 'spotter', 'dismount'].map((key) => ({ key, name: '', code: '', dd: '' }))

const emptyForm = () => ({
  id: null,
  division: 'Base',
  category: CATEGORIES[0],
  pass: 'F1',
  code: '',
  label: '',
  meta: '',
  exec: '',
  total: '',
  notes: '',
  isActive: true,
  sortOrder: 0,
  elements: emptyElements(),
})

const fromRoutine = (routine) => ({
  id: routine.id,
  division: routine.division || 'Base',
  category: routine.category || CATEGORIES[0],
  pass: routine.pass || 'F1',
  code: routine.code || '',
  label: routine.label || '',
  meta: routine.meta || '',
  exec: routine.exec || '',
  total: routine.total || '',
  notes: routine.notes || '',
  isActive: routine.is_active !== false,
  sortOrder: routine.sort_order || 0,
  elements: dmtElementsFromRoutine(routine).map((element) => ({
    key: element.key,
    name: element.name || '',
    code: element.code || '',
    dd: element.dd || '',
    repeatConfirmed: element.repeatConfirmed === true,
    ddBeforeRepeat: element.ddBeforeRepeat || '',
  })),
})

export function useDmtPresetCatalog() {
  const { routines, season, jumpCatalog, saveDmtPreset, deleteDmtPreset } = useData()
  const [query, setQuery] = useState('')
  const [editing, setEditing] = useState(null)
  const [busy, setBusy] = useState(false)
  const [formError, setFormError] = useState('')
  const [notice, setNotice] = useState('')

  const presets = useMemo(
    () =>
      routines
        .filter((routine) => Boolean(routine?.pass))
        .sort(
          (a, b) =>
            String(a.division).localeCompare(String(b.division)) ||
            categoryRank(a.category) - categoryRank(b.category) ||
            String(a.pass).localeCompare(String(b.pass)) ||
            (a.sort_order || 0) - (b.sort_order || 0) ||
            String(a.label).localeCompare(String(b.label)),
        ),
    [routines],
  )

  const filtered = useMemo(
    () => presets.filter((preset) => matchesPresetQuery(preset, query)),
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
      const elements = applyDmtDifficulties(form.elements, {
        catalog: jumpCatalog,
        category: form.category,
      })
      // Série nova: fica na última posição do seu grupo (Divisão + Escalão
      // + Passagem).
      const sortOrder = form.id
        ? form.sortOrder
        : nextSortOrder(
            presets.filter(
              (preset) =>
                preset.division === form.division &&
                preset.category === form.category &&
                preset.pass === form.pass,
            ),
          )
      await saveDmtPreset({
        id: form.id || undefined,
        seasonId: season?.id,
        division: form.division,
        category: form.category,
        pass: form.pass,
        code: form.code,
        label: form.label,
        meta: form.meta,
        exec: form.exec,
        total: form.total,
        notes: form.notes,
        isActive: form.isActive,
        sortOrder,
        elements: elements.map((element) => ({
          key: element.key,
          name: element.name || '',
          code: element.code || '',
          dd: element.dd || '',
          repeatConfirmed: element.repeatConfirmed === true,
          ddBeforeRepeat: element.ddBeforeRepeat || '',
        })),
        dd: sumDmtSeriesDifficulty(elements),
      })
      setNotice(form.id ? 'Série DMT atualizada.' : 'Série DMT adicionada ao catálogo.')
      setEditing(null)
    } catch (err) {
      setFormError(err?.message || 'Não foi possível guardar a série DMT.')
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

  const toggleActive = (routine) => persist({
    ...fromRoutine(routine),
    isActive: routine.is_active === false,
  })

  const remove = async (routine) => {
    if (!window.confirm(`Apagar a série "${routine.label}" do catálogo?`)) return
    setBusy(true)
    setFormError('')
    try {
      await deleteDmtPreset(routine.id)
      setNotice('Série DMT apagada.')
    } catch (err) {
      setFormError(err?.message || 'Não foi possível apagar a série DMT.')
    } finally {
      setBusy(false)
    }
  }

  // Reordena a série dentro do seu grupo (Divisão + Escalão + Passagem) e
  // reatribui posições 1..N a todos os membros.
  const move = async (routine, delta) => {
    if (busy) return
    const updates = reorderGroup(presets, routine.id, delta, ['division', 'category', 'pass'])
    if (!updates) return
    setBusy(true)
    setFormError('')
    setNotice('')
    try {
      for (const { id, sortOrder } of updates) {
        const target = presets.find((preset) => preset.id === id)
        if (!target || (target.sort_order || 0) === sortOrder) continue
        await saveDmtPreset({ ...fromRoutine(target), sortOrder })
      }
      setNotice('Ordem das séries atualizada.')
    } catch (err) {
      setFormError(err?.message || 'Não foi possível reordenar as séries.')
    } finally {
      setBusy(false)
    }
  }

  return {
    presets,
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
