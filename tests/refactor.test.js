import { describe, expect, it, vi } from 'vitest'
import React from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import {
  buildExtraSeriesPayload,
  buildSavePayload,
  cloneElements,
  customFromSeries,
  initialEntry,
  isEmptyCustom,
  isExtraSeriesSlot,
  nextExtraSlot,
} from '../src/lib/seriesEditor'
import {
  buildAthleteView,
  buildTeamStats,
  COLUMNS,
  filterAthletes,
  groupAthletes,
} from '../src/lib/athleteTableView'
import {
  isMissingColumnError,
  isMissingTableError,
  runWithMigrationHint,
} from '../src/lib/data/errors'
import SkillGroupCard from '../src/components/skills/SkillGroupCard'

const mocks = vi.hoisted(() => {
  const athlete = {
    id: 'a1',
    name: 'Ana Silva',
    sex: 'F',
    birth_raw: '01/01/2017',
    birth_date: '2017-01-01',
    autoCategory: 'Infantis',
    tr1_raw: 'E',
    dmt1_raw: '1ª',
    trs: '10.00',
    tr_team_number: '2',
    dmt_team_number: '',
    photo_path: '',
    row_index: 1,
  }
  const noop = async () => {}
  const empty = async () => []
  return {
    athlete,
    data: {
      athlete,
      athletes: [athlete],
      archivedAthletes: [],
      profiles: [],
      routines: [],
      overrides: [],
      season: null,
      jumpCatalog: [],
      skillGroups: [],
      skills: [],
      loading: false,
      error: '',
      refresh: noop,
      insertAthlete: noop,
      restoreAthlete: noop,
      updateAthlete: noop,
      updateProfile: noop,
      saveOverride: noop,
      createPreset: noop,
      archiveAthlete: noop,
      fetchAthleteSkills: empty,
      fetchAthleteSkillNotes: empty,
      saveAthleteSkills: noop,
      saveAthleteSkillNote: noop,
    },
  }
})

vi.mock('react-router-dom', async () => {
  const ReactLib = await import('react')
  return {
    Link: ({ to, children, ...props }) =>
      ReactLib.createElement('a', { href: to, ...props }, children),
    useParams: () => ({ athleteId: 'a1' }),
    useNavigate: () => () => {},
  }
})

vi.mock('../src/context/AuthContext', () => ({
  useAuth: () => ({ isAdmin: true, canEdit: true }),
}))

vi.mock('../src/context/DataContext', () => ({
  useData: () => mocks.data,
}))

const { default: AthletePage } = await import('../src/pages/AthletePage')
const { default: IndexPage } = await import('../src/pages/IndexPage')

