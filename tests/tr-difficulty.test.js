import { describe, expect, it } from 'vitest'
import React from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import {
  applyTrDifficulties,
  inferTrDirection,
  isTripleOrMoreElement,
  normalizeTrCatalogKey,
  parseTrCode,
  resolveTrElement,
  trSeriesDifficultyBonus,
} from '../src/lib/trDifficulty'
import { applyDifficultyToElements, sumSeriesDifficulty } from '../src/lib/difficulty'
import { resolveAthleteProfile } from '../src/lib/profile'
import SeriesEditor from '../src/components/SeriesEditor'
import examples from './fixtures/tr-dd-examples.json'

describe('DD automática de TR · exemplos do PDF', () => {
  it.each(examples)('$code ($direction) = $dd', ({ code, dd, direction }) => {
    const resolution = resolveTrElement({ code, direction }, [])
    expect(resolution.status).toBe('calculated')
    expect(resolution.dd).toBe(String(dd))
  })
})

describe('parser de códigos TR', () => {
  it('normaliza as variantes usadas nas séries', () => {
    expect(normalizeTrCatalogKey('4-o *')).toBe('40O')
    expect(normalizeTrCatalogKey('40o')).toBe('40O')
    expect(normalizeTrCatalogKey('8--o')).toBe('800O')
    expect(normalizeTrCatalogKey('Straddle *')).toBe('STRADDLE')
    expect(normalizeTrCatalogKey('1/2 to feet')).toBe('1/2TOFEET')

    for (const code of ['4-o', '40o', '4-o *', ' 4 - O ']) {
      expect(resolveTrElement({ code }, []).dd).toBe('0.5')
    }
    expect(resolveTrElement({ code: '8--o', direction: 'back' }, []).dd).toBe('1.1')
    expect(resolveTrElement({ code: '8-1o', direction: 'front' }, []).dd).toBe('1.1')
    expect(resolveTrElement({ code: '12 001 o', direction: 'front' }, []).dd).toBe('1.7')
    expect(resolveTrElement({ code: '16 0001 o', direction: 'front' }, []).dd).toBe('2.5')
  })

  it('aceita travessões copiados do CoP/Excel como se fossem zeros', () => {
    expect(normalizeTrCatalogKey('12 – – – o')).toBe('12000O')
    expect(normalizeTrCatalogKey('12———O')).toBe('12000O')
    expect(parseTrCode('12 – – – o').alternatives[0]).toMatchObject({
      quarters: 12,
      twists: [0, 0, 0],
    })
    expect(resolveTrElement({ code: '12 – – – o', direction: 'back' }, []).dd).toBe('1.8')
    expect(resolveTrElement({ code: '8–1o', direction: 'front' }, []).dd).toBe('1.1')
  })

  it('interpreta a estrutura dos mortais e piruetas', () => {
    expect(parseTrCode('801o').alternatives[0]).toMatchObject({
      quarters: 8,
      somersaults: 2,
      twists: [0, 1],
      totalTwists: 1,
      shape: 'o',
    })
    expect(parseTrCode('12001o').alternatives[0]).toMatchObject({
      quarters: 12,
      somersaults: 3,
      twists: [0, 0, 1],
      totalTwists: 1,
    })
    expect(parseTrCode('160001o').alternatives[0]).toMatchObject({
      quarters: 16,
      somersaults: 4,
      twists: [0, 0, 0, 1],
      totalTwists: 1,
    })
    expect(parseTrCode('11/').alternatives[0]).toMatchObject({ quarters: 1, twists: [1] })
    expect(parseTrCode('1100o').alternatives[0]).toMatchObject({
      quarters: 11,
      twists: [0, 0],
    })
  })
})

