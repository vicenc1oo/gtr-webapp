import { useMemo, useState } from 'react'
import { Eye, History, Pencil, RotateCcw, Trash2 } from 'lucide-react'
import {
  COMPETITION_FIELD_LABELS,
  competitionSlotNumber,
  computeCompetitionTotal,
  formatCompetitionNumber,
  getSeriesVersionById,
  parseCompetitionNumber,
  seriesContentMatches,
  validateCompetitionField,
} from '../../lib/competitionPbs'
import { formatPbDate, formatPbUpdatedAt } from '../../lib/personalBests'
import { Badge } from '../ui'
import CompetitionPbHistoryModal from './CompetitionPbHistoryModal'
import SeriesVersionModal from './SeriesVersionModal'

const FIELD_DECIMALS = { dd: 3, exe: 3, tof: 3, hd: 1, pen: 1, total: 3 }

function fieldPlaceholder(apparatus, field) {
  if (field === 'hd') return '0–10'
  if (field === 'pen') return '0,0'
  if (apparatus === 'TR') {
    if (field === 'dd') return 'Ex.: 8,4'
    if (field === 'exe') return 'Ex.: 16,4'
    if (field === 'tof') return 'Ex.: 15,73'
  }
  if (apparatus === 'DMT') {
    if (field === 'dd') return 'Ex.: 7,2'
    if (field === 'exe') return 'Ex.: 18,4'
  }
  return 'Ex.: 8,4'
}

function defaultLinkKey(apparatus, slotKey, options) {
  const prefix = apparatus === 'DMT' ? 'dmt' : 'tr'
  const number = competitionSlotNumber(slotKey)
  if (number === 1) return options.find((option) => option.key === `${prefix}F1`)?.key || ''
  if (number === 2) return options.find((option) => option.key === `${prefix}F2`)?.key || ''
  const extraKey = `${prefix}Extra${number - 2}`
  return options.find((option) => option.key === extraKey)?.key || ''
}

function formatField(field, value) {
  if (value === null || value === undefined) return '—'
  return formatCompetitionNumber(value, FIELD_DECIMALS[field] ?? 3)
}

