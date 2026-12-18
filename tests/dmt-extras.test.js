import { describe, expect, it } from 'vitest'
import {
  addDmtExtra,
  cleanDmtExtras,
  emptyDmtExtra,
  isEmptyDmtExtra,
  removeDmtExtraAt,
  updateDmtExtraAt,
} from '../src/lib/dmtExtras'

// Utilitários das antigas passagens extra de DMT em texto livre. A UI dessas
// passagens foi substituída pelo editor de séries extra (igual ao TR); estes
// helpers ficam para converter/limpar dados antigos.
describe('dados antigos das séries extra de DMT', () => {
  it('reconhece uma linha vazia, mesmo com espaços', () => {
    expect(isEmptyDmtExtra(emptyDmtExtra())).toBe(true)
    expect(isEmptyDmtExtra({ label: '   ', mount: '', dd: '' })).toBe(true)
    expect(isEmptyDmtExtra({ ...emptyDmtExtra(), mount: 'Vela' })).toBe(false)
  })

  it('descarta linhas vazias e normaliza espaços ao guardar', () => {
    expect(
      cleanDmtExtras([
        { ...emptyDmtExtra(), label: '  Série A  ', dd: ' 13 ' },
        emptyDmtExtra(),
        null,
        { label: 'Série B' },
      ]),
    ).toEqual([
      { ...emptyDmtExtra(), label: 'Série A', dd: '13' },
      { ...emptyDmtExtra(), label: 'Série B' },
    ])
    expect(cleanDmtExtras(null)).toEqual([])
  })

  it('adiciona, atualiza e remove séries sem mutar a lista original', () => {
    const list = [{ ...emptyDmtExtra(), label: 'A' }]
    const withNew = addDmtExtra(list)

    expect(withNew).toHaveLength(2)
    expect(isEmptyDmtExtra(withNew[1])).toBe(true)
    expect(list).toHaveLength(1)

    const updated = updateDmtExtraAt(withNew, 0, 'dd', '11')
    expect(updated[0].dd).toBe('11')
    expect(withNew[0].dd).toBe('')

    const removed = removeDmtExtraAt(updated, 0)
    expect(removed).toHaveLength(1)
    expect(removed[0].label).toBe('')
    expect(updateDmtExtraAt(null, 0, 'dd', '1')).toEqual([])
    expect(removeDmtExtraAt(undefined, 3)).toEqual([])
  })
})
