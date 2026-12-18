import { describe, expect, it } from 'vitest'
import {
  filterPersonalBestAthletes,
  formatPbDate,
  formatPbValue,
  getAthletePersonalBests,
  getAthletePersonalBestsForColumns,
  getPersonalBest,
  getPersonalBestHistory,
  latestAnyPersonalBestUpdate,
  latestPersonalBestUpdate,
  makePbColumnKey,
  normalizePbColumn,
  normalizePersonalBestRow,
  parsePbValue,
  pbColumnLabel,
  shouldWarnLowerPb,
  sortPbColumns,
  sortPersonalBestAthletes,
  todayIsoDate,
  validatePbValue,
  visiblePbColumns,
} from '../src/lib/personalBests'

describe('valores de PB', () => {
  it('aceita até 3 casas decimais com vírgula ou ponto', () => {
    expect(parsePbValue('18,4')).toBe(18.4)
    expect(parsePbValue('18.425')).toBe(18.425)
    expect(parsePbValue('19,123')).toBe(19.123)
    expect(parsePbValue(' 20 ')).toBe(20)
  })

  it('rejeita vazio, zero, negativos e mais de 3 casas', () => {
    expect(parsePbValue('')).toBeNull()
    expect(parsePbValue('0')).toBeNull()
    expect(parsePbValue('-1')).toBeNull()
    expect(parsePbValue('18,4256')).toBeNull()
    expect(parsePbValue('abc')).toBeNull()
    expect(validatePbValue('18,4256')).toContain('3 casas')
    expect(validatePbValue('18,425')).toBe('')
    expect(validatePbValue('')).toContain('Introduz')
  })

  it('formata valores sem zeros supérfluos e com vírgula', () => {
    expect(formatPbValue(18.4)).toBe('18,4')
    expect(formatPbValue(18.425)).toBe('18,425')
    expect(formatPbValue('18.420')).toBe('18,42')
    expect(formatPbValue(null)).toBe('')
  })

  it('formata datas ISO para DD/MM/AAAA', () => {
    expect(formatPbDate('2026-12-17')).toBe('17/12/2026')
    expect(formatPbDate(null)).toBe('—')
  })

  it('gera a data local de hoje para pré-preencher a marca', () => {
    expect(todayIsoDate(new Date(2026, 11, 17, 23, 30))).toBe('2026-12-17')
    expect(todayIsoDate(new Date(2027, 0, 5, 0, 1))).toBe('2027-01-05')
  })

  it('respeita o número de casas configurado na coluna', () => {
    expect(parsePbValue('18,42', 2)).toBe(18.42)
    expect(parsePbValue('18,425', 2)).toBeNull()
    expect(validatePbValue('18,425', 2)).toContain('2 casas')
    expect(parsePbValue('18,5', 0)).toBeNull()
    expect(validatePbValue('18', 0)).toBe('')
    expect(formatPbValue(18.424, 2)).toBe('18,42')
    expect(formatPbValue(18.6, 1)).toBe('18,6')
  })
})

describe('colunas configuráveis da tabela', () => {
  it('ordena, filtra visíveis e aplica fallback às colunas iniciais', () => {
    expect(visiblePbColumns([]).map((column) => column.key)).toEqual([
      'name',
      'category',
      'sex',
      'tof_real',
      'tof_crono',
    ])
    const columns = sortPbColumns([
      { key: 'b', kind: 'pb', label: 'B', apparatus: 'TR', sort_order: 20, visible: true },
      { key: 'hidden', kind: 'pb', label: 'Oculta', apparatus: 'TR', sort_order: 30, visible: false },
      { key: 'a', kind: 'athlete', label: 'A', field: 'name', sort_order: 10, visible: true },
    ])
    expect(columns.map((column) => column.key)).toEqual(['a', 'b', 'hidden'])
    expect(visiblePbColumns(columns).map((column) => column.key)).toEqual(['a', 'b'])
  })

  it('normaliza a coluna e apresenta unidade no rótulo', () => {
    const column = normalizePbColumn({
      key: 'salto',
      kind: 'pb',
      label: 'Salto',
      apparatus: 'TR',
      unit: 's',
      decimals: 9,
      visible: true,
    })
    expect(column.decimals).toBe(3)
    expect(pbColumnLabel(column)).toBe('Salto')
  })

  it('gera chaves únicas a partir do rótulo', () => {
    expect(makePbColumnKey('Nota DMT')).toBe('nota_dmt')
    expect(makePbColumnKey('Nota DMT', ['nota_dmt'])).toBe('nota_dmt_2')
    expect(makePbColumnKey('Ginasta')).toBe('ginasta')
    expect(makePbColumnKey('Name')).toBe('name_2')
  })

  it('lê PBs dinâmicos pelo aparelho da coluna e última atualização global', () => {
    const rows = [
      { athlete_id: 'a1', apparatus: 'TR', metric: 'tof_real', value: 18.425, updated_at: '2026-11-01T10:00:00Z' },
      { athlete_id: 'a1', apparatus: 'DMT', metric: 'nota', value: 25.5, updated_at: '2026-11-05T10:00:00Z' },
    ]
    const columns = [
      { key: 'tof_real', kind: 'pb', apparatus: 'TR' },
      { key: 'nota', kind: 'pb', apparatus: 'DMT' },
    ]
    const pbs = getAthletePersonalBestsForColumns(rows, 'a1', columns)
    expect(pbs.tof_real.value).toBe(18.425)
    expect(pbs.nota.value).toBe(25.5)
    expect(latestAnyPersonalBestUpdate(rows, 'a1')).toBe('2026-11-05T10:00:00Z')
  })

  it('filtra e ordena o histórico de um PB do mais recente para o mais antigo', () => {
    const history = [
      { id: '1', athlete_id: 'a1', apparatus: 'TR', metric: 'tof_real', previous_value: null, value: '18.1', action: 'insert', changed_at: '2026-11-01T10:00:00Z' },
      { id: '2', athlete_id: 'a1', apparatus: 'TR', metric: 'tof_real', previous_value: '18.1', value: '18.425', action: 'update', changed_at: '2026-11-03T10:00:00Z' },
      { id: '3', athlete_id: 'a1', apparatus: 'TR', metric: 'tof_crono', previous_value: null, value: '19', action: 'insert', changed_at: '2026-11-04T10:00:00Z' },
      { id: '4', athlete_id: 'a2', apparatus: 'TR', metric: 'tof_real', previous_value: null, value: '17', action: 'insert', changed_at: '2026-11-05T10:00:00Z' },
    ]
    const rows = getPersonalBestHistory(history, 'a1', 'tof_real', 'TR')
    expect(rows.map((row) => row.id)).toEqual(['2', '1'])
    expect(rows[0].value).toBe(18.425)
    expect(rows[0].previous_value).toBe(18.1)
  })
})

