import { useMemo, useState } from 'react'
import { Archive, ArrowDown, ArrowUp, ChevronDown, ChevronRight, ChevronUp, Pencil, Plus, RotateCcw, Search, SlidersHorizontal, Users } from 'lucide-react'
import { Link } from 'react-router-dom'
import { useAuth } from '../context/useAuth'
import { useData } from '../context/useData'
import { CATEGORIES } from '../lib/rules'
import {
  buildAthleteView,
  buildSyncPartnerMap,
  buildTeamStats,
  COLUMNS,
  filterAthletes,
  groupAthletes,
  isExternalSync,
  SEX_GROUPS,
} from '../lib/athleteTableView'
import { athletePath } from '../lib/athlete'
import { saveAthleteWithPhoto } from '../lib/athletePhotos'
import { canStartNextSeason, nextSeasonLabel, seasonLabelFor, seasonStatus } from '../lib/seasons'
import { startNewSeason } from '../lib/data'
import { Badge, ErrorBox } from '../components/ui'
import AthleteEditDialog from '../components/AthleteEditDialog'
import AthleteAvatar from '../components/AthleteAvatar'
import SortHeader from '../components/team/SortHeader'

export default function IndexPage() {
  const { isAdmin } = useAuth()
  const {
    athletes, archivedAthletes, routines, overrides, season, seasons, error, loading, refresh,
    selectSeason, editable,
    insertAthlete, updateAthlete, archiveAthlete, restoreAthlete,
  } = useData()
  const [search, setSearch] = useState('')
  const [category, setCategory] = useState('')
  const [sex, setSex] = useState('')
  const [filtersOpen, setFiltersOpen] = useState(false)
  const [sort, setSort] = useState({ key: 'birth_raw', direction: 'desc' })
  const [editing, setEditing] = useState(null)
  const [archiveError, setArchiveError] = useState('')
  const [restoringId, setRestoringId] = useState('')
  const [seasonError, setSeasonError] = useState('')
  const [startingSeason, setStartingSeason] = useState(false)

  const seasonViewStatus = season ? seasonStatus(season) : null
  const nextLabel = nextSeasonLabel(seasons?.[0]?.label)
  // O botão só surge a partir de 15 de julho do ano em que a época mais
  // recente termina e enquanto não houver época em preparação.
  const showStartSeason = Boolean(
    nextLabel &&
    canStartNextSeason(seasons) &&
    !seasons?.some((item) => seasonStatus(item) === 'upcoming'),
  )

  const handleStartSeason = async () => {
    if (!nextLabel) return
    const confirmed = window.confirm(
      `Iniciar a época ${nextLabel} (início a 20 de agosto)?\n\n` +
        'Os ginastas ativos são copiados com nome, género, data de nascimento, fotografia e ' +
        'personal bests de TOF; os escalões recalculam automaticamente. Divisões, equipas, ' +
        'pares de sincronizado e perfis começam em branco. A época atual fica guardada como histórico.',
    )
    if (!confirmed) return
    setSeasonError('')
    setStartingSeason(true)
    try {
      const result = await startNewSeason()
      selectSeason(result.season_id)
    } catch (err) {
      setSeasonError(err.message || 'Não foi possível iniciar a nova época.')
    } finally {
      setStartingSeason(false)
    }
  }

  const referenceYear = season?.start_date
    ? Number(season.start_date.slice(0, 4))
    : undefined

  const handleArchive = async (id) => {
    setArchiveError('')
    await archiveAthlete(id)
    setEditing(null)
  }

  const handleRestore = async (id) => {
    setArchiveError('')
    setRestoringId(id)
    try {
      await restoreAthlete(id)
    } catch (err) {
      setArchiveError(err?.message || 'Não foi possível restaurar o ginasta.')
    } finally {
      setRestoringId('')
    }
  }

  const enriched = useMemo(
    () => athletes.map((athlete) => ({ ...athlete, view: buildAthleteView(athlete, routines, overrides) })),
    [athletes, routines, overrides],
  )

  const syncPartners = useMemo(() => buildSyncPartnerMap(athletes), [athletes])
  const trsDisplay = (athlete) => {
    const key = String(athlete.trs ?? '').trim()
    if (!key) return '—'
    if (isExternalSync(key)) return 'O'
    const partners = syncPartners.get(athlete.id) || []
    return partners.length ? partners.join(', ') : '—'
  }

  const filtered = useMemo(
    () => filterAthletes(enriched, { search, category, sex }),
    [enriched, search, category, sex],
  )
  const grouped = useMemo(() => groupAthletes(filtered, sort), [filtered, sort])
  const stats = useMemo(() => buildTeamStats(athletes), [athletes])

  const toggleSort = (key) =>
    setSort((current) =>
      current.key === key
        ? { key, direction: current.direction === 'asc' ? 'desc' : 'asc' }
        : { key, direction: 'asc' },
    )

  const activeFilters = (category ? 1 : 0) + (sex ? 1 : 0)

  if (loading) return <div className="py-20 text-center text-sm text-[#667085]">A carregar equipa…</div>
  if (error) return <ErrorBox message={error} onRetry={refresh} />

  const saveAthlete = (payload, id, photo) =>
    saveAthleteWithPhoto(
      (data, athleteId) => (athleteId ? updateAthlete(athleteId, data) : insertAthlete(data)),
      payload,
      id,
      photo,
    )

  return (
    <div>
      <section className="hero-print mb-5 overflow-hidden rounded-2xl bg-[#0b6b3a] p-5 text-white shadow-md sm:p-6">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div>
            <div className="text-[11px] font-extrabold uppercase tracking-widest text-emerald-100">
              Sporting Clube de Portugal
            </div>
            <h1 className="mt-1 text-2xl font-extrabold tracking-tight sm:text-3xl">
              EQUIPA GTR {season?.label || seasonLabelFor()}
            </h1>
            <p className="mt-1 text-xs text-emerald-100">
              Trampolim &amp; Duplo-Mini-Trampolim · {season?.start_date ? `Época ${season.start_date} a ${season.end_date}` : 'Época em configuração'}
            </p>
          </div>
          <div className="flex gap-2">
            {[
              ['Ginastas', stats.total],
              ['Elites', stats.elite],
              ['1.ª Div.', stats.firstDivision],
              ['Base', stats.base],
            ].map(([label, value]) => (
              <div key={label} className="min-w-[76px] rounded-xl bg-white/15 px-3 py-2 text-center">
                <div className="text-lg font-extrabold leading-none">{value}</div>
                <div className="mt-1 text-[10px] font-semibold uppercase tracking-wide text-emerald-100">{label}</div>
              </div>
            ))}
          </div>
        </div>
      </section>

      <div className="card no-print mb-5 flex flex-col gap-2 p-3 sm:flex-row sm:items-start sm:justify-between">
        <div className="flex flex-1 flex-col gap-2">
          {season && (
            <div className="flex flex-wrap items-center gap-2 border-b border-[#eef2ef] pb-2 dark:border-[#26352d]">
              <span className="text-[11px] font-extrabold uppercase tracking-wider text-[#50616c] dark:text-[#9cb0a4]">
                Época
              </span>
              <select
                value={season.id}
                onChange={(event) => selectSeason(event.target.value)}
                aria-label="Escolher época"
                className="rounded-xl border border-[#dce5e0] bg-white px-3 py-2 text-sm font-semibold dark:border-[#2f4037] dark:bg-[#101713] dark:text-white"
              >
                {seasons.map((item) => {
                  const status = seasonStatus(item)
                  const suffix = status === 'past' ? ' — histórico' : status === 'upcoming' ? ' — em preparação' : ''
                  return <option key={item.id} value={item.id}>{item.label}{suffix}</option>
                })}
              </select>
              {seasonViewStatus === 'upcoming' && <Badge tone="muted">Em preparação</Badge>}
              {seasonViewStatus === 'past' && <Badge tone="muted">Histórico · só de leitura</Badge>}
              {isAdmin && showStartSeason && (
                <button
                  type="button"
                  onClick={handleStartSeason}
                  disabled={startingSeason}
                  className="btn-secondary ml-auto inline-flex items-center gap-1.5 text-xs"
                  title="Cria a época seguinte (início a 20 de agosto) e copia os ginastas ativos"
                >
                  <Plus size={14} /> {startingSeason ? 'A criar…' : `Iniciar ${nextLabel}`}
                </button>
              )}
            </div>
          )}
          {seasonError && (
            <p className="rounded-lg bg-red-50 px-3 py-2 text-xs font-semibold text-red-700 dark:bg-red-950/50 dark:text-red-300">
              {seasonError}
            </p>
          )}
          <div className="flex gap-2">
            <div className="relative flex-1">
              <Search size={16} className="absolute left-3 top-1/2 -translate-y-1/2 text-[#667085]" />
              <input
                value={search}
                onChange={(event) => setSearch(event.target.value)}
                placeholder="Pesquisar ginasta, escalão..."
                className="w-full rounded-xl border border-[#dce5e0] bg-white py-2.5 pl-9 pr-3 text-sm outline-none focus:border-[#0b6b3a] dark:border-[#2f4037] dark:bg-[#101713] dark:text-white"
              />
            </div>
            <button
              type="button"
              onClick={() => setFiltersOpen((open) => !open)}
              aria-expanded={filtersOpen}
              aria-controls="filtros-mapa"
              className="inline-flex shrink-0 items-center gap-2 rounded-xl border border-[#dce5e0] bg-white px-3 py-2.5 text-sm font-bold text-[#0b6b3a] transition hover:bg-[#f4f7f5] dark:border-[#2f4037] dark:bg-[#101713] dark:text-[#4ade80] dark:hover:bg-[#223028]"
            >
              <SlidersHorizontal size={16} />
              Filtros
              {activeFilters > 0 && (
                <span className="rounded-full bg-[#0b6b3a] px-1.5 py-0.5 text-[10px] font-extrabold leading-none text-white">
                  {activeFilters}
                </span>
              )}
              {filtersOpen ? <ChevronUp size={14} /> : <ChevronDown size={14} />}
            </button>
          </div>
          <div id="filtros-mapa" className={`grid gap-2 sm:grid-cols-3 ${filtersOpen ? '' : 'hidden'}`}>
            <select value={category} onChange={(event) => setCategory(event.target.value)} className="rounded-xl border border-[#dce5e0] bg-white px-3 py-2.5 text-sm dark:border-[#2f4037] dark:bg-[#101713] dark:text-white">
              <option value="">Todos os escalões</option>
              {CATEGORIES.map((item) => <option key={item}>{item}</option>)}
            </select>
            <select value={sex} onChange={(event) => setSex(event.target.value)} className="rounded-xl border border-[#dce5e0] bg-white px-3 py-2.5 text-sm dark:border-[#2f4037] dark:bg-[#101713] dark:text-white">
              <option value="">Todos os géneros</option>
              {SEX_GROUPS.map((group) => <option key={group.value} value={group.value}>{group.label}</option>)}
            </select>
            <div className="flex gap-2">
              <select
                value={sort.key}
                onChange={(event) => setSort((current) => ({ ...current, key: event.target.value }))}
                aria-label="Ordenar por"
                className="min-w-0 flex-1 rounded-xl border border-[#dce5e0] bg-white px-3 py-2.5 text-sm dark:border-[#2f4037] dark:bg-[#101713] dark:text-white"
              >
                {COLUMNS.map((column) => <option key={column.key} value={column.key}>Ordenar: {column.label}</option>)}
              </select>
              <button
                type="button"
                onClick={() => setSort((current) => ({ ...current, direction: current.direction === 'asc' ? 'desc' : 'asc' }))}
                className="rounded-xl border border-[#dce5e0] bg-white px-3 text-sm font-bold text-[#0b6b3a] dark:border-[#2f4037] dark:bg-[#101713] dark:text-[#4ade80]"
                title={sort.direction === 'asc' ? 'Ordem ascendente — inverter' : 'Ordem descendente — inverter'}
              >
                {sort.direction === 'asc' ? <ArrowUp size={16} /> : <ArrowDown size={16} />}
              </button>
            </div>
          </div>
        </div>
        {isAdmin && editable && (
          <button onClick={() => setEditing({})} className="btn-primary shrink-0">
            <Plus size={16} /> Adicionar ginasta
          </button>
        )}
      </div>

      <p className="no-print mb-3 px-1 text-xs text-[#667085] dark:text-[#9cb0a4]">
        A apresentar <strong>{filtered.length}</strong> de {athletes.length} ginastas
      </p>

      {grouped.map((group) => (
        <section key={group.name} className="mb-7">
          <div className="mb-2 flex items-center gap-2 px-1">
            <h2 className="text-lg font-extrabold text-[#0b6b3a] dark:text-[#4ade80]">{group.name}</h2>
            <Badge>{group.count}</Badge>
          </div>

          {group.sexes.map((sexGroup) => (
            <div key={sexGroup.value} className="mb-5">
              <div className="mb-2 flex items-center gap-2 px-1">
                <h3 className="text-sm font-extrabold text-[#50616c] dark:text-[#9cb0a4]">{sexGroup.label}</h3>
                <Badge tone="muted">{sexGroup.list.length}</Badge>
              </div>

              <div className="mb-3 grid grid-cols-1 gap-2 md:hidden">
                {sexGroup.list.map((athlete) => (
                  <Link key={athlete.id} to={athletePath(athlete)} className="card flex items-center gap-3 p-3 transition hover:border-[#0b6b3a]">
                    <AthleteAvatar
                      athlete={athlete}
                      fallback={athlete.name.slice(0, 2).toUpperCase()}
                      className="flex h-10 w-10 shrink-0 items-center justify-center overflow-hidden rounded-xl bg-[#e6f4ec] text-xs font-extrabold text-[#0b6b3a] dark:bg-[#193023] dark:text-[#4ade80]"
                    />
                    <div className="min-w-0 flex-1">
                      <div className="truncate text-sm font-bold">{athlete.name}</div>
                      <div className="mt-1 flex flex-wrap gap-1">
                        <Badge tone="muted">{athlete.age == null ? '—' : `${athlete.age} anos`}</Badge>
                        <Badge tone="muted">Escalão {athlete.autoCategory}</Badge>
                        <Badge tone="muted">TR {athlete.view.trDivision}</Badge>
                        {athlete.view.trTeam && <Badge tone="muted">Eq. TR {athlete.view.trTeam}</Badge>}
                        <Badge tone="muted">DMT {athlete.view.dmtDivision}</Badge>
                        {athlete.view.dmtTeam && <Badge tone="muted">Eq. DMT {athlete.view.dmtTeam}</Badge>}
                      </div>
                    </div>
                    <ChevronRight size={18} className="shrink-0 text-[#667085]" />
                  </Link>
                ))}
              </div>

              <div className="card hidden overflow-x-auto md:block">
                <table className="w-full border-collapse text-left text-xs">
                  <thead className="bg-[#263238] text-white">
                    <tr>
                      <th className="py-2.5 pl-3 pr-1.5"><span className="sr-only">Foto</span></th>
                      {COLUMNS.map((column, index) => (
                        <SortHeader
                          key={column.key}
                          column={column}
                          sort={sort}
                          onSort={toggleSort}
                          className={index === 0 ? 'pl-3 pr-1.5' : index === 1 ? 'pl-1.5 pr-3' : 'px-3'}
                        />
                      ))}
                      {editable && <th className="px-3 py-2.5"><span className="sr-only">Ações</span></th>}
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#eef2ef] dark:divide-[#26352d]">
                    {sexGroup.list.map((athlete) => (
                      <tr key={athlete.id} className="hover:bg-[#f8faf9] dark:hover:bg-[#1b241f]">
                        <td className="py-2.5 pl-3 pr-1.5">
                          <AthleteAvatar
                            athlete={athlete}
                            fallback={athlete.name.slice(0, 2).toUpperCase()}
                            className="flex h-8 w-8 shrink-0 items-center justify-center overflow-hidden rounded-lg bg-[#e6f4ec] text-[10px] font-extrabold text-[#0b6b3a] dark:bg-[#193023] dark:text-[#4ade80]"
                          />
                        </td>
                        <td className="py-2.5 pl-3 pr-1.5 font-bold text-[#0b6b3a] dark:text-[#4ade80]">
                          <Link to={athletePath(athlete)} className="hover:underline">{athlete.name}</Link>
                        </td>
                        <td className="whitespace-nowrap py-2.5 pl-1.5 pr-3">{athlete.birth_raw || '—'}</td>
                        <td className="px-3 py-2.5">{athlete.age ?? '—'}</td>
                        <td className="whitespace-nowrap px-3 py-2.5">{athlete.autoCategory}</td>
                        <td className="px-3 py-2.5">{trsDisplay(athlete)}</td>
                        <td className="whitespace-nowrap px-3 py-2.5"><span className="font-bold">{athlete.view.trDivision}</span></td>
                        <td className="whitespace-nowrap px-3 py-2.5">{athlete.view.trTeam || '—'}</td>
                        <td className="whitespace-nowrap px-3 py-2.5"><span className="font-bold">{athlete.view.dmtDivision}</span></td>
                        <td className="whitespace-nowrap px-3 py-2.5">{athlete.view.dmtTeam || '—'}</td>
                        {editable && (
                          <td className="px-3 py-2.5 text-right">
                            <button onClick={() => setEditing(athlete)} className="rounded-lg bg-[#e6f4ec] p-1.5 text-[#0b6b3a] hover:bg-[#d0eadb] dark:bg-[#193023] dark:text-[#4ade80]" title="Editar">
                              <Pencil size={13} />
                            </button>
                          </td>
                        )}
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          ))}
        </section>
      ))}

      {!filtered.length && (
        <div className="card p-10 text-center text-sm text-[#667085]">
          <Users size={28} className="mx-auto mb-2 opacity-50" />
          Nenhum ginasta encontrado com estes filtros.
        </div>
      )}

      {isAdmin && editable && archivedAthletes.length > 0 && (
        <details className="card no-print mb-5 p-4">
          <summary className="flex cursor-pointer items-center gap-2 text-sm font-extrabold text-[#50616c] dark:text-[#9cb0a4]">
            <Archive size={16} /> Arquivados ({archivedAthletes.length})
          </summary>
          <p className="mt-3 text-xs text-[#667085] dark:text-[#9cb0a4]">
            Ginastas arquivados não aparecem no Mapa Geral nem na ficha, mas mantêm
            perfil, séries e fotografia. Podem ser restaurados a qualquer momento.
          </p>
          {archiveError && (
            <p className="mt-3 rounded-lg bg-red-50 px-3 py-2 text-xs font-semibold text-red-700 dark:bg-red-950/50 dark:text-red-300">
              {archiveError}
            </p>
          )}
          <ul className="mt-3 divide-y divide-[#eef2ef] dark:divide-[#26352d]">
            {archivedAthletes.map((athlete) => (
              <li key={athlete.id} className="flex items-center justify-between gap-3 py-2">
                <span className="text-sm font-semibold">{athlete.name}</span>
                <button
                  type="button"
                  onClick={() => handleRestore(athlete.id)}
                  disabled={restoringId === athlete.id}
                  className="inline-flex items-center gap-1.5 rounded-lg bg-[#e6f4ec] px-2.5 py-1.5 text-xs font-bold text-[#0b6b3a] transition hover:bg-[#d0eadb] disabled:opacity-60 dark:bg-[#193023] dark:text-[#4ade80]"
                >
                  <RotateCcw size={13} /> {restoringId === athlete.id ? 'A restaurar…' : 'Restaurar'}
                </button>
              </li>
            ))}
          </ul>
        </details>
      )}

      {editing && (
        <AthleteEditDialog
          athlete={editing.id ? editing : null}
          seasonId={season?.id}
          referenceYear={referenceYear}
          rowIndex={athletes.reduce((max, item) => Math.max(max, item.row_index || 0), 0) + 1}
          onClose={() => setEditing(null)}
          onSaved={saveAthlete}
          onArchive={handleArchive}
        />
      )}
    </div>
  )
}
