// Séries extra de DMT. As linhas vivem em `athlete_profiles.dmt_extra_passes`
// (jsonb) e são independentes das passagens oficiais F1/F2. Toda a lógica de
// adicionar, remover e limpar linhas está aqui para ser testável e para a ficha
// nunca gravar linhas vazias.

export const DMT_EXTRA_FIELDS = ['label', 'mount', 'spotter', 'dismount', 'dd', 'exec', 'total']

export const DMT_EXTRA_LABELS = {
  label: 'Série',
  mount: 'Salto 1',
  spotter: 'Salto 2',
  dismount: 'Salto 3',
  dd: 'DD',
  exec: 'Execução',
  total: 'Total',
}

export const DMT_EXTRA_PLACEHOLDERS = {
  label: 'Ex.: Série de treino',
  mount: 'Salto de entrada',
  spotter: 'Salto intermédio',
  dismount: 'Salto de saída',
  dd: 'Ex.: 13 (1,3)',
  exec: 'Ex.: 8.5',
  total: 'Ex.: 15.5',
}

const text = (value) => String(value ?? '').trim()

export function emptyDmtExtra() {
  return Object.fromEntries(DMT_EXTRA_FIELDS.map((key) => [key, '']))
}

export function isEmptyDmtExtra(extra) {
  return DMT_EXTRA_FIELDS.every((key) => !text(extra?.[key]))
}

export function normalizeDmtExtra(extra) {
  return Object.fromEntries(DMT_EXTRA_FIELDS.map((key) => [key, text(extra?.[key])]))
}

// Descarta linhas totalmente vazias (por exemplo, uma linha adicionada e não
// preenchida) e normaliza os espaços antes de gravar.
export function cleanDmtExtras(list) {
  if (!Array.isArray(list)) return []
  return list.filter((extra) => !isEmptyDmtExtra(extra)).map(normalizeDmtExtra)
}

export function addDmtExtra(list = []) {
  return [...(Array.isArray(list) ? list : []), emptyDmtExtra()]
}

export function removeDmtExtraAt(list = [], index) {
  return (Array.isArray(list) ? list : []).filter((_, position) => position !== index)
}

export function updateDmtExtraAt(list = [], index, key, value) {
  return (Array.isArray(list) ? list : []).map((extra, position) =>
    position === index ? { ...extra, [key]: value } : extra,
  )
}
