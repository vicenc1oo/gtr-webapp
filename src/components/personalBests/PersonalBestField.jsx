import { useState } from 'react'
import { History, Pencil } from 'lucide-react'
import { useData } from '../../context/useData'
import {
  formatPbDate,
  formatPbValue,
  getPersonalBestHistory,
  parsePbValue,
  PB_APPARATUS,
  shouldWarnLowerPb,
  todayIsoDate,
  validatePbValue,
} from '../../lib/personalBests'
import { inputClass } from '../inputStyles'
import PersonalBestHistoryModal from './PersonalBestHistoryModal'

// Campo de um PB (TOF real ou cronómetro). Mostra o valor e, se editável,
// abre o formulário inline para valor (até 3 casas), data opcional, guardar
// ou limpar. Usado na tabela dos treinadores e no cartão do ginasta.
export default function PersonalBestField({
  athleteId,
  athleteName,
  metric,
  label,
  pb,
  editable,
  onSave,
  variant = 'cell',
  decimals = 3,
  history = [],
  apparatus = PB_APPARATUS,
}) {
  const { fetchPersonalBestHistoryForAthlete } = useData()
  const [editing, setEditing] = useState(false)
  const [showHistory, setShowHistory] = useState(false)
  const [modalHistory, setModalHistory] = useState(null)
  const [loadingHistory, setLoadingHistory] = useState(false)
  const [value, setValue] = useState('')
  const [achievedOn, setAchievedOn] = useState('')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')

  const isCard = variant === 'card'
  const hasValue = pb && pb.value !== null && pb.value !== undefined

  const openHistory = async () => {
    setShowHistory(true)
    setLoadingHistory(true)
    setModalHistory(null)
    try {
      const rows = await fetchPersonalBestHistoryForAthlete(athleteId)
      setModalHistory(getPersonalBestHistory(rows, athleteId, metric, apparatus))
    } catch {
      setModalHistory(Array.isArray(history) ? history : [])
    } finally {
      setLoadingHistory(false)
    }
  }

  const begin = () => {
    setValue(hasValue ? formatPbValue(pb.value, decimals) : '')
    setAchievedOn(pb?.achieved_on || todayIsoDate())
    setError('')
    setEditing(true)
  }

  const cancel = () => {
    if (busy) return
    setEditing(false)
    setError('')
  }

  const submit = async (event) => {
    event.preventDefault()
    const validation = validatePbValue(value, decimals)
    if (validation) {
      setError(validation)
      return
    }
    const parsed = parsePbValue(value, decimals)
    if (
      shouldWarnLowerPb(pb, parsed) &&
      !window.confirm(
        `O valor ${formatPbValue(parsed, decimals)} é inferior ao PB atual de ${athleteName} (${formatPbValue(pb.value, decimals)}). Substituir mesmo assim?`,
      )
    ) {
      return
    }

    setBusy(true)
    setError('')
    try {
      await onSave({
        athleteId,
        metric,
        value: parsed,
        achievedOn: achievedOn || null,
      })
      setEditing(false)
    } catch (err) {
      setError(err?.message || 'Não foi possível guardar o personal best.')
    } finally {
      setBusy(false)
    }
  }

  const clear = async () => {
    if (!hasValue) return
    if (!window.confirm(`Limpar o PB ${label} de ${athleteName}?`)) return
    setBusy(true)
    setError('')
    try {
      await onSave({ athleteId, metric, value: null, achievedOn: null })
      setEditing(false)
    } catch (err) {
      setError(err?.message || 'Não foi possível limpar o personal best.')
    } finally {
      setBusy(false)
    }
  }

  if (editable && editing) {
    const inputStyle = isCard
      ? inputClass
      : 'w-full rounded-lg border border-[#dce5e0] bg-white px-2 py-1.5 text-xs outline-none focus:border-[#0b6b3a] dark:border-[#2f4037] dark:bg-[#101713] dark:text-white'

    return (
      <form
        onSubmit={submit}
        className={isCard ? 'rounded-xl border border-[#dce5e0] p-3 dark:border-[#2f4037]' : 'min-w-[168px] space-y-1.5'}
      >
        {isCard && (
          <div className="mb-2 text-[11px] font-extrabold uppercase tracking-wider text-[#50616c] dark:text-[#9cb0a4]">
            {label}
          </div>
        )}
        <label className="block">
          <span className="sr-only">{label} de {athleteName}</span>
          <input
            autoFocus
            value={value}
            onChange={(event) => setValue(event.target.value)}
            inputMode="decimal"
            placeholder={decimals > 0 ? `Ex.: ${formatPbValue(18.425, decimals)}` : 'Ex.: 18'}
            aria-label={`${label} de ${athleteName}`}
            className={inputStyle}
          />
        </label>
        <label className="block">
          <span className="sr-only">Data da marca de {athleteName}</span>
          <input
            type="date"
            value={achievedOn}
            onChange={(event) => setAchievedOn(event.target.value)}
            aria-label={`Data da marca de ${athleteName}`}
            title="Data da marca (opcional)"
            className={inputStyle}
          />
        </label>
        <div className="flex flex-wrap items-center gap-1.5">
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
          {hasValue && (
            <button
              type="button"
              onClick={clear}
              disabled={busy}
              className="rounded-lg px-2 py-1.5 text-[11px] font-bold text-red-600 transition hover:bg-red-50 disabled:opacity-60 dark:text-red-300 dark:hover:bg-red-950/40"
            >
              Limpar
            </button>
          )}
        </div>
        {error ? (
          <p className="text-[11px] font-semibold text-red-700 dark:text-red-300">{error}</p>
        ) : (
          <p className="text-[10px] text-[#667085] dark:text-[#9cb0a4]">
            {decimals > 0
              ? `Até ${decimals} ${decimals === 1 ? 'casa decimal' : 'casas decimais'} · data opcional`
              : 'Número inteiro · data opcional'}
          </p>
        )}
      </form>
    )
  }

  return (
    <div className={isCard ? '' : 'min-w-[110px]'}>
      {isCard && (
        <div className="mb-1 text-[11px] font-extrabold uppercase tracking-wider text-[#50616c] dark:text-[#9cb0a4]">
          {label}
        </div>
      )}
      <div className="flex flex-wrap items-center gap-2">
        {hasValue ? (
          <span className={`font-extrabold text-[#0b6b3a] dark:text-[#4ade80] ${isCard ? 'text-2xl' : 'text-sm'}`}>
            {formatPbValue(pb.value, decimals)}
          </span>
        ) : (
          <span className={`italic text-[#667085] dark:text-[#9cb0a4] ${isCard ? 'text-sm' : 'text-xs'}`}>
            Sem PB
          </span>
        )}
        {editable && (
          <button
            type="button"
            onClick={begin}
            title={`Editar ${label}`}
            aria-label={`Editar ${label} de ${athleteName}`}
            className="inline-flex items-center gap-1 rounded-lg bg-[#e6f4ec] px-2 py-1 text-[11px] font-bold text-[#0b6b3a] transition hover:bg-[#d0eadb] dark:bg-[#193023] dark:text-[#4ade80] dark:hover:bg-[#233d2d]"
          >
            <Pencil size={12} />
            {hasValue ? 'Editar' : 'Registar'}
          </button>
        )}
        <button
          type="button"
          onClick={openHistory}
          title={`Ver histórico de ${label}`}
          aria-label={`Ver histórico de ${label} de ${athleteName}`}
          className="inline-flex items-center gap-1 rounded-lg border border-[#dce5e0] px-2 py-1 text-[11px] font-bold text-[#50616c] transition hover:bg-[#f4f7f5] dark:border-[#2f4037] dark:text-[#9cb0a4] dark:hover:bg-[#223028]"
        >
          <History size={12} />
          Histórico
        </button>
      </div>
      <div className="mt-1 text-[11px] text-[#667085] dark:text-[#9cb0a4]">
        {hasValue && pb.achieved_on ? `Marca: ${formatPbDate(pb.achieved_on)}` : 'Data da marca: —'}
      </div>
      {showHistory && (
        <PersonalBestHistoryModal
          title={`Histórico · ${label}`}
          subtitle={athleteName}
          history={modalHistory ?? history}
          loading={loadingHistory}
          onClose={() => setShowHistory(false)}
        />
      )}
    </div>
  )
}
