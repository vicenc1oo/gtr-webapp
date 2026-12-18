import { useMemo, useState } from 'react'
import { ImagePlus, X } from 'lucide-react'
import { calculateAutoCategory, DIVISION_OPTIONS, parseDivision, slugify } from '../lib/rules'
import { isExternalSync, nextSyncPairNumber } from '../lib/athleteTableView'
import { currentSeasonStartYear } from '../lib/seasons'
import { MAX_PHOTO_BYTES, resizePhoto, validatePhotoFile } from '../lib/photos'
import { useAthletePhotoUrl } from '../hooks/useAthletePhotoUrl'
import { useData } from '../context/useData'
import { Field } from './ui'
import { inputClass } from './inputStyles'
import ArchiveAthleteButton from './ArchiveAthleteButton'

const emptyForm = {
  name: '',
  sex: 'M',
  birth_raw: '',
  index_category: 'Infantis',
  trs: '',
  tr_team_number: '',
  dmt_team_number: '',
  dmt1_raw: 'B',
  tr1_raw: 'B',
}

const divisionValue = (raw) => parseDivision(raw).code || ''

// Limites de nascimento de cada escalão numa época, com o ano de referência.
const categoryRangesText = (year) =>
  `${year - 9}+ Infantis, ${year - 11}–${String(year - 10).slice(-2)} Iniciados, ` +
  `${year - 13}–${String(year - 12).slice(-2)} Juvenis, ${year - 15}–${String(year - 14).slice(-2)} Juniores, ` +
  `${year - 16} ou antes Seniores`

