import { useEffect, useMemo, useRef, useState } from 'react'
import { useAuth } from '../context/AuthContext'
import { useData } from '../context/DataContext'
import { parseDivision } from '../lib/rules'
import { resolveAthleteProfile } from '../lib/profile'
import { isExtraSeriesSlot } from '../lib/seriesEditor'
import { scrollToId } from '../lib/scroll'
import { resolveAthlete } from '../lib/athlete'
import { saveAthleteWithPhoto } from '../lib/athletePhotos'
import { useAthletePhotoUrl } from './useAthletePhotoUrl'
import { useAthleteDocument } from './useAthleteDocument'

// Toda a lógica da ficha individual: dados derivados, edição, persistência,
// exportação e arquivamento. A página fica apenas com a composição visual.
export function useAthletePage({ athleteKey, navigate }) {
  const { isAdmin, canEdit } = useAuth()
  const {
    athletes, routines, overrides, profiles, season, jumpCatalog, skillGroups, skills, error, loading,
    updateAthlete, updateProfile, saveOverride, createPreset, archiveAthlete,
  } = useData()

  const athlete = useMemo(
    () => resolveAthlete(athletes, athleteKey),
    [athletes, athleteKey],
  )
  const athleteId = athlete?.id || ''
  const profileRow = useMemo(
    () => profiles.find((item) => item.athlete_id === athleteId),
    [profiles, athleteId],
  )
  const profile = useMemo(
    () => (athlete ? resolveAthleteProfile(athlete, { routines, overrides, profileRow, jumpCatalog }) : null),
    [athlete, routines, overrides, profileRow, jumpCatalog],
  )

  // Calculadas logo após o perfil para que a exportação nunca receba valores
  // ainda em zona temporal morta (TDZ).
  const trDiv = parseDivision(athlete?.tr1_raw, { eliteCohort: profile?.elite.TR })
  const dmtDiv = parseDivision(athlete?.dmt1_raw, { eliteCohort: profile?.elite.DMT })

  // Referências estáveis: filtrar inline a cada render trocava a identidade dos
  // arrays e fazia o AthleteSkillsSection recomputar/recarregar sem necessidade.
  const activeSkillGroups = useMemo(
    () => skillGroups.filter((group) => !group.archived_at),
    [skillGroups],
  )
  const activeSkills = useMemo(
    () => skills.filter((skill) => !skill.archived_at),
    [skills],
  )

  const [editingSection, setEditingSection] = useState('')
  const [busy, setBusy] = useState(false)
  const [actionError, setActionError] = useState('')
  // As linhas de exportação são publicadas pelo AthleteSkillsSection numa ref:
  // estado aqui criaria um ciclo render → efeito → setState → render.
  const trainingExportRowsRef = useRef([])
  const [draft, setDraft] = useState(null)
  const photoUrl = useAthletePhotoUrl(athlete?.photo_path)

  // Trocar de ginasta na mesma página tem de descartar o rascunho anterior;
  // caso contrário as séries extra de um ginasta podiam ser gravadas noutro.
  useEffect(() => {
    setEditingSection('')
    setDraft(null)
    setActionError('')
  }, [athleteKey])

  // O editor de séries DMT fica aberto por defeito e escreve a nota alvo no
  // rascunho; por isso o rascunho tem de existir desde que o perfil carrega
  // (e de ser recriado se estiver incompleto), para que guardar séries ou a
  // ficha nunca perca observações/links do ginasta.
  useEffect(() => {
    if (!profile || (draft && 'observations' in draft)) return
    setDraft({
      observations: profile.observations,
      links: profile.links.map((item) => ({ ...item })),
      dmtTarget: profile.dmtTarget || profile.dmtMeta || '',
    })
  }, [profile, draft])

  const { onExportWord, onPrint } = useAthleteDocument({
    athlete,
    profile,
    trDiv,
    dmtDiv,
    exportRowsRef: trainingExportRowsRef,
  })

  const run = async (fn) => {
    setBusy(true)
    setActionError('')
    try {
      await fn()
      setEditingSection('')
      setDraft(null)
    } catch (err) {
      setActionError(err.message || 'Não foi possível guardar.')
    } finally {
      setBusy(false)
    }
  }

  // Secções editáveis inline: ao abrir, a página desliza até ao início da
  // secção — em mobile, clicar num botão de edição e ver o editor noutro
  // sítio parece que nada aconteceu. 'dados' abre modal fixo: sem scroll.
  // As séries extra de DMT vivem dentro da sessão 'dmt', sem secção própria.
  const SECTION_SCROLL_IDS = {
    observacoes: 'secao-observacoes',
    tr: 'secao-tr',
    dmt: 'secao-dmt',
    links: 'secao-links',
  }

  const beginEdit = (section) => {
    if (!draft) {
      setDraft({
        observations: profile.observations,
        links: profile.links.map((item) => ({ ...item })),
        dmtTarget: profile.dmtTarget || profile.dmtMeta || '',
      })
    }
    setEditingSection(section)
    const target = SECTION_SCROLL_IDS[section]
    if (target) scrollToId(target)
  }

  const saveProfile = () =>
    run(() => updateProfile(athlete.id, {
      observations: draft.observations,
      links: draft.links.filter((link) => link.url),
      dmt_target_score: String(draft.dmtTarget ?? '').trim() || null,
    }))

  // `profilePatch` permite guardar as observações DMT com o mesmo botão das
  // séries, num único ciclo de edição.
  const saveSeries = (changes, extra, profilePatch) =>
    run(async () => {
      for (const change of changes) {
        // Séries extra não cabem no constraint de slots dos overrides.
        if (isExtraSeriesSlot(change.slot)) continue
        await saveOverride({ athleteId: athlete.id, ...change })
      }
      const patch = {}
      if (extra?.trExtraSeries) patch.tr_extra_series = extra.trExtraSeries
      if (extra?.dmtExtraSeries) {
        patch.dmt_extra_series = extra.dmtExtraSeries
        // Migra definitivamente as antigas passagens extra em texto livre.
        patch.dmt_extra_passes = []
      }
      if (profilePatch) Object.assign(patch, profilePatch)
      if (Object.keys(patch).length) await updateProfile(athlete.id, patch)
    })

  const saveAthlete = (payload, id, photo) =>
    run(() =>
      saveAthleteWithPhoto(
        (data, athleteId) => updateAthlete(athleteId || athlete.id, data),
        payload,
        id || athlete.id,
        photo,
      ),
    )

  const savePreset = async ({ apparatus, slot, pass, data }) => {
    const raw = apparatus === 'TR' ? athlete.tr1_raw : athlete.dmt1_raw
    const cohort = apparatus === 'TR' ? profile.elite.TR : profile.elite.DMT
    try {
      return await createPreset({
        seasonId: season?.id || athlete.season_id,
        apparatus,
        division: parseDivision(raw, { eliteCohort: cohort }).key,
        category: athlete.autoCategory,
        slot,
        pass,
        data,
      })
    } catch (err) {
      setActionError(err.message || 'Não foi possível guardar o preset.')
      return null
    }
  }

  const referenceYear = season?.start_date
    ? Number(season.start_date.slice(0, 4))
    : undefined

  const handleArchive = async (id) => {
    await archiveAthlete(id)
    setEditingSection('')
    navigate('/')
  }

  const teamsLabel = [
    athlete?.tr_team_number && `TR ${athlete.tr_team_number}`,
    athlete?.dmt_team_number && `DMT ${athlete.dmt_team_number}`,
  ].filter(Boolean).join(' · ')

  return {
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
    onExportWord,
    onPrint,
    run,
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
  }
}
