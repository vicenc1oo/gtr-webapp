import { X } from 'lucide-react'
import { Field } from '../ui'
import { inputClass } from '../inputStyles'
import { SKILL_CATEGORIES, skillCategoryLabel, UNCATEGORIZED_ID } from '../../lib/skillCategories'

export default function SkillGroupForm({ groupForm, setGroupForm, saveGroup, busy }) {
  const cancel = () => setGroupForm(null)
  const update = (key) => (event) =>
    setGroupForm((current) => ({ ...current, [key]: event.target.value }))

  return (
    <form onSubmit={saveGroup} className="card p-4">
      <div className="mb-3 flex items-center justify-between gap-2">
        <h3 className="text-sm font-extrabold text-[#0b6b3a] dark:text-[#4ade80]">
          {groupForm.id ? 'Editar grupo' : 'Novo grupo'}
        </h3>
        <button
          type="button"
          onClick={cancel}
          className="rounded-lg p-1.5 text-[#667085] hover:bg-[#e6f4ec] dark:text-[#9cb0a4] dark:hover:bg-[#23332a]"
        >
          <X size={16} />
        </button>
      </div>
      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
        <Field label="Código (slug)">
          <input
            value={groupForm.code}
            onChange={update('code')}
            className={inputClass}
            placeholder="ex.: duplo-atras"
          />
        </Field>
        <Field label="Nome">
          <input
            value={groupForm.label}
            onChange={update('label')}
            className={inputClass}
            placeholder="ex.: Duplo Atrás"
            autoFocus
          />
        </Field>
        <Field label="Categoria">
          <select
            value={groupForm.category || UNCATEGORIZED_ID}
            onChange={update('category')}
            className={inputClass}
          >
            <option value={UNCATEGORIZED_ID}>{skillCategoryLabel(UNCATEGORIZED_ID)}</option>
            {SKILL_CATEGORIES.map((item) => (
              <option key={item.id} value={item.id}>{item.label}</option>
            ))}
          </select>
        </Field>
      </div>
      <label className="mt-2 flex items-center gap-2 text-xs text-[#667085] dark:text-[#9cb0a4]">
        <input
          type="checkbox"
          checked={groupForm.archived}
          onChange={(event) =>
            setGroupForm((current) => ({ ...current, archived: event.target.checked }))
          }
        />
        Arquivado
      </label>
      <div className="mt-3 flex justify-end gap-2">
        <button type="button" onClick={cancel} className="btn-secondary" disabled={busy}>
          Cancelar
        </button>
        <button type="submit" className="btn-primary" disabled={busy}>
          {busy ? 'A guardar…' : 'Guardar grupo'}
        </button>
      </div>
    </form>
  )
}
