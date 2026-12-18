import { useEffect, useMemo } from 'react'
import { ArrowLeft, Trophy, X } from 'lucide-react'
import { Link, useNavigate, useParams } from 'react-router-dom'
import { formatDate } from '../lib/rules'
import { athletePath } from '../lib/athlete'
import { buildSyncPartnerMap, isExternalSync } from '../lib/athleteTableView'
import { isPastSeason } from '../lib/seasons'
import { useAuth } from '../context/useAuth'
import { ErrorBox, Field } from '../components/ui'
import { inputClass } from '../components/inputStyles'
import { DmtCard, EditButton, Section, TrSeriesCard } from '../components/athlete/SeriesDisplay'
import AthleteHeader from '../components/athlete/AthleteHeader'
import AthleteSkillsSection from '../components/AthleteSkillsSection'
import AthleteEditDialog from '../components/AthleteEditDialog'
import SeriesEditor from '../components/SeriesEditor'
import { useAthletePage } from '../hooks/useAthletePage'

// Os testes (e outros consumidores) continuam a importar TrSeriesCard daqui.
export { TrSeriesCard } from '../components/athlete/SeriesDisplay'

const TR_SLOTS = [
  { key: 'trF1', title: 'F1' },
  { key: 'trF2', title: 'F2' },
  { key: 'trPlan2', title: '2.º Plano' },
]

const DMT_SLOTS = [
  { key: 'dmtF1', title: 'Passagem 1 (F1)', pass: 'F1' },
  { key: 'dmtF2', title: 'Passagem 2 (F2)', pass: 'F2' },
]

