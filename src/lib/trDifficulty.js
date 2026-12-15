import jumpNames from '../data/jump-names.json'
import { repeatedJumpIndexes } from './repeatedJumps'

// Cálculo automático da dificuldade (DD) de elementos de Trampolim Individual.
//
// Fonte: FIG Code of Points 2025-2028, Parte II, secções B/C/I
// (princípios de dificuldade + tabela de exemplos, pp. 54-56).
//
// O código FIG codifica os quartos de mortal e as meias-piruetas:
//   4-o  / 40o   -> 1 mortal engrupado
//   8-1o / 801o  -> duplo com 1/2 pirueta na 2.ª passagem
//   12 001 o     -> triplo
//   16 0001 o    -> quádruplo
// O hífen é um zero; o = engrupado, < = encarpado, / = empranchado.
//
// A direção (frente/atrás) não está no código. Só afeta duplos, triplos e
// quádruplos, através do bónus de skill atrás.

const SOMERSAULT_BASE = { 0: 0, 1: 0.5, 2: 1.0, 3: 1.6, 4: 2.2 }
const BACKWARD_BONUS = { 2: 0.1, 3: 0.2, 4: 0.3 }
const QUARTER_PREFIXES = [16, 12, 11, 8, 7, 5, 4, 3, 1]
const SHAPES = new Set(['O', '<', '/'])

// Bónus de série (CoP 2025-2028, 17.1.7): elementos com 1080° ou mais de
// mortal (triplos e quádruplos). Mulheres: a partir do 3.º; homens: a partir
// do 6.º. Cada elemento acima do limite vale +0,3 na DD da série.
const SERIES_TRIPLE_LIMIT = { F: 2, M: 5 }
const SERIES_TRIPLE_BONUS_TENTHS = 3
const TRIPLE_QUARTERS = 12

export const TR_DIRECTIONS = {
  front: 'Frente',
  back: 'Atrás',
}

// Os códigos copiados do CoP/Excel usam travessões (–, —) onde a notação FIG
// usa zeros/hífens. Todos os valores são convertidos em hífen ASCII antes de
// o parser os transformar em 0.
function normalizeDashes(text) {
  return text.replace(/[\u2010-\u2015\u2212\uFE58\uFE63\uFF0D]/g, '-')
}

// Normalização de texto usada pelo catálogo e pelo parser. Mantém os espaços
// para permitir separar alternativas escritas com "ou".
function normalizeCodeText(code) {
  return normalizeDashes(
    String(code ?? '')
      .normalize('NFD')
      .replace(/[\u0300-\u036f]/g, '')
      .trim()
      .replace(/\s*\*+\s*$/g, '')
      .replace(/\s+/g, ' ')
      .toUpperCase(),
  )
}

// Chave estável para o catálogo: ignora acentos, espaços, asteriscos e trata
// o hífen como zero. Assim 4-o, 40o e 4-o * correspondem ao mesmo salto.
export function normalizeTrCatalogKey(code) {
  return normalizeCodeText(code).replace(/-/g, '0').replace(/\s+/g, '')
}

function formatPoints(value) {
  const number = Number(value)
  if (!Number.isFinite(number)) return ''
  return String(Math.round(number * 10) / 10)
}

function parseSingleTrCode(code) {
  const compact = String(code ?? '').replace(/\s+/g, '')
  if (!compact) return { ok: false, reason: 'unknown' }

  const shape = compact.slice(-1)
  if (!SHAPES.has(shape)) return { ok: false, reason: 'missing-shape' }

  const body = compact.slice(0, -1)
  if (!/^\d+$/.test(body)) return { ok: false, reason: 'unknown' }

  for (const quarters of QUARTER_PREFIXES) {
    const prefix = String(quarters)
    if (!body.startsWith(prefix)) continue

    const somersaults = Math.floor(quarters / 4)
    // 1/4, 3/4, 1 1/4 e 1 3/4 têm um dígito de pirueta; duplos têm dois,
    // triplos três e quádruplos quatro.
    const expectedTwists = Math.max(1, somersaults)
    const rest = body.slice(prefix.length)
    if (rest.length !== expectedTwists) continue

    const twists = rest.split('').map(Number)
    return {
      ok: true,
      quarters,
      somersaults,
      extraQuarters: quarters % 4,
      twists,
      totalTwists: twists.reduce((sum, value) => sum + value, 0),
      shape: shape.toLowerCase(),
    }
  }

  return { ok: false, reason: 'unknown' }
}

// Aceita um código simples ou alternativas separadas por "ou".
export function parseTrCode(code) {
  const normalized = normalizeCodeText(code).replace(/-/g, '0')
  if (!normalized) return { ok: false, reason: 'unknown', alternatives: [] }

  const parts = normalized
    .split(/\s+OU\s+/i)
    .map((part) => part.trim())
    .filter(Boolean)

  if (!parts.length) return { ok: false, reason: 'unknown', alternatives: [] }

  const alternatives = []
  for (const part of parts) {
    const parsed = parseSingleTrCode(part)
    if (!parsed.ok) {
      return { ok: false, reason: parsed.reason, alternatives }
    }
    alternatives.push(parsed)
  }

  return {
    ok: true,
    ambiguous: alternatives.length > 1,
    alternatives,
  }
}

