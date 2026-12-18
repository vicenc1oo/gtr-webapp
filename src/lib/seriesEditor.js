// Regras puras do editor de séries: normalização de elementos, estado inicial
// de cada slot e construção do payload guardado. Sem React, para ser fácil de
// testar e reutilizar.

import { applyDifficultyToElements } from './difficulty'
import { CLEARED_SERIES } from './routines'
import {
  applyDmtDifficulties,
  dmtElementsFromRoutine,
  sumDmtSeriesDifficulty,
} from './dmtDifficulty'
import { hasTrScore, normalizeTrScore } from './trScores'

export const TR_META_FIELDS = ['label', 'execTarget', 'note']
export const TR_META_LABELS = {
  label: 'Nome',
  execTarget: 'Execução alvo',
  note: 'Observações',
}
export const DMT_FIELDS = ['label', 'meta', 'mount', 'spotter', 'dismount', 'dd', 'exec', 'total']
export const DMT_META_FIELDS = ['label', 'meta', 'exec']

const hasText = (value) => String(value ?? '').trim().length > 0

const withScore = (custom, score) => {
  const normalized = normalizeTrScore(score)
  if (!hasTrScore(normalized)) return custom
  return { ...(custom || {}), score: normalized }
}

export function cloneElements(elements) {
  const source = Array.isArray(elements) ? elements : []
  return Array.from({ length: 10 }, (_, index) => ({
    name: source[index]?.name || '',
    code: source[index]?.code || '',
    dd: source[index]?.dd || '',
    direction: source[index]?.direction || '',
    repeatConfirmed: source[index]?.repeatConfirmed === true,
    ddBeforeRepeat: source[index]?.ddBeforeRepeat || '',
  }))
}

export function customFromSeries(apparatus, series, jumpCatalog = [], category = '') {
  if (apparatus === 'TR') {
    return {
      label: series?.label || '',
      dd: series?.dd || '',
      execTarget: series?.execTarget || '',
      note: series?.note || '',
      elements: applyDifficultyToElements('TR', cloneElements(series?.elements), {
        catalog: jumpCatalog,
      }),
    }
  }

  const elements = applyDmtDifficulties(dmtElementsFromRoutine(series), {
    catalog: jumpCatalog,
    category,
  })
  return {
    label: series?.label || '',
    meta: series?.meta || '',
    exec: series?.exec || '',
    total: series?.total || '',
    elements,
    mount: elements[0]?.name || '',
    spotter: elements[1]?.name || '',
    dismount: elements[2]?.name || '',
    dd: sumDmtSeriesDifficulty(elements),
  }
}

// Uma série "limpa" abre agora como personalizada vazia: não é preciso guardar
// vazia e só depois a personalizar.
export function isEmptyCustom(series) {
  if (!series) return true
  const fields = [...new Set([...TR_META_FIELDS, ...DMT_FIELDS])]
  if (fields.some((key) => hasText(series[key]))) return false
  return !(
    Array.isArray(series.elements) &&
    series.elements.some((element) =>
      [element?.name, element?.code, element?.dd].some(hasText),
    )
  )
}

const emptyCustomFor = (apparatus, jumpCatalog, category) =>
  customFromSeries(apparatus, null, jumpCatalog, category)

// Séries extra vivem no perfil do ginasta (jsonb) e não nos overrides, que
// têm um constraint fixo para F1/F2/2.º Plano. TR e DMT usam o mesmo formato.
export const isExtraSeriesSlot = (slot) => /^(?:tr|dmt)Extra\d+$/.test(String(slot || ''))

export function nextExtraSlot(slots = [], apparatus = 'TR') {
  const prefix = apparatus === 'DMT' ? 'dmt' : 'tr'
  const re = new RegExp(`^${prefix}Extra(\\d+)$`)
  const index = slots.reduce((max, slot) => {
    const match = re.exec(slot?.key || '')
    return match ? Math.max(max, Number(match[1])) : max
  }, 0) + 1
  return { key: `${prefix}Extra${index}`, title: `Série extra ${index}`, isExtra: true }
}

const isDmtExtraSlot = (slot) =>
  slot?.apparatus === 'DMT' || String(slot?.key || '').startsWith('dmtExtra')

// Séries extra vivem em profile.trExtraSeries / profile.dmtExtraSeries
// (arrays), não em profile[slot.key].
export function profileSeriesForSlot(slot, profile) {
  if (!slot || !profile) return undefined
  if (slot.isExtra || isExtraSeriesSlot(slot.key)) {
    const source = isDmtExtraSlot(slot) ? profile.dmtExtraSeries : profile.trExtraSeries
    const extras = Array.isArray(source) ? source : []
    return extras.find((item) => item?.key === slot.key)
  }
  return profile[slot.key]
}