export default function CompetitionPbSlot({
  apparatus,
  athleteId,
  athleteName,
  slotKey,
  position,
  pb,
  isNew = false,
  seriesOptions = [],
  seriesVersions = [],
  history = [],
  editable = false,
  onSave,
  onDelete,
  onCancelNew,
  onSaved,
}) {
  const storedVersion = useMemo(
    () => getSeriesVersionById(seriesVersions, pb?.series_version_id),
    [seriesVersions, pb?.series_version_id],
  )

  // Opção da versão guardada mesmo que a série já não exista no perfil.
  const selectOptions = useMemo(() => {
    if (!storedVersion) return seriesOptions
    if (seriesOptions.some((option) => option.key === storedVersion.slot_key)) {
      return seriesOptions
    }
    return [
      ...seriesOptions,
      {
        key: storedVersion.slot_key,
        label: `${storedVersion.slot_key} · ${storedVersion.content?.label || 'Versão usada'}`,
        shortLabel: storedVersion.slot_key,
        name: storedVersion.content?.label || storedVersion.slot_key,
        content: storedVersion.content || {},
        stored: true,
      },
    ]
  }, [seriesOptions, storedVersion])

  const initialLink = useMemo(() => {
    if (pb?.series_version_id && storedVersion) return storedVersion.slot_key
    if (isNew || !pb) return defaultLinkKey(apparatus, slotKey, seriesOptions)
    return ''
  }, [apparatus, isNew, pb, seriesOptions, slotKey, storedVersion])

  const [editing, setEditing] = useState(isNew)
  const [linkKey, setLinkKey] = useState(initialLink)
  const [name, setName] = useState(pb?.name || slotKey)
  const [legend, setLegend] = useState(pb?.legend || '')
  const [dd, setDd] = useState(pb?.dd !== null && pb?.dd !== undefined ? formatCompetitionNumber(pb.dd, 3) : '')
  const [exe, setExe] = useState(pb?.exe !== null && pb?.exe !== undefined ? formatCompetitionNumber(pb.exe, 3) : '')
  const [tof, setTof] = useState(pb?.tof !== null && pb?.tof !== undefined ? formatCompetitionNumber(pb.tof, 3) : '')
  const [hd, setHd] = useState(pb?.hd !== null && pb?.hd !== undefined ? formatCompetitionNumber(pb.hd, 1) : '')
  const [pen, setPen] = useState(
    pb?.pen !== null && pb?.pen !== undefined ? formatCompetitionNumber(pb.pen, 1) : '',
  )
  const [totalManual, setTotalManual] = useState(pb?.total_manual === true)
  const [totalValue, setTotalValue] = useState(
    pb?.total_manual && pb?.total !== null && pb?.total !== undefined
      ? formatCompetitionNumber(pb.total, 3)
      : '',
  )
  const [originalVersionId, setOriginalVersionId] = useState(pb?.series_version_id || null)
  const [relinking, setRelinking] = useState(false)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const [showSeries, setShowSeries] = useState(false)
  const [showHistory, setShowHistory] = useState(false)

  const autoTotal = computeCompetitionTotal(apparatus, { dd, exe, tof, hd, pen })

  const begin = () => {
    const nextLink = pb?.series_version_id && storedVersion
      ? storedVersion.slot_key
      : pb
        ? ''
        : defaultLinkKey(apparatus, slotKey, seriesOptions)
    setLinkKey(nextLink)
    setName(pb?.name || slotKey)
    setLegend(pb?.legend || '')
    setDd(pb?.dd !== null && pb?.dd !== undefined ? formatCompetitionNumber(pb.dd, 3) : '')
    setExe(pb?.exe !== null && pb?.exe !== undefined ? formatCompetitionNumber(pb.exe, 3) : '')
    setTof(pb?.tof !== null && pb?.tof !== undefined ? formatCompetitionNumber(pb.tof, 3) : '')
    setHd(pb?.hd !== null && pb?.hd !== undefined ? formatCompetitionNumber(pb.hd, 1) : '')
    setPen(pb?.pen !== null && pb?.pen !== undefined ? formatCompetitionNumber(pb.pen, 1) : '')
    setTotalManual(pb?.total_manual === true)
    setTotalValue(
      pb?.total_manual && pb?.total !== null && pb?.total !== undefined
        ? formatCompetitionNumber(pb.total, 3)
        : '',
    )
    setOriginalVersionId(pb?.series_version_id || null)
    setRelinking(false)
    setError('')
    setEditing(true)
  }

  const cancel = () => {
    if (busy) return
    setEditing(false)
    setError('')
    if (isNew) onCancelNew?.()
  }

  const changeLink = (event) => {
    const key = event.target.value
    setLinkKey(key)
    setRelinking(false)
  }

  const handleSubmit = async (event) => {
    event.preventDefault()
    const specs =
      apparatus === 'TR'
        ? [['dd', dd, 3], ['exe', exe, 3], ['tof', tof, 3], ['hd', hd, 1], ['pen', pen, 1]]
        : [['dd', dd, 3], ['exe', exe, 3], ['pen', pen, 1]]
    for (const [field, raw, decimals] of specs) {
      const message = validateCompetitionField(field, raw, decimals)
      if (message) {
        setError(`${COMPETITION_FIELD_LABELS[field]}: ${message}`)
        return
      }
    }

    if (!totalManual && autoTotal === null) {
      setError(
        'Preenche todos os parâmetros do aparelho ou introduz o total manualmente.',
      )
      return
    }
    if (totalManual) {
      const message = validateCompetitionField('total', totalValue, 3)
      if (message || parseCompetitionNumber(totalValue, 3) === null) {
        setError(`Total: ${message || 'Introduz um total válido.'}`)
        return
      }
    }

    const parseOrNull = (raw, decimals) => {
      const text = String(raw ?? '').trim()
      return text ? parseCompetitionNumber(text, decimals) : null
    }

    const selected = selectOptions.find((option) => option.key === linkKey) || null
    const sameAsStored = Boolean(
      originalVersionId &&
        storedVersion &&
        storedVersion.slot_key === linkKey,
    )
    const relinkFlag = Boolean(linkKey && selected && (!sameAsStored || relinking))
    const savedVersionId = sameAsStored && !relinking ? originalVersionId : null

    const payload = {
      athleteId,
      apparatus,
      slotKey,
      position,
      name: name.trim(),
      legend: legend.trim(),
      dd: parseOrNull(dd, 3),
      exe: parseOrNull(exe, 3),
      tof: apparatus === 'TR' ? parseOrNull(tof, 3) : null,
      hd: apparatus === 'TR' ? parseOrNull(hd, 1) : null,
      pen: parseOrNull(pen, 1) ?? 0,
      totalManual,
      total: totalManual ? parseCompetitionNumber(totalValue, 3) : null,
      seriesSlotKey: linkKey || null,
      seriesContent: selected?.content || null,
      seriesVersionId: savedVersionId,
      relink: relinkFlag,
    }

    setBusy(true)
    setError('')
    try {
      await onSave(payload)
      setEditing(false)
      setRelinking(false)
      onSaved?.()
    } catch (err) {
      setError(err?.message || 'Não foi possível guardar o personal best.')
    } finally {
      setBusy(false)
    }
  }

  const handleDelete = async () => {
    if (!pb) return
    if (!window.confirm(`Remover o PB ${slotKey} de ${athleteName}?`)) return
    setBusy(true)
    setError('')
    try {
      await onDelete({ athleteId, apparatus, slotKey })
      setEditing(false)
    } catch (err) {
      setError(err?.message || 'Não foi possível remover o personal best.')
    } finally {
      setBusy(false)
    }
  }

  const version = storedVersion
  const contentDiffers = Boolean(
    version &&
      linkKey === version.slot_key &&
      selectOptions.find((option) => option.key === linkKey) &&
      !seriesContentMatches(
        version,
        selectOptions.find((option) => option.key === linkKey)?.content,
      ),
  )

  const shortInput =
    'w-full rounded-lg border border-[#dce5e0] bg-white px-2 py-1.5 text-xs outline-none focus:border-[#0b6b3a] dark:border-[#2f4037] dark:bg-[#101713] dark:text-white'

  if (editing) {
    const summaryFields =
      apparatus === 'TR'
        ? [
            ['dd', 'DD', dd, setDd],
            ['exe', 'Execução', exe, setExe],
            ['tof', 'TOF', tof, setTof],
            ['hd', 'HD', hd, setHd],
            ['pen', 'Penalização', pen, setPen],
          ]
        : [
            ['dd', 'DD', dd, setDd],
            ['exe', 'Execução', exe, setExe],
            ['pen', 'Penalização', pen, setPen],
          ]

    return (
      <form
        onSubmit={handleSubmit}
        className="rounded-xl border border-[#dce5e0] p-3 dark:border-[#2f4037]"
      >
        <div className="mb-2 flex items-center justify-between gap-2">
          <h4 className="text-xs font-extrabold text-[#0b6b3a] dark:text-[#4ade80]">
            {slotKey}
          </h4>
          <Badge tone="green">Competição</Badge>
        </div>

        <div className="space-y-2">
          <label className="block">
            <span className="mb-1 block text-[10px] font-extrabold uppercase tracking-wide text-[#50616c] dark:text-[#9cb0a4]">
              Série do perfil
            </span>
            <select value={linkKey} onChange={changeLink} className={shortInput}>
              <option value="">— Sem série ligada —</option>
              {selectOptions.map((option) => (
                <option key={option.key} value={option.key}>
                  {option.label}
                </option>
              ))}
            </select>
          </label>
          {linkKey && contentDiffers && originalVersionId && (
            <div className="rounded-lg border border-amber-200 bg-amber-50 p-2 text-[10px] font-semibold text-amber-800 dark:border-amber-800 dark:bg-amber-950/40 dark:text-amber-300">
              {relinking ? (
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span>A ligação vai passar para a série atual ao guardar.</span>
                  <button
                    type="button"
                    onClick={() => setRelinking(false)}
                    className="rounded-md border border-amber-300 px-2 py-0.5 text-[10px] font-extrabold dark:border-amber-700"
                  >
                    Manter versão antiga
                  </button>
                </div>
              ) : (
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span>A série do perfil mudou desde a versão ligada.</span>
                  <button
                    type="button"
                    onClick={() => setRelinking(true)}
                    className="rounded-md border border-amber-300 px-2 py-0.5 text-[10px] font-extrabold dark:border-amber-700"
                  >
                    Ligar à série atual
                  </button>
                </div>
              )}
            </div>
          )}
          <div className="grid grid-cols-2 gap-2">
            <label className="block">
              <span className="mb-1 block text-[10px] font-extrabold uppercase tracking-wide text-[#50616c] dark:text-[#9cb0a4]">
                Nome
              </span>
              <input
                value={name}
                onChange={(event) => setName(event.target.value)}
                className={shortInput}
              />
            </label>
            <label className="block">
              <span className="mb-1 block text-[10px] font-extrabold uppercase tracking-wide text-[#50616c] dark:text-[#9cb0a4]">
                Legenda
              </span>
              <input
                value={legend}
                onChange={(event) => setLegend(event.target.value)}
                className={shortInput}
              />
            </label>
          </div>
          <div className="grid grid-cols-2 gap-2 sm:grid-cols-3">
            {summaryFields.map(([field, label, value, setter]) => (
              <label key={field} className="block">
                <span className="mb-1 block text-[10px] font-extrabold uppercase tracking-wide text-[#50616c] dark:text-[#9cb0a4]">
                  {label}
                </span>
                <input
                  value={value}
                  onChange={(event) => setter(event.target.value)}
                  inputMode="decimal"
                  placeholder={fieldPlaceholder(apparatus, field)}
                  className={shortInput}
                />
              </label>
            ))}
          </div>
          <div className="grid grid-cols-2 gap-2">
            <label className="block">
              <span className="mb-1 flex items-center justify-between gap-1 text-[10px] font-extrabold uppercase tracking-wide text-[#50616c] dark:text-[#9cb0a4]">
                Total
                <span className="normal-case tracking-normal">
                  {totalManual ? 'manual' : 'automático'}
                </span>
              </span>
              <input
                value={totalManual ? totalValue : autoTotal !== null ? formatCompetitionNumber(autoTotal, 3) : ''}
                onChange={(event) => {
                  if (!totalManual) setTotalManual(true)
                  setTotalValue(event.target.value)
                }}
                inputMode="decimal"
                placeholder={totalManual ? 'Ex.: 28,4' : 'Calculado automaticamente'}
                className={shortInput}
              />
            </label>
            <div className="flex items-end">
              {totalManual ? (
                <button
                  type="button"
                  onClick={() => {
                    setTotalManual(false)
                    setTotalValue('')
                  }}
                  className="inline-flex items-center gap-1 rounded-lg border border-[#dce5e0] px-2 py-1.5 text-[11px] font-bold text-[#344054] transition hover:bg-[#f4f7f5] dark:border-[#2f4037] dark:text-[#d0ddd5] dark:hover:bg-[#223028]"
                >
                  <RotateCcw size={12} /> Usar automático
                </button>
              ) : autoTotal === null ? (
                <button
                  type="button"
                  onClick={() => setTotalManual(true)}
                  className="rounded-lg border border-[#dce5e0] px-2 py-1.5 text-[11px] font-bold text-[#344054] transition hover:bg-[#f4f7f5] dark:border-[#2f4037] dark:text-[#d0ddd5] dark:hover:bg-[#223028]"
                >
                  Introduzir total manual
                </button>
              ) : null}
            </div>
          </div>
          <p className="text-[10px] text-[#667085] dark:text-[#9cb0a4]">
            {apparatus === 'TR'
              ? 'Total = TOF + DD + Execução + HD − Penalização (execução já duplicada).'
              : 'Total = DD + Execução − Penalização (execução já duplicada).'}
          </p>
        </div>

        <div className="mt-3 flex flex-wrap items-center gap-1.5">
          <button
            type="submit"
            disabled={busy}
            className="rounded-lg bg-[#0b6b3a] px-2.5 py-1.5 text-[11px] font-bold text-white transition hover:bg-[#074d29] disabled:opacity-60"
          >
            {busy ? 'A guardar…' : 'Guardar'}
          </button>
          <button
            type="button"
            onClick={cancel}
            disabled={busy}
            className="rounded-lg border border-[#dce5e0] px-2.5 py-1.5 text-[11px] font-bold text-[#344054] transition hover:bg-[#f4f7f5] disabled:opacity-60 dark:border-[#2f4037] dark:text-[#d0ddd5] dark:hover:bg-[#223028]"
          >
            Cancelar
          </button>
          {pb && (
            <button
              type="button"
              onClick={handleDelete}
              disabled={busy}
              className="rounded-lg px-2 py-1.5 text-[11px] font-bold text-red-600 transition hover:bg-red-50 disabled:opacity-60 dark:text-red-300 dark:hover:bg-red-950/40"
            >
              Remover
            </button>
          )}
           <button
            type="button"
            onClick={() => setShowSeries(true)}
            disabled={!version}
            className="ml-auto inline-flex items-center gap-1 rounded-lg border border-[#dce5e0] px-2 py-1.5 text-[11px] font-bold text-[#50616c] transition hover:bg-[#f4f7f5] disabled:opacity-40 dark:border-[#2f4037] dark:text-[#9cb0a4] dark:hover:bg-[#223028]"
          >
            <Eye size={12} /> Ver série usada
          </button>
        </div>
        {error && (
          <p className="mt-2 text-[11px] font-semibold text-red-700 dark:text-red-300">{error}</p>
        )}
        {showSeries && version && (
          <SeriesVersionModal
            title={`Série usada · ${slotKey}`}
            subtitle={athleteName}
            version={version}
            onClose={() => setShowSeries(false)}
          />
        )}
      </form>
    )
  }

  return (
    <div className="rounded-xl border border-[#dce5e0] p-3 dark:border-[#2f4037]">
      <div className="mb-2 flex items-center justify-between gap-2">
        <h4 className="text-xs font-extrabold text-[#0b6b3a] dark:text-[#4ade80]">
          {slotKey}
        </h4>
        <Badge tone="green">Competição</Badge>
      </div>

      {pb ? (
        <>
          <p className="text-sm font-extrabold">{pb.name || '—'}</p>
          {pb.legend && (
            <p className="mt-0.5 text-[11px] leading-relaxed text-[#667085] dark:text-[#9cb0a4]">
              {pb.legend}
            </p>
          )}
          <p className="mt-1.5 text-[11px] font-semibold text-[#50616c] dark:text-[#9cb0a4]">
            {version ? (
              <>
                Série: <strong>{version.content?.label || version.slot_key}</strong>
                {version.created_at ? ` · versão de ${formatPbDate(String(version.created_at).slice(0, 10))}` : ''}
              </>
            ) : pb.series_version_id ? (
              'Série ligada'
            ) : (
              'Sem série ligada'
            )}
          </p>

          <dl className="mt-3 grid grid-cols-3 gap-2">
            {(apparatus === 'TR'
              ? [
                  ['DD', 'dd'],
                  ['Execução', 'exe'],
                  ['TOF', 'tof'],
                  ['HD', 'hd'],
                  ['Penalização', 'pen'],
                  ['Total', 'total'],
                ]
              : [
                  ['DD', 'dd'],
                  ['Execução', 'exe'],
                  ['Penalização', 'pen'],
                  ['Total', 'total'],
                ]
            ).map(([label, field]) => (
              <div key={field} className="rounded-lg bg-[#f4f7f5] p-2 dark:bg-[#121a15]">
                <dt className="text-[10px] font-semibold uppercase tracking-wide text-[#667085]">
                  {label}
                </dt>
                <dd className="mt-0.5 text-xs font-bold">
                  {formatField(field, pb[field])}
                  {field === 'total' && pb.total_manual && (
                    <em className="ml-1 font-bold not-italic text-amber-700 dark:text-amber-300">
                      (manual)
                    </em>
                  )}
                </dd>
              </div>
            ))}
          </dl>

          <div className="mt-3 flex flex-wrap items-center gap-1.5">
            {editable && (
              <>
                <button
                  type="button"
                  onClick={begin}
                  className="inline-flex items-center gap-1 rounded-lg bg-[#e6f4ec] px-2 py-1 text-[11px] font-bold text-[#0b6b3a] transition hover:bg-[#d0eadb] dark:bg-[#193023] dark:text-[#4ade80] dark:hover:bg-[#233d2d]"
                >
                  <Pencil size={12} /> Editar
                </button>
                <button
                  type="button"
                  onClick={handleDelete}
                  disabled={busy}
                  className="inline-flex items-center gap-1 rounded-lg px-2 py-1 text-[11px] font-bold text-red-600 transition hover:bg-red-50 disabled:opacity-60 dark:text-red-300 dark:hover:bg-red-950/40"
                >
                  <Trash2 size={12} /> Remover
                </button>
              </>
            )}
            <button
              type="button"
              onClick={() => setShowHistory(true)}
              className="inline-flex items-center gap-1 rounded-lg border border-[#dce5e0] px-2 py-1 text-[11px] font-bold text-[#50616c] transition hover:bg-[#f4f7f5] dark:border-[#2f4037] dark:text-[#9cb0a4] dark:hover:bg-[#223028]"
            >
              <History size={12} /> Histórico
            </button>
            {version && (
              <button
                type="button"
                onClick={() => setShowSeries(true)}
                className="inline-flex items-center gap-1 rounded-lg border border-[#dce5e0] px-2 py-1 text-[11px] font-bold text-[#50616c] transition hover:bg-[#f4f7f5] dark:border-[#2f4037] dark:text-[#9cb0a4] dark:hover:bg-[#223028]"
              >
                <Eye size={12} /> Ver série usada
              </button>
            )}
          </div>
          {version?.created_at && (
            <p className="mt-1 text-[10px] text-[#667085] dark:text-[#9cb0a4]">
              Versão guardada em {formatPbUpdatedAt(version.created_at)}
            </p>
          )}
        </>
      ) : (
        <div>
          <p className="text-xs italic text-[#667085] dark:text-[#9cb0a4]">
            Sem PB registado.
          </p>
          {editable && (
            <button
              type="button"
              onClick={begin}
              className="mt-2 inline-flex items-center gap-1 rounded-lg bg-[#e6f4ec] px-2 py-1 text-[11px] font-bold text-[#0b6b3a] transition hover:bg-[#d0eadb] dark:bg-[#193023] dark:text-[#4ade80] dark:hover:bg-[#233d2d]"
            >
              <Pencil size={12} /> Registar
            </button>
          )}
        </div>
      )}

      {error && (
        <p className="mt-2 text-[11px] font-semibold text-red-700 dark:text-red-300">{error}</p>
      )}
      {showSeries && version && (
        <SeriesVersionModal
          title={`Série usada · ${slotKey}`}
          subtitle={athleteName}
          version={version}
          onClose={() => setShowSeries(false)}
        />
      )}
      {showHistory && (
        <CompetitionPbHistoryModal
          title={`Histórico · ${slotKey}`}
          subtitle={athleteName}
          apparatus={apparatus}
          history={history}
          onClose={() => setShowHistory(false)}
        />
      )}
    </div>
  )
}
