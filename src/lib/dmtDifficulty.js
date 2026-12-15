// Cálculo automático da dificuldade do Duplo-Mini-Trampolim (DMT).
//
// Fonte: FIG Code of Points 2025-2028, Parte II, §16.1 (pág. 44) e tabela I
// (pág. 59). O TR tem um motor próprio em trDifficulty.js; aqui a regra é
// diferente: os twists em mortais simples sobem de valor, e o valor de um
// múltiplo é multiplicado pelo número de mortais antes do bónus de posição.
//
// O catálogo de saltos (apparatus = DMT) tem sempre prioridade sobre a
// fórmula; a DD manual só é usada quando não há código reconhecido.

import dmtNames from '../data/dmt-names.json'
import { repeatedJumpIndexes } from './repeatedJumps'
import { normalizeTrCatalogKey } from './trDifficulty'

// Limites por elemento, conforme definido pela equipa para as provas jovens.
export const DMT_DD_CAPS = { Iniciados: 4, Juvenis: 4.6, Juniores: 5.6 }

export const DMT_ELEMENT_KEYS = ['mount', 'spotter', 'dismount']
export const DMT_ELEMENT_LABELS = {
  mount: 'Entrada',
  spotter: 'Spotter',
  dismount: 'Saída',
}

const SHAPES = new Set(['O', '<', '/'])
const SOMERSAULT_QUARTERS = [16, 12, 8, 4]

const formatPoints = (tenths) => String(Math.round(Number(tenths)) / 10)

// Os valores antigos e os manuals podem vir em décimos (13 = 1,3) ou já em
// pontos (2, 1.3, 0,7). Inteiros pequenos são pontos — é o que a fórmula
// produz — e inteiros >= 10 são décimos, como nos restantes formulários.
export function formatDmtDifficulty(value) {
  const raw = String(value ?? '').trim()
  if (!raw) return ''
  const text = raw.replace(',', '.')
  const number = Number(text)
  if (!Number.isFinite(number) || number < 0) return raw
  const points = /[.,]/.test(text) ? number : number >= 10 ? number / 10 : number
  return formatPoints(points * 10)
}

function normalizeText(value) {
  return String(value ?? '')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[\u2010-\u2015\u2212\uFE58\uFE63\uFF0D]/g, '-')
    .trim()
    .replace(/\s*\*+\s*$/g, '')
    .replace(/\s+/g, ' ')
    .toUpperCase()
}

export function normalizeDmtCode(code) {
  return normalizeText(code)
}

// Mesma normalização do catálogo TR: hífen é zero, ignoram-se espaços.
export function dmtCatalogKey(code) {
  return normalizeText(code).replace(/-/g, '0').replace(/\s+/g, '')
}

export function parseDmtCode(code) {
  const normalized = normalizeDmtCode(code)
  if (!normalized) return { ok: false, reason: 'missing' }

  const compact = normalized.replace(/\s+/g, '')
  let shape = 'O'
  let body = compact
  const last = compact.slice(-1)
  if (SHAPES.has(last)) {
    shape = last
    body = compact.slice(0, -1)
  }

  const digits = body.replace(/-/g, '0')
  if (!/^\d+$/.test(digits)) return { ok: false, reason: 'unknown' }

  let quarters = 0
  let rest = ''
  for (const prefix of SOMERSAULT_QUARTERS) {
    const text = String(prefix)
    if (digits.startsWith(text)) {
      quarters = prefix
      rest = digits.slice(text.length)
      break
    }
  }
  if (!quarters || quarters % 4 !== 0) return { ok: false, reason: 'unknown' }

  let twists = 0
  if (rest) {
    // "4 10" é a notação FIG para cinco voltas (10 meias-piruetas).
    if (rest === '10' && quarters === 4) {
      twists = 10
    } else {
      twists = rest.split('').reduce((sum, digit) => sum + Number(digit), 0)
    }
  }

  return { ok: true, quarters, somersaults: quarters / 4, twists, shape }
}