export function initialEntry(slot, profile, jumpCatalog = [], category = '') {
  const series = profileSeriesForSlot(slot, profile)
  // Séries limpas (ou vazias) entram directamente no editor, já editáveis.
  if (series?.isCleared || isEmptyCustom(series)) {
    return {
      mode: 'custom',
      presetCode: '',
      // Só uma série explicitamente limpa deve continuar limpa ao guardar;
      // uma série automática ainda sem dados não é um “Limpar” do utilizador.
      cleared: series?.isCleared === true,
      custom: emptyCustomFor(slot.apparatus || 'TR', jumpCatalog, category),
      // Origem para saber, ao guardar, se houve alterações. Uma série
      // explicitamente limpa mantém o marcador; a que só estava vazia
      // volta à automática se o treinador não mexer em nada.
      origin: series?.isCleared ? null : { mode: 'auto', presetCode: '', custom: null },
      score: normalizeTrScore(series),
    }
  }

  // Ao abrir o editor, a série vem logo aberta salto a salto (modo
  // personalizado com o conteúdo actual do ginasta), para poder ser editada
  // sem ter de escolher “Personalizada…” primeiro. O dropdown mantém as
  // opções de voltar à automática ou escolher outro preset. A origem permite
  // que guardar sem alterações não crie uma personalização.
  const custom = customFromSeries(slot.apparatus || 'TR', series, jumpCatalog, category)
  const originMode = series?.isCustom ? 'custom' : series?.presetId ? 'preset' : 'auto'
  return {
    mode: 'custom',
    presetCode: series?.presetId || '',
    custom,
    // Cópia independente: as edições do treinador não podem alterar a origem.
    origin: { mode: originMode, presetCode: series?.presetId || '', custom: structuredClone(custom) },
    score: normalizeTrScore(series),
  }
}

// Fotografia do conteúdo de uma série personalizada, para comparar o estado
// do editor com o de origem: só grava como personalização se diferirem.
function customSnapshot(custom) {
  return JSON.stringify({
    label: custom?.label || '',
    meta: custom?.meta || '',
    exec: custom?.exec || '',
    execTarget: custom?.execTarget || '',
    note: custom?.note || '',
    total: custom?.total || '',
    dd: custom?.dd || '',
    elements: (Array.isArray(custom?.elements) ? custom.elements : []).map((element) => ({
      key: element?.key || '',
      name: element?.name || '',
      code: element?.code || '',
      dd: element?.dd || '',
      direction: element?.direction || '',
    })),
  })
}

function isSameCustom(a, b) {
  if (!a || !b) return false
  return customSnapshot(a) === customSnapshot(b)
}

export function buildSavePayload(slots, entries) {
  return slots.map((slot) => {
    const entry = entries[slot.key]
    // "Limpar" tem de deixar um marcador no override; apagar a linha fazia a
    // ficha voltar a resolver a série automática (o preset) no render seguinte.
    if (entry?.cleared) {
      return { slot: slot.key, presetCode: '', customData: CLEARED_SERIES }
    }
    if (entry?.mode === 'custom') {
      // O editor abre em modo personalizado (salto a salto). Sem alterações
      // em relação à origem, mantém a série automática/preset original —
      // só os dados de nota (TOF/HD…) é que ficam guardados. Uma origem
      // vazia conta como "sem alterações" enquanto continuar vazia.
      const origin = entry.origin
      const untouched =
        origin &&
        origin.mode !== 'custom' &&
        (origin.custom ? isSameCustom(entry.custom, origin.custom) : isEmptyCustom(entry.custom))
      if (untouched) {
        const score = normalizeTrScore(entry?.score)
        return {
          slot: slot.key,
          presetCode: origin.presetCode || '',
          customData: hasTrScore(score) ? { score } : null,
        }
      }
      return { slot: slot.key, presetCode: '', customData: withScore(entry.custom, entry.score) }
    }
    const score = normalizeTrScore(entry?.score)
    const customData = hasTrScore(score) ? { score } : null
    return { slot: slot.key, presetCode: entry?.presetCode || '', customData }
  })
}

// Payload completo das séries extra. É enviado juntamente com os overrides das
// séries fixas para que adicionar/remover seja guardado num único update.
export function buildExtraSeriesPayload(
  slots,
  entries,
  profile = {},
  jumpCatalog = [],
  apparatus = 'TR',
) {
  return slots.filter((slot) => slot.isExtra).map((slot) => {
    const entry = entries[slot.key]
    const presetId =
      entry?.mode === 'preset'
        ? entry.presetCode
        : entry?.mode === 'auto'
          ? profileSeriesForSlot(slot, profile)?.presetId || ''
          : ''
    const score = normalizeTrScore(entry?.score)
    const scoreData = hasTrScore(score) ? { score } : null
    const customData =
      entry?.mode === 'custom'
        ? withScore(entry.custom, score)
        : scoreData || (presetId ? null : emptyCustomFor(apparatus, jumpCatalog))
    return { key: slot.key, presetId, customData }
  })
}
