import { describe, expect, it } from 'vitest'
import {
  automaticRoutineIds,
  categoryRank,
  matchesPresetQuery,
  replaceOrAppendRoutine,
  sortByPresetOrder,
} from '../src/lib/presetCatalog'

const trPreset = {
  id: 'tr-1',
  code: 'tr-base-infantis-f1',
  label: 'TR Base · Infantis',
  division: 'Base',
  category: 'Infantis',
  note: 'Série obrigatória',
  notes: null,
  elements: [
    { name: 'Ventral', code: '1-/' },
    { name: 'Pirueta', code: '02/' },
  ],
}

const dmtPreset = {
  id: 'dmt-1',
  code: 'dmt-base-infantis-f1',
  label: 'DMT Base · Infantis',
  division: 'Base',
  category: 'Infantis',
  pass: 'F1',
  meta: 'Nota final alvo 8.5',
  notes: 'Observação interna',
}

describe('pesquisa dos catálogos de séries', () => {
  it('encontra por código, nome, divisão e observações', () => {
    expect(matchesPresetQuery(trPreset, 'tr-base')).toBe(true)
    expect(matchesPresetQuery(trPreset, 'infantis')).toBe(true)
    expect(matchesPresetQuery(trPreset, 'obrigatória')).toBe(true)
    expect(matchesPresetQuery(trPreset, 'inexistente')).toBe(false)
  })

  it('inclui os elementos TR quando pedido', () => {
    expect(matchesPresetQuery(trPreset, 'pirueta')).toBe(false)
    expect(matchesPresetQuery(trPreset, 'pirueta', { includeElements: true })).toBe(true)
    expect(matchesPresetQuery(trPreset, '02/', { includeElements: true })).toBe(true)
  })

  it('pesquisa também os metadados das séries DMT', () => {
    expect(matchesPresetQuery(dmtPreset, '8.5')).toBe(true)
    expect(matchesPresetQuery(dmtPreset, 'observação')).toBe(true)
  })

  it('devolve todas as séries quando a pesquisa está vazia', () => {
    expect(matchesPresetQuery(trPreset, '   ')).toBe(true)
    expect(matchesPresetQuery(null, '')).toBe(true)
  })
})

describe('ordenação dos catálogos', () => {
  it('ordena os escalões conhecidos e deixa os desconhecidos no fim', () => {
    expect(categoryRank('Infantis')).toBeLessThan(categoryRank('Seniores'))
    expect(categoryRank('Escalão novo')).toBe(categoryRank('Seniores') + 1)
  })

  it('respeita a ordem e mantém estável quem não tem ordem definida', () => {
    const routines = [
      { id: 'a', sort_order: 0 },
      { id: 'b', sort_order: null },
      { id: 'c', sort_order: -1 },
    ]
    expect(sortByPresetOrder(routines).map((item) => item.id)).toEqual(['c', 'a', 'b'])
    // A lista original não é mutada.
    expect(routines.map((item) => item.id)).toEqual(['a', 'b', 'c'])
  })
})

describe('série automática', () => {
  it('escolhe a primeira série ativa e não personalizada por divisão/escalão', () => {
    const ids = automaticRoutineIds([
      { id: 'custom', division: 'Base', category: 'Infantis', is_custom: true },
      { id: 'inativa', division: 'Base', category: 'Infantis', is_active: false },
      { id: 'oficial-1', division: 'Base', category: 'Infantis' },
      { id: 'oficial-2', division: 'Base', category: 'Infantis' },
      { id: 'juvenis', division: 'Base', category: 'Juvenis' },
    ])

    expect(ids.has('oficial-1')).toBe(true)
    expect(ids.has('juvenis')).toBe(true)
    expect(ids.has('custom')).toBe(false)
    expect(ids.has('inativa')).toBe(false)
    expect(ids.has('oficial-2')).toBe(false)
  })

  it('a ordem definida no catálogo prevalece', () => {
    const ids = automaticRoutineIds([
      { id: 'segunda', division: 'Base', category: 'Infantis', sort_order: 2 },
      { id: 'primeira', division: 'Base', category: 'Infantis', sort_order: 1 },
    ])

    expect(ids.has('primeira')).toBe(true)
    expect(ids.has('segunda')).toBe(false)
  })
})

describe('atualização da lista de rotinas', () => {
  it('substitui a série editada sem mudar a posição', () => {
    const routines = [{ id: 'a' }, { id: 'b' }, { id: 'c' }]
    const updated = replaceOrAppendRoutine(routines, { id: 'b', label: 'Nova' })

    expect(updated.map((item) => item.id)).toEqual(['a', 'b', 'c'])
    expect(updated[1].label).toBe('Nova')
  })

  it('acrescenta séries novas ao fim', () => {
    const updated = replaceOrAppendRoutine([{ id: 'a' }], { id: 'nova' })
    expect(updated.map((item) => item.id)).toEqual(['a', 'nova'])
  })
})
