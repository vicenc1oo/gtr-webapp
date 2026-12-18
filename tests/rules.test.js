import { afterEach, describe, expect, it, vi } from 'vitest'
import {
  ageToCategory,
  birthYearToCategory,
  calculateAge,
  calculateAutoCategory,
  cleanName,
  DIVISION_OPTIONS,
  divisionBucket,
  filterRoutines,
  getDmtMeta,
  getTrPresets,
  parseDivision,
  parseTeamSuffix,
  resolveDmtRoutine,
  resolveTrRoutine,
  slugify,
} from '../src/lib/rules'
import { resolveAthleteProfile } from '../src/lib/profile'
import { getEliteClass, getEliteDivisionCode, normalizeAthleteDivisions } from '../src/lib/elite'
import {
  formatDifficulty,
  normalizeJumpCode,
  pointsToTenths,
  resolveJumpDifficultyFrom,
  sumSeriesDifficulty,
  tenthsToPoints,
} from '../src/lib/difficulty'

const athlete = {
  id: 'a1',
  name: 'João Silva',
  autoCategory: 'Infantis',
  index_category: 'Infantis',
  tr1_raw: 'B',
  dmt1_raw: 'B',
}

const routines = [
  { code: 'tr-b-inf', division: 'Base', category: 'Infantis', label: 'TR Base Infantis', dd: 'Obrigatória', exec_target: '8.5', note: 'n', elements: [{ name: 'Ventral', code: '1-/' }] },
  { code: 'tr-1-inf', division: '1ª', category: 'Infantis', label: 'TR 1ª Infantis', dd: '10', exec_target: '8.0', note: 'n1', elements: [] },
  { code: 'dmt-b-inf-f1', division: 'Base', category: 'Infantis', pass: 'F1', label: 'DMT F1', meta: 'Meta X', mount: 'Vela', spotter: 'Carpa', dismount: 'Pirueta', dd: '0.5', exec: '9.0', total: '18.5' },
  { code: 'dmt-b-inf-f2', division: 'Base', category: 'Infantis', pass: 'F2', label: 'DMT F2', meta: 'Meta X', mount: 'Vela', spotter: 'Carpa', dismount: 'Barani', dd: '0.7', exec: '9.0', total: '18.7' },
]

describe('categorias etárias', () => {
  it('mapeia idades para escalões', () => {
    expect(ageToCategory(9)).toBe('Infantis')
    expect(ageToCategory(10)).toBe('Iniciados')
    expect(ageToCategory(13)).toBe('Juvenis')
    expect(ageToCategory(15)).toBe('Juniores')
    expect(ageToCategory(16)).toBe('Seniores')
    expect(ageToCategory(null)).toBeNull()
  })

  it('calcula o escalão pelo ano de nascimento', () => {
    expect(birthYearToCategory(2018, 2026)).toBe('Infantis')
    expect(birthYearToCategory(2017, 2026)).toBe('Infantis')
    expect(birthYearToCategory(2016, 2026)).toBe('Iniciados')
    expect(birthYearToCategory(2015, 2026)).toBe('Iniciados')
    expect(birthYearToCategory(2014, 2026)).toBe('Juvenis')
    expect(birthYearToCategory(2013, 2026)).toBe('Juvenis')
    expect(birthYearToCategory(2012, 2026)).toBe('Juniores')
    expect(birthYearToCategory(2011, 2026)).toBe('Juniores')
    expect(birthYearToCategory(2010, 2026)).toBe('Seniores')
    expect(birthYearToCategory(2009, 2026)).toBe('Seniores')
    expect(birthYearToCategory(null, 2026)).toBeNull()
  })

  it('ignora a idade e privilegia o ano de nascimento', () => {
    expect(calculateAutoCategory({ age: 13, birth: '01/01/2016', fallback: 'Infantis', referenceYear: 2026 })).toBe('Iniciados')
    expect(calculateAutoCategory({ age: 9, birth: '—', fallback: 'Juniores', referenceYear: 2026 })).toBe('Juniores')
    expect(calculateAutoCategory({ age: 30, birth: '01/01/2017', referenceYear: 2026 })).toBe('Infantis')
  })

  it('usa o ano do nome quando falta a data e respeita a época', () => {
    expect(calculateAutoCategory({ name: 'Ginasta 2012', fallback: 'Seniores', referenceYear: 2026 })).toBe('Juniores')
    expect(calculateAutoCategory({ birth: '01/01/2017', referenceYear: 2027 })).toBe('Iniciados')
  })
})

