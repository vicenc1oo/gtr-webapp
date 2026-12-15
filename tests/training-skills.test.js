import { describe, expect, it } from 'vitest'
import {
  buildGroupToggleRows,
  buildSkillDiff,
  buildSkillExportRows,
  mergeCatalogWithMarks,
  normalizeSkillKey,
  skillStatusBadge,
  slugifyGroupLabel,
  summarizeSkills,
} from '../src/lib/trainingSkills'
import {
  bucketSkillGroups,
  countGroupsByCategory,
  countSkillsByCategory,
  flattenMarkedSkills,
  groupMarkSummary,
  hasMarkedSkills,
  normalizeSkillCategory,
  skillCategoryLabel,
} from '../src/lib/skillCategories'

const groups = [
  { id: 'g1', code: 'duplo-atras', label: 'Duplo Atrás', sort_order: 0 },
  { id: 'g2', code: 'barani-out', label: 'Barani Out', sort_order: 1 },
]

const skills = [
  { id: 's1', group_id: 'g1', code: '8--o', label: 'Duplo Mortal Atrás Engrupado', sort_order: 0 },
  { id: 's2', group_id: 'g1', code: '8--<', label: '', sort_order: 1 },
  { id: 's3', group_id: 'g2', code: '8-1o', label: 'Barani Out', sort_order: 0 },
]

describe('trainingSkills · normalização', () => {
  it('slugifyGroupLabel', () => {
    expect(slugifyGroupLabel('Duplo Atrás')).toBe('duplo-atras')
    expect(slugifyGroupLabel('  Barani & Rudy Ballout  ')).toBe('barani-rudy-ballout')
  })

  it('normalizeSkillKey mantém variantes', () => {
    expect(normalizeSkillKey('8--o')).toBe('8--O')
    expect(normalizeSkillKey('  8--o * ')).toBe('8--O')
    expect(normalizeSkillKey('Piquet "o"')).toBe('PIQUET "O"')
  })
})

describe('trainingSkills · resumo', () => {
  it('conta marcas', () => {
    const marks = [
      { skill_id: 's1', to_train: true, performs: true },
      { skill_id: 's2', to_train: true, performs: false },
      { skill_id: 's3', to_train: false, performs: true },
    ]
    expect(summarizeSkills(marks)).toEqual({ total: 3, toTrain: 2, performs: 2, groups: 0 })
  })

  it('grupos distintos', () => {
    const marks = [
      { skill_id: 's1', group_id: 'g1', to_train: true, performs: false },
      { skill_id: 's3', group_id: 'g2', to_train: false, performs: true },
    ]
    expect(summarizeSkills(marks).groups).toBe(2)
  })
})

describe('trainingSkills · mergeCatalogWithMarks', () => {
  it('mostra só marcados por omissão', () => {
    const marks = [{ skill_id: 's1', to_train: true, performs: false }]
    const notes = [{ group_id: 'g1', notes: 'nota grupo' }]
    const result = mergeCatalogWithMarks(groups, skills, marks, notes)
    expect(result).toHaveLength(1)
    expect(result[0].label).toBe('Duplo Atrás')
    expect(result[0].notes).toBe('nota grupo')
    expect(result[0].skills).toHaveLength(1)
    expect(result[0].skills[0].code).toBe('8--o')
    expect(result[0].skills[0].to_train).toBe(true)
  })

  it('includeUnmarked mostra todos os saltos', () => {
    const result = mergeCatalogWithMarks(groups, skills, [], [], { includeUnmarked: true })
    expect(result).toHaveLength(2)
    const g1 = result.find((group) => group.id === 'g1')
    expect(g1.skills).toHaveLength(2)
  })
})

describe('trainingSkills · buildSkillDiff', () => {
  it('detecta upserts e deletes', () => {
    const original = [
      { skill_id: 's1', to_train: true, performs: false, note: '' },
      { skill_id: 's2', to_train: false, performs: true, note: '' },
    ]
    const edited = [
      { skill_id: 's1', to_train: true, performs: true, note: '' },
      { skill_id: 's3', to_train: false, performs: true, note: 'novo' },
    ]
    const diff = buildSkillDiff(original, edited)
    expect(diff.toUpsert).toHaveLength(2)
    expect(diff.toDelete).toContain('s2')
  })

  it('não reporta quando nada muda', () => {
    const original = [{ skill_id: 's1', to_train: true, performs: false, note: '' }]
    const diff = buildSkillDiff(original, original)
    expect(diff.toUpsert).toHaveLength(0)
    expect(diff.toDelete).toHaveLength(0)
  })
})

describe('trainingSkills · exportação', () => {
  it('buildSkillExportRows só inclui grupos com marcas', () => {
    const groups = [
      {
        id: 'g1',
        label: 'Duplo Atrás',
        notes: '',
        skills: [
          { id: 's1', code: '8--o', label: 'Duplo', to_train: true, performs: true },
          { id: 's2', code: '8--<', label: '', to_train: false, performs: false },
        ],
      },
    ]
    const rows = buildSkillExportRows(groups)
    expect(rows).toHaveLength(1)
    expect(rows[0].skills).toHaveLength(1)
    expect(rows[0].skills[0].code).toBe('8--o')
    expect(rows[0].performsCount).toBe(1)
    expect(rows[0].toTrainCount).toBe(1)
  })

  it('includeAllProgressions mostra todas as progressões dos grupos com marcas', () => {
    const catalog = [
      {
        id: 'g1',
        label: 'Duplo Atrás',
        notes: 'nota do grupo',
        skills: [
          {
            id: 's1',
            code: '8--o',
            label: 'Duplo',
            to_train: true,
            performs: true,
            note: 'nota do salto',
          },
          { id: 's2', code: '8--<', label: '', to_train: false, performs: false, note: '' },
        ],
      },
      {
        id: 'g2',
        label: 'Sem marcas',
        notes: '',
        skills: [{ id: 's3', code: '9-o', label: '', to_train: false, performs: false }],
      },
    ]

    const rows = buildSkillExportRows(catalog, { includeAllProgressions: true })
    expect(rows).toHaveLength(1)
    expect(rows[0].skills.map((skill) => skill.code)).toEqual(['8--o', '8--<'])
    expect(rows[0].skills[1]).toMatchObject({ to_train: false, performs: false })
    expect(rows[0].skills[0].note).toBe('nota do salto')
    expect(rows[0].notes).toBe('nota do grupo')
    expect(rows[0].toTrainCount).toBe(1)
    expect(rows[0].performsCount).toBe(1)
  })
})