describe('direção do salto', () => {
  it('infere a direção pelo nome', () => {
    expect(inferTrDirection('Duplo Mortal Atrás Engrupado')).toBe('back')
    expect(inferTrDirection('Barani out Engrupado')).toBe('front')
    expect(inferTrDirection('Cody Engrupado')).toBe('back')
    expect(inferTrDirection('Mortal à Frente Engrupado')).toBe('front')
    expect(inferTrDirection('Rudy')).toBe('front')
    expect(inferTrDirection('Salto sem direção')).toBeNull()
  })

  it('assume atrás quando o nome não permite inferir e o nº de piruetas é 0 ou par', () => {
    // 800o: 0 piruetas (par) → atrás
    const resolution = resolveTrElement({ code: '800o', name: 'Duplo' }, [])
    expect(resolution.status).toBe('calculated')
    expect(resolution.direction).toBe('back')
    expect(resolution.assumedDirection).toBe(true)
    expect(resolution.dd).toBe('1.1')
  })

  it('assume à frente quando o nº de piruetas é ímpar', () => {
    // 801o: 1 pirueta (ímpar) → frente
    const resolution = resolveTrElement({ code: '801o', name: 'Duplo' }, [])
    expect(resolution.status).toBe('calculated')
    expect(resolution.direction).toBe('front')
    expect(resolution.assumedDirection).toBe(true)
    // 1.0 + 0.1 pirueta, sem bónus de atrás
    expect(resolution.dd).toBe('1.1')
  })

  it('respeita a direção escolhida no elemento', () => {
    expect(
      resolveTrElement({ code: '800o', name: 'Duplo Atrás', direction: 'front' }, []).dd,
    ).toBe('1')
    expect(
      resolveTrElement({ code: '800o', name: 'Duplo Frente', direction: 'back' }, []).dd,
    ).toBe('1.1')
  })

  it('ignora a direção em singulares e 3/4', () => {
    expect(resolveTrElement({ code: '40o', direction: 'front' }, []).dd).toBe('0.5')
    expect(resolveTrElement({ code: '40o', direction: 'back' }, []).dd).toBe('0.5')
    expect(resolveTrElement({ code: '30/', direction: 'back' }, []).dd).toBe('0.3')
  })
})

describe('catálogo de saltos', () => {
  const catalog = [
    { code: 'Straddle', code_key: 'STRADDLE', dd: 0.4 },
    { code: '02/', code_key: '02/', dd: 0.1 },
    { code: '4-o ou 41o', code_key: '40OOU41O', dd: 0.6 },
    { code: '4-o', code_key: '40O', dd: 0.7 },
  ]

  it('usa o catálogo antes da fórmula', () => {
    expect(resolveTrElement({ code: 'Straddle' }, catalog)).toMatchObject({
      status: 'catalog',
      dd: '0.4',
    })
    expect(resolveTrElement({ code: '02/' }, catalog)).toMatchObject({
      status: 'catalog',
      dd: '0.1',
    })
    expect(resolveTrElement({ code: '4-o' }, catalog)).toMatchObject({
      status: 'catalog',
      dd: '0.7',
    })
  })

  it('resolve a combinação exata de um código ambíguo', () => {
    expect(resolveTrElement({ code: '4-o ou 41o' }, catalog)).toMatchObject({
      status: 'catalog',
      dd: '0.6',
    })
  })

  it('marca como ambíguo quando não há catálogo', () => {
    const resolution = resolveTrElement({ code: '4-o ou 41o', dd: '0.6' }, [])
    expect(resolution.status).toBe('ambiguous')
    expect(resolution.dd).toBe('0.6')
  })

  it('aceita alternativas com a mesma DD', () => {
    const resolution = resolveTrElement({ code: '4-o ou 40o' }, [])
    expect(resolution.status).toBe('calculated')
    expect(resolution.dd).toBe('0.5')
  })
})

describe('fallback manual', () => {
  it('preserva a DD manual de códigos desconhecidos', () => {
    expect(resolveTrElement({ code: 'Straddle', dd: '0.4' }, [])).toMatchObject({
      status: 'missing-shape',
      dd: '0.4',
    })
    expect(resolveTrElement({ code: 'X0o', dd: '0.4' }, [])).toMatchObject({
      status: 'unknown',
      dd: '0.4',
    })
    expect(resolveTrElement({ code: '40', dd: '0.5' }, [])).toMatchObject({
      status: 'missing-shape',
      dd: '0.5',
    })
    expect(resolveTrElement({ code: '', dd: '0.3' }, [])).toMatchObject({
      status: 'empty',
      dd: '0.3',
    })
  })

  it('atualiza só os elementos reconhecidos', () => {
    const elements = [
      { code: 'Straddle', dd: '0.4' },
      { code: '40o', dd: '' },
    ]
    expect(applyTrDifficulties(elements, [])).toEqual([
      { code: 'Straddle', dd: '0.4', name: 'Carpa Afastada', isRepeated: false },
      { code: '40o', dd: '0.5', name: 'Mortal Atrás Engrupado', isRepeated: false },
    ])
  })
})