describe('época por defeito do escalão', () => {
  afterEach(() => {
    vi.useRealTimers()
  })

  it('sem ano de referência, usa a época corrente à data de hoje', () => {
    vi.useFakeTimers({ toFake: ['Date'] })
    vi.setSystemTime(new Date('2027-09-01T12:00:00'))
    expect(birthYearToCategory(2017)).toBe('Iniciados')
    expect(calculateAutoCategory({ birth: '01/01/2017' })).toBe('Iniciados')

    vi.setSystemTime(new Date('2027-08-19T12:00:00'))
    expect(birthYearToCategory(2017)).toBe('Infantis')
  })
})

describe('idade', () => {
  const today = new Date('2026-11-21T12:00:00Z')

  it('calcula a idade à data de hoje a partir do dia e mês', () => {
    expect(calculateAge({ birthRaw: '01/01/2016', today })).toBe(10)
    expect(calculateAge({ birthRaw: '31/12/2016', today })).toBe(9)
    expect(calculateAge({ birthRaw: '21/11/2016', today })).toBe(10)
    expect(calculateAge({ birthRaw: '22/11/2016', today })).toBe(9)
  })

  it('aceita a data ISO e devolve null sem data válida', () => {
    expect(calculateAge({ birthDate: '2016-01-01', today })).toBe(10)
    expect(calculateAge({ birthRaw: '', today })).toBeNull()
    expect(calculateAge({ birthRaw: '—', today })).toBeNull()
  })
})

describe('divisões', () => {
  it('interpreta os códigos do índice', () => {
    expect(parseDivision('').key).toBe('Base')
    expect(parseDivision('-').competes).toBe(false)
    expect(parseDivision('1ª').key).toBe('1ª')
    expect(parseDivision('E').key).toBe('1ª')
    expect(parseDivision('1ª ?').isProvisional).toBe(true)
    expect(parseDivision('B').key).toBe('Base')
  })

  it('coloca cada ginasta num único balde, por prioridade Elite > 1.ª > Base', () => {
    expect(divisionBucket({ tr1_raw: 'EJ', dmt1_raw: '1ª' })).toBe('elite')
    expect(divisionBucket({ tr1_raw: 'E', dmt1_raw: '-' })).toBe('elite')
    expect(divisionBucket({ tr1_raw: '1ª', dmt1_raw: 'B' })).toBe('firstDivision')
    expect(divisionBucket({ tr1_raw: '', dmt1_raw: 'B' })).toBe('base')
    expect(divisionBucket({ tr1_raw: '-', dmt1_raw: '-' })).toBeNull()
  })

  it('tem uma opção explícita para quem não compete o aparelho', () => {
    expect(DIVISION_OPTIONS.some((option) => option.value === '-' && option.label.includes('Não compete'))).toBe(true)
    expect(parseDivision('-')).toMatchObject({ code: '-', shortBadge: '—', competes: false })
    expect(parseDivision('_-').competes).toBe(false)
    expect(parseDivision('').isProvisional).toBe(true)
  })

  it('normaliza códigos antigos e sufixos de equipa', () => {
    expect(parseDivision('B3')).toMatchObject({ key: 'Base', code: 'B', shortBadge: 'Base' })
    expect(parseDivision('1ª1')).toMatchObject({ key: '1ª', code: '1ª', shortBadge: '1.ª' })
    expect(parseDivision('EJ')).toMatchObject({ key: '1ª', code: 'EJ', shortBadge: 'Elite J', isElite: true })
    expect(parseDivision('E', { eliteCohort: 'Elite Junior' }).shortBadge).toBe('Elite J')
    expect(parseDivision('E', { eliteCohort: 'Elite Senior' }).shortBadge).toBe('Elite')
    expect(parseTeamSuffix('B2')).toBe('2')
    expect(parseTeamSuffix('1ª1')).toBe('1')
    expect(parseTeamSuffix('EJ')).toBe('')
  })
})

