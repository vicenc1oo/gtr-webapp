import { describe, expect, it, vi } from 'vitest'
import React from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import { filterGroupsByMark } from '../src/lib/skillCategories'

const mocks = vi.hoisted(() => {
  const merged = [
    {
      id: 'g1',
      label: '4- (back)',
      category: 'simples',
      notes: 'Nota privada do grupo',
      skills: [
        {
          id: 's1',
          code: '4-o',
          label: '',
          group_id: 'g1',
          group_label: '4- (back)',
          to_train: false,
          performs: true,
        },
        {
          id: 's2',
          code: '4-<',
          label: '',
          group_id: 'g1',
          group_label: '4- (back)',
          to_train: false,
          performs: false,
        },
      ],
    },
    {
      id: 'g2',
      label: 'Duplo Atrás',
      category: 'multiplo',
      notes: '',
      skills: [
        {
          id: 's3',
          code: '8--o',
          label: '',
          group_id: 'g2',
          group_label: 'Duplo Atrás',
          to_train: true,
          performs: false,
        },
      ],
    },
    {
      id: 'g3',
      label: 'Grupo sem marcas',
      category: 'triplo',
      notes: '',
      skills: [
        {
          id: 's4',
          code: '0---o',
          label: '',
          group_id: 'g3',
          group_label: 'Grupo sem marcas',
          to_train: false,
          performs: false,
        },
      ],
    },
  ]
  return {
    merged,
    noop: () => {},
    skillsHook: {
      marks: [],
      notes: [],
      loading: false,
      error: '',
      quickError: '',
      savingSkillId: '',
      savingGroupId: '',
      toggleMark: () => {},
      toggleGroupMark: () => {},
      showAll: false,
      setShowAll: () => {},
      merged,
      summary: { total: 2, toTrain: 1, performs: 1, groups: 2 },
      load: async () => {},
    },
    editorHook: {
      editing: false,
      draft: [],
      saving: false,
      actionError: '',
      startEdit: () => {},
      cancelEdit: () => {},
      updateSkill: () => {},
      updateGroupNote: () => {},
      save: async () => {},
    },
  }
})

vi.mock('../src/hooks/useAthleteSkills', () => ({ useAthleteSkills: () => mocks.skillsHook }))
vi.mock('../src/hooks/useAthleteSkillsEditor', () => ({ useAthleteSkillsEditor: () => mocks.editorHook }))

const { default: AthleteSkillsSection } = await import('../src/components/AthleteSkillsSection')
const { default: TrainingGroupCard } = await import('../src/components/skills/TrainingGroupCard')

const renderSection = (canEdit = true) =>
  renderToStaticMarkup(
    React.createElement(AthleteSkillsSection, {
      athleteId: 'a1',
      groups: [],
      skills: [],
      canEdit,
    }),
  )

const interactiveHtml = (html) => html.split('data-skills-print')[0]
const printHtml = (html) => html.slice(html.indexOf('data-skills-print'))

describe('saltos a treinar · filtros de totais', () => {
  it('filtra grupos por a treinar e por realiza usando qualquer progressão', () => {
    expect(filterGroupsByMark(mocks.merged, 'toTrain').map((group) => group.id)).toEqual(['g2'])
    expect(filterGroupsByMark(mocks.merged, 'performs').map((group) => group.id)).toEqual(['g1'])
    expect(filterGroupsByMark(mocks.merged, 'all').map((group) => group.id)).toEqual(['g1', 'g2', 'g3'])
  })
})

