import { Badge } from '../ui'
import { MarkToggle } from './SkillGroupCard'

// Linha compacta da vista principal: um salto marcado, o seu código/nome e
// os controlos de estado ao lado. As progressões completas ficam escondidas.
export default function TrainingSkillRow({
  skill,
  canEdit = false,
  editing = false,
  savingSkillId = '',
  onToggle,
}) {
  const interactive = editing || canEdit
  const saving = !editing && savingSkillId === skill.id

  return (
    <li className="flex flex-wrap items-center gap-3 rounded-xl border border-[#e6ede8] bg-white px-3 py-2.5 dark:border-[#2f4037] dark:bg-[#18221c]">
      <div className="min-w-0 flex-1">
        <div className="flex min-w-0 flex-wrap items-baseline gap-x-2 gap-y-0.5">
          <span className="font-mono text-sm font-bold text-[#0b6b3a] dark:text-[#4ade80]">{skill.code}</span>
          {skill.label && (
            <span className="truncate text-xs text-[#50616c] dark:text-[#9cb0a4]">{skill.label}</span>
          )}
        </div>
        {skill.group_label && (
          <span className="block truncate text-[11px] text-[#98a2b3]">{skill.group_label}</span>
        )}
      </div>

      {interactive ? (
        <span className="flex shrink-0 gap-1.5">
          <MarkToggle
            compact
            field="to_train"
            label="A treinar"
            skillCode={skill.code}
            active={!!skill.to_train}
            disabled={saving}
            onClick={() => onToggle('to_train')}
          />
          <MarkToggle
            compact
            field="performs"
            label="Realiza"
            skillCode={skill.code}
            active={!!skill.performs}
            disabled={saving}
            onClick={() => onToggle('performs')}
          />
        </span>
      ) : (
        <span className="flex shrink-0 gap-1.5">
          {skill.to_train && <Badge tone="amber">A treinar</Badge>}
          {skill.performs && <Badge tone="green">Realiza</Badge>}
        </span>
      )}
    </li>
  )
}
