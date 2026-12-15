import { describe, expect, it } from 'vitest'
import {
  applyDmtDifficulties,
  isDmtVerticalJump,
  resolveDmtElement,
} from '../src/lib/dmtDifficulty'
import {
  applyTrDifficulties,
  isTrVerticalJump,
  resolveTrElement,
} from '../src/lib/trDifficulty'

// Saltos verticais (sem mortal): carpa afastada (Straddle/v), carpa junta
// (Pike/=) e joelhos ao peito (Tuck/o). Cada um vale 0,1 nos dois aparelhos.
describe('saltos verticais · DMT', () => {
  it('formas curtas valem 0,1', () => {
    expect(resolveDmtElement({ code: 'v' }, {}).dd).toBe('0.1')
    expect(resolveDmtElement({ code: 'V' }, {}).dd).toBe('0.1')
    expect(resolveDmtElement({ code: '=' }, {}).dd).toBe('0.1')
    expect(resolveDmtElement({ code: 'o' }, {}).dd).toBe('0.1')
    expect(resolveDmtElement({ code: 'O' }, {}).dd).toBe('0.1')
  })

  it('nomes completos valem 0,1 mesmo sem código', () => {
    expect(resolveDmtElement({ name: 'Carpa Afastada' }, {}).dd).toBe('0.1')
    expect(resolveDmtElement({ name: 'Carpa Junta' }, {}).dd).toBe('0.1')
    expect(resolveDmtElement({ name: 'Joelhos ao peito' }, {}).dd).toBe('0.1')
    expect(resolveDmtElement({ code: 'Straddle' }, {}).dd).toBe('0.1')
    expect(resolveDmtElement({ code: 'Pike' }, {}).dd).toBe('0.1')
    expect(resolveDmtElement({ code: 'Tuck' }, {}).dd).toBe('0.1')
  })

  it('o catálogo continua a ter prioridade sobre a regra vertical', () => {
    const catalog = [{ apparatus: 'DMT', code: 'Tuck', name: 'Joelhos ao peito', dd: 0.5 }]
    expect(resolveDmtElement({ code: 'Tuck' }, { catalog }).dd).toBe('0.5')
    expect(resolveDmtElement({ code: 'Tuck' }, { catalog }).source).toBe('catalog')
  })

  it('códigos com dígitos seguem a fórmula e nunca são verticais', () => {
    expect(isDmtVerticalJump({ code: '4-o', name: 'Mortal engrupado' })).toBe(false)
    expect(isDmtVerticalJump({ code: '8-<' })).toBe(false)
    expect(resolveDmtElement({ code: '4-o' }, {}).dd).toBe('0.5')
  })

  it('applyDmtDifficulties preenche a DD automática dos verticais', () => {
    const elements = applyDmtDifficulties([
      { key: 'mount', code: 'Straddle', dd: '' },
      { key: 'spotter', code: '8--o', dd: '' },
    ])
    expect(elements[0].dd).toBe('0.1')
    expect(elements[0].ddSource).toBe('calculated')
    expect(elements[1].dd).toBe('2')
  })
})

describe('saltos verticais · TR', () => {
  it('formas curtas valem 0,1 sem direção', () => {
    for (const code of ['v', 'V', '=', 'o', 'O']) {
      const resolution = resolveTrElement({ code }, [])
      expect(resolution.dd).toBe('0.1')
      expect(resolution.status).toBe('calculated')
      expect(resolution.direction).toBe('')
      expect(resolution.assumedDirection).toBe(false)
    }
  })

  it('nomes completos valem 0,1', () => {
    expect(resolveTrElement({ code: '', name: 'Carpa Afastada' }, []).dd).toBe('0.1')
    expect(resolveTrElement({ code: '', name: 'Joelhos ao Peito' }, []).dd).toBe('0.1')
  })

  it('mortais com posição não são verticais', () => {
    expect(isTrVerticalJump({ code: '4-o', name: 'Mortal engrupado' })).toBe(false)
    expect(isTrVerticalJump({ code: '30/<'.slice(0, 3), name: 'Mortal Encarpado' })).toBe(false)
    expect(resolveTrElement({ code: '4-o', name: 'Mortal engrupado' }, []).dd).toBe('0.5')
    // 'Mortal à carpa' contém "carpa" mas é um mortal — não é vertical.
    expect(isTrVerticalJump({ code: '4-<', name: 'Mortal à Carpa' })).toBe(false)
  })

  it('applyTrDifficulties preenche a DD automática dos verticais', () => {
    const elements = applyTrDifficulties([{ name: '', code: 'v', dd: '' }], [])
    expect(elements[0].dd).toBe('0.1')
  })

  it('o catálogo continua a ter prioridade sobre a regra vertical', () => {
    const catalog = [{ code: 'Tuck', code_key: 'TUCK', name: 'Joelhos ao Peito', dd: 0.5 }]
    expect(resolveTrElement({ code: 'Tuck' }, catalog).dd).toBe('0.5')
    expect(resolveTrElement({ code: 'Tuck' }, catalog).status).toBe('catalog')
  })
})