describe('helpers do editor de séries', () => {
  it('normaliza sempre 10 elementos', () => {
    const elements = cloneElements([{ name: 'Ventral', code: '1-/', dd: '1.3', direction: 'back' }])
    expect(elements).toHaveLength(10)
    expect(elements[0]).toEqual({ name: 'Ventral', code: '1-/', dd: '1.3', direction: 'back', repeatConfirmed: false, ddBeforeRepeat: '' })
    expect(elements[9]).toEqual({ name: '', code: '', dd: '', direction: '', repeatConfirmed: false, ddBeforeRepeat: '' })
  })

  it('aplica a DD do catálogo ao copiar uma série personalizada', () => {
    const custom = customFromSeries(
      'TR',
      { label: 'Antiga', elements: [{ code: 'Straddle', dd: '' }] },
      [{ code: 'Straddle', code_key: 'STRADDLE', dd: 0.4 }],
    )
    expect(custom.label).toBe('Antiga')
    expect(custom.elements).toHaveLength(10)
    expect(custom.elements[0].dd).toBe('0.4')
  })

  it('abre o editor sempre em modo personalizado com o conteúdo atual', () => {
    const cleared = initialEntry({ key: 'trF1' }, { trF1: { isCleared: true } })
    expect(cleared.mode).toBe('custom')
    expect(isEmptyCustom(cleared.custom)).toBe(true)
    // Série de preset/automática: abre salto a salto, pré-preenchida.
    const fromPreset = initialEntry(
      { key: 'trF1' },
      { trF1: { presetId: 'TR-BASE', label: 'Base' } },
    )
    expect(fromPreset.mode).toBe('custom')
    expect(fromPreset.custom.label).toBe('Base')
    expect(initialEntry({ key: 'trF1' }, {}).mode).toBe('custom')
    const fromDmt = initialEntry(
      { key: 'trF1', apparatus: 'DMT' },
      { trF1: { mount: 'Entrada' } },
    )
    expect(fromDmt.mode).toBe('custom')
    expect(fromDmt.custom.mount).toBe('Entrada')
  })

  it('só grava personalização quando o conteúdo muda', () => {
    const series = {
      presetId: 'TR-BASE',
      label: 'Base',
      elements: [{ name: 'Carpa Afastada', code: 'Straddle', dd: '0.1' }],
    }
    const entry = initialEntry({ key: 'trF1' }, { trF1: series })
    // Sem alterações: mantém o preset de origem; só os dados de nota vão.
    const untouched = buildSavePayload([{ key: 'trF1' }], { trF1: entry })
    expect(untouched).toEqual([{ slot: 'trF1', presetCode: 'TR-BASE', customData: null }])
    // Com alteração: grava a personalização.
    entry.custom.label = 'Minha versão'
    const changed = buildSavePayload([{ key: 'trF1' }], { trF1: entry })
    expect(changed).toEqual([
      { slot: 'trF1', presetCode: '', customData: expect.objectContaining({ label: 'Minha versão' }) },
    ])
  })

  it('série vazia sem alterações volta à automática em vez de gravar override', () => {
    const entry = initialEntry({ key: 'trF1' }, { trF1: {} })
    const payload = buildSavePayload([{ key: 'trF1' }], { trF1: entry })
    expect(payload).toEqual([{ slot: 'trF1', presetCode: '', customData: null }])
  })

  it('converte cada modo no payload guardado', () => {
    const entries = {
      a: { mode: 'custom', custom: customFromSeries('TR', null) },
      b: { mode: 'custom', custom: { label: 'Minha' } },
      c: { mode: 'preset', presetCode: 'TR-BASE' },
    }
    const payload = buildSavePayload(
      [{ key: 'a' }, { key: 'b' }, { key: 'c' }],
      entries,
    )
    expect(payload).toEqual([
      { slot: 'a', presetCode: '', customData: entries.a.custom },
      { slot: 'b', presetCode: '', customData: { label: 'Minha' } },
      { slot: 'c', presetCode: 'TR-BASE', customData: null },
    ])
  })

  it('abre séries extra com o conteúdo do perfil no editor', () => {
    const profile = {
      trExtraSeries: [
        {
          key: 'trExtra1',
          label: 'Ideia F2',
          execTarget: '8.5',
          elements: [{ name: 'Barani', code: '4-o', dd: '0.5' }],
        },
      ],
    }
    const entry = initialEntry(
      { key: 'trExtra1', isExtra: true, apparatus: 'TR' },
      profile,
      [],
      'Juvenis',
    )
    expect(entry.mode).toBe('custom')
    expect(entry.custom.label).toBe('Ideia F2')
    expect(entry.custom.execTarget).toBe('8.5')
    expect(entry.custom.elements[0].code).toBe('4-o')
  })

  it('numera séries extra sem repetir chaves', () => {
    expect(nextExtraSlot([]).key).toBe('trExtra1')
    expect(nextExtraSlot([{ key: 'trExtra1' }, { key: 'trExtra4' }])).toEqual({
      key: 'trExtra5',
      title: 'Série extra 5',
      isExtra: true,
    })
    expect(isExtraSeriesSlot('trExtra5')).toBe(true)
    expect(isExtraSeriesSlot('trF1')).toBe(false)
    expect(nextExtraSlot([], 'DMT')).toEqual({
      key: 'dmtExtra1',
      title: 'Série extra 1',
      isExtra: true,
    })
    expect(nextExtraSlot([{ key: 'dmtExtra2' }], 'DMT').key).toBe('dmtExtra3')
    expect(isExtraSeriesSlot('dmtExtra2')).toBe(true)
  })

  it('abre e guarda séries extra de DMT como as de TR', () => {
    const profile = {
      dmtExtraSeries: [
        {
          key: 'dmtExtra1',
          label: 'Extra DMT',
          meta: 'Nota',
          exec: '8.5',
          elements: [{ key: 'mount', name: 'Vela', code: '', dd: '1.3' }],
        },
      ],
    }
    const slot = { key: 'dmtExtra1', isExtra: true, apparatus: 'DMT' }
    const entry = initialEntry(slot, profile, [], 'Juvenis')
    expect(entry.mode).toBe('custom')
    expect(entry.custom.label).toBe('Extra DMT')
    expect(entry.custom.elements[0].name).toBe('Vela')

    const payload = buildExtraSeriesPayload(
      [{ key: 'dmtF1', pass: 'F1' }, slot],
      { [slot.key]: entry },
      profile,
      [],
      'DMT',
    )
    expect(payload).toHaveLength(1)
    expect(payload[0].key).toBe('dmtExtra1')
    expect(payload[0].presetId).toBe('')
    expect(payload[0].customData.label).toBe('Extra DMT')
  })

  it('guarda séries extra no payload do perfil', () => {
    const slots = [
      { key: 'trF1' },
      { key: 'trExtra1', isExtra: true },
      { key: 'trExtra2', isExtra: true },
    ]
    const entries = {
      trExtra1: { mode: 'custom', custom: { label: 'Livre', elements: [] } },
      trExtra2: { mode: 'preset', presetCode: 'TR-BASE' },
    }
    const payload = buildExtraSeriesPayload(slots, entries, {}, [])
    expect(payload).toHaveLength(2)
    expect(payload[0]).toEqual({
      key: 'trExtra1',
      presetId: '',
      customData: { label: 'Livre', elements: [] },
    })
    expect(payload[1]).toEqual({
      key: 'trExtra2',
      presetId: 'TR-BASE',
      customData: null,
    })
  })
})

