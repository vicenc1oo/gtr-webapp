import { useEffect, useMemo, useState } from 'react'
import { ChevronsDownUp, ChevronsUpDown, Pencil, Search, X } from 'lucide-react'
import { useAthleteSkills } from '../hooks/useAthleteSkills'
import { useAthleteSkillsEditor } from '../hooks/useAthleteSkillsEditor'
import {
  bucketSkillGroups,
  countGroupsByCategory,
  filterGroupsByMark,
  hasMarkedSkills,
  skillCategoryLabel,
  SKILL_CATEGORIES,
  SKILL_FILTERS,
  UNCATEGORIZED_ID,
} from '../lib/skillCategories'
import { inputClass } from './inputStyles'
import TrainingGroupCard from './skills/TrainingGroupCard'
import SkillsPrintView from './skills/SkillsPrintView'

const FILTER_BUTTON_BASE =
  'inline-flex items-center rounded-full px-2.5 py-0.5 text-[11px] font-bold uppercase transition'
const FILTER_BUTTON_IDLE =
  'bg-slate-100 text-slate-600 hover:bg-slate-200 dark:bg-slate-800 dark:text-slate-300 dark:hover:bg-slate-700'
const FILTER_BUTTON_ACTIVE = {
  [SKILL_FILTERS.TO_TRAIN]:
    'bg-amber-100 text-amber-900 ring-1 ring-amber-300 dark:bg-amber-950/60 dark:text-amber-200 dark:ring-amber-700',
  [SKILL_FILTERS.PERFORMS]:
    'bg-[#e6f4ec] text-[#0b6b3a] ring-1 ring-[#0b6b3a] dark:bg-[#193023] dark:text-[#4ade80] dark:ring-[#4ade80]',
  [SKILL_FILTERS.ALL]:
    'bg-slate-200 text-slate-800 ring-1 ring-slate-400 dark:bg-slate-700 dark:text-slate-100 dark:ring-slate-500',
}

