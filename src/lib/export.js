import { formatDifficulty } from './difficulty'
import { formatDmtDifficulty } from './dmtDifficulty'
import { trSeriesDifficultyBonus } from './trDifficulty'
import { normalizeSkillCategory, skillCategoryLabel, UNCATEGORIZED_ID } from './skillCategories'
import { normalizeTrScore, resolveTrFinalScore } from './trScores'

const TRAINING_CATEGORY_ORDER = ['simples', 'multiplo', 'triplo', UNCATEGORIZED_ID]

const escapeHtml = (value) =>
  String(value ?? '')
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;')
    .replaceAll("'", '&#39;')

// Nome de ficheiro usado nas exportações e como título da página ao imprimir/PDF.
export function athleteDocumentName(name, date = new Date(), extension = '') {
  const safeName = String(name || 'ginasta')
    // Caracteres de controlo são proibidos em nomes de ficheiro (Excel/Windows).
    .replace(/[\\/:*?"<>|\u0000-\u001f]/g, '') // eslint-disable-line no-control-regex
    .replace(/\s+/g, ' ')
    .trim()
    .slice(0, 120) || 'ginasta'
  const year = date.getFullYear()
  const month = String(date.getMonth() + 1).padStart(2, '0')
  const day = String(date.getDate()).padStart(2, '0')
  const base = `Ficha Individual - ${safeName} - ${year}-${month}-${day}`
  return extension ? `${base}.${extension.replace(/^\./, '')}` : base
}

export function buildAthleteDocHtml(athlete, profile, trDiv, dmtDiv, photoDataUrl = '', trainingSkills = []) {
  const rows = (profile?.trF1?.elements || [])
    .map(
      (element, index) =>
        `<tr><td>${index + 1}</td><td>${escapeHtml(element.name)}</td><td>${escapeHtml(element.code)}</td><td>${escapeHtml(formatDifficulty(element.dd))}</td></tr>`,
    )
    .join('')

  const tr1Bonus = trSeriesDifficultyBonus(
    profile?.trF1?.elements,
    athlete?.sex || profile?.sex,
  )
  const tr1Score = normalizeTrScore(profile?.trF1?.score)
  const tr1FinalScore = resolveTrFinalScore({
    score: tr1Score,
    dd: profile?.trF1?.dd,
    execTarget: profile?.trF1?.execTarget,
  })

  const teams = [
    athlete?.tr_team_number && `Equipa TR ${athlete.tr_team_number}`,
    athlete?.dmt_team_number && `Equipa DMT ${athlete.dmt_team_number}`,
  ]
    .filter(Boolean)
    .join(' · ')

  const meta = [
    'Sporting Clube de Portugal',
    'Equipa GTR',
    `Escalão ${athlete?.autoCategory || ''}`,
    `Divisão TR: ${trDiv?.label || ''}`,
    `Divisão DMT: ${dmtDiv?.label || ''}`,
    teams,
  ]
    .filter(Boolean)
    .map(escapeHtml)
    .join(' · ')

  const photo = photoDataUrl
    ? `<img src="${escapeHtml(photoDataUrl)}" alt="Fotografia de ${escapeHtml(athlete?.name)}" style="width:110px;height:110px;object-fit:cover;border-radius:12px;" />`
    : ''

  const sections = []
  if (profile?.showTrSection !== false) {
    const trLabel = profile?.trF1?.isCleared ? '—' : profile?.trF1?.label || ''
    sections.push(`<h2>${sections.length + 1}. Trampolim Individual (TR) · ${escapeHtml(trLabel)}</h2>
      <p>DD (calculada): ${escapeHtml(formatDifficulty(profile?.trF1?.dd) || '—')}${tr1Bonus > 0 ? ` (inclui +${formatDifficulty(tr1Bonus)} de bónus de série)` : ''} · Execução alvo: ${escapeHtml(profile?.trF1?.execTarget || '—')} · TOF: ${escapeHtml(tr1Score.tof || '—')} · TOF (crono): ${escapeHtml(tr1Score.tofCrono || '—')} · HD: ${escapeHtml(tr1Score.hd || '—')} · Nota final: ${escapeHtml(tr1FinalScore.value || '—')}${tr1FinalScore.isManual ? ' (manual)' : ''}</p>
      <table><tr><th>#</th><th>Elemento</th><th>Código</th><th>DD</th></tr>${rows}</table>`)
  }
  if (profile?.showDmtSection === true) {
    const dmtJumpLabels = { mount: 'Entrada', spotter: 'Spotter', dismount: 'Saída' }
    const dmtTable = (series) => {
      const jumps = Array.isArray(series?.elements) ? series.elements : []
      if (!jumps.length) return ''
      const body = jumps
        .map(
          (jump, index) =>
            `<tr><td>${escapeHtml(dmtJumpLabels[jump.key] || index + 1)}</td><td>${escapeHtml(jump.code)}</td><td>${escapeHtml(jump.name)}</td><td>${escapeHtml(formatDmtDifficulty(jump.dd))}</td></tr>`,
        )
        .join('')
      return `<table><tr><th>Salto</th><th>Código</th><th>Nome</th><th>DD</th></tr>${body}</table>`
    }
    const passBlock = (title, series) =>
      `<h3>${title}</h3>
       <p>${escapeHtml(series?.isCleared ? 'Sem série' : series?.label || '—')} · DD: ${escapeHtml(formatDmtDifficulty(series?.dd) || '—')} · Exec.: ${escapeHtml(series?.exec || '—')} · Total: ${escapeHtml(series?.total || '—')}</p>
       ${dmtTable(series)}`

    const extras = (profile.dmtExtraPasses || [])
      .map((pass, index) =>
        `<tr><td>${index + 1}</td><td>${escapeHtml(pass.label)}</td><td>${escapeHtml([pass.mount, pass.spotter, pass.dismount].filter(Boolean).join(' · '))}</td><td>${escapeHtml(formatDmtDifficulty(pass.dd))}</td></tr>`,
      )
      .join('')

    sections.push(`<h2>${sections.length + 1}. Duplo-Mini-Trampolim (DMT)</h2>
      <p>${escapeHtml(profile.dmtMeta)}</p>
      ${passBlock('Passagem 1 (F1)', profile.dmtF1)}
      ${passBlock('Passagem 2 (F2)', profile.dmtF2)}
      ${extras ? `<h3>Séries extra</h3><table><tr><td style="font-weight:bold">#</td><th>Série</th><th>Saltos</th><th>DD</th></tr>${extras}</table>` : ''}`)
  }
  if (Array.isArray(trainingSkills) && trainingSkills.length) {
    const skillState = (skill) => {
      if (skill.performs && skill.to_train) return '● ○'
      if (skill.performs) return '●'
      if (skill.to_train) return '○'
      return '—'
    }

    const tableFor = (rows) => {
      const withNotes = rows.some((row) => String(row.notes || '').trim())
      const body = rows
        .map((row) => {
          const skills = (row.skills || [])
            .map((skill) => {
              const note = skill.note ? ` <span class="meta">(${escapeHtml(skill.note)})</span>` : ''
              return `${escapeHtml(skill.code)}${skill.label ? ` (${escapeHtml(skill.label)})` : ''} ${skillState(skill)}${note}`
            })
            .join(' · ')
          return `<tr><td style="font-weight:bold">${escapeHtml(row.group)}</td><td>${skills}</td>${
            withNotes ? `<td>${escapeHtml(row.notes || '')}</td>` : ''
          }</tr>`
        })
        .join('')
      return `<table><tr><th>Grupo</th><th>Saltos</th>${
        withNotes ? '<th>Notas</th>' : ''
      }</tr>${body}</table>`
    }

    // Linhas sem categoria (exportações antigas) mantêm a tabela única.
    const hasCategories = trainingSkills.some((row) => row.category !== undefined)
    const tables = hasCategories
      ? TRAINING_CATEGORY_ORDER.map((id) => ({
          id,
          rows: trainingSkills.filter((row) => normalizeSkillCategory(row.category) === id),
        }))
          .filter((bucket) => bucket.rows.length)
          .map(
            (bucket) =>
              `<h3>${escapeHtml(skillCategoryLabel(bucket.id))}</h3>${tableFor(bucket.rows)}`,
          )
          .join('')
      : tableFor(trainingSkills)

    sections.push(`<h2>${sections.length + 1}. Saltos</h2>
      <p class="meta">Legenda: ● realiza · ○ a treinar · ● ○ ambos · — sem marca</p>
      ${tables}`)
  }
  sections.push(`<h2>${sections.length + 1}. Observações Técnicas</h2><p>${escapeHtml(profile?.observations || 'Sem observações registadas.')}</p>`)

  return `<!doctype html><html><head><meta charset="utf-8"><title>Ficha - ${escapeHtml(athlete?.name)}</title>
    <style>body{font-family:Arial,sans-serif;font-size:11pt}h1{color:#0b6b3a}h2{color:#263238;border-bottom:2px solid #0b6b3a;padding-bottom:4px}h3{color:#0b6b3a;margin:12px 0 4px}table{border-collapse:collapse;width:100%}td,th{border:1px solid #ccc;padding:5px;text-align:left}th{background:#eee}.meta{color:#667085}.header{display:flex;align-items:center;gap:14px}</style>
    </head><body>
    <div class="header">${photo}<div>
    <h1>Ficha Individual de Ginasta · ${escapeHtml(athlete?.name)}</h1>
    <p class="meta">${meta}</p>
    </div></div>
    ${sections.join('')}
    </body></html>`
}

export function downloadAthleteDoc(athlete, profile, trDiv, dmtDiv, photoDataUrl = '', trainingSkills = []) {
  const html = buildAthleteDocHtml(athlete, profile, trDiv, dmtDiv, photoDataUrl, trainingSkills)
  const blob = new Blob(['\ufeff', html], { type: 'application/msword' })
  const url = URL.createObjectURL(blob)
  const anchor = document.createElement('a')
  anchor.href = url
  anchor.download = athleteDocumentName(athlete?.name, new Date(), 'doc')
  anchor.click()
  URL.revokeObjectURL(url)
}
