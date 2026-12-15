import { describe, expect, it } from 'vitest'
import React from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import { buildTrPresetPayload } from '../src/lib/data/trRoutines'
import { resolveTrRoutine } from '../src/lib/rules'
import TrPresetCatalog from '../src/components/catalog/TrPresetCatalog'

const elements = Array.from({ length: 10 }, (_, index) => ({
  name: `Elemento ${index + 1}`,
  code: '',
  dd: '',
  direction: '',
}))

const form = () => ({
  id: null,
  division: 'Base',
  category: 'Infantis',
  code: '',
  label: 'Série de teste',
  execTarget: '8.5',
  note: 'Observação',
  notes: 'Nota interna',
  isActive: true,
  sortOrder: 3,
  elements,
  score: { tof: '18.4', tofCrono: '19.1', hd: '8.7', finalScoreManual: '' },
})

describe('catálogo de séries TR', () => {
  it('constrói o payload completo, incluindo os dados de voo', () => {
    const payload = buildTrPresetPayload({
      ...form(),
      id: 'routine-1',
      seasonId: 'season-1',
      code: 'tr-teste',
      dd: '4.6',
    })

    expect(payload).toMatchObject({
      division: 'Base',
      category: 'Infantis',
      code: 'tr-teste',
      label: 'Série de teste',
      dd: '4.6',
      exec_target: '8.5',
      note: 'Observação',
      notes: 'Nota interna',
      is_active: true,
      sort_order: 3,
      score: {
        tof: '18.4',
        tofCrono: '19.1',
        hd: '8.7',
        finalScoreManual: '',
      },
    })
    expect(payload.elements).toHaveLength(10)
    expect(payload).not.toHaveProperty('season_id')
    expect(payload).not.toHaveProperty('is_custom')
  })

  it('gera código e associa a época apenas em séries novas', () => {
    const payload = buildTrPresetPayload({
      ...form(),
      seasonId: 'season-1',
    })

    expect(payload.code).toMatch(/^custom-serie-de-teste-/)
    expect(payload.season_id).toBe('season-1')
    expect(payload.is_custom).toBe(false)
  })

  it('usa a nota do preset como valor por omissão na ficha', () => {
    const preset = {
      code: 'tr-com-nota',
      division: 'Base',
      category: 'Infantis',
      label: 'Série com nota',
      elements,
      score: { tof: '18.4', hd: '8.7' },
    }
    const athlete = { id: 'a1', tr1_raw: 'B', autoCategory: 'Infantis' }

    const result = resolveTrRoutine(athlete, [preset], [])

    expect(result.code).toBe('tr-com-nota')
    expect(result.score).toMatchObject({ tof: '18.4', hd: '8.7' })
  })

  it('apresenta os campos TR na lista e no formulário', () => {
    const html = renderToStaticMarkup(
      React.createElement(TrPresetCatalog, {
        presets: [],
        filtered: [],
        query: '',
        setQuery: () => {},
        editing: form(),
        setEditing: () => {},
        busy: false,
        formError: '',
        notice: '',
        startCreate: () => {},
        startEdit: () => {},
        cancelEdit: () => {},
        save: () => {},
        toggleActive: () => {},
        remove: () => {},
        jumpCatalog: [],
      }),
    )

    expect(html).toContain('Séries TR')
    expect(html).toContain('Nova série')
    expect(html).toContain('Execução alvo')
    expect(html).toContain('TOF (crono)')
    expect(html).toContain('>HD<')
    expect(html).toContain('Nota final')
    expect(html).toContain('Elementos (10)')
  })

  it('marca a série automática e bloqueia o código das séries existentes', () => {
    const preset = {
      id: 'auto-1',
      division: 'Base',
      category: 'Infantis',
      code: 'tr-base-infantis-f1',
      label: 'TR Base · Infantis',
      exec_target: '8.5',
      is_active: true,
      elements,
    }
    const html = renderToStaticMarkup(
      React.createElement(TrPresetCatalog, {
        presets: [preset],
        automaticIds: new Set(['auto-1']),
        filtered: [preset],
        query: '',
        setQuery: () => {},
        editing: { ...form(), id: 'auto-1', code: preset.code },
        setEditing: () => {},
        busy: false,
        formError: '',
        notice: '',
        startCreate: () => {},
        startEdit: () => {},
        cancelEdit: () => {},
        save: () => {},
        toggleActive: () => {},
        remove: () => {},
        jumpCatalog: [],
      }),
    )

    expect(html).toContain('Automática')
    expect(html).toContain('não pode ser alterado')
    expect(html).toContain('readOnly=""')
  })
})
