import { useMemo, useState } from 'react'
import { ArrowLeft, Search, Settings2, Trophy } from 'lucide-react'
import { Link, useLocation, useNavigate, useSearchParams } from 'react-router-dom'
import { useAuth } from '../../context/useAuth'
import { useData } from '../../context/useData'
import { CATEGORIES } from '../../lib/rules'
import { athletePath } from '../../lib/athlete'
import { SEX_GROUPS } from '../../lib/athleteTableView'
import { isPastSeason, seasonLabelFor, seasonStatus } from '../../lib/seasons'
import {
  DEFAULT_PB_COLUMNS,
  filterPersonalBestAthletes,
  getAthletePersonalBestsForColumns,
  getPersonalBestHistory,
  normalizePbColumn,
  PB_APPARATUS,
  pbColumnLabel,
  sortPbColumns,
  sortPersonalBestAthletes,
} from '../../lib/personalBests'
import { Badge, ErrorBox } from '../ui'
import CompetitionPbsPanel from './CompetitionPbsPanel'
import PersonalBestField from './PersonalBestField'
import PersonalBestColumnsManager from './PersonalBestColumnsManager'

const PB_SECTIONS = [
  { value: 'TOF', label: 'TOF' },
  { value: 'TR', label: 'TR' },
  { value: 'DMT', label: 'DMT' },
]

function SeasonControl({ seasons, season, selectSeason, onSelect }) {
  if (!season) return null
  return (
    <>
      <span className="text-[11px] font-extrabold uppercase tracking-wider text-[#50616c] dark:text-[#9cb0a4]">
        Época
      </span>
      <select
        value={season.id}
        onChange={(event) => {
          onSelect?.()
          selectSeason(event.target.value)
        }}
        aria-label="Escolher época"
        className="rounded-xl border border-[#dce5e0] bg-white px-3 py-2 text-sm font-semibold dark:border-[#2f4037] dark:bg-[#101713] dark:text-white"
      >
        {seasons.map((item) => {
          const status = seasonStatus(item)
          const suffix = status === 'past' ? ' — histórico' : status === 'upcoming' ? ' — em preparação' : ''
          return (
            <option key={item.id} value={item.id}>
              {item.label}
              {suffix}
            </option>
          )
        })}
      </select>
    </>
  )
}

