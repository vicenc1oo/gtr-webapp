import { useMemo, useState } from 'react'
import { ArrowLeft, Trophy } from 'lucide-react'
import { Link, Navigate } from 'react-router-dom'
import { useAuth } from '../context/useAuth'
import { useData } from '../context/useData'
import { athletePath } from '../lib/athlete'
import { isPastSeason } from '../lib/seasons'
import {
  DEFAULT_PB_COLUMNS,
  getAthletePersonalBestsForColumns,
  getPersonalBestHistory,
  normalizePbColumn,
  PB_APPARATUS,
  pbColumnLabel,
  sortPbColumns,
} from '../lib/personalBests'
import { Badge, ErrorBox } from '../components/ui'
import AthleteAvatar from '../components/AthleteAvatar'
import CompetitionPbsPanel from '../components/personalBests/CompetitionPbsPanel'
import PersonalBestField from '../components/personalBests/PersonalBestField'

const PB_SECTIONS = [
  { value: 'TOF', label: 'TOF' },
  { value: 'TR', label: 'TR' },
  { value: 'DMT', label: 'DMT' },
]

export default function PersonalBestsPage() {
  const { isGinasta } = useAuth()
  if (!isGinasta) return <Navigate to="/catalogo?tab=pbs" replace />
  return <GinastaPersonalBests />
}