// Elemento com 1080° ou mais de rotação. Só o código FIG permite saber a
// rotação; códigos manuais e entradas do catálogo não entram na contagem.
export function isTripleOrMoreElement(element) {
  const parsed = parseTrCode(element?.code)
  if (!parsed.ok) return false
  // Código ambíguo só conta se todas as alternativas forem triplo+.
  return parsed.alternatives.every((alternative) => alternative.quarters >= TRIPLE_QUARTERS)
}

// Saltos verticais (sem mortal): carpa afastada (Straddle/v), carpa junta
// (Pike/=) e joelhos ao peito (Tuck/o). Cada um vale 0,1. O catálogo já
// conhece as formas por extenso; esta regra acrescenta as formas curtas.
// O código tem de ser exatamente a forma curta — códigos com dígitos
// (4-o, 8-<) são mortais e seguem a fórmula. Nomes com "Mortal" nunca
// são verticais.
const VERTICAL_CODES = new Set(['V', '=', 'O', 'STRADDLE', 'PIKE', 'TUCK'])
const VERTICAL_NAMES = new Set([
  'CARPA AFASTADA',
  'CARPA JUNTA',
  'JOELHOS AO PEITO',
  'STRADDLE',
  'PIKE',
  'TUCK',
  'STRADDLE JUMP',
  'PIKE JUMP',
  'TUCK JUMP',
])
export const TR_VERTICAL_DD = '0.1'

export function isTrVerticalJump(element) {
  const name = normalizeCodeText(element?.name)
  if (name.includes('MORTAL')) return false
  if (name && VERTICAL_NAMES.has(name)) return true
  const code = normalizeCodeText(element?.code).replace(/\s+/g, '')
  return Boolean(code) && VERTICAL_CODES.has(code)
}

// Bónus de série do CoP 17.1.7, em pontos (0,3 por elemento acima do limite).
// Sexo ausente ou desconhecido => sem bónus.
export function trSeriesDifficultyBonus(elements, sex = '') {
  const limit = SERIES_TRIPLE_LIMIT[String(sex ?? '').trim().charAt(0).toUpperCase()]
  if (limit == null || !Array.isArray(elements)) return 0

  const count = elements.reduce(
    (total, element) => total + (isTripleOrMoreElement(element) ? 1 : 0),
    0,
  )
  return Math.round(SERIES_TRIPLE_BONUS_TENTHS * Math.max(0, count - limit)) / 10
}

// Bónus de direção. Só existe para mortais completos (duplos+).
export function inferTrDirection(name) {
  const text = String(name ?? '')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()

  const back = /\b(atras|back|dorsal|cody|gainer)\b/.test(text)
  const front = /\b(frente|front|barani|rudy|randy|adolf)\b/.test(text)

  if (front && !back) return 'front'
  if (back && !front) return 'back'
  return null
}

// Aplica a fórmula do PDF a um código já interpretado.
function calculateTrDifficulty(parsed, direction = '') {
  if (!parsed?.ok) return null

  const { somersaults, extraQuarters, totalTwists, shape } = parsed
  let value =
    (SOMERSAULT_BASE[somersaults] ?? 0) +
    0.1 * extraQuarters +
    0.1 * totalTwists

  // Bónus de pirueta adicional.
  if (somersaults === 2 && totalTwists > 4) {
    value += 0.1 * (totalTwists - 4)
  } else if (somersaults === 3 && totalTwists > 2) {
    value += 0.2 * (totalTwists - 2)
  } else if (somersaults === 4) {
    value += 0.2 * totalTwists
  }

  // Bónus de posição.
  if (shape !== 'o') {
    if (somersaults >= 2) value += 0.1 * somersaults
    else if (somersaults === 1 && totalTwists === 0) value += 0.1
  }

  // Bónus de skill atrás.
  if (direction === 'back') value += BACKWARD_BONUS[somersaults] || 0

  return Math.round(value * 10) / 10
}

function resolveDirection(parsed, element) {
  if (parsed.somersaults < 2) return { value: '', assumed: false }

  const stored = String(element?.direction ?? '').trim().toLowerCase()
  if (stored === 'front' || stored === 'back') {
    return { value: stored, assumed: false }
  }

  const inferred = inferTrDirection(element?.name)
  if (inferred) return { value: inferred, assumed: false }

  // Regra do treinador: quando o nome não permite inferir a direção, assumir
  // com base no número total de piruetas do código — 0 ou par → atrás;
  // ímpar → frente. (0 piruetas = mortal puro, tipicamente atrás.)
  const totalTwists = parsed.totalTwists ?? 0
  return { value: totalTwists % 2 === 0 ? 'back' : 'front', assumed: true }
}