describe('resolução de séries', () => {
  it('escolhe a série oficial automática pela divisão e escalão', () => {
    const tr = resolveTrRoutine(athlete, routines, [])
    expect(tr.code).toBe('tr-b-inf')
    expect(tr.label).toBe('TR Base Infantis')
    expect(tr.isCustom).toBe(false)
  })

  it('aplica override de preset e de dados personalizados', () => {
    const byPreset = resolveTrRoutine(athlete, routines, [{ athlete_id: 'a1', slot: 'trF1', preset_code: 'tr-1-inf' }])
    expect(byPreset.code).toBe('tr-1-inf')

    const custom = resolveTrRoutine(athlete, routines, [{
      athlete_id: 'a1',
      slot: 'trF1',
      preset_code: '',
      custom_data: {
        label: 'Série do treinador',
        elements: Array.from({ length: 10 }, (_, i) => ({ name: `E${i}`, code: '', dd: '' })),
      },
    }])
    expect(custom.isCustom).toBe(true)
    expect(custom.label).toBe('Série do treinador')
    expect(custom.elements).toHaveLength(10)
  })

  it('resolve passagens DMT e metadados', () => {
    expect(resolveDmtRoutine(athlete, routines, [], 'F1').mount).toBe('Vela')
    expect(resolveDmtRoutine(athlete, routines, [], 'F2').dismount).toBe('Barani')
    expect(getDmtMeta(routines, athlete)).toBe('Meta X')
    expect(filterRoutines(routines, { pass: 'F1' })).toHaveLength(1)
  })

  it('F2/TR personalizados não herdam séries oficiais', () => {
    const trF2 = resolveTrRoutine(athlete, routines, [], 'trF2')
    expect(trF2.code).toBe('')
    expect(trF2.elements).toHaveLength(10)
  })

  it('presets não são escolhidos automaticamente, mas podem ser selecionados', () => {
    const customTr = {
      code: 'custom-treino', division: 'Base', category: 'Infantis', slot: 'trF1',
      label: 'Preset do treinador', elements: [], is_custom: true,
    }
    const all = [...routines, customTr]

    expect(resolveTrRoutine(athlete, all, []).code).toBe('tr-b-inf')
    expect(resolveTrRoutine(athlete, all, [{ athlete_id: 'a1', slot: 'trF1', preset_code: 'custom-treino' }]).code).toBe('custom-treino')

    const withPresets = getTrPresets(all, athlete)
    expect(withPresets.map((item) => item.code)).toContain('custom-treino')
    expect(withPresets.map((item) => item.code)).toContain('tr-b-inf')
  })

  it('presets TR personalizados ficam disponíveis em F1, F2 e 2.º Plano', () => {
    const customTr = {
      code: 'custom-treino', division: 'Base', category: 'Infantis', slot: 'trF1',
      label: 'Preset do treinador', elements: [], is_custom: true,
    }
    const all = [...routines, customTr]

    expect(getTrPresets(all, athlete).map((item) => item.code)).toContain('custom-treino')

    for (const slot of ['trF1', 'trF2', 'trPlan2']) {
      const override = [{ athlete_id: 'a1', slot, preset_code: 'custom-treino' }]
      expect(resolveTrRoutine(athlete, all, override, slot).code).toBe('custom-treino')
    }

    // Continua a não ser escolhido automaticamente no slot onde não há override.
    expect(resolveTrRoutine(athlete, all, [], 'trF2').code).toBe('')
  })

  it('um override nunca se aplica a outro ginasta', () => {
    const other = { ...athlete, id: 'a2', name: 'Outro Ginasta' }
    const pedroOverride = [{
      athlete_id: 'a1',
      slot: 'trF1',
      preset_code: '',
      custom_data: {
        label: 'Só do Pedro',
        elements: Array.from({ length: 10 }, (_, i) => ({ name: `P${i}`, code: '', dd: '' })),
      },
    }]
    const dmtOverride = [{
      athlete_id: 'a1',
      slot: 'dmtF1',
      preset_code: '',
      custom_data: { label: 'Só do Pedro', mount: 'Só do Pedro' },
    }]

    expect(resolveTrRoutine(athlete, routines, pedroOverride).label).toBe('Só do Pedro')
    expect(resolveTrRoutine(other, routines, pedroOverride).code).toBe('tr-b-inf')
    expect(resolveDmtRoutine(other, routines, dmtOverride, 'F1').mount).toBe('Vela')
  })

  it('limpar uma série impede o fallback automático (TR e DMT)', () => {
    const overrides = [
      { athlete_id: 'a1', slot: 'trF1', preset_code: '', custom_data: { cleared: true } },
      { athlete_id: 'a1', slot: 'dmtF1', preset_code: '', custom_data: { cleared: true } },
    ]
    const tr = resolveTrRoutine(athlete, routines, overrides, 'trF1')
    const dmt = resolveDmtRoutine(athlete, routines, overrides, 'F1')

    expect(tr.isCleared).toBe(true)
    expect(tr.label).toBe('')
    expect(tr.elements.every((item) => !item.name && !item.code)).toBe(true)
    expect(dmt.isCleared).toBe(true)
    expect(dmt.mount).toBe('')
    expect(dmt.label).toBe('')
  })

  it('mantém a nota final alvo da divisão e respeita meta de preset', () => {
    expect(getDmtMeta(routines, athlete)).toBe('Meta X')

    const custom = {
      code: 'custom-dmt', division: 'Base', category: 'Infantis', pass: 'F1',
      label: 'Preset', meta: 'Nota Final Alvo: 99.000 PTS', is_custom: true,
      mount: 'Vela', dismount: 'Barani',
    }
    expect(getDmtMeta([...routines, custom], athlete, [
      { athlete_id: 'a1', slot: 'dmtF1', preset_code: 'custom-dmt', custom_data: null },
    ])).toBe('Nota Final Alvo: 99.000 PTS')

    expect(getDmtMeta(routines, athlete, [
      { athlete_id: 'a1', slot: 'dmtF1', preset_code: '', custom_data: { cleared: true } },
    ])).toBe('Meta X')
  })
})

