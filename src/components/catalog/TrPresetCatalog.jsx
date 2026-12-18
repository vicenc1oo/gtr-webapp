import { useState } from 'react'
import { ArrowDown, ArrowUp, Check, Pencil, Plus, Search, Trash2, X } from 'lucide-react'
import { scrollToId } from '../../lib/scroll'
import { CATEGORIES } from '../../lib/categories'
import { formatDifficulty, sumSeriesDifficulty } from '../../lib/difficulty'
import {
  formatTrHd,
  isValidTrHdInput,
  normalizeTrScore,
  resolveTrFinalScore,
} from '../../lib/trScores'
import ElementsEditor from '../series/ElementsEditor'
import { Badge, Field } from '../ui'
import { inputClass } from '../inputStyles'
import CatalogNotice from './CatalogNotice'

// As séries TR geridas aqui alimentam o seletor de F1/F2/2.º Plano da ficha.
// A DD é sempre derivada dos 10 elementos e o bónus de série é aplicado por
// ginasta, consoante o sexo — por isso a pré-visualização mostra só a DD base.
function summaryFor(preset) {
  const score = normalizeTrScore(preset)
  const dd = sumSeriesDifficulty(Array.isArray(preset.elements) ? preset.elements : [])
  const final = resolveTrFinalScore({
    score,
    dd,
    execTarget: preset.exec_target,
  })
  return { dd, final }
}