describe('view-model do Mapa Geral', () => {
  const enriched = [
    {
      id: 'a',
      name: 'Ana',
      autoCategory: 'Infantis',
      sex: 'F',
      tr1_raw: 'E',
      dmt1_raw: '-',
      tr_team_number: '2',
      dmt_team_number: '',
    },
    {
      id: 'b',
      name: 'Bia',
      autoCategory: 'Infantis',
      sex: 'F',
      tr1_raw: 'B',
      dmt1_raw: '1ª',
      tr_team_number: '',
      dmt_team_number: '4',
    },
  ].map((athlete) => ({ ...athlete, view: buildAthleteView(athlete, [], []) }))

  it('deriva divisões e números de equipa', () => {
    expect(enriched[0].view.trDivision).toBe('Elite')
    expect(enriched[0].view.dmtDivision).toBe('—')
    expect(enriched[0].view.trTeam).toBe('2')
  })

  it('coloca cada equipa junto da respectiva divisão', () => {
    expect(COLUMNS.map((column) => column.key)).toEqual([
      'name',
      'birth_raw',
      'age',
      'autoCategory',
      'trs',
      'trDivision',
      'trTeam',
      'dmtDivision',
      'dmtTeam',
    ])
  })

  it('pesquisa também nas colunas derivadas', () => {
    expect(filterAthletes(enriched, { search: 'elite', category: '', sex: '' })).toHaveLength(1)
    expect(filterAthletes(enriched, { search: '2', category: '', sex: '' })).toHaveLength(1)
    expect(filterAthletes(enriched, { search: '', category: 'Seniores', sex: '' })).toHaveLength(0)
  })

  it('agrupa por escalão e género e conta baldes de divisão', () => {
    const grouped = groupAthletes(enriched, { key: 'name', direction: 'asc' })
    expect(grouped).toHaveLength(1)
    expect(grouped[0].name).toBe('Infantis')
    expect(grouped[0].count).toBe(2)
    expect(buildTeamStats(enriched.map(({ view: _view, ...athlete }) => athlete))).toMatchObject({
      total: 2,
      elite: 1,
      firstDivision: 1,
      base: 0,
      categories: 1,
    })
  })
})

