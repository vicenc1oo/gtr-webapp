import { describe, expect, it, vi } from 'vitest'

// Builder mínimo que imita o PostgREST: só devolve a linha quando é aguardado
// (thenable). Isto reproduz o bug em que unwrap() era chamado sem await.
const supabaseMock = vi.hoisted(() => {
  const row = { id: 'saved-row', label: 'Série guardada' }
  const builder = {}
  for (const method of ['from', 'insert', 'update', 'delete', 'eq', 'select', 'single']) {
    builder[method] = () => builder
  }
  builder.then = (resolve, reject) =>
    Promise.resolve({ data: row, error: null }).then(resolve, reject)
  return { builder, row }
})

vi.mock('../src/lib/supabase', () => ({
  supabase: supabaseMock.builder,
  isSupabaseConfigured: true,
  getMissingConfig: () => [],
}))

import { saveDmtPreset } from '../src/lib/data/dmtRoutines'
import { saveTrPreset } from '../src/lib/data/trRoutines'

const elements = Array.from({ length: 10 }, () => ({
  name: '',
  code: '',
  dd: '',
  direction: '',
}))

describe('gravação das séries do catálogo', () => {
  it('saveTrPreset devolve a linha resolvida pelo Supabase', async () => {
    await expect(
      saveTrPreset({
        seasonId: 'season-1',
        division: 'Base',
        category: 'Infantis',
        label: 'Série TR',
        elements,
        score: {},
      }),
    ).resolves.toMatchObject({ id: 'saved-row' })
  })

  it('saveDmtPreset devolve a linha resolvida pelo Supabase', async () => {
    await expect(
      saveDmtPreset({
        seasonId: 'season-1',
        division: 'Base',
        category: 'Infantis',
        pass: 'F1',
        label: 'Série DMT',
        elements: [],
      }),
    ).resolves.toMatchObject({ id: 'saved-row' })
  })
})