function findTrCatalogEntry(catalog, key) {
  if (!Array.isArray(catalog) || !key) return null
  return (
    catalog.find(
      (entry) =>
        (entry?.code_key || normalizeTrCatalogKey(entry?.code)) === key,
    ) || null
  )
}

export function resolveTrName(code, catalog = []) {
  const key = normalizeTrCatalogKey(code)
  if (!key) return ''
  const entry = findTrCatalogEntry(catalog, key)
  if (entry?.name) return entry.name
  return jumpNames?.[key] || ''
}

// Resolve um elemento TR. Devolve sempre um `status` para a UI decidir entre
// DD automática, DD do catálogo e DD manual.
//
//   empty        -> sem código; DD manual
//   catalog      -> correspondência exata no catálogo
//   calculated   -> fórmula FIG
//   ambiguous    -> alternativas "ou" com DDs diferentes
//   unknown      -> código não reconhecido
//   missing-shape-> código sem posição (o, <, /)
export function resolveTrElement(element, catalog = []) {
  const manualDd = element?.dd ?? ''
  const key = normalizeTrCatalogKey(element?.code)

  const entry = key ? findTrCatalogEntry(catalog, key) : null
  if (entry) {
    return {
      status: 'catalog',
      dd: formatPoints(entry.dd),
      entry,
      direction: '',
      assumedDirection: false,
    }
  }

  // Salto vertical sem mortal: valor fixo, independentemente de o código
  // ser a forma curta (v, =, o) ou o nome completo. Só preenche a DD quando
  // o treinador não definiu uma manual — o manual tem sempre prioridade.
  // Sem direção nem parsed: a UI mostra a DD auto e não pede frente/atrás.
  if (isTrVerticalJump(element) && !String(manualDd).trim()) {
    return { status: 'calculated', dd: TR_VERTICAL_DD, direction: '', assumedDirection: false }
  }

  if (!key) {
    return { status: 'empty', dd: manualDd, direction: '', assumedDirection: false }
  }

  const parsed = parseTrCode(element?.code)
  if (!parsed.ok) {
    return {
      status: parsed.reason,
      dd: manualDd,
      alternatives: parsed.alternatives || [],
      direction: '',
      assumedDirection: false,
    }
  }

  const results = parsed.alternatives.map((alternative) => {
    const direction = resolveDirection(alternative, element)
    return {
      parsed: alternative,
      direction: direction.value,
      assumedDirection: direction.assumed,
      dd: calculateTrDifficulty(alternative, direction.value),
    }
  })

  if (results.length > 1) {
    const first = results[0]
    const sameDifficulty = results.every((result) => result.dd === first.dd)
    if (!sameDifficulty) {
      return {
        status: 'ambiguous',
        dd: manualDd,
        alternatives: results,
        direction: '',
        assumedDirection: false,
      }
    }
  }

  const chosen = results[0]
  return {
    status: 'calculated',
    dd: formatPoints(chosen.dd),
    parsed: chosen.parsed,
    direction: chosen.direction,
    assumedDirection: chosen.assumedDirection,
  }
}

// Atualiza a DD dos elementos reconhecidos, preservando a DD manual dos
// restantes. Não escreve `direction`: a direção inferida/assumida é recalculada
// a partir do nome, e só uma escolha explícita do treinador fica guardada.
export function applyTrDifficulties(elements, catalog = []) {
  if (!Array.isArray(elements)) return elements
  const repeated = repeatedJumpIndexes(elements, trJumpIdentity)
  return elements.map((element, index) => {
    const resolution = resolveTrElement(element, catalog)
    const resolvedName = resolveTrName(element?.code, catalog)
    const next = { ...element }
    if (resolution.status === 'calculated' || resolution.status === 'catalog') {
      next.dd = resolution.dd
    }
    if (!String(next.name ?? '').trim() && resolvedName) {
      next.name = resolvedName
    }
    // Salto repetido: a DD conta 0 salvo confirmação do treinador. O valor
    // original fica em ddBeforeRepeat para poder ser reposto ao confirmar.
    next.isRepeated = repeated.has(index)
    if (next.isRepeated && !next.repeatConfirmed) {
      if (!next.ddBeforeRepeat) next.ddBeforeRepeat = next.dd
      next.dd = '0'
    } else {
      delete next.ddBeforeRepeat
    }
    return next
  })
}

// Identidade de um salto TR para deteção de repetição: código + direção
// (explícita ou inferida do nome). 4-o atrás e 4-o frente são saltos
// diferentes; dois códigos iguais sem distinção são repetição.
export function trJumpIdentity(element) {
  const key = normalizeTrCatalogKey(element?.code)
  if (!key) return ''
  const direction =
    String(element?.direction ?? '').trim().toLowerCase() ||
    inferTrDirection(element?.name) ||
    ''
  return `${key}|${direction}`
}
