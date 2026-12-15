import { useAuth } from '../context/AuthContext'
import { useSkillCatalog } from '../hooks/useSkillCatalog'
import { scrollToId } from '../lib/scroll'
import CatalogNotice from './catalog/CatalogNotice'
import SkillGroupForm from './catalog/SkillGroupForm'
import SkillGroupList from './catalog/SkillGroupList'

export default function SkillCatalogPanel() {
  const { isAdmin } = useAuth()
  const catalog = useSkillCatalog()

  if (!isAdmin) return null

  const {
    skillCatalogError,
    query,
    setQuery,
    groupForm,
    setGroupForm,
    skillForm,
    setSkillForm,
    expanded,
    busy,
    formError,
    notice,
    visibleGroups,
    skillsForGroup,
    toggle,
    startCreateGroup,
    startEditGroup,
    saveGroup,
    startCreateSkill,
    startEditSkill,
    saveSkillForm,
    moveGroup,
    moveGroupTo,
    archive,
  } = catalog

  // Edição inline: grupos e saltos abrem no próprio segmento do grupo. Só a
  // criação de um grupo NOVO usa o formulário do topo (ainda não há cartão).
  const ensureOpen = (groupId) => {
    if (!expanded.has(groupId)) toggle(groupId)
  }

  const openGroupEditor = (group) => {
    ensureOpen(group.id)
    scrollToId(`grupo-saltos-${group.id}`)
    startEditGroup(group)
  }

  const openSkillEditor = (groupId) => {
    ensureOpen(groupId)
    scrollToId(`grupo-saltos-${groupId}`)
    startCreateSkill(groupId)
  }

  const openSkillEditorFor = (skill) => {
    ensureOpen(skill.group_id)
    scrollToId(`grupo-saltos-${skill.group_id}`)
    startEditSkill(skill)
  }

  return (
    <div className="space-y-4">
      {skillCatalogError && <CatalogNotice tone="warning">{skillCatalogError}</CatalogNotice>}
      {formError && <CatalogNotice tone="error">{formError}</CatalogNotice>}
      {notice && <CatalogNotice tone="success">{notice}</CatalogNotice>}

      {/* Criação de um grupo novo: fica no topo e recebe scroll + anel de
          destaque, para nunca dar a sensação de que nada aconteceu. */}
      <div
        id="editor-saltos-treino"
        className={`scroll-mt-16 ${
          groupForm && !groupForm.id ? 'rounded-xl ring-2 ring-[#0b6b3a]/40 dark:ring-[#4ade80]/40' : ''
        }`}
      >
        {groupForm && !groupForm.id && (
          <SkillGroupForm
            groupForm={groupForm}
            setGroupForm={setGroupForm}
            saveGroup={saveGroup}
            busy={busy}
          />
        )}
      </div>

      <SkillGroupList
        query={query}
        setQuery={setQuery}
        visibleGroups={visibleGroups}
        skillsForGroup={skillsForGroup}
        expanded={expanded}
        toggle={toggle}
        startCreateGroup={startCreateGroup}
        startCreateSkill={openSkillEditor}
        startEditGroup={openGroupEditor}
        startEditSkill={openSkillEditorFor}
        groupForm={groupForm}
        setGroupForm={setGroupForm}
        saveGroup={saveGroup}
        skillForm={skillForm}
        setSkillForm={setSkillForm}
        saveSkillForm={saveSkillForm}
        moveGroup={moveGroup}
        moveGroupTo={moveGroupTo}
        archive={archive}
        busy={busy}
      />
    </div>
  )
}
