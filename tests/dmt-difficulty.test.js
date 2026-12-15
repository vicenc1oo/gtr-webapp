import { describe, expect, it } from 'vitest'
import {
  applyDmtDifficulties,
  dmtElementsFromRoutine,
  normalizeDmtCode,
  parseDmtCode,
  resolveDmtDifficulty,
  resolveDmtElement,
  sumDmtSeriesDifficulty,
} from '../src/lib/dmtDifficulty'
import { CLEARED_SERIES, resolveDmtRoutine } from '../src/lib/routines'
import { buildSavePayload, customFromSeries, initialEntry } from '../src/lib/seriesEditor'
import { getDmtMeta } from '../src/lib/presets'

describe('código DMT', () => {
  it('aceita hífens, espaços, sufixos de posição e foi normalizado', () => {
    expect(normalizeDmtCode(' 8–1o ')).toBe('8-1O')
    expect(parseDmtCode('4-o')).toEqual({
      ok: true,
      quarters: 4,
      somersaults: 1,
      twists: 0,
      shape: 'O',
    })
    // Cada dígito depois do prefixo conta meias-piruetas; o hífen é zero.
    expect(parseDmtCode('12--1o').twists).toBe(1)
    expect(parseDmtCode('823o').twists).toBe(5)
    expect(parseDmtCode('4 10').twists).toBe(10)
    expect(parseDmtCode('Vela').ok).toBe(false)
  })
})

describe('fórmula DMT (CoP 2025-2028, §16.1)', () => {
  const table = [
    ['4-o', '0.5'],
    ['41o', '0.7'],
    ['43o', '1.2'],
    ['45o', '1.9'],
    ['8--o', '2'],
    ['8-1o', '2.4'],
    ['811o', '2.8'],
    ['823o', '4'],
    ['844o', '5.2'],
    ['12---o', '4.5'],
    ['12--1o', '5.1'],
    ['12222o', '8.1'],
    ['16----o', '8'],
  ]

  it.each(table)('%s vale %s pontos (Tabela I)', (code, expected) => {
    expect(resolveDmtDifficulty(code)?.dd).toBe(expected)
  })

  it('usa a escada de singles para twists extra e 0,2 em múltiplos', () => {
    // Meias 1-2: 0,2 cada · 3-4: 0,3 · 5-6: 0,4 · 7-8: 0,5 · 9+: 0,6
    expect(resolveDmtDifficulty('42o').dd).toBe('0.9')
    expect(resolveDmtDifficulty('44o').dd).toBe('1.5')
    expect(resolveDmtDifficulty('46o').dd).toBe('2.3')
    // Em duplos, todas as meias valem 0,2 antes da multiplicação.
    expect(resolveDmtDifficulty('822o').dd).toBe('3.6')
  })

  it('soma o bónus de posição depois de multiplicar o mortal', () => {
    expect(resolveDmtDifficulty('8--<').dd).toBe('2.4')
    expect(resolveDmtDifficulty('8--/').dd).toBe('2.8')
    expect(resolveDmtDifficulty('12---<').dd).toBe('5.3')
    expect(resolveDmtDifficulty('4-<').dd).toBe('0.6')
    // Com twist, o bónus de posição do simples não se aplica (§16.1.5.2).
    expect(resolveDmtDifficulty('41<').dd).toBe('0.7')
    expect(resolveDmtDifficulty('16----/').warning).toContain('sem valor tabelado')
  })

  it('limita a DD por escalão sem bloquear o elemento', () => {
    const starter = resolveDmtDifficulty('844o', { category: 'Iniciados' })
    expect(starter.dd).toBe('4')
    expect(starter.capped).toBe(true)
    expect(starter.warning).toContain('Iniciados')
    expect(resolveDmtDifficulty('844o', { category: 'Juvenis' }).dd).toBe('4.6')
    expect(resolveDmtDifficulty('844o', { category: 'Seniores' }).dd).toBe('5.2')
    expect(resolveDmtDifficulty('844o', { category: 'Seniores' }).capped).toBe(false)
  })
})

