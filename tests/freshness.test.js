import { describe, expect, it } from 'vitest'
import {
  bundleNameFromHtml,
  isStale,
  REFRESH_AFTER_MS,
  runningBundleName,
} from '../src/lib/freshness'

describe('isStale', () => {
  it('sem carregamento anterior está sempre desatualizado', () => {
    expect(isStale(0)).toBe(true)
  })

  it('atualizado há menos de 5 minutos', () => {
    const now = 10 * REFRESH_AFTER_MS
    expect(isStale(now - REFRESH_AFTER_MS / 2, now)).toBe(false)
  })

  it('desatualizado após 5 minutos de inatividade', () => {
    const now = 10 * REFRESH_AFTER_MS
    expect(isStale(now - REFRESH_AFTER_MS, now)).toBe(true)
    expect(isStale(now - REFRESH_AFTER_MS - 1, now)).toBe(true)
  })
})

describe('nome do bundle', () => {
  it('extrai o bundle principal do HTML servido', () => {
    const html = '<script type="module" src="/assets/index-DZdMpt0C.js"></script>'
    expect(bundleNameFromHtml(html)).toBe('assets/index-DZdMpt0C.js')
    expect(bundleNameFromHtml('')).toBe('')
  })

  it('encontra o bundle em execução entre os scripts da página', () => {
    expect(
      runningBundleName(['/assets/supabase-Dr1praRZ.js', '/assets/index-CPgo81NC.js']),
    ).toBe('assets/index-CPgo81NC.js')
    expect(runningBundleName([])).toBe('')
  })

  it('ignora chunks que não são o bundle principal', () => {
    expect(runningBundleName(['/assets/supabase-Dr1praRZ.js'])).toBe('')
  })
})