export default function PersonalBestsPanel() {
  const { isAdmin } = useAuth()
  const {
    athletes,
    personalBests,
    personalBestsHistory,
    personalBestColumns,
    personalBestsError,
    competitionPbs,
    season,
    seasons,
    selectSeason,
    editable,
    savePersonalBest,
    savePersonalBestColumns,
    loading,
    error,
    refresh,
  } = useData()

  const [searchParams, setSearchParams] = useSearchParams()
  const navigate = useNavigate()
  const location = useLocation()
  const [search, setSearch] = useState('')
  const [category, setCategory] = useState('')
  const [sex, setSex] = useState('')
  const [section, setSection] = useState('TOF')
  const [managingColumns, setManagingColumns] = useState(false)

  const allColumns = useMemo(() => {
    const source = personalBestColumns.length ? personalBestColumns : DEFAULT_PB_COLUMNS
    return sortPbColumns(source.map(normalizePbColumn))
  }, [personalBestColumns])
  // Colunas base fixas: Ginasta, Escalão e Género à esquerda. Só as colunas
  // extra (kind='pb') são configuráveis pelo admin.
  const fixedColumns = useMemo(() => {
    const fixed = allColumns.filter((column) => column.kind !== 'pb')
    return ['name', 'category', 'sex']
      .map((key) => fixed.find((column) => column.key === key))
      .filter(Boolean)
  }, [allColumns])
  const pbColumns = useMemo(
    () => sortPbColumns(allColumns.filter((column) => column.kind === 'pb')).filter((column) => column.visible),
    [allColumns],
  )
  const tableColumns = useMemo(
    () => [...fixedColumns, ...pbColumns],
    [fixedColumns, pbColumns],
  )
  const showCategory = fixedColumns.some((column) => column.field === 'category')
  const showSex = fixedColumns.some((column) => column.field === 'sex')

  const focusId = searchParams.get('ginasta') || ''
  const focusAthlete = useMemo(
    () => (focusId ? athletes.find((item) => item.id === focusId) || null : null),
    [athletes, focusId],
  )

  const filtered = useMemo(() => {
    const base = focusId ? athletes.filter((item) => item.id === focusId) : athletes
    return sortPersonalBestAthletes(
      filterPersonalBestAthletes(base, { search, category, sex }),
    )
  }, [athletes, focusId, search, category, sex])

  const seasonOpen = Boolean(season && !isPastSeason(season))
  const canEditPbs = Boolean(editable && seasonOpen)

  const handleSave = (args) => {
    const column = allColumns.find((item) => item.key === args.metric)
    return savePersonalBest({ ...args, apparatus: column?.apparatus || PB_APPARATUS })
  }

  const goBack = () => {
    if (location.key && location.key !== 'default') navigate(-1)
    else navigate('/')
  }

  if (loading) {
    return <div className="py-20 text-center text-sm text-[#667085]">A carregar personal bests…</div>
  }
  if (error) return <ErrorBox message={error} onRetry={refresh} />

  const filteredWithPb = filtered.filter((athlete) =>
    section === 'TOF'
      ? personalBests.some((row) => row.athlete_id === athlete.id)
      : (competitionPbs || []).some(
          (row) => row.athlete_id === athlete.id && row.apparatus === section,
        ),
  ).length

  return (
    <div>
      <section className="hero-print mb-5 overflow-hidden rounded-2xl bg-[#0b6b3a] p-5 text-white shadow-md sm:p-6">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div>
            <div className="text-[11px] font-extrabold uppercase tracking-widest text-emerald-100">
              Sporting Clube de Portugal · Equipa GTR {season?.label || seasonLabelFor()}
            </div>
            <h1 className="mt-1 flex items-center gap-2 text-2xl font-extrabold tracking-tight sm:text-3xl">
              <Trophy size={26} /> Personal Bests
            </h1>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={goBack}
              className="inline-flex items-center gap-1.5 rounded-xl bg-white/15 px-3 py-2 text-xs font-bold text-white transition hover:bg-white/25"
              title="Voltar à página anterior"
            >
              <ArrowLeft size={15} /> Voltar
            </button>
            {isAdmin && section === 'TOF' && (
              <button
                type="button"
                onClick={() => setManagingColumns((open) => !open)}
                className="inline-flex items-center gap-1.5 rounded-xl bg-white/15 px-3 py-2 text-xs font-bold text-white transition hover:bg-white/25"
                title="Editar colunas e ordem da tabela"
              >
                <Settings2 size={15} />
                {managingColumns ? 'Fechar colunas' : 'Gerir colunas extra'}
              </button>
            )}
            <div className="rounded-xl bg-white/15 px-3 py-2 text-center">
              <div className="text-lg font-extrabold leading-none">{filteredWithPb}</div>
              <div className="mt-1 text-[10px] font-semibold uppercase tracking-wide text-emerald-100">
                Com PB
              </div>
            </div>
          </div>
        </div>
      </section>

      {managingColumns && isAdmin && section === 'TOF' && (
        <PersonalBestColumnsManager
          columns={allColumns}
          onSave={savePersonalBestColumns}
          onClose={() => setManagingColumns(false)}
        />
      )}

      <div className="card no-print mb-4 flex flex-wrap gap-1.5 p-2" role="tablist" aria-label="Secções de personal bests">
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
                  ? 'rounded-xl bg-[#0b6b3a] px-4 py-2 text-sm font-extrabold text-white'
                  : 'rounded-xl px-4 py-2 text-sm font-bold text-[#50616c] transition hover:bg-[#f4f7f5] dark:text-[#9cb0a4] dark:hover:bg-[#223028]'
              }
            >
              {item.label}
            </button>
          )
        })}
      </div>

      <div className="card no-print mb-5 flex flex-col gap-3 p-3">
        {season && (
          <div className="flex flex-wrap items-center gap-2 border-b border-[#eef2ef] pb-2 dark:border-[#26352d]">
            <SeasonControl
              seasons={seasons}
              season={season}
              selectSeason={selectSeason}
              onSelect={() => setSearchParams({})}
            />
            {seasonStatus(season) === 'upcoming' && <Badge tone="muted">Em preparação</Badge>}
            {seasonStatus(season) === 'past' && <Badge tone="muted">Histórico · só de leitura</Badge>}
            {focusAthlete && (
              <button
                type="button"
                onClick={() => setSearchParams({})}
                className="ml-auto rounded-lg bg-[#e6f4ec] px-2.5 py-1.5 text-[11px] font-bold text-[#0b6b3a] transition hover:bg-[#d0eadb] dark:bg-[#193023] dark:text-[#4ade80]"
              >
                A mostrar {focusAthlete.name} · ver todos
              </button>
            )}
          </div>
        )}

        <div className="grid gap-2 sm:grid-cols-[1fr_auto_auto]">
          <div className="relative">
            <Search size={16} className="absolute left-3 top-1/2 -translate-y-1/2 text-[#667085]" />
            <input
              value={search}
              onChange={(event) => setSearch(event.target.value)}
              placeholder="Pesquisar ginasta..."
              aria-label="Pesquisar ginasta"
              className="w-full rounded-xl border border-[#dce5e0] bg-white py-2.5 pl-9 pr-3 text-sm outline-none focus:border-[#0b6b3a] dark:border-[#2f4037] dark:bg-[#101713] dark:text-white"
            />
          </div>
          <select
            value={category}
            onChange={(event) => setCategory(event.target.value)}
            aria-label="Filtrar por escalão"
            className="rounded-xl border border-[#dce5e0] bg-white px-3 py-2.5 text-sm dark:border-[#2f4037] dark:bg-[#101713] dark:text-white"
          >
            <option value="">Todos os escalões</option>
            {CATEGORIES.map((item) => (
              <option key={item}>{item}</option>
            ))}
          </select>
          <select
            value={sex}
            onChange={(event) => setSex(event.target.value)}
            aria-label="Filtrar por género"
            className="rounded-xl border border-[#dce5e0] bg-white px-3 py-2.5 text-sm dark:border-[#2f4037] dark:bg-[#101713] dark:text-white"
          >
            <option value="">Todos os géneros</option>
            {SEX_GROUPS.map((group) => (
              <option key={group.value} value={group.value}>{group.label}</option>
            ))}
          </select>
        </div>
      </div>

      {personalBestsError && (
        <p className="mb-4 rounded-xl bg-amber-50 px-3 py-2 text-xs font-semibold text-amber-800 dark:bg-amber-950/50 dark:text-amber-300">
          {personalBestsError}
        </p>
      )}

      <p className="no-print mb-3 px-1 text-xs text-[#667085] dark:text-[#9cb0a4]">
        A apresentar <strong>{filtered.length}</strong> de {athletes.length} ginastas
        {filteredWithPb > 0 ? ` · ${filteredWithPb} com PB registado` : ''}.
      </p>

      {section !== 'TOF' ? (
        <CompetitionPbsPanel
          apparatus={section}
          athletes={filtered}
          editable={canEditPbs}
        />
      ) : (
        <>
      {filtered.length > 0 && (
        <>
          {/* Mobile: cartões */}
          <div className="mb-4 grid grid-cols-1 gap-3 md:hidden">
            {filtered.map((athlete) => {
              const pbs = getAthletePersonalBestsForColumns(personalBests, athlete.id, pbColumns)
              const histories = Object.fromEntries(
                pbColumns.map((column) => [
                  column.key,
                  getPersonalBestHistory(
                    personalBestsHistory,
                    athlete.id,
                    column.key,
                    column.apparatus,
                  ),
                ]),
              )
              return (
                <article key={athlete.id} className="card p-4">
                  <div className="mb-3 flex items-center justify-between gap-2">
                    <Link to={athletePath(athlete)} className="truncate text-sm font-extrabold text-[#0b6b3a] hover:underline dark:text-[#4ade80]">
                      {athlete.name}
                    </Link>
                    <div className="flex shrink-0 gap-1">
                      {showCategory && <Badge tone="muted">{athlete.autoCategory}</Badge>}
                      {showSex && (
                        <Badge tone={athlete.sex === 'M' ? 'dark' : 'green'}>
                          {athlete.sex === 'M' ? 'M' : 'F'}
                        </Badge>
                      )}
                    </div>
                  </div>
                  {pbColumns.length > 0 && (
                    <div className="grid gap-3 sm:grid-cols-2">
                      {pbColumns.map((column) => (
                        <div key={column.key} className="rounded-xl bg-[#f4f7f5] p-3 dark:bg-[#121a15]">
                          <PersonalBestField
                            athleteId={athlete.id}
                            athleteName={athlete.name}
                            metric={column.key}
                            label={pbColumnLabel(column)}
                            pb={pbs[column.key]}
                            editable={canEditPbs}
                            onSave={handleSave}
                            variant="card"
                            history={histories[column.key]}
                            apparatus={column.apparatus}
                          />
                        </div>
                      ))}
                    </div>
                  )}
                </article>
              )
            })}
          </div>

          {/* Desktop: tabela */}
          <div className="card hidden overflow-x-auto md:block">
            <table className="w-full border-collapse text-left text-xs">
              <thead className="bg-[#263238] text-white">
                <tr>
                  {tableColumns.map((column) => (
                    <th key={column.key} className="whitespace-nowrap px-3 py-2.5 font-extrabold">
                      {column.kind === 'pb' ? pbColumnLabel(column) : column.label}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody className="divide-y divide-[#eef2ef] dark:divide-[#26352d]">
                {filtered.map((athlete) => {
                  const pbs = getAthletePersonalBestsForColumns(personalBests, athlete.id, pbColumns)
                  const histories = Object.fromEntries(
                    pbColumns.map((column) => [
                      column.key,
                      getPersonalBestHistory(
                        personalBestsHistory,
                        athlete.id,
                        column.key,
                        column.apparatus,
                      ),
                    ]),
                  )
                  return (
                    <tr key={athlete.id} className="align-top hover:bg-[#f8faf9] dark:hover:bg-[#1b241f]">
                      {tableColumns.map((column) => {
                        if (column.kind === 'pb') {
                          return (
                            <td key={column.key} className="px-3 py-3">
                              <PersonalBestField
                                athleteId={athlete.id}
                                athleteName={athlete.name}
                                metric={column.key}
                                label={pbColumnLabel(column)}
                                pb={pbs[column.key]}
                                editable={canEditPbs}
                                onSave={handleSave}
                                history={histories[column.key]}
                                apparatus={column.apparatus}
                              />
                            </td>
                          )
                        }
                        if (column.field === 'name') {
                          return (
                            <td key={column.key} className="px-3 py-3">
                              <Link
                                to={athletePath(athlete)}
                                className="font-bold text-[#0b6b3a] hover:underline dark:text-[#4ade80]"
                              >
                                {athlete.name}
                              </Link>
                            </td>
                          )
                        }
                        if (column.field === 'category') {
                          return (
                            <td key={column.key} className="whitespace-nowrap px-3 py-3">
                              <Badge tone="muted">{athlete.autoCategory}</Badge>
                            </td>
                          )
                        }
                        if (column.field === 'sex') {
                          return (
                            <td key={column.key} className="whitespace-nowrap px-3 py-3">
                              <Badge tone={athlete.sex === 'M' ? 'dark' : 'green'}>
                                {athlete.sex === 'M' ? 'M' : 'F'}
                              </Badge>
                            </td>
                          )
                        }
                        return <td key={column.key} className="px-3 py-3">—</td>
                      })}
                    </tr>
                  )
                })}
              </tbody>
            </table>
          </div>
        </>
      )}

      {!filtered.length && (
        <div className="card p-10 text-center text-sm text-[#667085]">
          <Trophy size={28} className="mx-auto mb-2 opacity-50" />
          Nenhum ginasta encontrado com estes filtros.
        </div>
      )}
        </>
      )}
    </div>
  )
}