function twistTenths(twists, somersaults) {
  if (!twists) return 0
  // Em mortais simples a pirueta extra vale mais à medida que o número de
  // voltas aumenta (§16.1.5.2). Em múltiplos, cada meia vale 0,2 (§16.1.3).
  if (somersaults > 1) return twists * 2
  let total = 0
  for (let half = 1; half <= twists; half += 1) {
    total += half <= 2 ? 2 : half <= 4 ? 3 : half <= 6 ? 4 : half <= 8 ? 5 : 6
  }
  return total
}

const SHAPE_BONUS = {
  1: { '<': 1, '/': 1 }, // só sem pirueta (§16.1.5.1)
  2: { '<': 4, '/': 8 },
  3: { '<': 8, '/': 16 },
  4: { '<': 16 }, // quádruplo empranchado não está tabelado
}

export function resolveDmtDifficulty(code, { category = '' } = {}) {
  const parsed = parseDmtCode(code)
  if (!parsed.ok) return null

  const { somersaults, twists, shape } = parsed
  let tenths = somersaults * 5 + twistTenths(twists, somersaults)
  if (somersaults > 1) tenths *= somersaults

  const bonus =
    somersaults === 1 && twists > 0 ? 0 : (SHAPE_BONUS[somersaults]?.[shape] || 0)
  tenths += bonus

  const cap = DMT_DD_CAPS[category]
  const capped = Number.isFinite(cap) && tenths > cap * 10
  if (capped) tenths = cap * 10

  const unlistedShape = somersaults === 4 && shape === '/'
  return {
    ...parsed,
    dd: formatPoints(tenths),
    tenths,
    capped,
    cap,
    unlistedShape,
    warning: capped
      ? `DD limitada a ${formatPoints(cap * 10)} pts no escalão ${category}.`
      : unlistedShape
        ? 'Quádruplo empranchado sem valor tabelado: confirma a DD manualmente.'
        : '',
  }
}

const namesByKey = new Map(
  dmtNames.map((entry) => [dmtCatalogKey(entry.code), entry.name]),
)

// Saltos verticais (sem mortal): carpa afastada (Straddle/v), carpa junta
// (Pike/=) e joelhos ao peito (Tuck/o). Cada um vale 0,1 (§16.1). O código
// tem de ser exatamente a forma curta ou o nome; códigos com dígitos
// (4-o, 8-<) são mortais e seguem a fórmula. Nomes com "Mortal" nunca são
// verticais.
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
export const DMT_VERTICAL_DD = '0.1'

export function isDmtVerticalJump(element) {
  const name = normalizeDmtCode(element?.name ?? element?.label)
  if (name.includes('MORTAL')) return false
  if (name && VERTICAL_NAMES.has(name)) return true
  const code = normalizeDmtCode(element?.code)
  return Boolean(code) && VERTICAL_CODES.has(code)
}

export function resolveDmtName(code, catalog = []) {
  const fromCatalog = findDmtCatalogEntry({ code }, catalog)
  if (fromCatalog?.name) return fromCatalog.name

  const key = dmtCatalogKey(code)
  if (!key) return ''
  const withoutShape = /^(.*?)([O</])$/.exec(key)?.[1] || ''
  return namesByKey.get(key) || namesByKey.get(withoutShape) || ''
}

export function findDmtCatalogEntry(element, catalog = []) {
  const entries = Array.isArray(catalog)
    ? catalog.filter((entry) => !entry?.apparatus || entry.apparatus === 'DMT')
    : []
  const key = dmtCatalogKey(element?.code)
  if (key) {
    const byCode = entries.find(
      (entry) => dmtCatalogKey(entry.code) === key || normalizeTrCatalogKey(entry.code) === key,
    )
    if (byCode) return byCode
  }
  const name = normalizeText(element?.name || element?.label)
  if (name) {
    return entries.find((entry) => normalizeText(entry.name) === name) || null
  }
  return null
}

