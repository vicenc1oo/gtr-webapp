import { X } from 'lucide-react'
import { Field, inputClass } from '../ui'
import TenthsInput from '../TenthsInput'

// Os inputs de texto passam o evento; o TenthsInput passa directamente o valor
// (uma string de dígitos). Aceitar os dois evita o crash ao escrever a DD.
export function fieldValue(input) {
  return input && typeof input === 'object' && 'target' in input
    ? input.target.value
    : input
}

export default function JumpCatalogForm({ editing, setEditing, save, cancelEdit, busy }) {
  const update = (key) => (input) =>
    setEditing((current) => ({ ...current, [key]: fieldValue(input) }))

  return (
    <form onSubmit={save} className="card mb-4 p-4">
      <div className="mb-3 flex items-center justify-between gap-2">
        <h2 className="text-sm font-extrabold text-[#0b6b3a] dark:text-[#4ade80]">
          {editing.id ? 'Editar salto' : 'Novo salto'}
        </h2>
        <button
          type="button"
          onClick={cancelEdit}
          className="rounded-lg p-1.5 text-[#667085] transition hover:bg-[#e6f4ec] dark:text-[#9cb0a4] dark:hover:bg-[#23332a]"
          title="Fechar"
        >
          <X size={16} />
        </button>
      </div>

      <div className="grid gap-3 sm:grid-cols-2">
        <Field label="Aparelho">
          <select
            value={editing.apparatus || 'TR'}
            onChange={update('apparatus')}
            className={inputClass}
          >
            <option value="TR">Trampolim individual (TR)</option>
            <option value="DMT">Duplo-mini-trampolim (DMT)</option>
          </select>
        </Field>
        <Field label="Código">
          <input
            value={editing.code}
            onChange={update('code')}
            className={inputClass}
            placeholder="ex.: Straddle, 02/, 4-o ou 41o"
            autoFocus
          />
        </Field>
        <Field label="Nome (opcional)">
          <input
            value={editing.name}
            onChange={update('name')}
            className={inputClass}
            placeholder="ex.: Carpa Afastada"
          />
        </Field>
        <Field label="DD em décimos">
          <TenthsInput value={editing.ddTenths} onChange={update('ddTenths')} />
        </Field>
        <Field label="Notas (opcional)">
          <input
            value={editing.notes}
            onChange={update('notes')}
            className={inputClass}
            placeholder="ex.: salto de ligação"
          />
        </Field>
      </div>

      <div className="mt-3 flex justify-end gap-2">
        <button type="button" onClick={cancelEdit} className="btn-secondary" disabled={busy}>
          Cancelar
        </button>
        <button type="submit" className="btn-primary" disabled={busy}>
          {busy ? 'A guardar…' : 'Guardar salto'}
        </button>
      </div>
    </form>
  )
}
