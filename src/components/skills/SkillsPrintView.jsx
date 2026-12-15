import {
  bucketSkillGroups,
  groupMarkSummary,
  skillCategoryLabel,
  SKILL_CATEGORIES,
  UNCATEGORIZED_ID,
} from '../../lib/skillCategories'

// Vista exclusiva de impressão/PDF. Não depende do separador activo, da pesquisa
// nem de as progressões estarem expandidas: replica os critérios da exportação
// Word (grupos com marcas, todas as progressões visíveis).
const skillState = (skill) => {
  if (skill.performs && skill.to_train) return '● ○'
  if (skill.performs) return '●'
  if (skill.to_train) return '○'
  return '—'
}

const groupState = (group) => {
  const { toTrain, performs } = groupMarkSummary(group)
  if (toTrain && performs) return 'A treinar · Realiza'
  if (toTrain) return 'A treinar'
  if (performs) return 'Realiza'
  return ''
}

export default function SkillsPrintView({ groups }) {
  const buckets = bucketSkillGroups(groups)
  const sections = [...SKILL_CATEGORIES.map((item) => item.id), UNCATEGORIZED_ID]
    .map((id) => ({
      id,
      label: skillCategoryLabel(id),
      rows: buckets.get(id) || [],
    }))
    .filter((section) => section.rows.length)

  if (!sections.length) return null

  return (
    <div className="print-only" data-skills-print="">
      <p className="mb-2 text-[10px]">
        Legenda: ● realiza · ○ a treinar · ● ○ ambos · — sem marca
      </p>
      {sections.map((section) => (
        <div key={section.id} className="mb-4">
          <h3 className="mb-1 text-xs font-extrabold">{section.label}</h3>
          <table className="w-full border-collapse text-[9pt]">
            <thead>
              <tr className="bg-[#f4f7f5] text-left">
                <th className="border border-[#ccc] px-2 py-1">Salto principal</th>
                <th className="border border-[#ccc] px-2 py-1">Progressões</th>
                <th className="border border-[#ccc] px-2 py-1">Notas</th>
              </tr>
            </thead>
            <tbody>
              {section.rows.map((group) => (
                <tr key={group.id}>
                  <td className="border border-[#ccc] px-2 py-1 align-top font-bold">
                    {group.label}
                    {groupState(group) && (
                      <span className="block text-[8pt] font-normal">{groupState(group)}</span>
                    )}
                  </td>
                  <td className="border border-[#ccc] px-2 py-1 align-top">
                    {(group.skills || []).map((skill, index) => (
                      <span key={skill.id}>
                        {index > 0 && ' · '}
                        {skill.code}
                        {skill.label ? ` (${skill.label})` : ''} {skillState(skill)}
                        {skill.note ? ` (${skill.note})` : ''}
                      </span>
                    ))}
                  </td>
                  <td className="border border-[#ccc] px-2 py-1 align-top">{group.notes || ''}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      ))}
    </div>
  )
}
