// Dados de voo e nota final das séries de TR. Tudo é guardado por série no
// JSONB do ginasta; a nota final é derivada salvo quando o treinador a escreve.

export const TR_SCORE_FIELDS = ['tof', 'tofCrono', 'hd', 'finalScoreManual']

// O HD aceita 0–10 com até uma casa decimal. O separador eventual permite
// continuar a escrever ("9."), mas impede valores como "9.55" ou "10.1".
const TR_HD_INPUT = /^(?:10(?:[.,]0?)?|[0-9](?:[.,]\d?)?)$/

export function isValidTrHdInput(value) {
  const text = String(value ?? '').trim()
  return text === '' || TR_HD_INPUT.test(text)
}

export function normalizeTrHd(value) {
  const text = String(value ?? '').trim()
  return isValidTrHdInput(text) ? text : ''
}

export function parseTrHd(value) {
  return isValidTrHdInput(value) ? parseDecimal(value) : null
}

export function formatTrHd(value) {
  const parsed = parseTrHd(value)
  return parsed === null ? '' : formatDecimal(parsed, 1)
}

export function normalizeTrScore(value) {
  const source =
    value && typeof value === 'object'
      ? value.score && typeof value.score === 'object'
        ? value.score
        : value
      : {}
  return {
    tof: String(source.tof ?? '').trim(),
    tofCrono: String(source.tofCrono ?? '').trim(),
    hd: normalizeTrHd(source.hd),
    finalScoreManual: String(source.finalScoreManual ?? '').trim(),
  }
}

export function hasTrScore(score) {
  const normalized = normalizeTrScore(score)
  return TR_SCORE_FIELDS.some((key) => normalized[key])
}

export function parseDecimal(value) {
  if (value === '' || value === null || value === undefined) return null
  const number = Number(String(value).trim().replace(',', '.'))
  return Number.isFinite(number) ? number : null
}

export function formatDecimal(value, maxDecimals = 2) {
  if (!Number.isFinite(value)) return ''
  const fixed = value.toFixed(maxDecimals)
  if (!fixed.includes('.')) return fixed
  return fixed.replace(/0+$/, '').replace(/\.$/, '')
}

// A DD recebida já inclui o bónus de série (sumSeriesDifficulty).
// HD em branco vale 0: não há medição introduzida e o cálculo mantém-se útil.
export function calculateTrFinalScore({ tof, dd, execTarget, hd } = {}) {
  const tofValue = parseDecimal(tof)
  const ddValue = parseDecimal(dd)
  const execValue = parseDecimal(execTarget)
  const hdValue = parseTrHd(hd) ?? 0
  if ([tofValue, ddValue, execValue].some((value) => value === null)) return ''
  return formatDecimal(tofValue + ddValue + 2 * execValue + hdValue)
}

export function resolveTrFinalScore({ score, dd, execTarget } = {}) {
  const normalized = normalizeTrScore(score)
  const auto = calculateTrFinalScore({
    tof: normalized.tof,
    dd,
    execTarget,
    hd: normalized.hd,
  })
  const manual = normalized.finalScoreManual
  return manual
    ? { value: manual, auto, isManual: true }
    : { value: auto, auto, isManual: false }
}