function GinastaPersonalBests() {
  const { athleteId } = useAuth()
  const {
    athletes,
    archivedAthletes,
    personalBests,
    personalBestsHistory,
    personalBestColumns,
    personalBestsError,
    season,
    savePersonalBest,
    loading,
    error,
    refresh,
  } = useData()
  const [section, setSection] = useState('TOF')

  const allColumns = useMemo(() => {
    const source = personalBestColumns.length ? personalBestColumns : DEFAULT_PB_COLUMNS
    return sortPbColumns(source.map(normalizePbColumn))
  }, [personalBestColumns])
  const pbColumns = useMemo(
    () => sortPbColumns(allColumns.filter((column) => column.kind === 'pb')).filter((column) => column.visible),
    [allColumns],
  )

  const ownAthlete = useMemo(
    () => athletes.find((item) => item.id === athleteId)
      || archivedAthletes.find((item) => item.id === athleteId)
      || null,
    [athletes, archivedAthletes, athleteId],
  )
  const ownPbs = useMemo(
    () => getAthletePersonalBestsForColumns(personalBests, athleteId, pbColumns),
    [personalBests, athleteId, pbColumns],
  )
  const ownHistory = useMemo(
    () =>
      Object.fromEntries(
        pbColumns.map((column) => [
          column.key,
          getPersonalBestHistory(
            personalBestsHistory,
            athleteId,
            column.key,
            column.apparatus,
          ),
        ]),
      ),
    [personalBestsHistory, athleteId, pbColumns],
  )

  const seasonOpen = Boolean(season && !isPastSeason(season))
  const canEditPbs = seasonOpen

  const handleSave = (args) => {
    const column = allColumns.find((item) => item.key === args.metric)
    return savePersonalBest({ ...args, apparatus: column?.apparatus || PB_APPARATUS })
  }

  if (loading) {
    return <div className="py-20 text-center text-sm text-[#667085]">A carregar personal bests…</div>
  }
  if (error) return <ErrorBox message={error} onRetry={refresh} />

  return (
    <div className="mx-auto max-w-3xl">
      <Link
        to={ownAthlete ? athletePath(ownAthlete) : `/ginasta/${athleteId}`}
        className="btn-secondary no-print mb-4"
      >
        <ArrowLeft size={15} /> Voltar à minha ficha
      </Link>
      <section className="card overflow-hidden">
        <div className="flex flex-wrap items-center justify-between gap-3 bg-[#0b6b3a] px-4 py-4 text-white sm:px-6">
          <div>
            <div className="text-[11px] font-extrabold uppercase tracking-widest text-emerald-100">
              Sporting Clube de Portugal
            </div>
            <h1 className="mt-0.5 flex items-center gap-2 text-xl font-extrabold tracking-tight sm:text-2xl">
              <Trophy size={22} /> Personal Bests
            </h1>
            <p className="mt-1 text-xs text-emerald-100">
              {season?.label || 'Época atual'}
            </p>
          </div>
          {!seasonOpen && <Badge tone="muted">Época histórica · só de leitura</Badge>}
        </div>

        <div className="p-4 sm:p-6">
          <div className="mb-5 flex items-center gap-3">
            <AthleteAvatar
              athlete={ownAthlete}
              fallback={(ownAthlete?.name || 'G').slice(0, 2).toUpperCase()}
              className="flex h-12 w-12 shrink-0 items-center justify-center overflow-hidden rounded-xl bg-[#e6f4ec] text-sm font-extrabold text-[#0b6b3a] dark:bg-[#193023] dark:text-[#4ade80]"
            />
            <div className="min-w-0">
              <h2 className="truncate text-lg font-extrabold">
                {ownAthlete?.name || 'O meu perfil'}
              </h2>
              <p className="text-xs text-[#667085] dark:text-[#9cb0a4]">
                {ownAthlete?.autoCategory || 'Ginasta'}
                {ownAthlete?.sex ? ` · ${ownAthlete.sex === 'M' ? 'Masculino' : 'Feminino'}` : ''}
              </p>
            </div>
          </div>

          <div
            className="no-print mb-4 flex flex-wrap gap-1.5 rounded-xl border border-[#dce5e0] p-1.5 dark:border-[#2f4037]"
            role="tablist"
            aria-label="Secções de personal bests"
          >
            {PB_SECTIONS.map((item) => {
              const active = section === item.value
              return (
                <button
                  key={item.value}
                  type="button"
                  role="tab"
                  aria-selected={active}
                  onClick={() => setSection(item.value)}
                  className={
                    active
                      ? 'rounded-lg bg-[#0b6b3a] px-4 py-2 text-sm font-extrabold text-white'
                      : 'rounded-lg px-4 py-2 text-sm font-bold text-[#50616c] transition hover:bg-[#f4f7f5] dark:text-[#9cb0a4] dark:hover:bg-[#223028]'
                  }
                >
                  {item.label}
                </button>
              )
            })}
          </div>

          {personalBestsError && section === 'TOF' && (
            <p className="mb-4 rounded-xl bg-amber-50 px-3 py-2 text-xs font-semibold text-amber-800 dark:bg-amber-950/50 dark:text-amber-300">
              {personalBestsError}
            </p>
          )}

          {section !== 'TOF' ? (
            <CompetitionPbsPanel
              apparatus={section}
              athletes={ownAthlete ? [ownAthlete] : []}
              editable={canEditPbs}
              showAthleteHeader={false}
            />
          ) : pbColumns.length > 0 ? (
            <div className="grid gap-3 sm:grid-cols-2">
              {pbColumns.map((column) => (
                <div
                  key={column.key}
                  className="rounded-2xl border border-[#dce5e0] bg-[#f4f7f5] p-4 dark:border-[#2f4037] dark:bg-[#121a15]"
                >
                  <PersonalBestField
                    athleteId={athleteId}
                    athleteName={ownAthlete?.name || 'Ginasta'}
                    metric={column.key}
                    label={pbColumnLabel(column)}
                    pb={ownPbs[column.key]}
                    editable={canEditPbs}
                    onSave={handleSave}
                    variant="card"
                    history={ownHistory[column.key]}
                    apparatus={column.apparatus}
                  />
                </div>
              ))}
            </div>
          ) : (
            <p className="text-sm italic text-[#667085] dark:text-[#9cb0a4]">
              Ainda não há colunas de personal best configuradas.
            </p>
          )}

          <p className="mt-5 text-xs text-[#667085] dark:text-[#9cb0a4]">
            O teu personal best fica sincronizado com o registo dos treinadores.
            As alterações são guardadas diretamente. Só tu e a equipa técnica conseguem ver os teus valores.
          </p>
        </div>
      </section>
    </div>
  )
}
