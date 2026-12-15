import { describe, expect, it, vi } from 'vitest'
import React from 'react'
import { renderToStaticMarkup } from 'react-dom/server'

const mocks = vi.hoisted(() => {
  const merged = [
    {
      id: 'g1',
      label: '4- (back)',
      category: 'simples',
      notes: '',
      skills: [
        {
          id: 's1',
          code: '4-o',
          label: '',
          group_id: 'g1',
          to_train: true,
          performs: false,
        },
      ],
    },
  ]
  return {
    merged,
    captured: [],
    toggleMark: vi.fn(),
    updateSkill: vi.fn(),
    skillsHook: {
      marks: [],
      notes: [],
      loading: false,
      error: '',
      quickError: '',
      savingSkillId: '',
      savingGroupId: '',
      toggleMark: vi.fn(),
      toggleGroupMark: () => {},
      showAll: false,
      setShowAll: () => {},
      merged: [],
      summary: { total: 0, toTrain: 0, performs: 0, groups: 0 },
      load: async () => {},
    },
    editorHook: {
      editing: false,
      draft: [],
      saving: false,
      actionError: '',
      startEdit: () => {},
      cancelEdit: () => {},
      updateSkill: vi.fn(),
      updateGroupNote: () => {},
      save: async () => {},
    },
  }
})

vi.mock('../src/hooks/useAthleteSkills', () => ({ useAthleteSkills: () => mocks.skillsHook }))
vi.mock('../src/hooks/useAthleteSkillsEditor', () => ({ useAthleteSkillsEditor: () => mocks.editorHook }))
vi.mock('../src/components/skills/TrainingGroupCard', () => ({
  default: (props) => {
    mocks.captured.push(props)
    return React.createElement('div', null, props.group.label)
  },
}))

const { default: AthleteSkillsSection } = await import('../src/components/AthleteSkillsSection')

describe('marcação individual das progressões', () => {
  it('chama toggleMark com o id da progressão e o campo clicado', () => {
    mocks.captured.length = 0
    mocks.skillsHook.toggleMark.mockClear()
    mocks.skillsHook.merged = mocks.merged
    mocks.editorHook.editing = false

    renderToStaticMarkup(
      React.createElement(AthleteSkillsSection, {
        athleteId: 'a1',
        groups: [],
        skills: [],
        canEdit: true,
      }),
    )

    const card = mocks.captured.find((props) => props.group.id === 'g1')
    expect(card).toBeTruthy()
    card.onToggleSkill(card.group.skills[0], 'performs')
    expect(mocks.skillsHook.toggleMark).toHaveBeenCalledWith('s1', 'performs')
  })

  it('em modo edição actualiza apenas a progressão escolhida', () => {
    mocks.captured.length = 0
    mocks.editorHook.updateSkill.mockClear()
    mocks.skillsHook.merged = []
    mocks.editorHook.editing = true
    mocks.editorHook.draft = mocks.merged

    renderToStaticMarkup(
      React.createElement(AthleteSkillsSection, {
        athleteId: 'a1',
        groups: [],
        skills: [],
        canEdit: true,
      }),
    )

    const card = mocks.captured.find((props) => props.group.id === 'g1')
    expect(card).toBeTruthy()
    card.onToggleSkill(card.group.skills[0], 'to_train')
    expect(mocks.editorHook.updateSkill).toHaveBeenCalledWith('g1', 's1', { to_train: false })
  })
})