describe('integração com séries e perfil', () => {
  it('aplica a DD automática e soma a série', () => {
    const elements = [
      { code: '8--o', name: 'Duplo Mortal Atrás Engrupado', dd: '' },
      { code: '8-1o', name: 'Barani out Engrupado', dd: '' },
      { code: '41o', name: 'Barani Engrupado', dd: '' },
    ]
    const applied = applyDifficultyToElements('TR', elements, { catalog: [] })
    expect(applied.map((element) => element.dd)).toEqual(['1.1', '1.1', '0.6'])
    expect(sumSeriesDifficulty(applied)).toBe('2.8')
  })

  it('usa o catálogo no perfil do ginasta', () => {
    const athlete = {
      id: 'a1',
      name: 'Atleta Teste',
      tr1_raw: '1ª',
      autoCategory: 'Seniores',
      index_category: 'Seniores',
    }
    const routines = [
      {
        code: 'tr-1-sen',
        division: '1ª',
        category: 'Seniores',
        label: 'TR 1ª Seniores',
        elements: [{ name: 'Carpa Afastada', code: 'Straddle', dd: '' }],
      },
    ]

    const manual = resolveAthleteProfile(athlete, {
      routines,
      overrides: [],
      profileRow: null,
      jumpCatalog: [],
    })
    // "Straddle" é salto vertical reconhecido: sem catálogo fica 0,1 auto.
    expect(manual.trF1.dd).toBe('0.1')

    const withCatalog = resolveAthleteProfile(athlete, {
      routines,
      overrides: [],
      profileRow: null,
      jumpCatalog: [{ code: 'Straddle', code_key: 'STRADDLE', dd: 0.4 }],
    })
    expect(withCatalog.trF1.elements[0].dd).toBe('0.4')
    expect(withCatalog.trF1.dd).toBe('0.4')
  })
})

