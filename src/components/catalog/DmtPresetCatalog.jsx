import { useState } from 'react'
import { ArrowDown, ArrowUp, Check, Pencil, Plus, Search, Trash2, X } from 'lucide-react'
import { scrollToId } from '../../lib/scroll'
import { CATEGORIES } from '../../lib/categories'
import DmtSeriesEditor from '../series/DmtSeriesEditor'
import { Badge, Field } from '../ui'
import { inputClass } from '../inputStyles'
import CatalogNotice from './CatalogNotice'

// As séries DMT passam a ser geridas aqui, tal como as séries de TR já eram
// geridas pelos seeds: divisão/escalão/passagem, elementos e nota final alvo.
export default function DmtPresetCatalog({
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
  jumpCatalog = [],
}) {
  // Abrir o editor faz a página deslizar até ao formulário (topo da lista).
  const openEditor = (payload) => {
    startEdit(payload)
    scrollToId('editor-series-dmt')
  }

  // Reordenar por arrasto: o delta é calculado dentro do grupo da origem
  // (Divisão + Escalão + Passagem).
  const groupOf = (preset) =>
    presets.filter(
      (item) =>
        item.division === preset.division &&
        item.category === preset.category &&
        item.pass === preset.pass,
    )
  const [draggingId, setDraggingId] = useState('')

  const handleDrop = (target) => {
    const sourceId = draggingId
    setDraggingId('')
    if (!sourceId || sourceId === target.id) return
    const source = presets.find((item) => item.id === sourceId)
    if (!source) return
    const group = groupOf(source)
    const from = group.findIndex((item) => item.id === sourceId)
    const to = group.indexOf(target)
    if (from === -1 || to === -1) return
    move(source, to - from)
  }

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <h2 className="text-sm font-extrabold text-[#0b6b3a] dark:text-[#4ade80]">Séries DMT</h2>
          <p className="text-[11px] text-[#667085] dark:text-[#9cb0a4]">
            {presets.length} séries · as observações aqui definidas são o valor por omissão de cada ginasta.
          </p>
        </div>
        <button type="button" onClick={() => { startCreate(); scrollToId('editor-series-dmt') }} disabled={busy} className="btn-primary">
          <Plus size={15} /> Nova série
        </button>
      </div>

      {notice && <CatalogNotice tone="success">{notice}</CatalogNotice>}
      {formError && <CatalogNotice tone="error">{formError}</CatalogNotice>}

      {editing && (
        <div id="editor-series-dmt" className="scroll-mt-16">
        <form onSubmit={save} className="card space-y-3 p-4">
          <div className="flex items-center justify-between">
            <h3 className="text-sm font-extrabold text-[#0b6b3a] dark:text-[#4ade80]">
              {editing.id ? 'Editar série DMT' : 'Nova série DMT'}
            </h3>
            <button type="button" onClick={cancelEdit} className="rounded-lg p-1.5 text-[#667085] hover:bg-[#e6f4ec] dark:text-[#9cb0a4] dark:hover:bg-[#23332a]">
              <X size={16} />
            </button>
          </div>

          <div className="grid gap-2 sm:grid-cols-3">
            <Field label="Divisão">
              <select
                value={editing.division}
                onChange={(event) => setEditing({ ...editing, division: event.target.value })}
                className={inputClass}
              >
                <option value="Base">Base</option>
                <option value="1ª">1.ª</option>
              </select>
            </Field>
            <Field label="Escalão">
              <select
                value={editing.category}
                onChange={(event) => setEditing({ ...editing, category: event.target.value })}
                className={inputClass}
              >
                {CATEGORIES.map((category) => (
                  <option key={category} value={category}>{category}</option>
                ))}
              </select>
            </Field>
            <Field label="Passagem">
              <select
                value={editing.pass}
                onChange={(event) => setEditing({ ...editing, pass: event.target.value })}
                className={inputClass}
              >
                <option value="F1">F1</option>
                <option value="F2">F2</option>
              </select>
            </Field>
            <Field label="Nome da série">
              <input
                value={editing.label}
                onChange={(event) => setEditing({ ...editing, label: event.target.value })}
                className={inputClass}
              />
            </Field>
            <Field label="Código (opcional)">
              <input
                value={editing.code}
                onChange={(event) => setEditing({ ...editing, code: event.target.value })}
                className={inputClass}
                placeholder="Gerado automaticamente se vazio"
                readOnly={Boolean(editing.id)}
                title={editing.id ? 'O código não pode ser alterado depois de criado.' : undefined}
              />
              {editing.id && (
                <span className="mt-1 block text-[10px] text-[#667085] dark:text-[#9cb0a4]">
                  O código identifica a série nas fichas e não pode ser alterado.
                </span>
              )}
            </Field>
            <Field label="Observações">
              <input
                value={editing.meta}
                onChange={(event) => setEditing({ ...editing, meta: event.target.value })}
                className={inputClass}
                placeholder="Texto livre da secção DMT"
              />
            </Field>
            <Field label="Execução alvo">
              <input
                value={editing.exec}
                onChange={(event) => setEditing({ ...editing, exec: event.target.value })}
                className={inputClass}
              />
            </Field>
            <Field label="Ativa">
              <label className="flex h-[42px] items-center gap-2 text-xs font-semibold">
                <input
                  type="checkbox"
                  checked={editing.isActive}
                  onChange={(event) => setEditing({ ...editing, isActive: event.target.checked })}
                />
                Disponível nas fichas
              </label>
            </Field>
            <p className="text-[11px] text-[#667085] dark:text-[#9cb0a4] sm:col-span-2">
              A posição da série na lista gere-se na tabela abaixo, com as setas
              ↑/↓ — uma série nova fica na última posição do seu grupo
              (Divisão + Escalão + Passagem).
            </p>
          </div>

          <DmtSeriesEditor
            value={editing}
            onChange={(next) => setEditing({ ...editing, ...next })}
            catalog={jumpCatalog}
            category={editing.category}
          />

          <div className="flex justify-end gap-2">
            <button type="button" onClick={cancelEdit} className="btn-secondary" disabled={busy}>Cancelar</button>
            <button type="submit" className="btn-primary" disabled={busy}>
              {busy ? 'A guardar…' : 'Guardar série'}
            </button>
          </div>
        </form>
        </div>
      )}

      <div className="card p-3">
        <div className="mb-3 flex flex-wrap items-center gap-2">
          <div className="relative min-w-[200px] flex-1">
            <Search size={15} className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-[#98a2b3]" />
            <input
              value={query}
              onChange={(event) => setQuery(event.target.value)}
              className={`${inputClass} pl-9`}
              placeholder="Pesquisar séries DMT…"
            />
          </div>
          <Badge tone="muted">{filtered.length} séries</Badge>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-left text-sm">
            <thead>
              <tr className="border-b border-[#eef2ef] text-[11px] uppercase tracking-wide text-[#667085] dark:border-[#26352d] dark:text-[#9cb0a4]">
                {['Div.', 'Escalão', 'Passagem', 'Série', 'Observações', 'Estado', 'Ações'].map((heading) => (
                  <th key={heading} className="px-2 py-2 font-bold">{heading}</th>
                ))}
              </tr>
            </thead>
            <tbody>
              {filtered.map((preset) => (
                <tr
                  key={preset.id}
                  draggable
                  onDragStart={(event) => {
                    event.dataTransfer.effectAllowed = 'move'
                    event.dataTransfer.setData('text/plain', preset.id)
                    setDraggingId(preset.id)
                  }}
                  onDragEnd={() => setDraggingId('')}
                  onDragOver={(event) => event.preventDefault()}
                  onDrop={(event) => {
                    event.preventDefault()
                    if (!draggingId) {
                      const sourceId = event.dataTransfer.getData('text/plain')
                      if (sourceId) setDraggingId(sourceId)
                    }
                    handleDrop(preset)
                  }}
                  className={`border-b border-[#f1f5f2] last:border-0 transition-opacity dark:border-[#23332a] ${draggingId === preset.id ? 'opacity-40' : ''} ${draggingId && draggingId !== preset.id ? 'ring-1 ring-inset ring-[#0b6b3a]/30' : ''}`}
                >
                  <td className="px-2 py-2">{preset.division}</td>
                  <td className="px-2 py-2">{preset.category}</td>
                  <td className="px-2 py-2 font-bold">{preset.pass}</td>
                  <td className="px-2 py-2">
                    <span className="font-semibold">{preset.label}</span>
                    <span className="ml-1 font-mono text-[10px] text-[#667085]">{preset.code}</span>
                    {(() => {
                      // Posição dentro do grupo (Divisão + Escalão + Passagem).
                      const group = presets.filter(
                        (item) =>
                          item.division === preset.division &&
                          item.category === preset.category &&
                          item.pass === preset.pass,
                      )
                      const position = group.indexOf(preset) + 1
                      return (
                        <span className="ml-1 text-[10px] font-bold text-[#98a2b3]" title="Posição no grupo — muda com as setas ↑/↓ nas Ações">
                          {position}ª/{group.length}
                        </span>
                      )
                    })()}
                  </td>
                  <td className="max-w-[220px] truncate px-2 py-2 text-xs text-[#667085] dark:text-[#9cb0a4]">
                    {preset.meta || '—'}
                  </td>
                  <td className="px-2 py-2">
                    <Badge tone={preset.is_active === false ? 'muted' : 'green'}>
                      {preset.is_active === false ? 'Inativa' : 'Ativa'}
                    </Badge>
                  </td>
                  <td className="px-2 py-2">
                    <div className="flex justify-end gap-1">
                      <button type="button" onClick={() => move(preset, -1)} disabled={busy} className="rounded-lg p-1.5 text-[#50616c] hover:bg-[#e6f4ec] dark:text-[#9cb0a4] dark:hover:bg-[#23332a]" title="Subir no grupo (Divisão + Escalão + Passagem)">
                        <ArrowUp size={14} />
                      </button>
                      <button type="button" onClick={() => move(preset, 1)} disabled={busy} className="rounded-lg p-1.5 text-[#50616c] hover:bg-[#e6f4ec] dark:text-[#9cb0a4] dark:hover:bg-[#23332a]" title="Descer no grupo (Divisão + Escalão + Passagem)">
                        <ArrowDown size={14} />
                      </button>
                      <button type="button" onClick={() => toggleActive(preset)} disabled={busy} className="rounded-lg p-1.5 text-[#50616c] hover:bg-[#e6f4ec] dark:text-[#9cb0a4] dark:hover:bg-[#23332a]" title={preset.is_active === false ? 'Ativar' : 'Desativar'}>
                        <Check size={14} />
                      </button>
                      <button type="button" onClick={() => openEditor(preset)} disabled={busy} className="rounded-lg p-1.5 text-[#50616c] hover:bg-[#e6f4ec] dark:text-[#9cb0a4] dark:hover:bg-[#23332a]" title="Editar">
                        <Pencil size={14} />
                      </button>
                      <button type="button" onClick={() => remove(preset)} disabled={busy} className="rounded-lg p-1.5 text-red-600 hover:bg-red-50 disabled:opacity-40 dark:hover:bg-red-950/40" title="Apagar">
                        <Trash2 size={14} />
                      </button>
                    </div>
                  </td>
                </tr>
              ))}
              {!filtered.length && (
                <tr>
                  <td colSpan={7} className="px-2 py-8 text-center text-xs text-[#667085]">
                    Ainda não há séries DMT. Importa os presets do HTML antigo ou cria uma série nova.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  )
}