describe('precedência da DD', () => {
  const catalog = [{ code: '8--o', name: 'Duplo personalizado', dd: 1.7 }]

  it('catálogo DMT > fórmula > DD manual', () => {
    expect(resolveDmtElement({ code: '8--o', dd: '99' }, { catalog }).dd).toBe('1.7')
    expect(resolveDmtElement({ code: '8--o', dd: '99' }, {}).dd).toBe('2')
    expect(resolveDmtElement({ code: 'Vela', name: 'Vela', dd: '13' }, {}).dd).toBe('1.3')
    expect(resolveDmtElement({ code: '', dd: '' }, {}).dd).toBe('')
  })

  it('aceita DD zero do catálogo para elementos sem valor tabelado', () => {
    expect(resolveDmtElement({ code: '16.1.1', dd: '5' }, {
      catalog: [{ code: '16.1.1', dd: 0 }],
    }).dd).toBe('0')
  })

  it('converte as colunas antigas sem contar a DD da passagem três vezes', () => {
    const legacy = dmtElementsFromRoutine({ mount: 'Vela', spotter: 'Barani', dismount: '', dd: '7.0' })
    expect(legacy.map((element) => element.name)).toEqual(['Vela', 'Barani', ''])
    expect(legacy.every((element) => element.dd === '')).toBe(true)
  })

  it('aplica DD e soma a passagem em décimos inteiros', () => {
    const elements = applyDmtDifficulties(
      [{ code: '41o' }, { code: '8--o' }, { code: '12---o' }],
    )
    expect(elements.map((element) => element.dd)).toEqual(['0.7', '2', '4.5'])
    expect(sumDmtSeriesDifficulty(elements)).toBe('7.2')
    expect(sumDmtSeriesDifficulty([])).toBe('')
  })
})

describe('alvo DMT e persistência', () => {
  const athlete = { id: 'a1', dmt1_raw: 'B1', autoCategory: 'Juniores' }
  const routines = [
    { code: 'dmt-base', division: 'Base', category: 'Juniores', pass: 'F1', meta: 'Nota Final Alvo 16.50' },
    { code: 'dmt-others', division: 'Base', category: 'Juniores', pass: 'F2', meta: 'Nota Final Alvo 17.00' },
  ]

  it('respeita a precedência alvo: perfil > F1/F2 > preset > divisão', () => {
    expect(getDmtMeta(routines, athlete, [], { dmt_target_score: '18.00' })).toBe('18.00')
    expect(getDmtMeta(routines, athlete, [{ athlete_id: 'a1', slot: 'dmtF2', custom_data: { meta: '17.50' } }])).toBe('17.50')
    expect(getDmtMeta(routines, athlete, [{ athlete_id: 'a1', slot: 'dmtF1', preset_code: 'dmt-others' }])).toBe('Nota Final Alvo 17.00')
    expect(getDmtMeta(routines, athlete, [])).toBe('Nota Final Alvo 16.50')
  })

  it('limpar série apaga o override em vez de gravar um vazio', () => {
    const entries = {
      dmtF1: { mode: 'custom', cleared: true, custom: customFromSeries('DMT', null, [], 'Juniores') },
      dmtF2: { mode: 'preset', presetCode: 'dmt-others', custom: null },
    }
    const payload = buildSavePayload(
      [{ key: 'dmtF1' }, { key: 'dmtF2' }],
      entries,
    )
    expect(payload[0]).toEqual({ slot: 'dmtF1', presetCode: '', customData: CLEARED_SERIES })
    expect(payload[1].presetCode).toBe('dmt-others')
    // Abrir uma série já limpa preserva o estado até o utilizador a editar.
    const entry = initialEntry(
      { key: 'dmtF1', pass: 'F1', apparatus: 'DMT' },
      { dmtF1: { isCleared: true } },
    )
    expect(entry.cleared).toBe(true)
    expect(buildSavePayload([{ key: 'dmtF1' }], { dmtF1: entry })[0].customData).toEqual(CLEARED_SERIES)

    // O marcador guardado tem de sobreviver à resolução da ficha: sem ele, a
    // série voltava automaticamente ao preset da divisão/escalão.
    const saved = buildSavePayload([{ key: 'dmtF1' }], entries)[0]
    const resolved = resolveDmtRoutine(
      athlete,
      routines,
      [{ athlete_id: 'a1', slot: 'dmtF1', preset_code: saved.presetCode, custom_data: saved.customData }],
      'F1',
    )
    expect(resolved.isCleared).toBe(true)
    expect(resolved.label).toBe('')
  })

  it('mantém códigos e DD ao copiar uma série DMT personalizada', () => {
    const custom = customFromSeries(
      'DMT',
      { label: 'F1 antiga', elements: [{ name: 'Duplo', code: '8--o', dd: '' }] },
      [],
      'Seniores',
    )
    expect(custom.label).toBe('F1 antiga')
    expect(custom.elements[0].code).toBe('8--o')
    expect(custom.elements[0].dd).toBe('2')
    expect(custom.dd).toBe('2')
  })
})
