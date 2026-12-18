// Utilitários de épocas: rótulo seguinte, data de arranque (20 de agosto) e
// classificação temporal. Funções puras — sem acesso a dados — para poderem
// ser testadas e partilhadas entre UI e camada de dados.
//
// A transição de época acontece a 20 de agosto: uma época é "corrente"
// enquanto estiver a decorrer (start_date <= hoje <= end_date), "em
// preparação" se ainda não tiver começado (os treinadores já a podem
// preencher) e "histórica" quando termina (só de leitura na app).

const SEASON_LABEL_RE = /^(\d{4})\/(\d{2})$/

// '2026/27' -> '2027/28'; null se o rótulo não seguir o padrão.
export function nextSeasonLabel(label) {
  const match = String(label ?? '').match(SEASON_LABEL_RE)
  if (!match) return null
  const start = Number(match[1]) + 1
  return `${start}/${String(start + 1).slice(-2)}`
}

// Data de arranque (20 de agosto) de uma época a criar a partir do rótulo
// seguinte: '2027/28' -> '2027-08-20'.
export function seasonStartDate(nextLabel) {
  const match = String(nextLabel ?? '').match(SEASON_LABEL_RE)
  if (!match) return null
  return `${match[1]}-08-20`
}

const todayKey = (now) => {
  const date = now instanceof Date ? now : new Date(now ?? undefined)
  const pad = (value) => String(value).padStart(2, '0')
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`
}

// 'past' | 'current' | 'upcoming' — comparação lexicográfica de ISO dates.
export function seasonStatus(season, now = new Date()) {
  const today = todayKey(now)
  const start = season?.start_date || ''
  const end = season?.end_date || ''
  if (end && end < today) return 'past'
  if (start && start <= today) return 'current'
  return 'upcoming'
}

// Uma época terminada (end_date < hoje) é histórico: só de leitura.
export function isPastSeason(season, now = new Date()) {
  return seasonStatus(season, now) === 'past'
}

// A época corrente é a mais recente que já começou; se nenhuma tiver
// começado (instalação nova), usa-se a mais recente de qualquer forma.
export function currentSeason(seasons, now = new Date()) {
  const list = Array.isArray(seasons) ? seasons : []
  if (!list.length) return null
  const today = todayKey(now)
  const started = list
    .filter((season) => season?.start_date && season.start_date <= today)
    .sort((a, b) => String(b.start_date).localeCompare(String(a.start_date)))
  return started[0] || list[0]
}

// Ano de início da época que estaria corrente nessa data: antes de 20/08 do
// ano Y é Y-1 (época (Y-1)/Y); a partir de 20/08 é Y (época Y/(Y+1)).
export function currentSeasonStartYear(now = new Date()) {
  const today = todayKey(now)
  const year = Number(today.slice(0, 4))
  return today < `${year}-08-20` ? year - 1 : year
}

// Rótulo da época corrente quando ainda não há dados: '2026/27' a partir de 20/08/2026.
export function seasonLabelFor(now = new Date()) {
  const start = currentSeasonStartYear(now)
  return `${start}/${String(start + 1).slice(-2)}`
}

// O arranque de uma nova época só é permitido a partir de 15 de julho do ano
// em que a época mais recente termina (a nova começa a 20 de agosto). Se a
// administração se esquecer de a criar antes de 20/08, a condição mantém-se
// verdadeira — nunca fica impossível criar a época seguinte.
export function canStartNextSeason(seasons, now = new Date()) {
  const latest = (Array.isArray(seasons) ? seasons : [])[0]
  if (!latest?.end_date) return false
  const endYear = String(latest.end_date).slice(0, 4)
  return todayKey(now) >= `${endYear}-07-15`
}