export default function AthleteSkillsSection({ athleteId, groups, skills, canEdit, exportRowsRef }) {
  const {
    marks,
    notes,
    loading,
    error,
    quickError,
    savingSkillId,
    savingGroupId,
    toggleMark,
    toggleGroupMark,
    merged,
    summary,
    load,
  } = useAthleteSkills({ athleteId, groups, skills, exportRowsRef })
  const {
    editing,
    draft,
    saving,
    actionError,
    startEdit,
    cancelEdit,
    updateSkill,
    updateGroupNote,
    save,
  } = useAthleteSkillsEditor({ athleteId, groups, skills, marks, notes, load })

  const [query, setQuery] = useState('')
  // null = escolha automática: com saltos a treinar, abre essa vista; senão
  // abre todos os marcados. Um clique num total fixa a escolha do utilizador.
  const [quickFilter, setQuickFilter] = useState(null)
  // Os saltos principais começam todos recolhidos: as progressões só aparecem
  // quando o treinador abre aquele salto.
  const [expanded, setExpanded] = useState(() => new Set())
  // Enquanto não há escolha explícita, abre a primeira categoria com saltos.
  const [chosenCategory, setChosenCategory] = useState(null)

  useEffect(() => {
    setQuickFilter(null)
    setChosenCategory(null)
    setQuery('')
    setExpanded(new Set())
  }, [athleteId])

  const toggleGroup = (id) => {
    setExpanded((current) => {
      const next = new Set(current)
      if (next.has(id)) next.delete(id)
      else next.add(id)
      return next
    })
  }

  const expandAll = () =>
    setExpanded(new Set((editing ? draft : merged).map((group) => group.id)))
  const collapseAll = () => setExpanded(new Set())

  const handleStartEdit = () => {
    startEdit()
    setExpanded(new Set(groups.map((group) => group.id)))
  }

  // As linhas de exportação vêm de `merged` no hook e não dependem do
  // separador activo, da pesquisa ou de as progressões estarem abertas.
  const mainGroups = useMemo(() => merged.filter(hasMarkedSkills), [merged])
  const effectiveFilter = quickFilter ?? (summary.toTrain > 0 ? SKILL_FILTERS.TO_TRAIN : SKILL_FILTERS.ALL)
  const filteredGroups = useMemo(
    () => filterGroupsByMark(merged, effectiveFilter),
    [merged, effectiveFilter],
  )
  const counts = useMemo(() => countGroupsByCategory(filteredGroups), [filteredGroups])
  const categories = useMemo(
    () => [
      ...SKILL_CATEGORIES,
      ...(counts[UNCATEGORIZED_ID] > 0 ? [{ id: UNCATEGORIZED_ID, label: skillCategoryLabel(UNCATEGORIZED_ID) }] : []),
    ],
    [counts],
  )
  const category =
    chosenCategory && categories.some((item) => item.id === chosenCategory)
      ? chosenCategory
      : (categories.find((item) => counts[item.id] > 0)?.id ?? SKILL_CATEGORIES[0].id)

  const needle = query.trim().toLowerCase()
  const visibleGroups = useMemo(() => {
    // Em edição mostramos todos os grupos do catálogo; na leitura o filtro
    // "saltos principais" inclui também os grupos sem marcações.
    const sourceGroups = editing ? draft || [] : filteredGroups
    const inCategory = editing ? sourceGroups : bucketSkillGroups(sourceGroups).get(category) || []
    if (!needle) return inCategory
    return inCategory.filter((group) =>
      `${group.label} ${(group.skills || []).map((skill) => `${skill.code} ${skill.label}`).join(' ')}`
        .toLowerCase()
        .includes(needle),
    )
  }, [editing, draft, filteredGroups, category, needle])

  const toggleRow = (skill, field) => {
    if (editing) updateSkill(skill.group_id, skill.id, { [field]: !skill[field] })
    else toggleMark(skill.id, field)
  }

  const toggleMain = (group, field) => {
    if (!editing) {
      toggleGroupMark(group.id, field)
      return
    }
    const active = (group.skills || []).some((skill) => skill[field])
    for (const skill of group.skills || []) {
      updateSkill(group.id, skill.id, { [field]: !active })
    }
  }

  if (loading) {
    return <p className="text-xs italic text-[#667085]">A carregar saltos a treinar…</p>
  }

  if (error) {
    return <p className="text-xs text-red-700">{error}</p>
  }

  // A vista interactiva fica escondida no PDF; a vista de impressão é irmã.
  return [
    <div key="interactive" className="no-print space-y-4" data-skills-interactive="">
      {(actionError || quickError) && (
        <p className="rounded-xl bg-red-50 px-3 py-2 text-xs font-semibold text-red-700 dark:bg-red-950/40 dark:text-red-300">
          {actionError || quickError}
        </p>
      )}

      {/* Cabeçalho / resumo */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-2" role="group" aria-label="Filtrar saltos por estado">
          <button
            type="button"
            onClick={() => setQuickFilter(SKILL_FILTERS.TO_TRAIN)}
            aria-pressed={effectiveFilter === SKILL_FILTERS.TO_TRAIN}
            className={`${FILTER_BUTTON_BASE} ${
              effectiveFilter === SKILL_FILTERS.TO_TRAIN
                ? FILTER_BUTTON_ACTIVE[SKILL_FILTERS.TO_TRAIN]
                : FILTER_BUTTON_IDLE
            }`}
          >
            {summary.toTrain} a treinar
          </button>
          <button
            type="button"
            onClick={() => setQuickFilter(SKILL_FILTERS.PERFORMS)}
            aria-pressed={effectiveFilter === SKILL_FILTERS.PERFORMS}
            className={`${FILTER_BUTTON_BASE} ${
              effectiveFilter === SKILL_FILTERS.PERFORMS
                ? FILTER_BUTTON_ACTIVE[SKILL_FILTERS.PERFORMS]
                : FILTER_BUTTON_IDLE
            }`}
          >
            {summary.performs} realiza
          </button>
          <button
            type="button"
            onClick={() => setQuickFilter(SKILL_FILTERS.ALL)}
            aria-pressed={effectiveFilter === SKILL_FILTERS.ALL}
            className={`${FILTER_BUTTON_BASE} ${
              effectiveFilter === SKILL_FILTERS.ALL
                ? FILTER_BUTTON_ACTIVE[SKILL_FILTERS.ALL]
                : FILTER_BUTTON_IDLE
            }`}
          >
            {merged.length} saltos principais
          </button>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <div className="relative min-w-[180px] flex-1">
            <Search size={15} className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-[#98a2b3]" />
            <input
              value={query}
              onChange={(event) => setQuery(event.target.value)}
              className={`${inputClass} pl-9`}
              placeholder="Pesquisar salto ou progressão…"
              aria-label="Pesquisar salto"
            />
          </div>
          {editing ? (
            <>
              <button type="button" onClick={cancelEdit} className="btn-secondary min-h-[40px]" disabled={saving}>
                <X size={16} /> Cancelar
              </button>
              <button type="button" onClick={save} className="btn-primary min-h-[40px]" disabled={saving}>
                {saving ? 'A guardar…' : 'Guardar'}
              </button>
            </>
          ) : (
            canEdit && (
              <button type="button" onClick={handleStartEdit} className="btn-primary min-h-[40px]">
                <Pencil size={16} /> Editar Notas
              </button>
            )
          )}
        </div>
      </div>

      {!editing && !merged.length && (
        <p className="rounded-xl border border-dashed border-[#dce5e0] bg-[#f4f7f5] px-4 py-4 text-center text-sm text-[#667085] dark:border-[#2f4037] dark:bg-[#121a15] dark:text-[#9cb0a4]">
          Sem saltos no catálogo.
        </p>
      )}

      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#eef2ef] pb-2 dark:border-[#26352d]">
        {!editing ? (
          <div className="flex flex-wrap items-center gap-2" role="tablist" aria-label="Categoria dos saltos">
            {categories.map((item) => (
              <button
                key={item.id}
                type="button"
                role="tab"
                aria-selected={category === item.id}
                onClick={() => setChosenCategory(item.id)}
                className={`inline-flex min-h-[36px] items-center gap-1.5 rounded-xl border px-3 py-1.5 text-xs font-extrabold transition ${
                  category === item.id
                    ? 'border-[#0b6b3a] bg-[#e6f4ec] text-[#0b6b3a] dark:border-[#4ade80] dark:bg-[#193023] dark:text-[#4ade80]'
                    : 'border-[#dce5e0] bg-white text-[#667085] hover:bg-[#f4f7f5] dark:border-[#2f4037] dark:bg-[#18221c] dark:text-[#9cb0a4]'
                }`}
              >
                {item.label}
                <span className="rounded-full bg-white/70 px-1.5 text-[11px] tabular-nums dark:bg-black/20">
                  {counts[item.id] || 0}
                </span>
              </button>
            ))}
          </div>
        ) : (
          <p className="text-xs font-bold text-[#50616c] dark:text-[#9cb0a4]">
            A editar todos os saltos principais
          </p>
        )}
        <div className="flex flex-wrap items-center gap-2">
          <button type="button" onClick={expandAll} className="btn-secondary min-h-[36px] px-3 py-1.5 text-xs">
            <ChevronsUpDown size={14} /> Expandir tudo
          </button>
          <button type="button" onClick={collapseAll} className="btn-secondary min-h-[36px] px-3 py-1.5 text-xs">
            <ChevronsDownUp size={14} /> Recolher tudo
          </button>
        </div>
      </div>

      {visibleGroups.length ? (
        <div className="space-y-2">
          {visibleGroups.map((group) => (
            <TrainingGroupCard
              key={group.id}
              group={group}
              expanded={expanded.has(group.id)}
              editing={editing}
              canEdit={canEdit}
              savingSkillId={savingSkillId}
              savingGroupId={savingGroupId}
              onToggle={toggleGroup}
              onToggleGroup={toggleMain}
              onToggleSkill={toggleRow}
              onUpdateNote={updateGroupNote}
            />
          ))}
        </div>
      ) : (
        <p className="text-sm italic text-[#667085]">
          {needle
            ? 'Nenhum salto corresponde à pesquisa.'
            : effectiveFilter === SKILL_FILTERS.TO_TRAIN
              ? 'Sem saltos a treinar nesta categoria.'
              : effectiveFilter === SKILL_FILTERS.PERFORMS
                ? 'Sem saltos realizados nesta categoria.'
                : editing
                  ? 'Sem saltos no catálogo.'
                  : `Sem saltos marcados em ${skillCategoryLabel(category).toLowerCase()}.`}
        </p>
      )}
    </div>,
    <SkillsPrintView key="print" groups={mainGroups} />,
  ]
}
