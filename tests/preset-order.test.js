import { describe, expect, it } from 'vitest'
import { nextSortOrder, reorderGroup } from '../src/lib/presetOrder'

const preset = (id, division, category, sortOrder = 0, pass) => ({
  id,
  division,
  category,
  sortOrder,
  sort_order: sortOrder,
  ...(pass ? { pass } : {}),
})

const GROUP_KEYS = ['division', 'category']
const DMT_KEYS = ['division', 'category', 'pass']

describe('nextSortOrder', () => {
  it('segue a maior posição do grupo', () => {
    expect(nextSortOrder([preset('a', 'Base', 'Infantis', 3), preset('b', 'Base', 'Infantis', 1)])).toBe(4)
  })

  it('começa em 1 num grupo vazio (ou com posições legadas a zero)', () => {
    expect(nextSortOrder([])).toBe(1)
    expect(nextSortOrder([preset('a', 'Base', 'Infantis', 0)])).toBe(1)
  })
})

describe('reorderGroup', () => {
  const list = [
    preset('a', 'Base', 'Infantis', 1),
    preset('b', 'Base', 'Infantis', 2),
    preset('c', 'Base', 'Infantis', 3),
    preset('d', '1ª', 'Infantis', 1),
  ]

  it('sobe uma posição e reatribui 1..N ao grupo', () => {
    expect(reorderGroup(list, 'b', -1, GROUP_KEYS)).toEqual([
      { id: 'b', sortOrder: 1 },
      { id: 'a', sortOrder: 2 },
      { id: 'c', sortOrder: 3 },
    ])
  })

  it('desce uma posição', () => {
    expect(reorderGroup(list, 'b', 1, GROUP_KEYS)).toEqual([
      { id: 'a', sortOrder: 1 },
      { id: 'c', sortOrder: 2 },
      { id: 'b', sortOrder: 3 },
    ])
  })

  it('null nas extremidades do grupo', () => {
    expect(reorderGroup(list, 'a', -1, GROUP_KEYS)).toBeNull()
    expect(reorderGroup(list, 'c', 1, GROUP_KEYS)).toBeNull()
  })

  it('não atravessa grupos: o vizinho é de outra divisão', () => {
    // 'd' é o único do grupo 1ª/Infantis: subir ou descer é impossível.
    expect(reorderGroup(list, 'd', -1, GROUP_KEYS)).toBeNull()
    expect(reorderGroup(list, 'd', 1, GROUP_KEYS)).toBeNull()
  })

  it('grupos DMT incluem a passagem', () => {
    const dmtList = [
      preset('a', 'Base', 'Infantis', 1, 'F1'),
      preset('b', 'Base', 'Infantis', 1, 'F2'),
      preset('c', 'Base', 'Infantis', 2, 'F1'),
    ]
    // 'c' sobe dentro de F1 e não arrasta a F2.
    expect(reorderGroup(dmtList, 'c', -1, DMT_KEYS)).toEqual([
      { id: 'c', sortOrder: 1 },
      { id: 'a', sortOrder: 2 },
    ])
  })

  it('null para preset inexistente', () => {
    expect(reorderGroup(list, 'zzz', -1, GROUP_KEYS)).toBeNull()
  })
})