export default function TrPresetCatalog({
  presets,
  automaticIds = new Set(),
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
  // Reordenar por arrasto: o delta é calculado dentro do grupo da origem.
  const groupOf = (preset) =>
    presets.filter(
      (item) => item.division === preset.division && item.category === preset.category,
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

  const formScore = normalizeTrScore(editing?.score)
  const formDd = sumSeriesDifficulty(Array.isArray(editing?.elements) ? editing.elements : [])
  const formFinal = resolveTrFinalScore({
    score: formScore,
    dd: formDd,
    execTarget: editing?.execTarget ?? '',
  })

  // Abrir o editor faz a página deslizar até ao formulário, que vive no topo
  // da lista — em mobile, clicar editar e não o ver parece que nada aconteceu.
  const openEditor = (payload) => {
    startEdit(payload)
    scrollToId('editor-series-tr')
  }

  const updateScore = (key, value) =>
    setEditing((current) => ({
      ...current,
      score: { ...normalizeTrScore(current?.score), [key]: value },
    }))

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <h2 className="text-sm font-extrabold text-[#0b6b3a] dark:text-[#4ade80]">Séries TR</h2>
          <p className="text-[11px] text-[#667085] dark:text-[#9cb0a4]">
            {presets.length} séries · disponíveis em F1, F2 e 2.º Plano; a DD é calculada a partir
            dos 10 elementos.
          </p>
        </div>
        <button type="button" onClick={() => { startCreate(); scrollToId('editor-series-tr') }} disabled={busy} className="btn-primary">
          <Plus size={15} /> Nova série
        </button>
      </div>

      {notice && <CatalogNotice tone="success">{notice}</CatalogNotice>}
      {formError && <CatalogNotice tone="error">{formError}</CatalogNotice>}

      {editing && (
        <div id="editor-series-tr" className="scroll-mt-16">
        <form onSubmit={save} className="card space-y-3 p-4">
          <div className="flex items-center justify-between">
            <h3 className="text-sm font-extrabold text-[#0b6b3a] dark:text-[#4ade80]">
              {editing.id ? 'Editar série TR' : 'Nova série TR'}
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
            <Field label="Execução alvo">
              <input
                value={editing.execTarget}
                onChange={(event) => setEditing({ ...editing, execTarget: event.target.value })}
                className={inputClass}
                placeholder="Ex.: 8.5"
              />
            </Field>
            <Field label="Observações">
              <input
                value={editing.note}
                onChange={(event) => setEditing({ ...editing, note: event.target.value })}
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
              (Divisão + Escalão).
            </p>
          </div>

          <ElementsEditor
            value={editing.elements || []}
            onChange={(elements) => setEditing({ ...editing, elements })}
            catalog={jumpCatalog}
          />

          <div className="space-y-2 rounded-xl bg-[#f4f7f5] p-3 dark:bg-[#121a15]">
            <div className="grid gap-2 sm:grid-cols-4">
              <Field label="TOF">
                <input
                  value={formScore.tof}
                  onChange={(event) => updateScore('tof', event.target.value)}
                  className={inputClass}
                  placeholder="Ex.: 18.4"
                />
              </Field>
              <Field label="TOF (crono)">
                <input
                  value={formScore.tofCrono}
                  onChange={(event) => updateScore('tofCrono', event.target.value)}
                  className={inputClass}
                  placeholder="Ex.: 19.1"
                />
              </Field>
              <Field label="HD">
                <input
                  value={formScore.hd}
                  onChange={(event) => {
                    if (isValidTrHdInput(event.target.value)) updateScore('hd', event.target.value)
                  }}
                  onBlur={() => updateScore('hd', formatTrHd(formScore.hd))}
                  className={inputClass}
                  inputMode="decimal"
                  placeholder="0–10"
                  title="Valor entre 0 e 10, com até uma casa decimal"
                />
                <span className="mt-1 block text-[10px] text-[#667085] dark:text-[#9cb0a4]">
                  0–10 · máx. 1 casa decimal
                </span>
              </Field>
              <Field label="Nota final">
                <input
                  value={formScore.finalScoreManual}
                  onChange={(event) => updateScore('finalScoreManual', event.target.value)}
                  className={inputClass}
                  placeholder="Calculada automaticamente"
                />
              </Field>
            </div>
            <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-[11px] font-semibold text-[#50616c] dark:text-[#9cb0a4]">
              <span>
                DD da série: <strong>{formatDifficulty(formDd) || '—'}</strong>
              </span>
              {formFinal.value && (
                <span>
                  Nota final: <strong>{formFinal.value}</strong>
                  {formFinal.isManual ? ' (manual)' : ''}
                </span>
              )}
            </div>
            <p className="text-[10px] text-[#667085] dark:text-[#9cb0a4]">
              Nota final = TOF + DD + 2×Execução alvo + HD. O bónus de série é somado por ginasta
              na ficha, consoante o sexo.
            </p>
          </div>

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
              placeholder="Pesquisar séries TR…"
            />
          </div>
          <Badge tone="muted">{filtered.length} séries</Badge>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-left text-sm">
            <thead>
              <tr className="border-b border-[#eef2ef] text-[11px] uppercase tracking-wide text-[#667085] dark:border-[#26352d] dark:text-[#9cb0a4]">
                {['Div.', 'Escalão', 'Série', 'DD', 'Execução', 'Nota final', 'Estado', 'Ações'].map((heading) => (
                  <th key={heading} className="px-2 py-2 font-bold">{heading}</th>
                ))}
              </tr>
            </thead>
            <tbody>
              {filtered.map((preset) => {
                const { dd, final } = summaryFor(preset)
                return (
                  <tr
                    key={preset.id}
                    draggable={Boolean(move)}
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
                    <td className="px-2 py-2">
                      <span className="font-semibold">{preset.label}</span>
                      <span className="ml-1 font-mono text-[10px] text-[#667085]">{preset.code}</span>
                      {(() => {
                        // Posição dentro do grupo (Divisão + Escalão).
                        const group = presets.filter(
                          (item) => item.division === preset.division && item.category === preset.category,
                        )
                        const position = group.indexOf(preset) + 1
                        return (
                          <span className="ml-1 text-[10px] font-bold text-[#98a2b3]" title="Posição no grupo — muda com as setas ↑/↓ nas Ações">
                            {position}ª/{group.length}
                          </span>
                        )
                      })()}
                      {automaticIds.has(preset.id) && (
                        <span
                          className="ml-1"
                          title="Série escolhida por omissão na ficha desta divisão/escalão."
                        >
                          <Badge tone="amber">Automática</Badge>
                        </span>
                      )}
                      {preset.is_custom && (
                        <span className="ml-1">
                          <Badge tone="muted">Preset</Badge>
                        </span>
                      )}
                    </td>
                    <td className="whitespace-nowrap px-2 py-2">{formatDifficulty(dd) || '—'}</td>
                    <td className="whitespace-nowrap px-2 py-2 text-xs text-[#667085] dark:text-[#9cb0a4]">
                      {preset.exec_target || '—'}
                    </td>
                    <td className="whitespace-nowrap px-2 py-2 text-xs">
                      {final.value || '—'}
                      {final.isManual ? ' (manual)' : ''}
                    </td>
                    <td className="px-2 py-2">
                      <Badge tone={preset.is_active === false ? 'muted' : 'green'}>
                        {preset.is_active === false ? 'Inativa' : 'Ativa'}
                      </Badge>
                    </td>
                    <td className="px-2 py-2">
                      <div className="flex justify-end gap-1">
                        <button type="button" onClick={() => move(preset, -1)} disabled={busy} className="rounded-lg p-1.5 text-[#50616c] hover:bg-[#e6f4ec] dark:text-[#9cb0a4] dark:hover:bg-[#23332a]" title="Subir no grupo (Divisão + Escalão)">
                          <ArrowUp size={14} />
                        </button>
                        <button type="button" onClick={() => move(preset, 1)} disabled={busy} className="rounded-lg p-1.5 text-[#50616c] hover:bg-[#e6f4ec] dark:text-[#9cb0a4] dark:hover:bg-[#23332a]" title="Descer no grupo (Divisão + Escalão)">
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
                )
              })}
              {!filtered.length && (
                <tr>
                  <td colSpan={8} className="px-2 py-8 text-center text-xs text-[#667085]">
                    Ainda não há séries TR. Importa os presets do HTML antigo ou cria uma série nova.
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