describe('perfil completo', () => {
  it('pré-preenche nome, escalão, séries e progressão por defeito', () => {
    const profile = resolveAthleteProfile(athlete, { routines, overrides: [], profileRow: null })
    expect(profile.trF1.label).toBe('TR Base Infantis')
    expect(profile.dmtF1.mount).toBe('Vela')
    expect(profile.dmtMeta).toBe('Meta X')
    expect(profile.trProgress).toHaveLength(3)
    expect(profile.dmtProgress[0].element).toBe('Entrada (Vela)')
    expect(profile.observations).toBe('')
  })

  it('respeita dados guardados pelo admin', () => {
    const profile = resolveAthleteProfile(athlete, {
      routines,
      overrides: [],
      profileRow: {
        observations: 'Trabalhar aterragens',
        links: [{ title: 'Excel', url: 'https://…' }],
        tr_progress: [{ element: 'Novo', status: 'Consolidado', notes: '' }],
        dmt_progress: [],
        dmt_extra_passes: [],
      },
    })
    expect(profile.observations).toBe('Trabalhar aterragens')
    expect(profile.links).toHaveLength(1)
    expect(profile.trProgress[0].element).toBe('Novo')
  })
})

describe('elite por aparelho', () => {
  it('aplica a coorte apenas no aparelho correspondente', () => {
    expect(getEliteClass({ name: 'Nuno Almeida' }, 'TR')).toBe('Elite Junior')
    expect(getEliteClass({ name: 'Nuno Almeida' }, 'DMT')).toBe('Elite Junior')
    expect(getEliteClass({ name: 'Clara Sousa' }, 'TR')).toBe('Elite Senior')
    expect(getEliteClass({ name: 'Clara Sousa' }, 'DMT')).toBeNull()
    expect(getEliteClass({ name: 'João Silva' }, 'TR')).toBeNull()
  })

  it('elite é divisão, não escalão', () => {
    expect(getEliteDivisionCode({ name: 'Rita Fonseca' }, 'TR')).toBe('EJ')
    expect(getEliteDivisionCode({ name: 'Clara Sousa' }, 'TR')).toBe('E')
    expect(getEliteDivisionCode({ name: 'Tiago Matos' }, 'DMT')).toBe('E')
    expect(getEliteDivisionCode({ name: 'João Silva' }, 'TR')).toBe('')

    const matilde = { name: 'Rita Fonseca', autoCategory: 'Juvenis', tr1_raw: 'E', dmt1_raw: '1ª' }
    const normalized = normalizeAthleteDivisions(matilde)
    expect(normalized.tr1_raw).toBe('EJ')
    expect(normalized.dmt1_raw).toBe('EJ')
    expect(normalized.autoCategory).toBe('Juvenis')

    const artur = { name: 'Nuno Almeida', tr1_raw: '1ª', dmt1_raw: '1ª' }
    expect(normalizeAthleteDivisions(artur)).toMatchObject({ tr1_raw: 'EJ', dmt1_raw: 'EJ' })

    const sofia = { name: 'Clara Sousa', tr1_raw: 'E', dmt1_raw: '_-' }
    expect(normalizeAthleteDivisions(sofia)).toMatchObject({ tr1_raw: 'E', dmt1_raw: '-' })
  })
})

