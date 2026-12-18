import { useState } from 'react'
import {
  ArrowDown,
  ArrowUp,
  ChevronDown,
  ChevronRight,
  GripVertical,
  Pencil,
  Plus,
  Search,
  Trash2,
} from 'lucide-react'
import { Badge } from '../ui'
import { inputClass } from '../inputStyles'
import { skillCategoryLabel } from '../../lib/skillCategories'
import SkillGroupForm from './SkillGroupForm'
import SkillForm from './SkillForm'

const editButtonClass =
  'rounded-lg p-1.5 text-[#50616c] hover:bg-[#e6f4ec] hover:text-[#0b6b3a] dark:text-[#9cb0a4] dark:hover:bg-[#23332a] dark:hover:text-[#4ade80]'
const archiveButtonClass =
  'rounded-lg p-1.5 text-[#50616c] hover:bg-red-50 hover:text-red-700 dark:text-[#9cb0a4] dark:hover:bg-red-950/40 dark:hover:text-red-300'
const moveButtonClass =
  'rounded-lg p-1.5 text-[#50616c] hover:bg-[#e6f4ec] dark:text-[#9cb0a4] dark:hover:bg-[#23332a]'

export default function SkillGroupList({
  query,
  setQuery,
  visibleGroups,
  skillsForGroup,
  expanded,
  toggle,
  startCreateGroup,
  startCreateSkill,
  startEditGroup,
  startEditSkill,
  groupForm,
  setGroupForm,
  saveGroup,
  skillForm,
  setSkillForm,
  saveSkillForm,
  moveGroup,
  moveGroupTo,
  archive,
  busy,
}) {
  // Arrasto: origem guardada no estado local; o delta é calculado no hook
  // sobre a lista completa de grupos.
  const [draggingId, setDraggingId] = useState('')

  return (
    <>
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="relative min-w-[200px] flex-1">
          <Search size={15} className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-[#98a2b3]" />
          <input
            value={query}
            onChange={(event) => setQuery(event.target.value)}
            className={`${inputClass} pl-9`}
            placeholder="Pesquisar grupo ou salto…"
          />
        </div>
        <button type="button" onClick={startCreateGroup} className="btn-primary" disabled={busy}>
          <Plus size={16} /> Novo grupo
        </button>
      </div>

      <div className="space-y-2">
        {visibleGroups.map((group) => {
          const groupSkills = skillsForGroup(group.id)
          const isOpen = expanded.has(group.id)
          const groupBeingEdited = groupForm?.id === group.id
          const skillFormHere = skillForm && skillForm.group_id === group.id
          const dragProps = {
            draggable: true,
            onDragStart: (event) => {
              event.dataTransfer.effectAllowed = 'move'
              event.dataTransfer.setData('text/plain', group.id)
              setDraggingId(group.id)
            },
            onDragEnd: () => setDraggingId(''),
            onDragOver: (event) => event.preventDefault(),
            onDrop: (event) => {
              event.preventDefault()
              const sourceId = draggingId || event.dataTransfer.getData('text/plain')
              setDraggingId('')
              if (sourceId && sourceId !== group.id) moveGroupTo(sourceId, group.id)
            },
          }
          return (
            <div
              key={group.id}
              id={`grupo-saltos-${group.id}`}
              {...dragProps}
              className={`card scroll-mt-16 transition-opacity ${group.archived_at ? 'opacity-50' : ''} ${draggingId === group.id ? 'opacity-40' : ''} ${draggingId && draggingId !== group.id ? 'ring-1 ring-inset ring-[#0b6b3a]/30' : ''}`}
            >
              <div className="flex flex-wrap items-center justify-between gap-2 p-3">
                <div className="flex min-w-0 items-center gap-1">
                  <GripVertical size={14} className="shrink-0 cursor-grab text-[#98a2b3]" title="Arrastar para reordenar" />
                  <button type="button" onClick={() => toggle(group.id)} className="flex items-center gap-2 text-left">
                    {isOpen ? <ChevronDown size={16} /> : <ChevronRight size={16} />}
                    <span className="text-sm font-extrabold text-[#0b6b3a] dark:text-[#4ade80]">{group.label}</span>
                    <Badge tone="muted">{groupSkills.filter((skill) => !skill.archived_at).length} saltos</Badge>
                    <Badge tone={group.category ? 'green' : 'amber'}>
                      {skillCategoryLabel(group.category)}
                    </Badge>
                    {group.archived_at && <Badge tone="muted">arquivado</Badge>}
                  </button>
                </div>
                <div className="flex items-center gap-1">
                  <button
                    type="button"
                    onClick={() => moveGroup(group, -1)}
                    disabled={busy}
                    className={moveButtonClass}
                    title="Subir grupo"
                  >
                    <ArrowUp size={14} />
                  </button>
                  <button
                    type="button"
                    onClick={() => moveGroup(group, 1)}
                    disabled={busy}
                    className={moveButtonClass}
                    title="Descer grupo"
                  >
                    <ArrowDown size={14} />
                  </button>
                  <button
                    type="button"
                    onClick={() => startCreateSkill(group.id)}
                    className={editButtonClass}
                    title="Adicionar salto"
                  >
                    <Plus size={14} />
                  </button>
                  <button
                    type="button"
                    onClick={() => startEditGroup(group)}
                    className={editButtonClass}
                    title="Editar grupo"
                  >
                    <Pencil size={14} />
                  </button>
                  <button
                    type="button"
                    onClick={() => archive(!!group.archived_at, group.id, 'group')}
                    className={archiveButtonClass}
                    title={group.archived_at ? 'Restaurar' : 'Arquivar'}
                  >
                    <Trash2 size={14} />
                  </button>
                </div>
              </div>

              {groupBeingEdited && (
                <div className="border-t border-[#eef2ef] px-3 py-3 dark:border-[#26352d]">
                  <SkillGroupForm
                    groupForm={groupForm}
                    setGroupForm={setGroupForm}
                    saveGroup={saveGroup}
                    busy={busy}
                  />
                </div>
              )}

              {isOpen && (
                <div className="border-t border-[#eef2ef] px-3 pb-3 pt-2 dark:border-[#26352d]">
                  {skillFormHere && (
                    <div className="mb-3">
                      <SkillForm
                        skillForm={skillForm}
                        setSkillForm={setSkillForm}
                        saveSkillForm={saveSkillForm}
                        busy={busy}
                      />
                    </div>
                  )}
                  <table className="w-full text-left text-xs">
                    <thead>
                      <tr className="border-b border-[#eef2ef] text-[10px] uppercase tracking-wide text-[#667085] dark:border-[#26352d] dark:text-[#9cb0a4]">
                        <th className="px-2 py-1.5 font-bold">Código</th>
                        <th className="px-2 py-1.5 font-bold">Nome</th>
                        <th className="px-2 py-1.5 text-right font-bold">Ações</th>
                      </tr>
                    </thead>
                    <tbody>
                      {groupSkills.map((skill) => (
                        <tr
                          key={skill.id}
                          className={`border-b border-[#f1f5f2] last:border-0 dark:border-[#23332a] ${skill.archived_at ? 'opacity-50' : ''}`}
                        >
                          <td className="px-2 py-1.5 font-mono font-bold text-[#0b6b3a] dark:text-[#4ade80]">{skill.code}</td>
                          <td className="px-2 py-1.5 text-[#667085] dark:text-[#9cb0a4]">{skill.label || '—'}</td>
                          <td className="px-2 py-1.5">
                            <div className="flex justify-end gap-1">
                              <button
                                type="button"
                                onClick={() => startEditSkill(skill)}
                                className={editButtonClass}
                                title="Editar"
                              >
                                <Pencil size={13} />
                              </button>
                              <button
                                type="button"
                                onClick={() => archive(!!skill.archived_at, skill.id, 'skill')}
                                className={archiveButtonClass}
                                title={skill.archived_at ? 'Restaurar' : 'Arquivar'}
                              >
                                <Trash2 size={13} />
                              </button>
                            </div>
                          </td>
                        </tr>
                      ))}
                      {!groupSkills.length && (
                        <tr>
                          <td colSpan={3} className="px-2 py-3 text-center text-xs italic text-[#667085]">Sem saltos neste grupo.</td>
                        </tr>
                      )}
                    </tbody>
                  </table>
                </div>
              )}
            </div>
          )
        })}
        {!visibleGroups.length && (
          <p className="py-6 text-center text-xs text-[#667085] dark:text-[#9cb0a4]">
            Nenhum grupo corresponde à pesquisa.
          </p>
        )}
      </div>
    </>
  )
}
