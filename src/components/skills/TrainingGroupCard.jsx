import { ChevronDown, ChevronRight } from 'lucide-react'
import { Field } from '../ui'
import { inputClass } from '../inputStyles'
import { groupMarkSummary } from '../../lib/skillCategories'
import { MarkToggle } from './SkillGroupCard'
import TrainingSkillRow from './TrainingSkillRow'

// O grupo é o salto principal. Por omissão mostra só o nome e o estado; as
// progressões (códigos FIG do catálogo) ficam escondidas até expandir.
export default function TrainingGroupCard({
  group,
  expanded = false,
  editing = false,
  canEdit = false,
  savingSkillId = '',
  savingGroupId = '',
  onToggle,
  onToggleGroup,
  onToggleSkill,
  onUpdateNote,
}) {
  const summary = groupMarkSummary(group)
  const visibleSkills = group.skills || []
  const disabled = savingGroupId === group.id

  return (
    <div className="card w-full overflow-hidden">
      <div className="flex flex-wrap items-center gap-2 px-3 py-2.5">
        <button
          type="button"
          onClick={() => onToggle(group.id)}
          aria-expanded={expanded}
          className="flex min-h-[40px] min-w-0 flex-1 items-center gap-2 rounded-xl text-left transition hover:bg-[#f4f7f5] dark:hover:bg-[#223028]"
        >
          {expanded ? <ChevronDown size={18} className="shrink-0" /> : <ChevronRight size={18} className="shrink-0" />}
          <span className="min-w-0">
            <span className="block truncate text-sm font-extrabold text-[#0b6b3a] dark:text-[#4ade80]">
              {group.label}
            </span>
            <span className="block text-[11px] text-[#98a2b3]">
              {summary.markedCount}/{summary.total} progressões marcadas
            </span>
          </span>
        </button>

        {editing || canEdit ? (
          <span className="flex shrink-0 gap-1.5">
            <MarkToggle
              compact
              field="to_train"
              label="A treinar"
              skillCode={group.label}
              active={summary.toTrain}
              disabled={disabled}
              onClick={() => onToggleGroup(group, 'to_train')}
            />
            <MarkToggle
              compact
              field="performs"
              label="Realiza"
              skillCode={group.label}
              active={summary.performs}
              disabled={disabled}
              onClick={() => onToggleGroup(group, 'performs')}
            />
          </span>
        ) : (
          <span className="flex shrink-0 gap-1.5">
            {summary.toTrain && <span className="rounded-full bg-amber-100 px-2 py-0.5 text-[11px] font-bold text-amber-800 dark:bg-amber-950/60 dark:text-amber-300">A treinar</span>}
            {summary.performs && <span className="rounded-full bg-[#e6f4ec] px-2 py-0.5 text-[11px] font-bold text-[#0b6b3a] dark:bg-[#193023] dark:text-[#4ade80]">Realiza</span>}
          </span>
        )}
      </div>

      {expanded && (
        <div className="space-y-2 border-t border-[#eef2ef] px-3 pb-3 pt-2.5 dark:border-[#26352d]">
          {editing && (
            <Field label="Notas do salto principal">
              <textarea
                rows={2}
                value={group.notes || ''}
                onChange={(event) => onUpdateNote(group.id, event.target.value)}
                className={inputClass}
              />
            </Field>
          )}
          {!editing && group.notes && (
            <p className="text-xs italic text-[#667085] dark:text-[#9cb0a4]">{group.notes}</p>
          )}

          {visibleSkills.length ? (
            <ul className="space-y-1.5">
              {visibleSkills.map((skill) => (
                <TrainingSkillRow
                  key={skill.id}
                  skill={skill}
                  canEdit={canEdit}
                  editing={editing}
                  savingSkillId={savingSkillId}
                  onToggle={(field) => onToggleSkill(skill, field)}
                />
              ))}
            </ul>
          ) : (
            <p className="py-2 text-center text-xs italic text-[#98a2b3]">
              Sem progressões marcadas neste salto.
            </p>
          )}
        </div>
      )}
    </div>
  )
}
