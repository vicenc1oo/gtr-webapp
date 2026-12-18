import { describe, expect, it } from 'vitest'
import {
  competitionHistoryChanges,
  competitionHistorySnapshotRows,
  computeCompetitionTotal,
  formatCompetitionNumber,
  getAthleteCompetitionPbs,
  getCompetitionPb,
  getCompetitionPbHistory,
  getSeriesVersionById,
  nextCompetitionSlot,
  normalizeCompetitionPb,
  normalizeCompetitionPbHistoryRow,
  parseCompetitionNumber,
  profileSeriesOptions,
  seriesContentMatches,
  seriesSnapshot,
  stableJson,
  validateCompetitionField,
} from '../src/lib/competitionPbs'

describe('valores dos PBs de competição', () => {
  it('lê números com vírgula ou ponto e respeita as casas decimais', () => {
    expect(parseCompetitionNumber('8,4', 3)).toBe(8.4)
    expect(parseCompetitionNumber('18.425', 3)).toBe(18.425)
    expect(parseCompetitionNumber('0,3', 1)).toBe(0.3)
    expect(parseCompetitionNumber('0,35', 1)).toBeNull()
    expect(parseCompetitionNumber('', 3)).toBeNull()
  })

  it('valida penalização em décimos e HD entre 0 e 10', () => {
    expect(validateCompetitionField('pen', '0,3', 1)).toBe('')
    expect(validateCompetitionField('pen', '0,35', 1)).toContain('passo 0,1')
    expect(validateCompetitionField('hd', '9,5', 1)).toBe('')
    expect(validateCompetitionField('hd', '10,1', 1)).toContain('0 e 10')
    expect(validateCompetitionField('tof', '0', 3)).toContain('maior do que zero')
    expect(validateCompetitionField('dd', '-1', 3)).toContain('3 casas')
    expect(validateCompetitionField('dd', '', 3)).toBe('')
  })

  it('formata com vírgula sem zeros supérfluos', () => {
    expect(formatCompetitionNumber(28.4, 3)).toBe('28,4')
    expect(formatCompetitionNumber(0.3, 1)).toBe('0,3')
  })
})

describe('totais de TR e DMT', () => {
  it('TR: tof + dd + exe + hd - pen (execução já duplicada)', () => {
    expect(
      computeCompetitionTotal('TR', {
        dd: '8,4',
        exe: '16,2',
        tof: '18,5',
        hd: '1,5',
        pen: '0,3',
      }),
    ).toBe(44.3)
  })

  it('DMT: dd + exe - pen', () => {
    expect(
      computeCompetitionTotal('DMT', {
        dd: '9,1',
        exe: '15,4',
        pen: '0,5',
      }),
    ).toBe(24)
  })

  it('devolve null quando faltam parâmetros obrigatórios', () => {
    expect(computeCompetitionTotal('TR', { dd: '8', exe: '16', tof: '18' })).toBeNull()
    expect(computeCompetitionTotal('DMT', { dd: '9' })).toBeNull()
    expect(computeCompetitionTotal('TR', { dd: '8', exe: '16', tof: '18', hd: '1,5' })).toBe(
      43.5,
    )
  })
})

