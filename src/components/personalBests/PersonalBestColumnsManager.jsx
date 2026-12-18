import { useState } from 'react'
import { ArrowDown, ArrowUp, Plus, Trash2, X } from 'lucide-react'
import {
  makePbColumnKey,
  normalizePbColumn,
  PB_APPARATUS_OPTIONS,
  sortPbColumns,
} from '../../lib/personalBests'
import { Field } from '../ui'
import { inputClass } from '../inputStyles'

// Editor das colunas EXTRA da tabela de PBs (apenas admin). As colunas
// base — Ginasta, Escalão, Género e Atualizado — são fixas. Aqui é possível
// renomear, mostrar/ocultar, reordenar e criar novas colunas de PB.
export default function PersonalBestColumnsManager({ columns, onSave, onClose }) {
  const [draft, setDraft] = useState(() =>
    sortPbColumns(
      (columns || [])
        .map(normalizePbColumn)
        .filter((column) => column.kind === 'pb'),
    ),
  )
  const [newLabel, setNewLabel] = useState('')
  const [newApparatus, setNewApparatus] = useState('TR')
  const [removedKeys, setRemovedKeys] = useState([])
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')

  const update = (key, patch) => {
    setError('')
    setDraft((current) =>
      current.map((column) => (column.key === key ? { ...column, ...patch } : column)),
    )
  }

  const move = (index, direction) => {
    const target = index + direction
    if (target < 0 || target >= draft.length) return
    setError('')
    setDraft((current) => {
      const next = [...current]
      const [item] = next.splice(index, 1)
      next.splice(target, 0, item)
      return next
    })
  }

  const removeColumn = (column) => {
    if (
      !window.confirm(
        `Remover a coluna "${column.label}"? Os valores de PB registados nesta coluna também serão apagados.`,
      )
    ) {
      return
    }
    setError('')
    setRemovedKeys((current) => [...current, column.key])
    setDraft((current) => current.filter((item) => item.key !== column.key))
  }

  const addColumn = () => {
    const label = newLabel.trim()
    if (!label) {
      setError('Indica o nome da nova coluna.')
      return
    }
    const key = makePbColumnKey(label, draft.map((column) => column.key))
    setError('')
    setDraft((current) => [
      ...current,
      {
        key,
        kind: 'pb',
        label,
        field: null,
        apparatus: newApparatus,
        unit: null,
        decimals: 3,
        sort_order: (current.length + 1) * 10,
        visible: true,
      },
    ])
    setNewLabel('')
  }

  const submit = async (event) => {
    event.preventDefault()
    const blank = draft.find((column) => !String(column.label || '').trim())
    if (blank) {
      setError('Todas as colunas precisam de um nome.')
      return
    }
    setBusy(true)
    setError('')
    try {
      const payload = draft.map((column, index) => ({
        ...normalizePbColumn(column),
        label: column.label.trim(),
        unit: null,
        decimals: 3,
        sort_order: (index + 1) * 10,
      }))
      await onSave(payload, removedKeys)
      onClose()
    } catch (err) {
      setError(err?.message || 'Não foi possível guardar as colunas.')
    } finally {
      setBusy(false)
    }
  }

  return (
    <form onSubmit={submit} className="card mb-4 p-4">
      <div className="mb-3 flex flex-wrap items-start justify-between gap-2">
        <div>
          <h2 className="text-sm font-extrabold text-[#0b6b3a] dark:text-[#4ade80]">
            Gerir colunas extra
          </h2>
          <p className="mt-0.5 text-xs text-[#667085] dark:text-[#9cb0a4]">
            Ginasta, Escalão e Género ficam fixos. Aqui podes renomear,
            mostrar/ocultar, reordenar, acrescentar e remover colunas de personal best.
            Os valores usam sempre 3 casas decimais (em segundos, na tabela de TOF).
          </p>
        </div>
        <button
          type="button"
          onClick={onClose}
          disabled={busy}
          className="rounded-lg border border-[#dce5e0] p-1.5 text-[#50616c] transition hover:bg-[#f4f7f5] dark:border-[#2f4037] dark:text-[#9cb0a4] dark:hover:bg-[#223028]"
          title="Fechar"
        >
          <X size={15} />
        </button>
      </div>

      {draft.length > 0 ? (
        <ul className="space-y-2">
          {draft.map((column, index) => (
            <li
              key={column.key}
              className="rounded-xl border border-[#dce5e0] bg-[#f8faf9] p-2.5 dark:border-[#2f4037] dark:bg-[#121a15]"
            >
              <div className="flex flex-wrap items-start gap-2">
                <div className="flex shrink-0 flex-col gap-1">
                  <button
                    type="button"
                    onClick={() => move(index, -1)}
                    disabled={index === 0 || busy}
                    title="Subir coluna"
                    aria-label={`Subir coluna ${column.label}`}
                    className="rounded-md border border-[#dce5e0] bg-white p-1 text-[#50616c] disabled:opacity-30 dark:border-[#2f4037] dark:bg-[#18221c] dark:text-[#9cb0a4]"
                  >
                    <ArrowUp size={12} />
                  </button>
                  <button
                    type="button"
                    onClick={() => move(index, 1)}
                    disabled={index === draft.length - 1 || busy}
                    title="Descer coluna"
                    aria-label={`Descer coluna ${column.label}`}
                    className="rounded-md border border-[#dce5e0] bg-white p-1 text-[#50616c] disabled:opacity-30 dark:border-[#2f4037] dark:bg-[#18221c] dark:text-[#9cb0a4]"
                  >
                    <ArrowDown size={12} />
                  </button>
                </div>

                <div className="min-w-[150px] flex-1">
                  <Field label="Nome da coluna">
                    <input
                      value={column.label}
                      onChange={(event) => update(column.key, { label: event.target.value })}
                      className={inputClass}
                      aria-label={`Nome da coluna ${column.key}`}
                    />
                  </Field>
                  <div className="mt-1 text-[10px] text-[#667085] dark:text-[#9cb0a4]">
                    {column.apparatus} · chave: {column.key}
                  </div>
                </div>

                <label className="mt-5 inline-flex shrink-0 items-center gap-1.5 text-xs font-bold text-[#50616c] dark:text-[#9cb0a4]">
                  <input
                    type="checkbox"
                    checked={column.visible}
                    disabled={busy}
                    onChange={(event) => update(column.key, { visible: event.target.checked })}
                    title="Mostrar na tabela"
                  />
                  Visível
                </label>

                <button
                  type="button"
                  onClick={() => removeColumn(column)}
                  disabled={busy}
                  title="Remover coluna"
                  aria-label={`Remover coluna ${column.label}`}
                  className="mt-5 shrink-0 rounded-lg border border-red-200 p-1.5 text-red-600 transition hover:bg-red-50 disabled:opacity-50 dark:border-red-900 dark:text-red-300 dark:hover:bg-red-950/40"
                >
                  <Trash2 size={14} />
                </button>
              </div>
            </li>
          ))}
        </ul>
      ) : (
        <p className="text-xs italic text-[#667085] dark:text-[#9cb0a4]">
          Ainda não existem colunas extra.
        </p>
      )}

      <div className="mt-4 rounded-xl border border-dashed border-[#dce5e0] p-3 dark:border-[#2f4037]">
        <div className="mb-2 text-xs font-extrabold text-[#50616c] dark:text-[#9cb0a4]">
          Nova coluna de personal best
        </div>
        <div className="grid gap-2 sm:grid-cols-[1fr_110px_auto] sm:items-end">
          <Field label="Nome">
            <input
              value={newLabel}
              onChange={(event) => setNewLabel(event.target.value)}
              className={inputClass}
              placeholder="Ex.: Nota"
            />
          </Field>
          <Field label="Aparelho">
            <select
              value={newApparatus}
              onChange={(event) => setNewApparatus(event.target.value)}
              className={inputClass}
            >
              {PB_APPARATUS_OPTIONS.map((option) => (
                <option key={option.value} value={option.value}>{option.label}</option>
              ))}
            </select>
          </Field>
          <button
            type="button"
            onClick={addColumn}
            disabled={busy}
            className="btn-secondary whitespace-nowrap"
          >
            <Plus size={14} /> Adicionar
          </button>
        </div>
      </div>

      {error && (
        <p className="mt-3 rounded-lg bg-red-50 px-3 py-2 text-xs font-semibold text-red-700 dark:bg-red-950/50 dark:text-red-300">
          {error}
        </p>
      )}

      <div className="mt-4 flex flex-wrap justify-end gap-2">
        <button type="button" onClick={onClose} disabled={busy} className="btn-secondary">
          Cancelar
        </button>
        <button type="submit" disabled={busy} className="btn-primary">
          {busy ? 'A guardar…' : 'Guardar colunas'}
        </button>
      </div>
    </form>
  )
}