export function resolveDmtElement(element, { catalog = [], category = '' } = {}) {
  const parsed = parseDmtCode(element?.code)
  const catalogEntry = findDmtCatalogEntry(element, catalog)
  if (catalogEntry) {
    const catalogDd = Number(catalogEntry.dd)
    return {
      dd: Number.isFinite(catalogDd) ? formatPoints(catalogDd * 10) : '',
      name: catalogEntry.name || resolveDmtName(element?.code) || '',
      source: 'catalog',
      parsed,
      capped: false,
      warning: '',
    }
  }

  // Salto vertical sem mortal: valor fixo, independentemente de o código
  // ser a forma curta (v, =, o) ou o nome completo. Só preenche a DD
  // quando não há valor manual do treinador.
  if (isDmtVerticalJump(element) && !String(element?.dd ?? '').trim()) {
    return {
      dd: DMT_VERTICAL_DD,
      name: resolveDmtName(element?.code, catalog) || element?.name || '',
      source: 'calculated',
      parsed,
      capped: false,
      warning: '',
    }
  }

  const calculated = resolveDmtDifficulty(element?.code, { category })
  if (calculated) {
    return {
      dd: calculated.dd,
      name: resolveDmtName(element?.code, catalog) || element?.name || '',
      source: 'calculated',
      parsed,
      capped: calculated.capped,
      warning: calculated.warning,
    }
  }

  const manual = String(element?.dd ?? '').trim()
  const normalized = formatDmtDifficulty(manual)
  const valid = Boolean(manual) && Number.isFinite(Number(normalized)) && Number(normalized) >= 0
  return {
    dd: valid ? normalized : manual,
    name: element?.name || '',
    source: valid ? 'manual' : 'none',
    parsed,
    capped: false,
    warning: manual && !valid ? 'DD manual inválida: usa décimos ou pontos (ex.: 13 ou 1,3).' : '',
  }
}

// Converte os campos antigos (mount/spotter/dismount) na lista de elementos
// usada pelo editor e pela ficha. Presets novos já guardam `elements`.
export function dmtElementsFromRoutine(routine) {
  if (Array.isArray(routine?.elements) && routine.elements.length) {
    return DMT_ELEMENT_KEYS.map((key, index) => {
      const element = routine.elements[index] || {}
      return {
        key,
        name: element.name || routine?.[key] || '',
        code: element.code || '',
        dd: element.dd ?? '',
        repeatConfirmed: element.repeatConfirmed === true,
      }
    })
  }
  // Nas rotinas antigas `dd` é a DD da passagem, não a de cada salto: não a
  // replicamos nos elementos para não contar três vezes o mesmo valor.
  return DMT_ELEMENT_KEYS.map((key) => ({
    key,
    name: routine?.[key] || '',
    code: routine?.codes?.[key] || '',
    dd: '',
    repeatConfirmed: false,
  }))
}

export function applyDmtDifficulties(elements, options = {}) {
  if (!Array.isArray(elements)) return elements
  const repeated = repeatedJumpIndexes(elements, dmtJumpIdentity)
  return elements.map((element, index) => {
    const resolution = resolveDmtElement(element, options)
    const next = {
      ...element,
      name: resolution.name,
      dd: resolution.dd,
      ddSource: resolution.source,
      ddWarning: resolution.warning,
      ddCapped: resolution.capped,
      // Salto repetido: a DD conta 0 salvo confirmação do treinador. O
      // valor original fica em ddBeforeRepeat para poder ser reposto.
      isRepeated: repeated.has(index),
    }
    if (next.isRepeated && !next.repeatConfirmed) {
      if (!next.ddBeforeRepeat) next.ddBeforeRepeat = next.dd
      next.dd = '0'
    } else {
      delete next.ddBeforeRepeat
    }
    return next
  })
}

// Identidade de um salto DMT para deteção de repetição: só o código —
// no DMT não há direção que distinga saltos iguais.
export function dmtJumpIdentity(element) {
  return dmtCatalogKey(element?.code)
}

// Soma em décimos inteiros, tal como no TR, para não acumular erro de vírgula.
export function sumDmtSeriesDifficulty(elements) {
  if (!Array.isArray(elements)) return ''
  const tenths = elements.reduce((sum, element) => {
    const number = Number(String(element?.dd ?? '').trim())
    return sum + (Number.isFinite(number) ? Math.round(number * 10) : 0)
  }, 0)
  return tenths > 0 ? formatPoints(tenths) : ''
}