describe('saltos a treinar · salto principal', () => {
  it('mostra primeiro o nome do grupo e esconde as progressões por omissão', () => {
    const html = interactiveHtml(renderSection())
    expect(html).toContain('role="tablist"')
    expect(html).toContain('Simples')
    expect(html).toContain('Múltiplos')
    expect(html).toContain('Triplos')
    expect(html).toContain('aria-label="Realiza Duplo Atrás"')
    expect(html).toContain('aria-label="A treinar Duplo Atrás"')
    expect(html).toContain('1/1 progressões marcadas')
    expect(html.match(/uppercase/g)).toHaveLength(3)
    expect(html).not.toContain('aria-label="A treinar 8--o"')
    expect(html).not.toContain('>8--o<')
    expect(html).not.toContain('Nota privada do grupo')
    expect(html).not.toContain('Ver progressões')
  })

  it('abre por omissão só os saltos a treinar, na categoria que os contém', () => {
    const html = interactiveHtml(renderSection())
    expect(html).toContain('Duplo Atrás')
    expect(html).not.toContain('>4- (back)<')
    expect(html).toContain('3 saltos principais')
    expect(html).toContain('aria-label="Pesquisar salto"')
    expect(html).toContain('aria-selected="true"')
    expect(html).toContain('>Múltiplos')
    expect(html).not.toContain('Só a treinar')
  })

  it('sem saltos a treinar abre todos os marcados na primeira categoria', () => {
    const originalSummary = mocks.skillsHook.summary
    const originalMerged = mocks.skillsHook.merged
    mocks.skillsHook.summary = { ...originalSummary, toTrain: 0 }
    mocks.skillsHook.merged = originalMerged.filter((group) => group.id === 'g1')
    try {
      const html = interactiveHtml(renderSection())
      expect(html).toContain('0 a treinar')
      expect(html).toContain('>4- (back)<')
      expect(html).not.toContain('Duplo Atrás')
      expect(html).toContain('aria-selected="true"')
      expect(html).toContain('>Simples')
    } finally {
      mocks.skillsHook.summary = originalSummary
      mocks.skillsHook.merged = originalMerged
    }
  })

  it('oferece os filtros de totais a todos e não tem botão de não marcados', () => {
    const coachHtml = interactiveHtml(renderSection(true))
    expect(coachHtml).not.toContain('Mostrar não marcados')
    expect(coachHtml).not.toContain('Esconder não marcados')
    expect(coachHtml).toContain('aria-label="Filtrar saltos por estado"')
    expect(coachHtml).toContain('aria-pressed="true"')

    const readerHtml = interactiveHtml(renderSection(false))
    expect(readerHtml).not.toContain('Mostrar não marcados')
    expect(readerHtml).not.toContain('Esconder não marcados')
    expect(readerHtml).toContain('aria-label="Filtrar saltos por estado"')
    expect(readerHtml).toContain('1 a treinar')
    expect(readerHtml).toContain('1 realiza')
    expect(readerHtml).toContain('3 saltos principais')
    expect(readerHtml).toContain('aria-pressed="true"')
  })

  it('a vista saltos principais inclui grupos sem marcações', () => {
    const originalSummary = mocks.skillsHook.summary
    const originalMerged = mocks.skillsHook.merged
    mocks.skillsHook.summary = { ...originalSummary, toTrain: 0, performs: 0 }
    mocks.skillsHook.merged = originalMerged.filter((group) => group.id === 'g3')
    try {
      const html = interactiveHtml(renderSection())
      expect(html).toContain('1 saltos principais')
      expect(html).toContain('Grupo sem marcas')
      expect(html).toContain('0/1 progressões marcadas')
    } finally {
      mocks.skillsHook.summary = originalSummary
      mocks.skillsHook.merged = originalMerged
    }
  })

  it('revela as progressões e as notas quando o salto é expandido', () => {
    const html = renderToStaticMarkup(
      React.createElement(TrainingGroupCard, {
        group: mocks.merged[0],
        expanded: true,
        canEdit: true,
        onToggle: mocks.noop,
        onToggleGroup: mocks.noop,
        onToggleSkill: mocks.noop,
        onSetShowAll: mocks.noop,
      }),
    )
    expect(html).toContain('aria-label="Realiza 4-o"')
    expect(html).toContain('Nota privada do grupo')
    expect(html).toContain('aria-label="A treinar 4-&lt;"')
    expect(html).not.toContain('Mostrar todas as progressões')
    expect(html).not.toContain('Mostrar todos')
  })
})

describe('saltos a treinar · PDF', () => {
  it('imprime todas as categorias, progressões e notas, ignorando a vista interactiva', () => {
    const html = printHtml(renderSection())
    expect(html).toContain('data-skills-print')
    expect(html).toContain('Legenda: ● realiza · ○ a treinar · ● ○ ambos · — sem marca')
    expect(html).toContain('Simples')
    expect(html).toContain('Múltiplos')
    expect(html).toContain('Duplo Atrás')
    expect(html).toContain('4-o ●')
    expect(html).toContain('4-&lt; —')
    expect(html).toContain('Nota privada do grupo')
    expect(html).not.toContain('Grupo sem marcas')
    expect(html).not.toContain('aria-label="A treinar 4-o"')
    expect(html).not.toContain('data-skills-interactive')
  })
})