describe('slots, versões e séries do perfil', () => {
  it('calcula o próximo slot livre', () => {
    expect(nextCompetitionSlot([])).toBe('F3')
    expect(nextCompetitionSlot(['F1', 'F2'])).toBe('F3')
    expect(nextCompetitionSlot(['F1', 'F2', 'F3'])).toBe('F4')
    expect(nextCompetitionSlot(['F2'])).toBe('F3')
  })

  it('lê e ordena os PBs de um ginasta por aparelho', () => {
    const rows = [
      { athlete_id: 'a1', apparatus: 'TR', slot_key: 'F2', position: 2, name: 'Série 2', pen: '0.1' },
      { athlete_id: 'a1', apparatus: 'TR', slot_key: 'F1', position: 1, name: 'Série 1' },
      { athlete_id: 'a1', apparatus: 'DMT', slot_key: 'F1', position: 1, name: 'DMT' },
    ]
    const list = getAthleteCompetitionPbs(rows, 'a1', 'TR')
    expect(list.map((row) => row.slot_key)).toEqual(['F1', 'F2'])
    expect(normalizeCompetitionPb(rows[0]).pen).toBe(0.1)
    expect(getCompetitionPb(rows, 'a1', 'DMT', 'F1').name).toBe('DMT')
    expect(getCompetitionPb(rows, 'a1', 'TR', 'F3')).toBeNull()
  })

  it('guarda uma fotografia estável da série e compara com a versão', () => {
    const trSeries = {
      label: 'Série F1',
      dd: 8.8,
      execTarget: '8.2',
      note: '',
      elements: [
        { name: 'Mortal', code: '4-', dd: '1.2', direction: 'front' },
        { name: '', code: '', dd: '', direction: '' },
      ],
    }
    const content = seriesSnapshot('TR', trSeries)
    expect(content.elements).toHaveLength(1)
    expect(content.label).toBe('Série F1')

    const version = {
      content: {
        note: '',
        execTarget: '8.2',
        elements: [{ direction: 'front', dd: '1.2', name: 'Mortal', code: '4-' }],
        dd: '8.8',
        label: 'Série F1',
      },
    }
    expect(stableJson(content)).toBe(stableJson(version.content))
    // A versão guardada tem os mesmos dados mesmo com outra ordem de chaves.
    expect(
      stableJson({ b: 1, a: [{ d: 2, c: 3 }] }),
    ).toBe('{"a":[{"c":3,"d":2}],"b":1}')
    expect(seriesContentMatches(version, version.content)).toBe(true)
  })

  it('lista as séries do perfil disponíveis, incluindo extras', () => {
    const profile = {
      trF1: { label: 'F1 auto', dd: 5, elements: [{ name: 'A', code: '1', dd: '0.5' }] },
      trF2: { label: 'F2 auto', dd: 6, elements: [{ name: 'B', code: '2', dd: '0.6' }] },
      trPlan2: { label: '', elements: [] },
      trExtraSeries: [
        { key: 'trExtra1', label: 'Extra 1', dd: 4, elements: [{ name: 'C', code: '3', dd: '0.4' }] },
      ],
    }
    const options = profileSeriesOptions('TR', profile)
    expect(options.map((option) => option.key)).toEqual(['trF1', 'trF2', 'trExtra1'])
    expect(options[0].name).toBe('F1 auto')
    expect(options[2].shortLabel).toBe('Série extra 1')
  })

  it('obtém versões pelo id', () => {
    const versions = [{ id: 'v1', apparatus: 'TR', slot_key: 'trF1', content: {} }]
    expect(getSeriesVersionById(versions, 'v1').slot_key).toBe('trF1')
    expect(getSeriesVersionById(versions, 'v2')).toBeNull()
  })
})

describe('histórico dos PBs de competição', () => {
  const previous = {
    name: 'F1',
    legend: 'Taça',
    dd: 8.4,
    exe: 16.2,
    tof: 18.1,
    hd: 1.5,
    pen: 0.3,
    total: 43.9,
    total_manual: false,
    series_version_id: 'v1',
    series_slot_key: 'trF1',
    series_label: 'Série F1',
  }
  const next = {
    ...previous,
    exe: 16.4,
    total: 44.1,
  }

  it('filtra por ginasta, aparelho e slot, do mais recente para o mais antigo', () => {
    const rows = [
      { id: '1', athlete_id: 'a1', apparatus: 'TR', slot_key: 'F1', action: 'insert', changed_at: '2026-12-01T10:00:00Z' },
      { id: '2', athlete_id: 'a1', apparatus: 'TR', slot_key: 'F1', action: 'update', changed_at: '2026-12-03T10:00:00Z' },
      { id: '3', athlete_id: 'a1', apparatus: 'DMT', slot_key: 'F1', action: 'insert', changed_at: '2026-12-02T10:00:00Z' },
      { id: '4', athlete_id: 'a1', apparatus: 'TR', slot_key: 'F2', action: 'insert', changed_at: '2026-12-02T10:00:00Z' },
      { id: '5', athlete_id: 'a2', apparatus: 'TR', slot_key: 'F1', action: 'insert', changed_at: '2026-12-02T10:00:00Z' },
    ]
    const list = getCompetitionPbHistory(rows, 'a1', 'TR', 'F1')
    expect(list.map((row) => row.id)).toEqual(['2', '1'])
    expect(normalizeCompetitionPbHistoryRow(rows[0]).slot_key).toBe('F1')
  })

  it('lista alterações entre duas fotografias com valores formatados', () => {
    const changes = competitionHistoryChanges('TR', previous, next)
    expect(changes).toEqual([
      { key: 'exe', label: 'Execução', previous: '16,2', next: '16,4' },
      { key: 'total', label: 'Total', previous: '43,9', next: '44,1' },
    ])
  })

  it('marca o total manual e inclui a série usada', () => {
    const manual = { ...next, total_manual: true }
    expect(competitionHistoryChanges('TR', next, manual)).toEqual([
      { key: 'total', label: 'Total', previous: '44,1', next: '44,1 (manual)' },
    ])
    const rows = competitionHistorySnapshotRows('TR', previous)
    expect(rows.find((row) => row.key === 'series').value).toBe('trF1 · Série F1')
    expect(rows.find((row) => row.key === 'tof').value).toBe('18,1')
    expect(rows.find((row) => row.key === 'hd').value).toBe('1,5')
  })

  it('não inclui TOF/HD nas alterações de DMT', () => {
    const changes = competitionHistoryChanges(
      'DMT',
      { dd: 7.2, exe: 18.4, pen: 0, total: 25.6 },
      { dd: 7.2, exe: 18.4, pen: 0.2, total: 25.4 },
    )
    expect(changes.map((change) => change.key)).toEqual(['pen', 'total'])
  })
})
