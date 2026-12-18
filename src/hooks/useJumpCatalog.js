import { useMemo, useState } from 'react'
import { useData } from '../context/DataContext'
import { pointsToTenths, tenthsToPoints } from '../lib/difficulty'

const emptyForm = () => ({
  id: null,
  apparatus: 'TR',
  code: '',
  name: '',
  ddTenths: '',
  notes: '',
})

// Estado e operações do catálogo de DD. O formulário trabalha em décimos para
// o utilizador e converte para pontos apenas ao guardar.
export function useJumpCatalog({ initialTab = 'dd' } = {}) {
  const {
    jumpCatalog,
    catalogError,
    loading,
    error,
    refresh,
    saveJumpCatalog,
    deleteJumpCatalog,
  } = useData()

  const [query, setQuery] = useState('')
  const [tab, setTab] = useState(initialTab)
  const [editing, setEditing] = useState(null)
  const [busy, setBusy] = useState(false)
  const [formError, setFormError] = useState('')
  const [notice, setNotice] = useState('')

  const filtered = useMemo(() => {
    const term = query.trim().toLowerCase()
    const list = Array.isArray(jumpCatalog) ? jumpCatalog : []
    if (!term) return list
    return list.filter((entry) =>
      `${entry.apparatus || 'TR'} ${entry.code || ''} ${entry.name || ''} ${entry.notes || ''}`
        .toLowerCase()
        .includes(term),
    )
  }, [jumpCatalog, query])

  const startCreate = () => {
    setEditing(emptyForm())
    setFormError('')
    setNotice('')
  }

  const startEdit = (entry) => {
    setEditing({
      id: entry.id,
      apparatus: entry.apparatus || 'TR',
      code: entry.code || '',
      name: entry.name || '',
      ddTenths: pointsToTenths(entry.dd),
      notes: entry.notes || '',
    })
    setFormError('')
    setNotice('')
  }

  const cancelEdit = () => {
    setEditing(null)
    setFormError('')
  }

  const save = async (event) => {
    event.preventDefault()
    if (!editing) return

    setFormError('')
    setNotice('')

    const code = editing.code.trim()
    if (!code) {
      setFormError('Indica o código do salto.')
      return
    }

    const tenths = String(editing.ddTenths ?? '').trim()
    if (!/^\d+$/.test(tenths) || (Number(tenths) === 0 && editing.apparatus !== 'DMT')) {
      setFormError(
        editing.apparatus === 'DMT'
          ? 'Indica a DD em décimos (ex.: 13 para 1,3; 0 para elementos sem valor).'
          : 'Indica a DD em décimos (ex.: 13 para 1,3).',
      )
      return
    }

    setBusy(true)
    try {
      await saveJumpCatalog({
        id: editing.id || undefined,
        apparatus: editing.apparatus === 'DMT' ? 'DMT' : 'TR',
        code,
        name: editing.name,
        dd: Number(tenthsToPoints(tenths)),
        notes: editing.notes,
      })
      setNotice(editing.id ? 'Salto atualizado.' : 'Salto adicionado ao catálogo.')
      setEditing(null)
    } catch (err) {
      const message = String(err?.message || '')
      if (err?.code === '23505' || /duplicate key/i.test(message)) {
        setFormError('Já existe um salto com esse código.')
      } else {
        setFormError(message || 'Não foi possível guardar o salto.')
      }
    } finally {
      setBusy(false)
    }
  }

  const remove = async (entry) => {
    const label = entry.code || entry.name || 'este salto'
    if (!window.confirm(`Apagar "${label}" do catálogo?`)) return

    setBusy(true)
    setFormError('')
    setNotice('')
    try {
      await deleteJumpCatalog(entry.id)
      setNotice('Salto apagado do catálogo.')
    } catch (err) {
      setFormError(err?.message || 'Não foi possível apagar o salto.')
    } finally {
      setBusy(false)
    }
  }

  return {
    jumpCatalog,
    catalogError,
    loading,
    error,
    refresh,
    query,
    setQuery,
    tab,
    setTab,
    editing,
    setEditing,
    busy,
    formError,
    notice,
    filtered,
    startCreate,
    startEdit,
    cancelEdit,
    save,
    remove,
  }
}