export default function AthletePage() {
  const params = useParams()
  const athleteKey = params.athleteKey ?? params.athleteId
  const navigate = useNavigate()
  const { isGinasta } = useAuth()
  const page = useAthletePage({ athleteKey, navigate })

  const {
    isAdmin,
    canEdit,
    athletes,
    season,
    jumpCatalog,
    athlete,
    profile,
    trDiv,
    dmtDiv,
    activeSkillGroups,
    activeSkills,
    editingSection,
    setEditingSection,
    busy,
    actionError,
    trainingExportRowsRef,
    draft,
    setDraft,
    photoUrl,
    beginEdit,
    saveProfile,
    saveSeries,
    saveAthlete,
    savePreset,
    referenceYear,
    handleArchive,
    teamsLabel,
    error,
    loading,
  } = page

  // Links antigos com UUID (incluindo o redirect de login) passam a mostrar
  // o slug legível sem adicionar uma entrada extra ao histórico do browser.
  useEffect(() => {
    if (athlete?.slug && athleteKey !== athlete.slug) {
      navigate(`/ginasta/${athlete.slug}`, { replace: true })
    }
  }, [athlete, athleteKey, navigate])

  // Épocas terminadas são histórico: dados base, séries e perfis ficam só
  // de leitura. Saltos de treino (catálogo global) continuam editáveis.
  const editable = canEdit && season && !isPastSeason(season)

  const syncPartnersLabel = useMemo(() => {
    if (!athlete) return ''
    const key = String(athlete.trs ?? '').trim()
    if (!key) return ''
    if (isExternalSync(key)) return 'O'
    const partners = buildSyncPartnerMap(athletes, (item) => item.name).get(athlete.id) || []
    return partners.join(', ')
  }, [athlete, athletes])

  if (loading) return <div className="py-20 text-center text-sm text-[#667085]">A carregar ficha…</div>
  if (error) return <ErrorBox message={error} />
  if (!athlete || !profile) {
    return (
      <div className="card p-10 text-center">
        <p className="mb-3 text-sm text-[#667085]">
          {isGinasta ? 'A tua ficha ainda não está disponível.' : 'Ginasta não encontrado.'}
        </p>
        {!isGinasta && (
          <Link to="/" className="btn-primary">Voltar ao Mapa Geral</Link>
        )}
      </div>
    )
  }

  const trSlots = [
    ...TR_SLOTS,
    ...profile.trExtraSeries.map((series, index) => ({
      key: series.key,
      title: series.label || `Série extra ${index + 1}`,
      isExtra: true,
    })),
  ]

  const dmtSlots = [
    ...DMT_SLOTS,
    ...profile.dmtExtraSeries.map((series, index) => ({
      key: series.key,
      title: series.label || `Série extra ${index + 1}`,
      isExtra: true,
      pass: series.pass || 'F2',
    })),
  ]

  const profileActions = (
    <>
      <button type="button" onClick={() => { setEditingSection(''); setDraft(null) }} className="btn-secondary" disabled={busy}>
        <X size={14} /> Cancelar
      </button>
      <button type="button" onClick={saveProfile} className="btn-primary" disabled={busy}>
        {busy ? 'A guardar…' : 'Guardar alterações'}
      </button>
    </>
  )

  return (
    <div>
      <div className="no-print mb-4 flex flex-wrap items-center justify-between gap-2">
        {isGinasta ? (
          <Link to="/pbs" className="btn-secondary ml-auto">
            <Trophy size={15} /> PBs
          </Link>
        ) : (
          <>
            <Link to="/" className="btn-secondary">
              <ArrowLeft size={15} /> Voltar ao Mapa Geral
            </Link>
            <div className="flex flex-wrap items-center gap-2">
              <select
                value={athlete.id}
                onChange={(event) => {
                  const selected = athletes.find((item) => item.id === event.target.value)
                  if (selected) navigate(athletePath(selected))
                }}
                className="max-w-[220px] rounded-xl border border-[#dce5e0] bg-white px-3 py-2.5 text-xs font-semibold dark:border-[#2f4037] dark:bg-[#18221c] dark:text-white sm:max-w-[260px]"
              >
                {athletes.map((item) => (
                  <option key={item.id} value={item.id}>{item.name} ({item.autoCategory})</option>
                ))}
              </select>
              <Link
                to={`/catalogo?tab=pbs&ginasta=${athlete.id}`}
                className="btn-secondary"
              >
                <Trophy size={15} /> PBs
              </Link>
            </div>
          </>
        )}
      </div>

      {actionError && (
        <p className="no-print mb-4 rounded-xl bg-red-50 px-3 py-2 text-xs font-semibold text-red-700 dark:bg-red-950/50 dark:text-red-300">{actionError}</p>
      )}

      {editable && editingSection === 'dados' && (
        <div className="no-print mb-4">
          <AthleteEditDialog
            athlete={athlete}
            seasonId={season?.id || athlete.season_id}
            referenceYear={referenceYear}
            rowIndex={athlete.row_index}
            onClose={() => setEditingSection('')}
            onSaved={saveAthlete}
            onArchive={isAdmin ? handleArchive : undefined}
          />
        </div>
      )}

      <AthleteHeader
        athlete={athlete}
        season={season}
        photoUrl={photoUrl}
        canEdit={editable}
        teamsLabel={teamsLabel}
        trDiv={trDiv}
        dmtDiv={dmtDiv}
        beginEdit={beginEdit}
        draft={draft}
        editingSection={editingSection}
        setDraft={setDraft}
        profile={profile}
        profileActions={profileActions}
        syncPartnersLabel={syncPartnersLabel}
      />

      {/* OBSERVAÇÕES */}
      <Section
        id="secao-observacoes"
        title="OBSERVAÇÕES TÉCNICAS"
        actions={editable && editingSection !== 'observacoes' ? <EditButton onClick={() => beginEdit('observacoes')}>Editar</EditButton> : null}
      >
        <p className="whitespace-pre-wrap text-sm leading-relaxed text-[#344054] dark:text-[#d0ddd5]">
          {profile.observations || <span className="italic text-[#667085]">Sem observações registadas para este ginasta.</span>}
        </p>
        {editable && editingSection === 'observacoes' && draft && (
          <div className="no-print mt-3 space-y-3 rounded-xl border border-[#dce5e0] p-3 dark:border-[#2f4037]">
            <Field label="Observações técnicas">
              <textarea rows={4} value={draft.observations} onChange={(event) => setDraft({ ...draft, observations: event.target.value })} className={inputClass} />
            </Field>
            <div className="flex justify-end gap-2">{profileActions}</div>
          </div>
        )}
      </Section>

      {/* TR */}
      {profile.showTrSection && (
        <Section
          id="secao-tr"
          title="TRAMPOLIM INDIVIDUAL (TR)"
          subtitle={`${trDiv.label} · ${athlete.autoCategory}`}
          actions={editable ? <EditButton onClick={() => beginEdit('tr')}>Personalizar séries</EditButton> : null}
        >
          {/* Ao editar, só o editor fica visível (aberto salto a salto);
              os cartões mantêm-se para impressão e para leitura. */}
          {editable && editingSection === 'tr' && (
            <div className="no-print mb-5">
              <SeriesEditor
                key={`tr-${athlete.id}`}
                apparatus="TR"
                slots={trSlots}
                profile={profile}
                jumpCatalog={jumpCatalog}
                busy={busy}
                onSave={saveSeries}
                onCreatePreset={savePreset}
                onCancel={() => setEditingSection('')}
              />
            </div>
          )}
          <div className={`space-y-3 ${editable && editingSection === 'tr' ? 'hidden print:block' : ''}`}>
            {(() => {
              // Séries limpas/removidas deixam de aparecer na ficha.
              const extraSlots = trSlots.filter((slot) => slot.isExtra)
              const cards = [
                ...trSlots
                  .filter((slot) => !slot.isExtra && !profile[slot.key]?.isCleared)
                  .map((slot) => ({ key: slot.key, title: slot.title, series: profile[slot.key] })),
                ...extraSlots
                  .map((slot, index) => ({ key: slot.key, title: slot.title, series: profile.trExtraSeries[index] }))
                  .filter((card) => !card.series?.isCleared),
              ]
              return cards.map((card) => (
                <TrSeriesCard key={card.key} title={card.title} series={card.series} sex={profile.sex} />
              ))
            })()}
          </div>
        </Section>
      )}

      {/* DMT */}
      {profile.showDmtSection && (
        <Section
          id="secao-dmt"
          title="DUBLO-MINI-TRAMPOLIM (DMT)"
          subtitle={`${dmtDiv.label} · ${athlete.autoCategory}`}
          actions={editable ? <EditButton onClick={() => beginEdit('dmt')}>Editar séries e observações</EditButton> : null}
        >
          {/* Ao editar, só o editor fica visível (aberto salto a salto);
              o rascunho da nota alvo é inicializado automaticamente. */}
          {editable && editingSection === 'dmt' && draft && (
            <div className="no-print mb-5">
              <SeriesEditor
                key={`dmt-${athlete.id}`}
                apparatus="DMT"
                slots={dmtSlots}
                profile={profile}
                jumpCatalog={jumpCatalog}
                busy={busy}
                observations={draft.dmtTarget ?? ''}
                onObservationsChange={(value) => setDraft({ ...draft, dmtTarget: value })}
                onSave={(changes, extra, observations) =>
                  saveSeries(changes, extra, {
                    dmt_target_score: String(observations ?? '').trim() || null,
                  })
                }
                onCreatePreset={savePreset}
                onCancel={() => { setEditingSection(''); setDraft(null) }}
              />
            </div>
          )}
          <div className={editable && editingSection === 'dmt' ? 'hidden print:block' : ''}>
            {profile.dmtMeta && (
              <div className="mb-3 rounded-xl bg-[#e6f4ec] p-3 text-xs font-semibold text-[#0b6b3a] dark:bg-[#193023] dark:text-[#4ade80]">
                <span className="mb-0.5 block text-[10px] font-bold uppercase tracking-wide opacity-70">Observações</span>
                {profile.dmtMeta}
              </div>
            )}
            <div className="grid gap-3 md:grid-cols-2">
              <DmtCard title="Passagem 1 (F1)" data={profile.dmtF1} />
              <DmtCard title="Passagem 2 (F2)" data={profile.dmtF2} tone="dark" />
              {profile.dmtExtraSeries.map((series, index) => (
                <DmtCard
                  key={series.key || `dmtExtra${index + 1}`}
                  title={series.label || `Série extra ${index + 1}`}
                  data={series}
                />
              ))}
            </div>
          </div>
        </Section>
      )}

      {/* SALTOS */}
      {profile.showTrSection && (
        <Section
          title="SALTOS"
          subtitle={`${trDiv.label} · ${athlete.autoCategory}`}
        >
          <AthleteSkillsSection
            athleteId={athlete.id}
            groups={activeSkillGroups}
            skills={activeSkills}
            canEdit={canEdit}
            exportRowsRef={trainingExportRowsRef}
          />
        </Section>
      )}

      <p className="no-print mx-auto max-w-2xl pb-4 pt-2 text-center text-[11px] text-[#8fa397]">
        Ficha gerada automaticamente a partir do Mapa Geral · {formatDate(athlete.birth_raw)}
      </p>
    </div>
  )
}