describe('dificuldade por código e aparelho', () => {
  it('normaliza códigos e respeita o aparelho', () => {
    expect(normalizeJumpCode(' 1-/ * ')).toBe('1-/')
    expect(resolveJumpDifficultyFrom({ TR: { '1-/': '0.7' } }, 'TR', ' 1-/ * ', '0.0')).toBe('0.7')
    expect(resolveJumpDifficultyFrom({ TR: { '1-/': '0.7' } }, 'DMT', '1-/', '0.0')).toBe('0.0')
  })

  it('converte décimos em pontos e soma a DD da série', () => {
    expect(tenthsToPoints('13')).toBe('1.3')
    expect(tenthsToPoints('5')).toBe('0.5')
    expect(pointsToTenths('1.3')).toBe('13')
    expect(pointsToTenths('')).toBe('')
    expect(formatDifficulty('0.50')).toBe('0.5')
    expect(formatDifficulty('Obrigatória')).toBe('Obrigatória')
    expect(sumSeriesDifficulty([{ dd: '1.3' }, { dd: '0.5' }, { dd: '' }])).toBe('1.8')
    expect(sumSeriesDifficulty([])).toBe('')
  })
})

describe('visibilidade dos aparelhos', () => {
  it('esconde o DMT quando não compete, em qualquer escalão', () => {
    for (const category of ['Seniores', 'Juvenis', 'Infantis']) {
      const profile = resolveAthleteProfile(
        { ...athlete, dmt1_raw: '-', autoCategory: category, index_category: category },
        { routines: [], overrides: [], profileRow: null },
      )
      expect(profile.showDmtSection).toBe(false)
      expect(profile.dmtF1.mount).toBe('')
      expect(profile.dmtMeta).toBe('')
    }
  })

  it('esconde o TR quando não compete', () => {
    const profile = resolveAthleteProfile(
      { ...athlete, tr1_raw: '_-', autoCategory: 'Infantis', index_category: 'Infantis' },
      { routines: [], overrides: [], profileRow: null },
    )
    expect(profile.showTrSection).toBe(false)
  })

  it('mantém TR e DMT visíveis com divisão definida', () => {
    const profile = resolveAthleteProfile(athlete, { routines, overrides: [], profileRow: null })
    expect(profile.showTrSection).toBe(true)
    expect(profile.showDmtSection).toBe(true)
  })

  it('não inventa nomes duplicados para séries por configurar', () => {
    const profile = resolveAthleteProfile(athlete, { routines: [], overrides: [], profileRow: null })
    expect(profile.trF1.label).toBe('')
    expect(profile.trF2.label).toBe('')
    expect(profile.trPlan2.label).toBe('')
  })

  it('calcula a DD do TR a partir dos elementos', () => {
    const withDifficulty = [
      { code: 'tr-b-inf', division: 'Base', category: 'Infantis', label: 'TR Base', elements: [{ dd: '1.3' }, { dd: '0.5' }] },
    ]
    const profile = resolveAthleteProfile(athlete, {
      routines: withDifficulty,
      overrides: [],
      profileRow: null,
    })
    expect(profile.trF1.dd).toBe('1.8')
  })

  it('resolve séries extra do perfil com DD e bónus de série', () => {
    const codes = Array.from({ length: 6 }, () => '12---o')
    const profile = resolveAthleteProfile(
      { ...athlete, sex: 'M' },
      {
        routines,
        overrides: [],
        profileRow: {
          tr_extra_series: [
            {
              key: 'trExtra1',
              presetId: '',
              customData: {
                label: 'F3',
                execTarget: '8.0',
                note: '',
                // repeatConfirmed: o fixture repete o código para isolar o
                // bónus de série (ver tests/repeated-jumps.test.js).
                elements: codes.map((code) => ({ code, direction: 'back', repeatConfirmed: true })),
              },
            },
            { key: 'trExtra2', presetId: 'tr-b-inf', customData: null },
          ],
        },
      },
    )

    expect(profile.trExtraSeries).toHaveLength(2)
    expect(profile.trExtraSeries[0]).toMatchObject({
      key: 'trExtra1',
      label: 'F3',
      isCustom: true,
      dd: '11.1',
    })
    expect(profile.trExtraSeries[1]).toMatchObject({
      key: 'trExtra2',
      label: 'TR Base Infantis',
      isCustom: false,
    })

    const noTr = resolveAthleteProfile(
      { ...athlete, tr1_raw: '_-' },
      { routines, overrides: [], profileRow: { tr_extra_series: [{ key: 'trExtra1' }] } },
    )
    expect(noTr.trExtraSeries).toEqual([])
  })

  it('resolve séries extra de DMT no mesmo formato das de TR', () => {
    const profile = resolveAthleteProfile(athlete, {
      routines,
      overrides: [],
      profileRow: {
        dmt_extra_series: [
          {
            key: 'dmtExtra1',
            presetId: '',
            customData: {
              label: 'Extra DMT',
              meta: 'Observação',
              exec: '8.5',
              total: '15.5',
              dd: '',
              elements: [
                { key: 'mount', name: 'Vela', code: '', dd: '' },
                { key: 'spotter', name: '', code: '', dd: '' },
                { key: 'dismount', name: '', code: '', dd: '' },
              ],
            },
          },
        ],
      },
    })
    expect(profile.dmtExtraSeries).toHaveLength(1)
    expect(profile.dmtExtraSeries[0]).toMatchObject({
      key: 'dmtExtra1',
      label: 'Extra DMT',
      meta: 'Observação',
      exec: '8.5',
      isCustom: true,
    })
  })
})

describe('utilitários', () => {
  it('limpa nomes e gera slugs sem acentos', () => {
    expect(cleanName('Sofia Dias 2017 *')).toBe('Sofia Dias 2017')
    expect(slugify('João Silva')).toBe('joao-silva')
  })
})
