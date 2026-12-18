import { useMemo, useState } from 'react'
import { Award, Plus } from 'lucide-react'
import { Link } from 'react-router-dom'
import { useData } from '../../context/useData'
import { athletePath } from '../../lib/athlete'
import {
  COMPETITION_DEFAULT_SLOTS,
  competitionSlotNumber,
  getAthleteCompetitionPbs,
  getCompetitionPbHistory,
  nextCompetitionSlot,
  resolveCompetitionSeriesOptions,
} from '../../lib/competitionPbs'
import { Badge } from '../ui'
import CompetitionPbSlot from './CompetitionPbSlot'

// Secção de PBs de competição (TR ou DMT): cartões por ginasta, com os slots
// F1/F2 por omissão e a possibilidade de acrescentar F3, F4…
export default function CompetitionPbsPanel({
  apparatus,
  athletes = [],
  editable = false,
  showAthleteHeader = true,
}) {
  const {
    profiles,
    routines,
    overrides,
    jumpCatalog,
    competitionPbs,
    competitionPbHistory,
    seriesVersions,
    competitionPbsError,
    saveCompetitionPb,
    deleteCompetitionPb,
  } = useData()
  const [extraSlots, setExtraSlots] = useState({})

  const profileByAthlete = useMemo(
    () => new Map((profiles || []).map((row) => [row.athlete_id, row])),
    [profiles],
  )

  const optionsByAthlete = useMemo(() => {
    const result = {}
    for (const athlete of athletes || []) {
      const profileRow = profileByAthlete.get(athlete.id) || null
      const resolved = resolveCompetitionSeriesOptions(athlete, profileRow, {
        routines,
        overrides,
        jumpCatalog,
      })
      result[athlete.id] = resolved[apparatus] || []
    }
    return result
  }, [athletes, profileByAthlete, routines, overrides, jumpCatalog, apparatus])

  const addSlot = (athlete) => {
    const existingPbs = getAthleteCompetitionPbs(competitionPbs, athlete.id, apparatus)
    const local = extraSlots[athlete.id] || []
    const nextKey = nextCompetitionSlot([
      ...COMPETITION_DEFAULT_SLOTS,
      ...existingPbs.map((pb) => pb.slot_key),
      ...local.map((slot) => slot.slotKey),
    ])
    setExtraSlots((current) => ({
      ...current,
      [athlete.id]: [
        ...(current[athlete.id] || []),
        { slotKey: nextKey, position: competitionSlotNumber(nextKey) },
      ],
    }))
  }

  const removeLocalSlot = (athleteId, slotKey) => {
    setExtraSlots((current) => ({
      ...current,
      [athleteId]: (current[athleteId] || []).filter((slot) => slot.slotKey !== slotKey),
    }))
  }

  return (
    <div>
      <div className="mb-4 flex items-center gap-2 rounded-xl border border-emerald-200 bg-emerald-50 px-3 py-2 text-xs font-semibold text-emerald-900 dark:border-emerald-800 dark:bg-emerald-950/40 dark:text-emerald-200">
        <Award size={15} className="shrink-0" />
        <span>
          Os personal bests de {apparatus} correspondem a resultados de competição.
        </span>
      </div>

      {competitionPbsError && (
        <p className="mb-4 rounded-xl bg-amber-50 px-3 py-2 text-xs font-semibold text-amber-800 dark:bg-amber-950/50 dark:text-amber-300">
          {competitionPbsError}
        </p>
      )}

      {!athletes.length ? (
        <div className="card p-10 text-center text-sm text-[#667085]">
          Nenhum ginasta encontrado com estes filtros.
        </div>
      ) : (
        <div className="grid gap-4">
          {athletes.map((athlete) => {
            const pbs = getAthleteCompetitionPbs(competitionPbs, athlete.id, apparatus)
            const local = extraSlots[athlete.id] || []
            const slotKeys = [
              ...new Set([
                ...COMPETITION_DEFAULT_SLOTS,
                ...pbs.map((pb) => pb.slot_key),
                ...local.map((slot) => slot.slotKey),
              ]),
            ].sort(
              (a, b) => competitionSlotNumber(a) - competitionSlotNumber(b),
            )
            const seriesOptions = optionsByAthlete[athlete.id] || []

            return (
              <article key={athlete.id} className="card p-4">
                <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
                  {showAthleteHeader ? (
                    <div className="flex flex-wrap items-center gap-2">
                      <Link
                        to={athletePath(athlete)}
                        className="truncate text-sm font-extrabold text-[#0b6b3a] hover:underline dark:text-[#4ade80]"
                      >
                        {athlete.name}
                      </Link>
                      <Badge tone="muted">{athlete.autoCategory}</Badge>
                      <Badge tone={athlete.sex === 'M' ? 'dark' : 'green'}>
                        {athlete.sex === 'M' ? 'M' : 'F'}
                      </Badge>
                    </div>
                  ) : (
                    <span />
                  )}
                  {editable && (
                    <button
                      type="button"
                      onClick={() => addSlot(athlete)}
                      className="btn-secondary"
                      title={`Adicionar um slot de PB de ${apparatus} a este ginasta`}
                    >
                      <Plus size={14} /> Adicionar slot
                    </button>
                  )}
                </div>

                <div className="grid gap-3 sm:grid-cols-2">
                  {slotKeys.map((slotKey) => {
                    const pb = pbs.find((item) => item.slot_key === slotKey) || null
                    const localSlot = local.find((slot) => slot.slotKey === slotKey) || null
                    return (
                      <CompetitionPbSlot
                        key={`${athlete.id}-${apparatus}-${slotKey}`}
                        apparatus={apparatus}
                        athleteId={athlete.id}
                        athleteName={athlete.name}
                        slotKey={slotKey}
                        position={pb?.position ?? localSlot?.position ?? competitionSlotNumber(slotKey)}
                        pb={pb}
                        isNew={Boolean(localSlot && !pb)}
                        seriesOptions={seriesOptions}
                        seriesVersions={seriesVersions}
                        history={getCompetitionPbHistory(
                          competitionPbHistory,
                          athlete.id,
                          apparatus,
                          slotKey,
                        )}
                        editable={editable}
                        onSave={saveCompetitionPb}
                        onDelete={deleteCompetitionPb}
                        onCancelNew={() => removeLocalSlot(athlete.id, slotKey)}
                        onSaved={() => removeLocalSlot(athlete.id, slotKey)}
                      />
                    )
                  })}
                </div>
              </article>
            )
          })}
        </div>
      )}
    </div>
  )
}
