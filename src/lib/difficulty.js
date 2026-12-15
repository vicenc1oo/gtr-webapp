import legend from '../data/jump-difficulties.json'
import { applyDmtDifficulties } from './dmtDifficulty'
import { applyTrDifficulties, trSeriesDifficultyBonus } from './trDifficulty'

export function normalizeJumpCode(code) {
  return String(code ?? '')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .trim()
    .replace(/\s*\*+\s*$/g, '')
    .replace(/\s+/g, ' ')
    .toUpperCase()
}

export function resolveJumpDifficultyFrom(legendData, apparatus, code, fallback = '') {
  const value = String(fallback ?? '')
  const key = normalizeJumpCode(code)
  if (!key) return value
  return legendData?.[apparatus]?.[key] ?? value
}

export function resolveJumpDifficulty(apparatus, code, fallback = '') {
  return resolveJumpDifficultyFrom(legend, apparatus, code, fallback)
}

export function applyDifficultyToElements(
  apparatus,
  elements,
  { catalog = [], category = '' } = {},
) {
  if (!Array.isArray(elements)) return elements
  // Cada aparelho tem o seu motor: FIG em TR, §16.1 do CoP em DMT.
  if (apparatus === 'TR') return applyTrDifficulties(elements, catalog)
  return applyDmtDifficulties(elements, { catalog, category })
}

const asNumber = (value) => {
  const number = Number(String(value ?? '').trim())
  return Number.isFinite(number) ? number : null
}

// A dificuldade é sempre introduzida em décimos (13 = 1,3 pontos).
// Guardamos em pontos, para manter os dados existentes e as exportações legíveis.
export function tenthsToPoints(value) {
  const raw = String(value ?? '').trim()
  if (!raw) return ''
  if (!/^\d+$/.test(raw)) return raw // valor antigo não numérico: preservar
  return String(Number(raw) / 10)
}

export function pointsToTenths(value) {
  const raw = String(value ?? '').trim()
  if (!raw) return ''
  const number = asNumber(raw)
  return number == null || number < 0 ? '' : String(Math.round(number * 10))
}

export function formatDifficulty(value) {
  const raw = String(value ?? '').trim()
  if (!raw) return ''
  const number = asNumber(raw)
  return number == null ? raw : String(Math.round(number * 10) / 10)
}

// DD da série = soma das dificuldades dos elementos + bónus de série (17.1.7).
// A soma é feita em décimos inteiros para não acumular erro de vírgula flutuante.
export function sumSeriesDifficulty(elements, { sex } = {}) {
  if (!Array.isArray(elements)) return ''
  const tenths = elements.reduce((sum, element) => {
    const number = asNumber(element?.dd)
    return sum + (number == null ? 0 : Math.round(number * 10))
  }, 0)
  const bonusTenths = Math.round(trSeriesDifficultyBonus(elements, sex) * 10)
  const total = tenths + bonusTenths
  return total > 0 ? String(total / 10) : ''
}
