import { ChevronDown, ChevronRight } from 'lucide-react'
import { Badge, Field } from '../ui'
import { inputClass } from '../inputStyles'

const ACTIVE_TONES = {
  to_train:
    'border-amber-300 bg-amber-100 text-amber-900 dark:border-amber-700 dark:bg-amber-950/60 dark:text-amber-200',
  performs:
    'border-[#0b6b3a] bg-[#e6f4ec] text-[#0b6b3a] dark:border-[#4ade80] dark:bg-[#193023] dark:text-[#4ade80]',
}
const IDLE_TONE =
  'border-[#dce5e0] bg-white text-[#667085] hover:bg-[#f4f7f5] dark:border-[#2f4037] dark:bg-[#18221c] dark:text-[#9cb0a4] dark:hover:bg-[#223028]'

export function MarkToggle({ field, active, label, onClick, disabled, skillCode, compact = false }) {
  const sizing = compact
    ? 'min-h-[40px] min-w-[76px] px-2 py-1.5 text-[11px] sm:min-h-[36px] sm:min-w-[80px]'
    : 'min-h-[44px] min-w-[96px] px-3 py-2 text-xs sm:min-h-[40px] sm:min-w-[104px]'
  return (
    <button
      type="button"
      onClick={onClick}
      disabled={disabled}
      aria-pressed={active}
      aria-label={`${label} ${skillCode}`}
      className={`inline-flex items-center justify-center rounded-xl border font-extrabold transition disabled:cursor-wait disabled:opacity-60 ${sizing} ${
        active ? ACTIVE_TONES[field] : IDLE_TONE
      }`}
    >
      {label}
    </button>
  )
}

// Um grupo colapsável da lista de saltos a treinar. Em modo de leitura os
// grupos sem marcações ficam escondidos da impressão, mas continuam visíveis
// no ecrã quando "Mostrar todos os grupos" está activo.
export default function SkillGroupCard({
  group,
  isCollapsed,
  editing,
  canEdit = false,
  onToggle,
  onUpdateNote,
  onUpdateSkill,
  onToggleMark,
  savingSkillId = '',
}) {
  const markedCount = (group.skills || []).filter((skill) => skill.to_train || skill.performs).length
  const isUnmarkedGroup = markedCount === 0

  const statusButtons = (skill) => {
    const onToggleField = editing
      ? (field) => onUpdateSkill(group.id, skill.id, { [field]: !skill[field] })
      : (field) => onToggleMark(skill.id, field)
    return (
      <span className="flex flex-wrap gap-2">
        <MarkToggle
          field="to_train"
          label="A treinar"
          skillCode={skill.code}
          active={!!skill.to_train}
          disabled={!editing && savingSkillId === skill.id}
          onClick={() => onToggleField('to_train')}
        />
        <MarkToggle
          field="performs"
          label="Realiza"
          skillCode={skill.code}
          active={!!skill.performs}
          disabled={!editing && savingSkillId === skill.id}
          onClick={() => onToggleField('performs')}
        />
      </span>
    )
  }

  return (
    <div className={`card w-full overflow-hidden ${isUnmarkedGroup && !editing ? 'no-print' : ''}`}>
      <button
        type="button"
        onClick={() => onToggle(group.id)}
        className="grid w-full grid-cols-1 gap-2 px-4 py-3 text-left transition hover:bg-[#f4f7f5] sm:grid-cols-[minmax(0,1fr)_auto] sm:items-center sm:gap-3 dark:hover:bg-[#223028]"
        aria-expanded={!isCollapsed}
      >
        <span className="flex min-w-0 items-center gap-2">
          {isCollapsed ? <ChevronRight size={18} className="shrink-0" /> : <ChevronDown size={18} className="shrink-0" />}
          <span className="truncate text-sm font-extrabold text-[#0b6b3a] dark:text-[#4ade80]">{group.label}</span>
        </span>
        {/* Larguras fixas/iguais mantêm os contadores alinhados entre grupos. */}
        <span className="grid w-full grid-cols-2 gap-1.5 sm:flex sm:w-auto sm:shrink-0">
          <Badge tone="muted" className="w-full justify-center whitespace-nowrap tabular-nums sm:w-[104px]">
            {(group.skills || []).filter((skill) => skill.to_train).length} a treinar
          </Badge>
          <Badge tone="green" className="w-full justify-center whitespace-nowrap tabular-nums sm:w-[104px]">
            {(group.skills || []).filter((skill) => skill.performs).length} realiza
          </Badge>
        </span>
      </button>

      {!isCollapsed && (
        <div className="border-t border-[#eef2ef] px-4 pb-4 pt-3 dark:border-[#26352d]">
          {editing && (
            <div className="mb-3">
              <Field label="Notas do grupo">
                <textarea
                  rows={2}
                  value={group.notes || ''}
                  onChange={(event) => onUpdateNote(group.id, event.target.value)}
                  className={inputClass}
                />
              </Field>
            </div>
          )}
          {!editing && group.notes && (
            <p className="mb-3 text-xs italic text-[#667085] dark:text-[#9cb0a4]">{group.notes}</p>
          )}

          {/* Desktop: tabela; mobile: cards */}
          <div className="hidden sm:block">
            <table className="w-full text-left text-sm">
              <thead>
                <tr className="border-b border-[#eef2ef] text-[11px] uppercase tracking-wide text-[#667085] dark:border-[#26352d] dark:text-[#9cb0a4]">
                  <th className="px-2 py-2 font-bold">Salto</th>
                  <th className="px-2 py-2 text-center font-bold">Estado</th>
                </tr>
              </thead>
              <tbody>
                {group.skills.map((skill) => (
                  <tr key={skill.id} className="border-b border-[#f1f5f2] last:border-0 dark:border-[#23332a]">
                    <td className="px-2 py-2">
                      <span className="font-mono text-sm font-bold text-[#0b6b3a] dark:text-[#4ade80]">{skill.code}</span>
                      {skill.label && <span className="ml-2 text-[#667085] dark:text-[#9cb0a4]">{skill.label}</span>}
                    </td>
                    {editing || canEdit ? (
                      <td className="px-2 py-2 text-center">{statusButtons(skill)}</td>
                    ) : (
                      <td className="px-2 py-2 text-center">
                        <span className="flex justify-center gap-1.5">
                          {skill.to_train && <Badge tone="amber">A treinar</Badge>}
                          {skill.performs && <Badge tone="green">Realiza</Badge>}
                          {!skill.to_train && !skill.performs && <span className="text-xs text-[#98a2b3]">—</span>}
                        </span>
                      </td>
                    )}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          {/* Mobile: lista de cards */}
          <ul className="space-y-2 sm:hidden">
            {group.skills.map((skill) => (
              <li key={skill.id} className="flex flex-col gap-3 rounded-xl border border-[#eef2ef] bg-white px-3 py-3 dark:border-[#26352d] dark:bg-[#18221c]">
                <div className="min-w-0">
                  <span className="font-mono text-sm font-bold text-[#0b6b3a] dark:text-[#4ade80]">{skill.code}</span>
                  {skill.label && <p className="truncate text-xs text-[#667085] dark:text-[#9cb0a4]">{skill.label}</p>}
                </div>
                {editing || canEdit ? (
                  statusButtons(skill)
                ) : (
                  <span className="flex shrink-0 gap-1.5">
                    {skill.to_train && <Badge tone="amber">A treinar</Badge>}
                    {skill.performs && <Badge tone="green">Realiza</Badge>}
                  </span>
                )}
              </li>
            ))}
          </ul>
        </div>
      )}
    </div>
  )
}
