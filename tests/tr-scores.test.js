import { describe, expect, it } from 'vitest'
import React from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import {
  calculateTrFinalScore,
  formatDecimal,
  formatTrHd,
  isValidTrHdInput,
  normalizeTrHd,
  normalizeTrScore,
  parseDecimal,
  resolveTrFinalScore,
} from '../src/lib/trScores'
import { buildExtraSeriesPayload, buildSavePayload } from '../src/lib/seriesEditor'
import SeriesEditor from '../src/components/SeriesEditor'

describe('séries TR · nota final', () => {
  it('aceita ponto e vírgula e formata até duas casas com ponto', () => {
    expect(parseDecimal('18,4')).toBe(18.4)
    expect(parseDecimal('18.4')).toBe(18.4)
    expect(parseDecimal('')).toBeNull()
    expect(formatDecimal(40)).toBe('40')
    expect(formatDecimal(39.6)).toBe('39.6')
    expect(formatDecimal(39.666)).toBe('39.67')
  })

  it('calcula a nota final com a DD que já inclui o bónus de série', () => {
    expect(calculateTrFinalScore({ tof: '18,4', dd: '4.6', execTarget: '8.5' })).toBe('40')
    expect(calculateTrFinalScore({ tof: '18.4', dd: '4,65', execTarget: '8.5' })).toBe('40.05')
  })

  it('soma o HD à nota final', () => {
    expect(calculateTrFinalScore({ tof: '18,4', dd: '4.6', execTarget: '8.5', hd: '8,7' })).toBe('48.7')
    expect(calculateTrFinalScore({ tof: '18.4', dd: '4.6', execTarget: '8.5', hd: '10' })).toBe('50')
    expect(calculateTrFinalScore({ tof: '18.4', dd: '4.6', execTarget: '8.5', hd: '10,0' })).toBe('50')
  })

  it('não calcula quando falta algum valor necessário', () => {
    expect(calculateTrFinalScore({ tof: '18.4', dd: '', execTarget: '8.5', hd: '8.7' })).toBe('')
    expect(calculateTrFinalScore({ tof: '', dd: '4.6', execTarget: '8.5', hd: '8.7' })).toBe('')
    expect(calculateTrFinalScore({ tof: '18.4', dd: '4.6', execTarget: '', hd: '8.7' })).toBe('')
  })

  it('permite overwrite manual e assinala que não foi automática', () => {
    const score = { tof: '18.4', hd: '8.7', finalScoreManual: '39.9' }
    expect(resolveTrFinalScore({ score, dd: '4.6', execTarget: '8.5' })).toEqual({
      value: '39.9',
      auto: '48.7',
      isManual: true,
    })
  })

  it('valida o HD entre 0 e 10 com até uma casa decimal', () => {
    expect(isValidTrHdInput('0')).toBe(true)
    expect(isValidTrHdInput('9.5')).toBe(true)
    expect(isValidTrHdInput('9,5')).toBe(true)
    expect(isValidTrHdInput('10')).toBe(true)
    expect(isValidTrHdInput('10.0')).toBe(true)
    expect(isValidTrHdInput('9.')).toBe(true) // valor intermédio enquanto se escreve
    expect(isValidTrHdInput('10.1')).toBe(false)
    expect(isValidTrHdInput('9.55')).toBe(false)
    expect(isValidTrHdInput('-1')).toBe(false)
    expect(isValidTrHdInput('11')).toBe(false)
    expect(normalizeTrHd('12')).toBe('')
    expect(formatTrHd('9,5')).toBe('9.5')
    expect(formatTrHd('10,')).toBe('10')
  })

  it('normaliza dados guardados dentro de score ou no formato antigo', () => {
    const expected = { tof: '18.4', tofCrono: '', hd: '', finalScoreManual: '' }
    expect(normalizeTrScore({ score: { tof: '18.4' } })).toEqual(expected)
    expect(normalizeTrScore({ tof: '18.4' })).toEqual(expected)
  })
})

describe('séries TR · persistência dos dados de voo', () => {
  it('preserva o score quando a série fica em preset', () => {
    const score = normalizeTrScore({ tof: '18.4', tofCrono: '19.1', hd: '8.7' })
    const payload = buildSavePayload([{ key: 'trF1' }], {
      trF1: { mode: 'preset', presetCode: 'TR-BASE', score },
    })
    expect(payload[0]).toEqual({ slot: 'trF1', presetCode: 'TR-BASE', customData: { score } })
    expect(score.hd).toBe('8.7')
  })

  it('junta o score ao custom apenas quando existem dados', () => {
    const score = normalizeTrScore({ tof: '18.4', hd: '8.7' })
    const filled = buildSavePayload([{ key: 'trF1' }], {
      trF1: { mode: 'custom', custom: { label: 'Minha' }, score },
    })
    expect(filled[0].customData).toEqual({ label: 'Minha', score })

    const empty = buildSavePayload([{ key: 'trF1' }], {
      trF1: { mode: 'custom', custom: { label: 'Minha' }, score: normalizeTrScore(null) },
    })
    expect(empty[0].customData).toEqual({ label: 'Minha' })
  })

  it('guarda o score nas séries extra mesmo com preset ativo', () => {
    const score = normalizeTrScore({ tof: '18.4', hd: '8.7' })
    const payload = buildExtraSeriesPayload([{ key: 'trExtra1', isExtra: true }], {
      trExtra1: { mode: 'preset', presetCode: 'TR-BASE', score },
    }, {}, [])
    expect(payload[0]).toEqual({ key: 'trExtra1', presetId: 'TR-BASE', customData: { score } })
  })
})

describe('editor de séries TR', () => {
  it('usa rótulos em português e mostra os campos de voo em todas as séries', () => {
    const html = renderToStaticMarkup(
      React.createElement(SeriesEditor, {
        apparatus: 'TR',
        slots: [{ key: 'trF1', title: 'F1' }],
        profile: {
          trF1: {
            isCustom: true,
            label: 'Base',
            execTarget: '8.5',
            note: 'Nota antiga',
            elements: [],
          },
        },
        jumpCatalog: [],
        onSave: () => {},
        onCreatePreset: () => {},
        onCancel: () => {},
        busy: false,
      }),
    )
    expect(html).toContain('>Nome<')
    expect(html).toContain('>Observações<')
    expect(html).toContain('>Execução alvo<')
    expect(html).toContain('>TOF<')
    expect(html).toContain('TOF (crono)')
    expect(html).toContain('>HD<')
    expect(html).toContain('Nota final')
    expect(html).not.toContain('>label<')
    expect(html).not.toContain('>note<')
  })
})