describe('registo e seleção de PBs', () => {
  const rows = [
    {
      athlete_id: 'a1',
      apparatus: 'TR',
      metric: 'tof_real',
      value: '18.425',
      achieved_on: '2026-11-01',
      updated_at: '2026-11-01T10:00:00Z',
    },
    {
      athlete_id: 'a1',
      apparatus: 'TR',
      metric: 'tof_crono',
      value: 19.1,
      achieved_on: null,
      updated_at: '2026-11-02T10:00:00Z',
    },
    {
      athlete_id: 'a2',
      apparatus: 'DMT',
      metric: 'tof_real',
      value: 15.2,
      updated_at: '2026-11-03T10:00:00Z',
    },
  ]

  it('normaliza o valor numérico vindo da base de dados', () => {
    expect(normalizePersonalBestRow(rows[0]).value).toBe(18.425)
  })

  it('devolve os PBs do ginasta apenas no aparelho pedido', () => {
    const pbs = getAthletePersonalBests(rows, 'a1')
    expect(pbs.tof_real.value).toBe(18.425)
    expect(pbs.tof_crono.value).toBe(19.1)
    expect(getPersonalBest(rows, 'a2', 'tof_real', 'TR')).toBeNull()
    expect(getPersonalBest(rows, 'a2', 'tof_real', 'DMT').value).toBe(15.2)
  })

  it('calcula a atualização mais recente', () => {
    expect(latestPersonalBestUpdate(rows, 'a1')).toBe('2026-11-02T10:00:00Z')
    expect(latestPersonalBestUpdate(rows, 'sem-pb')).toBeNull()
  })

  it('avisa quando o novo valor é inferior ao PB atual', () => {
    expect(shouldWarnLowerPb({ value: 18.4 }, 18.3)).toBe(true)
    expect(shouldWarnLowerPb({ value: 18.4 }, 18.4)).toBe(false)
    expect(shouldWarnLowerPb({ value: 18.4 }, 18.5)).toBe(false)
    expect(shouldWarnLowerPb(null, 18.4)).toBe(false)
  })
})

describe('filtro e ordenação de ginastas', () => {
  const athletes = [
    { id: 'a1', name: 'Beatriz Costa', sex: 'F', autoCategory: 'Juvenis' },
    { id: 'a2', name: 'André Silva', sex: 'M', autoCategory: 'Infantis' },
    { id: 'a3', name: 'Ana Rocha', sex: 'F', autoCategory: 'Infantis' },
  ]

  it('filtra por pesquisa, escalão e género', () => {
    expect(filterPersonalBestAthletes(athletes, { search: 'ana' }).map((a) => a.id)).toEqual(['a3'])
    expect(filterPersonalBestAthletes(athletes, { category: 'Infantis' }).map((a) => a.id)).toEqual(['a2', 'a3'])
    expect(filterPersonalBestAthletes(athletes, { sex: 'M' }).map((a) => a.id)).toEqual(['a2'])
  })

  it('ordena por escalão e nome', () => {
    expect(sortPersonalBestAthletes(athletes).map((a) => a.id)).toEqual(['a3', 'a2', 'a1'])
  })
})