export default function AthleteEditDialog({ athlete, seasonId, rowIndex, referenceYear, onClose, onSaved, onArchive }) {
  const isNew = !athlete?.id
  const seasonYear = referenceYear ?? currentSeasonStartYear()
  const [form, setForm] = useState(() =>
    athlete
      ? {
          name: athlete.name || '',
          sex: athlete.sex || 'M',
          birth_raw: athlete.birth_raw || '',
          index_category: athlete.index_category || 'Infantis',
          trs: athlete.trs || '',
          tr_team_number: athlete.tr_team_number || '',
          dmt_team_number: athlete.dmt_team_number || '',
          dmt1_raw: divisionValue(athlete.dmt1_raw),
          tr1_raw: divisionValue(athlete.tr1_raw),
        }
      : emptyForm,
  )
  const [photoFile, setPhotoFile] = useState(null)
  const [removePhoto, setRemovePhoto] = useState(false)
  const [photoError, setPhotoError] = useState('')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const [selectedPartnerId, setSelectedPartnerId] = useState('')
  const { athletes, updateAthlete } = useData()

  // Opções de par de sincronizado: ginastas do mesmo género (o próprio fora da lista).
  const syncOptions = useMemo(
    () => athletes
      .filter((item) => item.sex === form.sex && item.id !== athlete?.id)
      .sort((a, b) => String(a.name).localeCompare(String(b.name), 'pt', { sensitivity: 'base' })),
    [athletes, form.sex, athlete?.id],
  )

  // Um par só é válido entre ginastas com o mesmo escalão (a divisão não importa).
  const syncCategory = calculateAutoCategory({
    birth: form.birth_raw,
    name: form.name,
    fallback: form.index_category,
    referenceYear,
  })
  const syncTraits = (item) => (item.autoCategory ?? item.index_category) === syncCategory
  const traitsLabel = (item) => item.autoCategory ?? item.index_category

  const syncKey = String(form.trs ?? '').trim()
  const syncPartner = syncKey && !isExternalSync(syncKey)
    ? syncOptions.find((item) => String(item.trs ?? '').trim() === syncKey)
    : null
  const syncValue = !syncKey
    ? 'none'
    : isExternalSync(syncKey)
      ? 'external'
      : syncPartner
        ? `pair:${syncPartner.id}`
        : 'current'

  // Avisos: par com mais de 2 ginastas, ou parceiro de outro escalão.
  const syncWarnings = []
  if (syncKey && !isExternalSync(syncKey)) {
    const pairMates = syncOptions.filter(
      (item) => String(item.trs ?? '').trim() === syncKey,
    )
    const matching = pairMates.filter(syncTraits)
    if (matching.length > 1) {
      syncWarnings.push(`O par ${syncKey} tem ${matching.length + 1} ginastas do mesmo escalão — os pares são de 2.`)
    }
    if (syncPartner && !syncTraits(syncPartner)) {
      syncWarnings.push(`O número ${syncKey} também é usado por ${syncPartner.name} (${traitsLabel(syncPartner)}), que não pode fazer sincronizado com este ginasta (${syncCategory}).`)
    }
  }

  const setSync = (event) => {
    const value = event.target.value
    setSelectedPartnerId(value.startsWith('pair:') ? value.slice(5) : '')
    setForm((current) => {
      if (value === 'none') return { ...current, trs: '' }
      if (value === 'external') return { ...current, trs: 'O' }
      if (value === 'current') return current
      const target = syncOptions.find((item) => `pair:${item.id}` === value)
      if (!target) return current
      const targetKey = String(target.trs ?? '').trim()
      // Ao escolher um ginasta, entra no par dele (mesmo escalão e género);
      // caso contrário cria-se um número novo para os dois.
      return {
        ...current,
        trs: targetKey && !isExternalSync(targetKey) && syncTraits(target)
          ? targetKey
          : String(nextSyncPairNumber(athletes, current.sex)),
      }
    })
  }

  // A atribuição do par é bidirecional: ao guardar, o ginasta escolhido passa
  // a ter o mesmo número e quem ficar sozinho num par antigo fica sem par.
  const reconcileSyncPair = async (finalValue) => {
    const finalKey = String(finalValue ?? '').trim()
    const selfId = athlete?.id || null
    const partner = selectedPartnerId
      ? athletes.find((item) => item.id === selectedPartnerId)
      : null

    if (partner && String(partner.trs ?? '').trim() !== finalKey) {
      await updateAthlete(partner.id, { trs: finalKey })
    }

    // Um par tem de ter 2 elementos: se sobrar um só, fica sem par.
    const leftAlone = (pairKey, sex, category, excludeIds) => {
      const members = athletes.filter((item) =>
        !excludeIds.includes(item.id) &&
        item.sex === sex &&
        (item.autoCategory ?? item.index_category) === category &&
        String(item.trs ?? '').trim() === pairKey,
      )
      return members.length === 1 ? members : []
    }

    const dissolves = []
    const oldKey = String(athlete?.trs ?? '').trim()
    if (oldKey && !isExternalSync(oldKey) && oldKey !== finalKey) {
      dissolves.push(...leftAlone(oldKey, form.sex, syncCategory, [selfId, partner?.id]))
    }
    if (partner) {
      const partnerKey = String(partner.trs ?? '').trim()
      if (partnerKey && !isExternalSync(partnerKey) && partnerKey !== finalKey) {
        dissolves.push(
          ...leftAlone(partnerKey, partner.sex, partner.autoCategory ?? partner.index_category, [selfId, partner.id]),
        )
      }
    }
    for (const item of dissolves) {
      await updateAthlete(item.id, { trs: '' })
    }
  }

  const setSex = (event) => {
    const sex = event.target.value
    // Pares de sincronizado são do mesmo género: ao mudar de género, limpa o par.
    setForm((current) => ({ ...current, sex, trs: sex === current.sex ? current.trs : '' }))
  }

  const set = (key) => (event) => setForm((current) => ({ ...current, [key]: event.target.value }))

  const existingPath = athlete?.photo_path || ''
  const [previewUrl, setPreviewUrl] = useState('')

  const choosePhoto = async (event) => {
    const file = event.target.files?.[0]
    event.target.value = ''
    setPhotoError('')
    if (!file) return
    const validation = validatePhotoFile(file)
    if (validation) {
      setPhotoError(validation)
      return
    }
    try {
      const blob = await resizePhoto(file)
      if (blob.size > MAX_PHOTO_BYTES) {
        setPhotoError('A imagem processada é demasiado grande.')
        return
      }
      setPhotoFile(blob)
      setRemovePhoto(false)
      setPreviewUrl(URL.createObjectURL(blob))
    } catch (err) {
      setPhotoError(err?.message || 'Não foi possível processar a imagem.')
    }
  }

  const onRemovePhoto = () => {
    setPhotoFile(null)
    setRemovePhoto(true)
    setPreviewUrl('')
    setPhotoError('')
  }

  const onSubmit = async (event) => {
    event.preventDefault()
    if (!form.name.trim()) {
      setError('O nome é obrigatório.')
      return
    }

    setBusy(true)
    setError('')
    try {
      const payload = {
        ...form,
        name: form.name.trim(),
        birth_raw: form.birth_raw.trim(),
        index_category: calculateAutoCategory({
          birth: form.birth_raw,
          name: form.name,
          fallback: form.index_category,
          referenceYear,
        }),
        tr_team_number: form.tr_team_number.trim() || null,
        dmt_team_number: form.dmt_team_number.trim() || null,
        season_id: seasonId,
      }
      if (isNew) {
        payload.legacy_key = `${slugify(payload.name)}-${payload.sex === 'M' ? 'm' : 'f'}-${rowIndex}`
        payload.row_index = rowIndex
      }
      await onSaved(payload, athlete?.id || null, { photoFile, removePhoto })
      await reconcileSyncPair(payload.trs)
      if (previewUrl) URL.revokeObjectURL(previewUrl)
      onClose()
    } catch (err) {
      setError(err.message || 'Não foi possível guardar.')
    } finally {
      setBusy(false)
    }
  }

  const divisionField = (key, label) => (
    <Field label={label}>
      <select value={divisionValue(form[key])} onChange={set(key)} className={inputClass}>
        {DIVISION_OPTIONS.map((option) => (
          <option key={option.value} value={option.value}>{option.label}</option>
        ))}
      </select>
    </Field>
  )

  return (
    <div className="no-print fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4 backdrop-blur-sm">
      <div className="card max-h-[90vh] w-full max-w-2xl overflow-y-auto p-5 sm:p-6">
        <div className="mb-4 flex items-center justify-between">
          <h2 className="text-lg font-extrabold text-[#0b6b3a] dark:text-[#4ade80]">
            {isNew ? 'Adicionar ginasta' : 'Editar dados do ginasta'}
          </h2>
          <button onClick={onClose} className="rounded-lg p-1 text-[#667085] hover:bg-slate-100 dark:hover:bg-slate-800">
            <X size={18} />
          </button>
        </div>

        <form onSubmit={onSubmit} className="grid grid-cols-1 gap-3 sm:grid-cols-2">
          <Field label="Nome *" className="sm:col-span-2">
            <input required value={form.name} onChange={set('name')} className={inputClass} />
          </Field>
          <Field label="Género">
            <select value={form.sex} onChange={setSex} className={inputClass}>
              <option value="M">Masculino</option>
              <option value="F">Feminino</option>
            </select>
          </Field>
          <Field label="Data de nascimento (DD/MM/AAAA)">
            <input value={form.birth_raw} onChange={set('birth_raw')} placeholder="01/01/2016" className={inputClass} />
          </Field>
          <div className="flex items-end">
            <p className="text-[11px] leading-relaxed text-[#667085] dark:text-[#9cb0a4]">
              A idade é calculada automaticamente a partir desta data e da data de hoje.
            </p>
          </div>
          <Field label="TRS / Sincronizado" className="sm:col-span-2">
            <select value={syncValue} onChange={setSync} className={inputClass}>
              <option value="none">Sem par</option>
              <option value="external">Fora do clube</option>
              {syncValue === 'current' && (
                <option value="current">Par atual (n.º {syncKey})</option>
              )}
              {syncOptions.map((item) => {
                const itemKey = String(item.trs ?? '').trim()
                const pairLabel = !itemKey
                  ? 'sem par'
                  : isExternalSync(itemKey)
                    ? 'fora do clube'
                    : `par ${itemKey}`
                return (
                  <option key={item.id} value={`pair:${item.id}`}>
                    {item.name} — {traitsLabel(item)} · {pairLabel}
                  </option>
                )
              })}
            </select>
            <p className="mt-1.5 text-[11px] text-[#667085] dark:text-[#9cb0a4]">
              O par de sincronizado é de 2 ginastas do mesmo escalão e género (a divisão não importa).
              Este ginasta: {syncCategory}.
            </p>
            {syncWarnings.map((warning) => (
              <p key={warning} className="mt-1.5 rounded-lg bg-amber-50 px-2 py-1 text-[11px] font-semibold text-amber-700 dark:bg-amber-950/40 dark:text-amber-300">
                ⚠ {warning}
              </p>
            ))}
          </Field>
          {divisionField('tr1_raw', 'Divisão TR')}
          {divisionField('dmt1_raw', 'Divisão DMT')}
          <Field label="Equipa TR (opcional)">
            <input value={form.tr_team_number} onChange={set('tr_team_number')} placeholder="Ex.: 1" inputMode="numeric" className={inputClass} />
          </Field>
          <Field label="Equipa DMT (opcional)">
            <input value={form.dmt_team_number} onChange={set('dmt_team_number')} placeholder="Ex.: 2" inputMode="numeric" className={inputClass} />
          </Field>
          <p className="text-[11px] leading-relaxed text-[#667085] sm:col-span-2">
            O escalão é calculado automaticamente a partir do ano de nascimento
            (época {seasonYear}/{String(seasonYear + 1).slice(-2)}: {categoryRangesText(seasonYear)}). A idade é calculada a
            partir da data de nascimento e da data de hoje. As equipas são
            definidas manualmente: um número por aparelho. Uma equipa reúne 3 ou
            4 ginastas do mesmo escalão, género e divisão; um ginasta pode não
            ter equipa. No sincronizado (TRS), escolhe-se o par pelo nome —
            quem tem par noutro clube fica marcado como «Fora do clube».
          </p>

          <div className="rounded-xl border border-[#dce5e0] p-3 dark:border-[#2f4037] sm:col-span-2">
            <p className="mb-2 text-xs font-extrabold text-[#50616c] dark:text-[#9cb0a4]">Fotografia</p>
            <div className="flex flex-wrap items-center gap-3">
              <div className="flex h-20 w-20 shrink-0 items-center justify-center overflow-hidden rounded-xl bg-[#e6f4ec] text-2xl font-extrabold text-[#0b6b3a] dark:bg-[#193023] dark:text-[#4ade80]">
                {previewUrl ? (
                  <img src={previewUrl} alt="Pré-visualização" className="h-full w-full object-cover" />
                ) : !removePhoto && existingPath ? (
                  <ExistingPhoto path={existingPath} />
                ) : (
                  '+'
                )}
              </div>
              <div className="min-w-0 flex-1 space-y-2">
                <label className="btn-secondary inline-flex cursor-pointer items-center gap-1.5">
                  <ImagePlus size={14} /> Escolher imagem
                  <input type="file" accept="image/jpeg,image/png,image/webp" onChange={choosePhoto} className="hidden" />
                </label>
                {(photoFile || (existingPath && !removePhoto)) && (
                  <button type="button" onClick={onRemovePhoto} className="btn-secondary">
                    <X size={14} /> Remover foto
                  </button>
                )}
                <p className="text-[11px] text-[#667085] dark:text-[#9cb0a4]">
                  JPG, PNG ou WebP até 5 MB. A imagem é redimensionada e os metadados removidos.
                  {photoFile ? ' A nova foto será guardada ao clicar em Guardar.' : ''}
                </p>
                {photoError && (
                  <p className="rounded-lg bg-red-50 px-2 py-1 text-[11px] font-semibold text-red-700 dark:bg-red-950/50 dark:text-red-300">
                    {photoError}
                  </p>
                )}
              </div>
            </div>
          </div>

          {error && (
            <p className="rounded-xl bg-red-50 px-3 py-2 text-xs font-semibold text-red-700 sm:col-span-2 dark:bg-red-950/50 dark:text-red-300">
              {error}
            </p>
          )}

          <div className="flex flex-wrap items-center justify-between gap-2 pt-3 sm:col-span-2">
            {!isNew ? (
              <ArchiveAthleteButton athlete={athlete} onConfirm={onArchive} />
            ) : (
              <span />
            )}
            <div className="flex gap-2">
              <button type="button" onClick={onClose} className="btn-secondary">
                Cancelar
              </button>
              <button type="submit" disabled={busy} className="btn-primary">
                {busy ? 'A guardar…' : 'Guardar'}
              </button>
            </div>
          </div>
        </form>
      </div>
    </div>
  )
}

function ExistingPhoto({ path }) {
  const url = useAthletePhotoUrl(path)
  return url ? <img src={url} alt="Foto atual" className="h-full w-full object-cover" /> : '✓'
}