describe('bónus de série (CoP 17.1.7)', () => {
  const triples = (count, code = '12 000 o') =>
    // repeatConfirmed: os fixtures repetem o código de propósito para isolar
    // o bónus de série; sem isso a regra de repetição zerava as DDs.
    Array.from({ length: count }, () => ({ code, dd: '1.8', repeatConfirmed: true }))

  it('dá 0,3 por triplo acima do limite feminino (3 triplos)', () => {
    expect(trSeriesDifficultyBonus(triples(2), 'F')).toBe(0)
    expect(trSeriesDifficultyBonus(triples(3), 'F')).toBe(0.3)
    expect(trSeriesDifficultyBonus(triples(5), 'F')).toBe(0.9)
  })

  it('só começa no sexto triplo nos rapazes', () => {
    expect(trSeriesDifficultyBonus(triples(5), 'M')).toBe(0)
    expect(trSeriesDifficultyBonus(triples(6), 'M')).toBe(0.3)
    expect(trSeriesDifficultyBonus(triples(8), 'M')).toBe(0.9)
  })

  it('conta quádruplos, mas não duplos nem códigos manuais', () => {
    expect(isTripleOrMoreElement({ code: '16 0001 o' })).toBe(true)
    expect(isTripleOrMoreElement({ code: '8--o' })).toBe(false)
    expect(isTripleOrMoreElement({ code: 'Triplo Atrás' })).toBe(false)
    expect(
      trSeriesDifficultyBonus([...triples(3, '16 0001 o'), ...triples(1, '8--o')], 'F'),
    ).toBe(0.3)
  })

  it('ignora alternativas ambíguas quando uma não é triplo', () => {
    expect(isTripleOrMoreElement({ code: '12 000 o ou 8--o' })).toBe(false)
    expect(isTripleOrMoreElement({ code: '12 000 o ou 16 0001 o' })).toBe(true)
  })

  it('soma o bónus ao total da série', () => {
    const elements = applyDifficultyToElements('TR', triples(6), { catalog: [] })
    expect(elements.map((element) => element.dd)).toEqual(Array(6).fill('1.8'))
    expect(sumSeriesDifficulty(elements, { sex: 'M' })).toBe('11.1')
    expect(sumSeriesDifficulty(elements, { sex: 'F' })).toBe('12')
    expect(sumSeriesDifficulty(elements)).toBe('10.8')
  })

  it('conta triplos escritos com travessão (códigos copiados do CoP)', () => {
    const elements = Array.from({ length: 6 }, () => ({ code: '12 – – – o', dd: '1.8' }))
    expect(trSeriesDifficultyBonus(elements, 'M')).toBe(0.3)
    expect(sumSeriesDifficulty(elements, { sex: 'M' })).toBe('11.1')
  })

  it('aplica o bónus à F1 do Duarte Nunes (6 triplos)', () => {
    const codes = [
      '12--1<',
      '121-1<',
      '12--1o',
      '121-1o',
      '821<',
      '831<',
      '8-1<',
      '12---o',
      '821/',
      '12---<',
    ]
    const elements = codes.map((code) => ({ code, name: '', dd: '', direction: '' }))
    const resolved = applyDifficultyToElements('TR', elements, { catalog: [] })

    expect(elements.filter(isTripleOrMoreElement)).toHaveLength(6)
    expect(trSeriesDifficultyBonus(resolved, 'M')).toBe(0.3)
    expect(sumSeriesDifficulty(resolved, { sex: 'M' })).toBe('18.2')

    const profile = resolveAthleteProfile(
      {
        id: 'diogo',
        name: 'Duarte Nunes',
        sex: 'M',
        tr1_raw: 'E',
        dmt1_raw: '_-',
        autoCategory: 'Seniores',
        index_category: 'Seniores',
      },
      {
        routines: [
          {
            code: 'tr-duarte-f1',
            division: '1ª',
            category: 'Seniores',
            label: 'F1 Duarte',
            elements,
          },
        ],
        overrides: [],
        profileRow: null,
      },
    )
    expect(profile.trF1.dd).toBe('18.2')
  })

  it('não aplica bónus sem sexo conhecido', () => {
    expect(trSeriesDifficultyBonus(triples(10), '')).toBe(0)
    expect(trSeriesDifficultyBonus(triples(10), 'X')).toBe(0)
  })

  it('usa o sexo do ginasta no perfil', () => {
    const routines = [
      {
        code: 'tr-triplos',
        division: '1ª',
        category: 'Seniores',
        label: 'Série de teste',
        elements: triples(6).map((element) => ({ ...element, dd: '' })),
      },
    ]
    const athlete = { id: 'a1', name: 'Atleta', tr1_raw: '1ª', autoCategory: 'Seniores' }
    const options = { routines, overrides: [], profileRow: null }

    expect(resolveAthleteProfile({ ...athlete, sex: 'M' }, options).trF1.dd).toBe('11.1')
    expect(resolveAthleteProfile({ ...athlete, sex: 'F' }, options).trF1.dd).toBe('12')
    expect(resolveAthleteProfile(athlete, options).trF1.dd).toBe('10.8')
  })
})

describe('editor de séries', () => {
  const renderEditor = (element) =>
    renderToStaticMarkup(
      React.createElement(SeriesEditor, {
        apparatus: 'TR',
        slots: [{ key: 'trF1', title: 'F1' }],
        profile: {
          trF1: {
            isCustom: true,
            label: 'Personalizada',
            dd: '',
            execTarget: '',
            note: '',
            elements: [element],
          },
          trPresets: [],
        },
        jumpCatalog: [],
        onSave: () => {},
        onCreatePreset: () => {},
        onCancel: () => {},
        busy: false,
      }),
    )

  it('mostra a DD automática e o seletor de direção', () => {
    const html = renderEditor({
      name: 'Duplo Mortal Atrás Engrupado',
      code: '800o',
      dd: '',
      direction: '',
    })
    expect(html).toContain('1.1')
    expect(html).toContain('Atrás')
    expect(html).toContain('auto')
  })

  it('mostra aviso e DD manual para código desconhecido', () => {
    const html = renderEditor({
      name: 'Carpa Afastada',
      code: 'Straddle',
      dd: '0.4',
      direction: '',
    })
    expect(html).toContain('Código não reconhecido')
    expect(html).toContain('value="4"')
  })
})