describe('trainingSkills · badge', () => {
  it('prioriza Realiza', () => {
    expect(skillStatusBadge({ performs: true, to_train: true })).toBe('Realiza')
    expect(skillStatusBadge({ performs: false, to_train: true })).toBe('A treinar')
    expect(skillStatusBadge({ performs: false, to_train: false })).toBe('')
  })
})

describe('skillCategories · classificação manual', () => {
  const merged = [
    {
      id: 'g1',
      label: '4- (back)',
      category: 'simples',
      skills: [
        { id: 's1', code: '4-o', label: '', to_train: false, performs: true },
        { id: 's2', code: '4-<', label: '', to_train: false, performs: false },
      ],
    },
    {
      id: 'g2',
      label: 'Duplo Atrás',
      category: 'multiplo',
      skills: [{ id: 's3', code: '8--o', label: '', to_train: true, performs: true }],
    },
    {
      id: 'g3',
      label: 'Triplo',
      category: '',
      skills: [{ id: 's4', code: '12---o', label: '', to_train: true, performs: false }],
    },
  ]

  it('normaliza categorias desconhecidas para por classificar', () => {
    expect(normalizeSkillCategory('simples')).toBe('simples')
    expect(normalizeSkillCategory('triplo')).toBe('triplo')
    expect(normalizeSkillCategory('DUPLOS')).toBe('')
    expect(skillCategoryLabel('')).toBe('Por classificar')
    expect(skillCategoryLabel('multiplo')).toBe('Múltiplos')
  })

  it('agrupaProgressões e achata só os saltos marcados', () => {
    const buckets = bucketSkillGroups(merged)
    expect(buckets.get('simples')).toHaveLength(1)
    expect(buckets.get('multiplo')).toHaveLength(1)
    expect(buckets.get('triplo')).toHaveLength(0)
    expect(buckets.get('')[0].label).toBe('Triplo')

    const flat = flattenMarkedSkills(merged)
    expect(flat.map((skill) => skill.code)).toEqual(['4-o', '8--o', '12---o'])
    expect(flat[1]).toMatchObject({ group_id: 'g2', group_label: 'Duplo Atrás', category: 'multiplo' })
    expect(countSkillsByCategory(flat)).toEqual({ simples: 1, multiplo: 1, triplo: 0, '': 1 })
  })

  it('exporta a categoria de cada grupo', () => {
    const rows = buildSkillExportRows(merged)
    expect(rows.map((row) => row.category)).toEqual(['simples', 'multiplo', ''])
  })

  it('agrega o estado do salto principal a partir das progressões', () => {
    // Uma progressão realizada não basta para o grupo aparecer como "Realiza".
    expect(groupMarkSummary(merged[0])).toMatchObject({
      markedCount: 1,
      total: 2,
      toTrain: false,
      performs: false,
    })
    expect(groupMarkSummary(merged[1]).toTrain).toBe(true)
    expect(
      groupMarkSummary({
        skills: [
          { to_train: false, performs: true },
          { to_train: false, performs: true },
        ],
      }).performs,
    ).toBe(true)
    expect(hasMarkedSkills(merged[0])).toBe(true)
    expect(hasMarkedSkills({ skills: [{ to_train: false, performs: false }] })).toBe(false)
    expect(countGroupsByCategory(merged)).toEqual({ simples: 1, multiplo: 1, triplo: 0, '': 1 })
  })

  it('marcar o salto principal aplica o estado a todas as progressões', () => {
    const catalogSkills = [
      { id: 's1', group_id: 'g1' },
      { id: 's2', group_id: 'g1' },
      { id: 's3', group_id: 'g2' },
    ]
    const marks = [
      { skill_id: 's1', to_train: false, performs: true, note: 'manter' },
      { skill_id: 's2', to_train: false, performs: false, note: '' },
    ]

    const on = buildGroupToggleRows(catalogSkills, marks, 'g1', 'to_train')
    expect(on.value).toBe(true)
    expect(on.rows).toHaveLength(2)
    expect(on.rows.map((row) => row.to_train)).toEqual([true, true])
    expect(on.rows[0].performs).toBe(true)
    expect(on.rows[0].note).toBe('manter')

    // Só uma progressão realiza: o botão do grupo está desligado e um clique
    // marca todas.
    const onPerforms = buildGroupToggleRows(catalogSkills, marks, 'g1', 'performs')
    expect(onPerforms.value).toBe(true)
    expect(onPerforms.rows.map((row) => row.performs)).toEqual([true, true])

    const allPerform = buildGroupToggleRows(catalogSkills, onPerforms.rows, 'g1', 'performs')
    expect(allPerform.value).toBe(false)
    expect(allPerform.rows.map((row) => row.performs)).toEqual([false, false])
  })
})