describe('helpers da camada de dados', () => {
  it('reconhece tabelas em falta por código e por mensagem', () => {
    expect(isMissingTableError({ code: '42P01' })).toBe(true)
    expect(isMissingTableError({ code: 'PGRST205' })).toBe(true)
    expect(isMissingTableError({ message: 'relation "public.skills" does not exist' })).toBe(true)
    expect(isMissingTableError(new Error('falha de rede'))).toBe(false)
  })

  it('reconhece coluna em falta para dar a dica da migration 014', () => {
    expect(isMissingColumnError({ code: '42703' })).toBe(true)
    expect(isMissingColumnError({ message: 'column skill_groups.category does not exist' })).toBe(true)
    expect(isMissingColumnError(new Error('falha de rede'))).toBe(false)
  })

  it('traduz tabela em falta em mensagem accionável', async () => {
    await expect(
      runWithMigrationHint(async () => {
        throw { code: '42P01' }
      }, 'Executa a migration 012.'),
    ).rejects.toThrow('Executa a migration 012.')
  })

  it('devolve os dados quando a query corre bem', async () => {
    await expect(runWithMigrationHint(async () => ({ data: [1], error: null }), 'hinta')).resolves.toEqual([1])
  })
})

describe('ficha individual', () => {
  it('renderiza sem erros e mantém a ordem das secções', () => {
    const html = renderToStaticMarkup(React.createElement(AthletePage))
    expect(html).toContain('Ficha Individual de Ginasta')
    expect(html).toContain('Voltar ao Mapa Geral')
    expect(html.indexOf('OBSERVAÇÕES TÉCNICAS')).toBeLessThan(
      html.indexOf('SALTOS'),
    )
  })
})

describe('mapa geral', () => {
  it('renderiza sem erros, incluindo os controlos de ordenação', () => {
    const html = renderToStaticMarkup(React.createElement(IndexPage))
    expect(html).toContain('EQUIPA GTR')
    expect(html).toContain('Ana Silva')
    expect(html).toContain('Ordenar: Ginasta')
    expect(html).toContain('svg')
  })
})

describe('cartão de grupo de saltos', () => {
  const group = {
    id: 'g1',
    label: 'Grupo com um nome bastante longo que não deve desalinhar os contadores',
    skills: [
      { id: 's1', code: '01', to_train: true, performs: false },
      { id: 's2', code: '02', to_train: true, performs: true },
    ],
  }

  it('usa larguras fixas para os contadores, independentemente do nome do grupo', () => {
    const html = renderToStaticMarkup(
      React.createElement(SkillGroupCard, {
        group,
        isCollapsed: false,
        editing: false,
        onToggle: () => {},
        onUpdateNote: () => {},
        onUpdateSkill: () => {},
      }),
    )
    expect(html).toContain('grid w-full grid-cols-2')
    expect(html.match(/sm:w-\[104px\]/g)).toHaveLength(2)
  })

  it('expõe botões de estado acessíveis para treinadores/admin', () => {
    const html = renderToStaticMarkup(
      React.createElement(SkillGroupCard, {
        group,
        isCollapsed: false,
        editing: false,
        canEdit: true,
        onToggle: () => {},
        onUpdateNote: () => {},
        onUpdateSkill: () => {},
        onToggleMark: () => {},
      }),
    )
    expect(html).toContain('aria-pressed="true"')
    expect(html).toContain('aria-label="A treinar 01"')
    expect(html).toContain('aria-label="Realiza 02"')
    expect(html).toContain('min-h-[44px]')
  })

  it('mantém apenas badges para leitores', () => {
    const html = renderToStaticMarkup(
      React.createElement(SkillGroupCard, {
        group,
        isCollapsed: false,
        editing: false,
        canEdit: false,
        onToggle: () => {},
        onUpdateNote: () => {},
        onUpdateSkill: () => {},
        onToggleMark: () => {},
      }),
    )
    expect(html).not.toContain('aria-pressed')
  })
})
