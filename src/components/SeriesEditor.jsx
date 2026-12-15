import { Plus, RotateCcw, Trash2 } from 'lucide-react'
import { formatDifficulty } from '../lib/difficulty'
import { scrollToId } from '../lib/scroll'
import {
  cloneElements,
  DMT_META_FIELDS,
  isEmptyCustom,
  TR_META_FIELDS,
  TR_META_LABELS,
} from '../lib/seriesEditor'
import { formatTrHd, isValidTrHdInput, normalizeTrScore } from '../lib/trScores'
import { useSeriesEditor } from '../hooks/useSeriesEditor'
import { Field, inputClass } from './ui'
import ElementsEditor from './series/ElementsEditor'
import DmtSeriesEditor from './series/DmtSeriesEditor'

export default function SeriesEditor({
  apparatus,
  slots,
  profile,
  jumpCatalog = [],
  onSave,
  onCreatePreset,
  onCancel,
  busy,
  observations = '',
  onObservationsChange,
}) {
  const {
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
  } = useSeriesEditor({
    apparatus,
    slots,
    profile,
    jumpCatalog,
    observations,
    onSave,
    onCreatePreset,
  })

  return (
    <div className="no-print space-y-5">
      {apparatus === 'DMT' && onObservationsChange && (
        <Field label="Observações">
          <input
            value={observations}
            onChange={(event) => onObservationsChange(event.target.value)}
            className={inputClass}
            placeholder="Texto livre desta secção DMT"
          />
        </Field>
      )}
      {apparatus === 'TR' && (
        <div className="flex justify-end">
          <button
            type="button"
            onClick={() => {
              const slot = addSeries()
              if (slot) scrollToId(`serie-${slot.key}`)
            }}
            disabled={busy}
            className="btn-secondary"
            title="Adicionar uma série extra a este ginasta"
          >
            <Plus size={14} /> Adicionar série
          </button>
        </div>
      )}
      {activeSlots
        .filter((slot) => !(slot.key === 'trPlan2' && (entries[slot.key]?.cleared || entries[slot.key]?.hidden)))
        .map((slot) => {
        const entry = entries[slot.key]
        const bonus = apparatus === 'TR' ? seriesBonus(slot, entry) : 0
        const presets = presetsFor(slot)
        const score = normalizeTrScore(entry.score)
        const finalScore = finalScoreFor(slot, entry)
        const official = presets.filter((preset) => !preset.is_custom)
        const customPresets = presets.filter((preset) => preset.is_custom)
        const selectValue =
          entry.mode === 'custom'
            ? isEmptyCustom(entry.custom) ? '' : '@custom'
            : entry.presetCode || '@auto'

        return (
          <div key={slot.key} id={`serie-${slot.key}`} className="rounded-xl border border-[#dce5e0] p-3 scroll-mt-16 dark:border-[#2f4037]">
            <div className="mb-2 flex flex-wrap items-center justify-between gap-2">
              <h3 className="text-xs font-extrabold text-[#0b6b3a] dark:text-[#4ade80]">{slot.title}</h3>
              <div className="flex gap-2">
                <button
                  type="button"
                  disabled={busy || !entry.custom}
                  onClick={() => savePreset(slot)}
                  className="inline-flex items-center gap-1 rounded-lg bg-white/10 px-2 py-1 text-[11px] font-bold text-white transition hover:bg-white/20 disabled:opacity-40"
                >
                  <Plus size={12} /> Guardar como preset
                </button>
                {slot.key !== 'trPlan2' && (
                  <button
                    type="button"
                    disabled={busy}
                    onClick={() => changeMode(slot, '')}
                    className="inline-flex items-center gap-1 rounded-lg bg-white/10 px-2 py-1 text-[11px] font-bold text-white transition hover:bg-white/20 disabled:opacity-40"
                    title="Abrir uma série vazia pronta a editar"
                  >
                    <Trash2 size={12} /> Limpar
                  </button>
                )}
                {(slot.isExtra || slot.key === 'trPlan2') && (
                  <button
                    type="button"
                    disabled={busy}
                    onClick={() => removeSeries(slot)}
                    className="inline-flex items-center gap-1 rounded-lg bg-white/10 px-2 py-1 text-[11px] font-bold text-white transition hover:bg-white/20 disabled:opacity-40"
                    title={slot.key === 'trPlan2' ? 'Remover o 2.º Plano (a ficha deixa de o mostrar)' : 'Remover esta série extra'}
                  >
                    <Trash2 size={12} /> Remover
                  </button>
                )}
              </div>
            </div>

            <div className="grid gap-2 sm:grid-cols-[1fr_auto]">
              <Field label="Série">
                <select value={selectValue} onChange={(event) => changeMode(slot, event.target.value)} className={inputClass}>
                  <option value="">— Série vazia —</option>
                  <option value="@auto">— Automática —</option>
                  {official.length > 0 && (
                    <optgroup label="Séries oficiais">
                      {official.map((preset) => (
                        <option key={preset.code} value={preset.code}>{preset.label}</option>
                      ))}
                    </optgroup>
                  )}
                  {customPresets.length > 0 && (
                    <optgroup label="Presets">
                      {customPresets.map((preset) => (
                        <option key={preset.code} value={preset.code}>{preset.label} (Preset)</option>
                      ))}
                    </optgroup>
                  )}
                  <option value="@custom">Personalizada…</option>
                </select>
              </Field>
              <div className="flex items-end">
                <button
                  type="button"
                  onClick={() => changeMode(slot, '@auto')}
                  className="btn-secondary w-full"
                  title="Repor série automática"
                >
                  <RotateCcw size={14} /> Repor
                </button>
              </div>
            </div>

            <p className="mt-2 text-[11px] font-semibold text-[#50616c] dark:text-[#9cb0a4]">
              {apparatus === 'TR' ? 'DD da série (calculada)' : 'DD'}:{' '}
              <strong>{formatDifficulty(seriesDifficulty(slot, entry)) || '—'}</strong>
              {bonus > 0 && (
                <span className="ml-1 font-bold text-[#0b6b3a] dark:text-[#4ade80]">
                  (inclui +{formatDifficulty(bonus)} de bónus de série)
                </span>
              )}
            </p>

            {apparatus === 'TR' && !entry.cleared && (
              <div className="mt-3 grid gap-2 rounded-xl bg-[#f4f7f5] p-3 dark:bg-[#121a15] sm:grid-cols-4">
                <Field label="TOF">
                  <input
                    value={score.tof}
                    onChange={(event) => updateScore(slot, 'tof', event.target.value)}
                    className={inputClass}
                    placeholder="Ex.: 18.4"
                  />
                </Field>
                <Field label="TOF (crono)">
                  <input
                    value={score.tofCrono}
                    onChange={(event) => updateScore(slot, 'tofCrono', event.target.value)}
                    className={inputClass}
                    placeholder="Ex.: 19.1"
                  />
                </Field>
                <Field label="HD">
                  <input
                    value={score.hd}
                    onChange={(event) => {
                      if (isValidTrHdInput(event.target.value)) {
                        updateScore(slot, 'hd', event.target.value)
                      }
                    }}
                    onBlur={() => updateScore(slot, 'hd', formatTrHd(score.hd))}
                    className={inputClass}
                    inputMode="decimal"
                    placeholder="0–10"
                    title="Valor entre 0 e 10, com até uma casa decimal"
                  />
                  <span className="mt-1 block text-[10px] text-[#667085] dark:text-[#9cb0a4]">
                    0–10 · máx. 1 casa decimal
                  </span>
                </Field>
                <Field label="Nota final">
                  <input
                    value={finalScore?.value || ''}
                    onChange={(event) => updateScore(slot, 'finalScoreManual', event.target.value)}
                    className={inputClass}
                    placeholder="Calculada automaticamente"
                  />
                  {finalScore?.isManual && (
                    <div className="mt-1 flex flex-wrap items-center gap-2">
                      <span className="text-[10px] font-bold text-amber-800 dark:text-amber-300">
                        Nota introduzida manualmente — não calculada automaticamente
                      </span>
                      <button
                        type="button"
                        onClick={() => recalculateScore(slot)}
                        className="rounded-lg border border-amber-300 px-2 py-0.5 text-[10px] font-extrabold text-amber-900 transition hover:bg-amber-100 dark:border-amber-700 dark:text-amber-200 dark:hover:bg-amber-950/60"
                      >
                        Recalcular
                      </button>
                    </div>
                  )}
                </Field>
              </div>
            )}

            {entry.mode === 'custom' && entry.custom && (
              <div className="mt-3 space-y-2 rounded-xl bg-[#f4f7f5] p-3 dark:bg-[#121a15]">
                {apparatus === 'TR' ? (
                  <>
                    <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
                      {TR_META_FIELDS.map((key) => (
                        <Field key={key} label={TR_META_LABELS[key]}>
                          <input
                            value={entry.custom[key] || ''}
                            onChange={(event) => updateCustom(slot, key, event.target.value)}
                            className={inputClass}
                          />
                        </Field>
                      ))}
                    </div>
                    <ElementsEditor
                      value={entry.custom.elements || cloneElements([])}
                      onChange={(elements) => updateCustom(slot, 'elements', elements)}
                      catalog={jumpCatalog}
                    />
                  </>
                ) : (
                  <div className="space-y-2">
                    <div className="grid grid-cols-2 gap-2 sm:grid-cols-3">
                      {DMT_META_FIELDS.map((key) => (
                        <Field
                          key={key}
                          label={
                            key === 'meta'
                              ? 'Observações da série'
                              : key === 'label'
                                ? 'Nome da série'
                                : 'Execução alvo'
                          }
                        >
                          <input
                            value={entry.custom[key] || ''}
                            onChange={(event) => updateCustom(slot, key, event.target.value)}
                            className={inputClass}
                          />
                        </Field>
                      ))}
                    </div>
                    <DmtSeriesEditor
                      value={entry.custom}
                      onChange={(next) => replaceCustom(slot, next)}
                      catalog={jumpCatalog}
                      category={profile.category}
                    />
                  </div>
                )}
              </div>
            )}
          </div>
        )
      })}

      <div className="flex justify-end gap-2 border-t border-[#eef2ef] pt-3 dark:border-[#26352d]">
        <button type="button" onClick={onCancel} className="btn-secondary" disabled={busy}>
          Cancelar
        </button>
        <button type="button" onClick={handleSave} className="btn-primary" disabled={busy}>
          {busy ? 'A guardar…' : 'Guardar alterações'}
        </button>
      </div>
    </div>
  )
}
