import { X } from 'lucide-react'
import { Field } from '../ui'
import { inputClass } from '../inputStyles'

export default function SkillForm({ skillForm, setSkillForm, saveSkillForm, busy }) {
  const cancel = () => setSkillForm(null)
  const update = (key) => (event) =>
    setSkillForm((current) => ({ ...current, [key]: event.target.value }))

  return (
    <form onSubmit={saveSkillForm} className="card p-4">
      <div className="mb-3 flex items-center justify-between gap-2">
        <h3 className="text-sm font-extrabold text-[#0b6b3a] dark:text-[#4ade80]">
          {skillForm.id ? 'Editar salto' : 'Novo salto'}
        </h3>
        <button
          type="button"
          onClick={cancel}
          className="rounded-lg p-1.5 text-[#667085] hover:bg-[#e6f4ec] dark:text-[#9cb0a4] dark:hover:bg-[#23332a]"
        >
          <X size={16} />
        </button>
      </div>
      <div className="grid gap-3 sm:grid-cols-2">
        <Field label="Código">
          <input
            value={skillForm.code}
            onChange={update('code')}
            className={inputClass}
            placeholder="ex.: 8--o"
            autoFocus
          />
        </Field>
        <Field label="Nome (opcional)">
          <input
            value={skillForm.label}
            onChange={update('label')}
            className={inputClass}
            placeholder="ex.: Duplo Mortal Atrás Engrupado"
          />
        </Field>
      </div>
      <label className="mt-2 flex items-center gap-2 text-xs text-[#667085] dark:text-[#9cb0a4]">
        <input
          type="checkbox"
          checked={skillForm.archived}
          onChange={(event) =>
            setSkillForm((current) => ({ ...current, archived: event.target.checked }))
          }
        />
        Arquivado
      </label>
      <div className="mt-3 flex justify-end gap-2">
        <button type="button" onClick={cancel} className="btn-secondary" disabled={busy}>
          Cancelar
        </button>
        <button type="submit" className="btn-primary" disabled={busy}>
          {busy ? 'A guardar…' : 'Guardar salto'}
        </button>
      </div>
    </form>
  )
}
