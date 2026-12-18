import { useState } from 'react'
import { sumSeriesDifficulty } from '../lib/difficulty'
import { sumDmtSeriesDifficulty } from '../lib/dmtDifficulty'
import {
  buildExtraSeriesPayload,
  buildSavePayload,
  customFromSeries,
  initialEntry,
  nextExtraSlot,
  profileSeriesForSlot,
} from '../lib/seriesEditor'
import { trSeriesDifficultyBonus } from '../lib/trDifficulty'
import { normalizeTrScore, resolveTrFinalScore } from '../lib/trScores'

// Estado de edição das séries. A inicialização acontece no mount; a página
// remonta o editor com `key={...-${athlete.id}}` ao trocar de ginasta, para
// que as séries do ginasta anterior nunca fiquem coladas nas do novo.
export function useSeriesEditor({
  apparatus,
  slots,
  profile,
  jumpCatalog,
  observations = '',
  onSave,
  onCreatePreset,
}) {
  const athleteCategory = profile?.category || ''
  const [activeSlots, setActiveSlots] = useState(() => slots.map((slot) => ({ ...slot })))
  const [entries, setEntries] = useState(() =>
    Object.fromEntries(
      slots.map((slot) => [
        slot.key,
        initialEntry({ ...slot, apparatus }, profile, jumpCatalog, athleteCategory),
      ]),
    ),
  )

  const setEntry = (key, updater) =>
    setEntries((current) => ({ ...current, [key]: updater(current[key]) }))

  const presetsFor = (slot) => {
    if (apparatus === 'TR') return profile.trPresets || []
    if (slot?.isExtra) {
      const seen = new Set()
      return [...(profile.dmtPresets?.F1 || []), ...(profile.dmtPresets?.F2 || [])].filter(
        (preset) => {
          if (!preset?.code || seen.has(preset.code)) return false
          seen.add(preset.code)
          return true
        },
      )
    }
    return profile.dmtPresets?.[slot.pass] || []
  }

  const seriesDifficulty = (slot, entry) => {
    if (entry.mode === 'custom') {
      return apparatus === 'TR'
        ? sumSeriesDifficulty(entry.custom?.elements, { sex: profile?.sex })
        : sumDmtSeriesDifficulty(entry.custom?.elements) || entry.custom?.dd || ''
    }
    return profileSeriesForSlot(slot, profile)?.dd || ''
  }

  const seriesBonus = (slot, entry) => {
    if (apparatus !== 'TR') return 0
    const elements =
      entry.mode === 'custom' ? entry.custom?.elements : profileSeriesForSlot(slot, profile)?.elements
    return trSeriesDifficultyBonus(elements, profile?.sex)
  }

  const finalScoreFor = (slot, entry) => {
    if (apparatus !== 'TR') return null
    const execTarget =
      entry.mode === 'custom'
        ? entry.custom?.execTarget ?? ''
        : profileSeriesForSlot(slot, profile)?.execTarget ?? ''
    return resolveTrFinalScore({
      score: entry.score,
      dd: seriesDifficulty(slot, entry),
      execTarget,
    })
  }

  const updateScore = (slot, key, value) =>
    setEntry(slot.key, (entry) => ({
      ...entry,
      score: { ...normalizeTrScore(entry.score), [key]: value },
    }))

  const recalculateScore = (slot) =>
    setEntry(slot.key, (entry) => ({
      ...entry,
      score: { ...normalizeTrScore(entry.score), finalScoreManual: '' },
    }))

  const changeMode = (slot, value) => {
    setEntry(slot.key, (entry) => {
      const score = normalizeTrScore(entry.score)
      // Limpar abre imediatamente uma série personalizada vazia e editável.
      if (value === '') {
        return {
          mode: 'custom',
          presetCode: '',
          cleared: true,
          custom: customFromSeries(apparatus, null, jumpCatalog, athleteCategory),
          score,
        }
      }
      if (value === '@auto') return { mode: 'auto', presetCode: '', custom: null, cleared: false, score }
      if (value === '@custom') {
        return {
          mode: 'custom',
          presetCode: '',
          cleared: false,
          custom: entry.custom || customFromSeries(apparatus, profileSeriesForSlot(slot, profile), jumpCatalog, athleteCategory),
          score,
        }
      }
      return { mode: 'preset', presetCode: value, custom: null, cleared: false, score }
    })
  }

  const updateCustom = (slot, key, value) =>
    setEntry(slot.key, (entry) => ({
      ...entry,
      custom: { ...(entry.custom || {}), [key]: value },
      cleared: false,
    }))

  const replaceCustom = (slot, custom) =>
    setEntry(slot.key, (entry) => ({ ...entry, custom, cleared: false }))

  // "Adicionar série": no TR, se o 2.º Plano tiver sido removido, é ele que
  // volta; caso contrário acrescenta uma série extra no fim. No DMT acrescenta
  // sempre uma série extra no mesmo formato das de TR.
  const addSeries = () => {
    if (apparatus === 'TR') {
      const plan2 = activeSlots.find((slot) => slot.key === 'trPlan2')
      if (plan2 && entries[plan2.key]?.hidden) {
        setEntry(plan2.key, () => ({
          mode: 'custom',
          presetCode: '',
          cleared: false,
          hidden: false,
          custom: customFromSeries('TR', null, jumpCatalog),
          score: normalizeTrScore(null),
        }))
        return plan2
      }
    }
    const slot = {
      ...nextExtraSlot(activeSlots, apparatus),
      ...(apparatus === 'DMT' ? { pass: 'F2' } : {}),
    }
    setActiveSlots((current) => [...current, slot])
    setEntries((current) => ({
      ...current,
      [slot.key]: {
        mode: 'custom',
        presetCode: '',
        custom: customFromSeries(apparatus, null, jumpCatalog, athleteCategory),
        score: normalizeTrScore(null),
      },
    }))
    return slot
  }

  const removeSeries = (slot) => {
    // O 2.º Plano é um slot fixo: "remover" grava o marcador de série limpa
    // (a ficha deixa de o mostrar) e esconde-o nesta sessão de edição.
    if (slot.key === 'trPlan2') {
      setEntry(slot.key, (entry) => ({ ...entry, cleared: true, hidden: true }))
      return
    }
    if (!slot.isExtra) return
    setActiveSlots((current) => current.filter((item) => item.key !== slot.key))
    setEntries(({ [slot.key]: _removed, ...rest }) => rest)
  }

  const savePreset = async (slot) => {
    const data = entries[slot.key].custom
    if (!data) return
    const saved = await onCreatePreset({
      apparatus,
      slot: apparatus === 'TR' && !slot.isExtra ? slot.key : undefined,
      pass: apparatus === 'DMT' ? slot.pass || 'F2' : undefined,
      data,
    })
    if (saved?.code) {
      setEntry(slot.key, (entry) => ({
        mode: 'preset',
        presetCode: saved.code,
        custom: null,
        cleared: false,
        score: normalizeTrScore(entry.score),
      }))
    }
  }

  const handleSave = () => {
    const changes = buildSavePayload(activeSlots, entries)
    const payload = buildExtraSeriesPayload(activeSlots, entries, profile, jumpCatalog, apparatus)
    const extra = apparatus === 'DMT'
      ? { dmtExtraSeries: payload }
      : { trExtraSeries: payload }
    // As observações da secção DMT são guardadas no mesmo botão das séries.
    onSave(changes, extra, observations)
  }

  return {
    slots: activeSlots,
    entries,
    presetsFor,
    seriesDifficulty,
    seriesBonus,
    finalScoreFor,
    updateScore,
    recalculateScore,
    changeMode,
    updateCustom,
    replaceCustom,
    addSeries,
    removeSeries,
    savePreset,
    handleSave,
  }
}
