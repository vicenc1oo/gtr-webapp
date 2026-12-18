// Testes de RLS e permissões contra um projeto Supabase.
// Requer: SUPABASE_URL, SUPABASE_ANON_KEY e utilizadores de teste com papéis
// ginasta/admin já convidados (GINASTA_EMAIL/GINASTA_PASSWORD e
// ADMIN_EMAIL/PASSWORD; VIEWER_* continua aceite como alias antigo).
// O script cria e apaga dados de teste; usar apenas num projeto de desenvolvimento.

const ginastaEmail = process.env.GINASTA_EMAIL || process.env.VIEWER_EMAIL
const ginastaPassword = process.env.GINASTA_PASSWORD || process.env.VIEWER_PASSWORD

const required = {
  SUPABASE_URL: process.env.SUPABASE_URL,
  SUPABASE_ANON_KEY: process.env.SUPABASE_ANON_KEY,
  GINASTA_EMAIL: ginastaEmail,
  GINASTA_PASSWORD: ginastaPassword,
  ADMIN_EMAIL: process.env.ADMIN_EMAIL,
  ADMIN_PASSWORD: process.env.ADMIN_PASSWORD,
}
const missing = Object.entries(required)
  .filter(([, value]) => !value)
  .map(([key]) => key)
if (missing.length) {
  console.error(`Variáveis em falta: ${missing.join(', ')}`)
  process.exit(1)
}

const url = process.env.SUPABASE_URL.replace(/\/$/, '')
const anonKey = process.env.SUPABASE_ANON_KEY
const bucket = 'athlete-photos'

let failures = 0
function check(name, ok, detail = '') {
  console.log(`${ok ? 'ok  ' : 'FAIL'} ${name}${detail ? ` — ${detail}` : ''}`)
  if (!ok) failures += 1
}

async function request(path, { token, method = 'GET', body, headers = {} } = {}) {
  const response = await fetch(`${url}${path}`, {
    method,
    headers: {
      apikey: anonKey,
      ...(token ? { Authorization: `Bearer ${token}` } : {}),
      ...(body ? { 'Content-Type': 'application/json' } : {}),
      ...headers,
    },
    body: body ? JSON.stringify(body) : undefined,
  })
  const text = await response.text()
  let data
  try {
    data = JSON.parse(text)
  } catch {
    data = text
  }
  return { status: response.status, data }
}

async function signIn(email, password) {
  const { status, data } = await request('/auth/v1/token?grant_type=password', {
    body: { email, password },
  })
  if (status !== 200) throw new Error(`Login falhou para ${email}: ${JSON.stringify(data)}`)
  return data.access_token
}

const anon = await request('/rest/v1/athletes?select=id', { token: undefined })
check('anon não lê ginastas', anon.status === 401 || anon.status === 403, `status ${anon.status}`)

const ginastaToken = await signIn(ginastaEmail, ginastaPassword)
const adminToken = await signIn(process.env.ADMIN_EMAIL, process.env.ADMIN_PASSWORD)

// O ginasta só vê o próprio registo (no máximo um).
const ginastaRead = await request('/rest/v1/athletes?select=id,archived_at', { token: ginastaToken })
check(
  'ginasta vê no máximo o próprio ginasta',
  ginastaRead.status === 200 && (ginastaRead.data?.length || 0) <= 1,
  `status ${ginastaRead.status} · ${Array.isArray(ginastaRead.data) ? ginastaRead.data.length : '?'} linhas`,
)

const adminRead = await request('/rest/v1/athletes?select=id,archived_at', { token: adminToken })
check('admin lê ginastas', adminRead.status === 200, `status ${adminRead.status}`)
check(
  'admin vê todos os ginastas ativos',
  (adminRead.data?.length || 0) >= (ginastaRead.data?.length || 0),
  `${adminRead.data?.length || 0} vs ${ginastaRead.data?.length || 0}`,
)

const ginastaWrite = await request('/rest/v1/athletes', {
  token: ginastaToken,
  method: 'POST',
  body: { name: 'TESTE RLS', season_id: null },
  headers: { Prefer: 'return=minimal' },
})
check('ginasta não escreve ginastas', ginastaWrite.status === 401 || ginastaWrite.status === 403, `status ${ginastaWrite.status}`)

const ginastaProfiles = await request('/rest/v1/athlete_profiles?select=athlete_id', { token: ginastaToken })
const ownAthleteId = ginastaRead.data?.[0]?.id
check(
  'ginasta só lê perfis próprios',
  ginastaProfiles.status === 200 &&
    (ginastaProfiles.data || []).every((row) => !ownAthleteId || row.athlete_id === ownAthleteId),
  `status ${ginastaProfiles.status}`,
)

// Personal bests: o ginasta só lê os próprios e não altera colunas/histórico.
const anonPbs = await request('/rest/v1/personal_bests?select=athlete_id', { token: undefined })
check('anon não lê personal bests', anonPbs.status === 401 || anonPbs.status === 403, `status ${anonPbs.status}`)

const ginastaPbs = await request('/rest/v1/personal_bests?select=athlete_id,metric,value', { token: ginastaToken })
check(
  'ginasta só lê personal bests próprios',
  ginastaPbs.status === 200 &&
    (ginastaPbs.data || []).every((row) => !ownAthleteId || row.athlete_id === ownAthleteId),
  `status ${ginastaPbs.status}`,
)

const adminPbs = await request('/rest/v1/personal_bests?select=athlete_id&limit=1', { token: adminToken })
check('admin lê personal bests', adminPbs.status === 200, `status ${adminPbs.status}`)

const ginastaColumns = await request('/rest/v1/personal_best_columns?select=key&limit=1', { token: ginastaToken })
check('ginasta lê configuração das colunas de PB', ginastaColumns.status === 200, `status ${ginastaColumns.status}`)

const ginastaWritesColumn = await request('/rest/v1/personal_best_columns', {
  token: ginastaToken,
  method: 'POST',
  body: { key: 'teste_rls', kind: 'pb', label: 'Teste RLS', apparatus: 'TR', unit: 's', decimals: 3, sort_order: 999 },
  headers: { Prefer: 'return=minimal' },
})
check('ginasta não altera colunas de PB', ginastaWritesColumn.status === 401 || ginastaWritesColumn.status === 403, `status ${ginastaWritesColumn.status}`)

const ginastaHistory = await request('/rest/v1/personal_best_history?select=athlete_id&limit=20', { token: ginastaToken })
check(
  'ginasta só lê histórico de PBs próprio',
  ginastaHistory.status === 200 &&
    (ginastaHistory.data || []).every((row) => !ownAthleteId || row.athlete_id === ownAthleteId),
  `status ${ginastaHistory.status}`,
)

const ginastaWritesHistory = await request('/rest/v1/personal_best_history', {
  token: ginastaToken,
  method: 'POST',
  body: { athlete_id: ownAthleteId, apparatus: 'TR', metric: 'tof_real', value: 18.1, action: 'insert' },
  headers: { Prefer: 'return=minimal' },
})
check('ginasta não escreve diretamente no histórico de PBs', ginastaWritesHistory.status === 401 || ginastaWritesHistory.status === 403, `status ${ginastaWritesHistory.status}`)

// PBs de competição: o ginasta só lê os próprios e não escreve versões.
const anonCompetitionPbs = await request('/rest/v1/competition_pbs?select=athlete_id', { token: undefined })
check('anon não lê PBs de competição', anonCompetitionPbs.status === 401 || anonCompetitionPbs.status === 403, `status ${anonCompetitionPbs.status}`)

const ginastaCompetitionPbs = await request('/rest/v1/competition_pbs?select=athlete_id', { token: ginastaToken })
check(
  'ginasta só lê PBs de competição próprios',
  ginastaCompetitionPbs.status === 200 &&
    (ginastaCompetitionPbs.data || []).every((row) => !ownAthleteId || row.athlete_id === ownAthleteId),
  `status ${ginastaCompetitionPbs.status}`,
)

const adminCompetitionPbs = await request('/rest/v1/competition_pbs?select=athlete_id&limit=1', { token: adminToken })
check('admin lê PBs de competição', adminCompetitionPbs.status === 200, `status ${adminCompetitionPbs.status}`)

const ginastaWritesVersion = await request('/rest/v1/athlete_series_versions', {
  token: ginastaToken,
  method: 'POST',
  body: { athlete_id: ownAthleteId, apparatus: 'TR', slot_key: 'trF1', content: {}, content_hash: 'teste' },
  headers: { Prefer: 'return=minimal' },
})
check('ginasta não escreve versões de séries diretamente', ginastaWritesVersion.status === 401 || ginastaWritesVersion.status === 403, `status ${ginastaWritesVersion.status}`)

const ginastaUsers = await request('/rest/v1/rpc/list_users_with_roles', { token: ginastaToken, method: 'POST', body: {} })
check('ginasta não lista utilizadores', ginastaUsers.status !== 200, `status ${ginastaUsers.status}`)

const adminUsers = await request('/rest/v1/rpc/list_users_with_roles', { token: adminToken, method: 'POST', body: {} })
check('admin lista utilizadores', adminUsers.status === 200 && Array.isArray(adminUsers.data), `status ${adminUsers.status}`)

const adminAudit = await request('/rest/v1/rpc/get_role_audit', {
  token: adminToken,
  method: 'POST',
  body: { p_limit: 5 },
})
check('admin lê auditoria', adminAudit.status === 200, `status ${adminAudit.status}`)

const ginastaSetRole = await request('/rest/v1/rpc/set_user_role_by_email', {
  token: ginastaToken,
  method: 'POST',
  body: { p_email: ginastaEmail, p_role: 'admin' },
})
check('ginasta não altera papéis', ginastaSetRole.status !== 200, `status ${ginastaSetRole.status}`)

// Catálogo de saltos: leitura para todos, escrita só para admin.
const ginastaCatalogRead = await request('/rest/v1/jump_catalog?select=id,code,dd&limit=1', { token: ginastaToken })
check('ginasta lê catálogo de saltos', ginastaCatalogRead.status === 200, `status ${ginastaCatalogRead.status}`)

const ginastaCatalogWrite = await request('/rest/v1/jump_catalog', {
  token: ginastaToken,
  method: 'POST',
  body: { code: 'TESTE RLS', code_key: 'TESTERLS', dd: 0.1, apparatus: 'TR' },
  headers: { Prefer: 'return=minimal' },
})
check('ginasta não escreve no catálogo de saltos', ginastaCatalogWrite.status === 401 || ginastaCatalogWrite.status === 403, `status ${ginastaCatalogWrite.status}`)

const adminCatalogRead = await request('/rest/v1/jump_catalog?select=id,code,dd&limit=1', { token: adminToken })
check('admin lê catálogo de saltos', adminCatalogRead.status === 200, `status ${adminCatalogRead.status}`)

// Storage: o ginasta não assina fotografias fora da sua pasta nem faz upload.
const ginastaSignOther = await request(
  `/storage/v1/object/sign/${bucket}/athletes/00000000-0000-0000-0000-000000000000/profile.webp`,
  { token: ginastaToken, method: 'POST', body: { expiresIn: 60 } },
)
check('ginasta não assina foto de outro ginasta', ginastaSignOther.status !== 200, `status ${ginastaSignOther.status}`)

const ginastaUpload = await request(`/storage/v1/object/${bucket}/athletes/teste/profile.webp`, {
  token: ginastaToken,
  method: 'POST',
  body: {},
  headers: { 'Content-Type': 'image/webp' },
})
check('ginasta não faz upload de foto', ginastaUpload.status === 401 || ginastaUpload.status === 403, `status ${ginastaUpload.status}`)

const adminSign = await request(`/storage/v1/object/sign/${bucket}/teste.txt`, {
  token: adminToken,
  method: 'POST',
  body: { expiresIn: 60 },
})
check('admin gera URL assinada de foto', adminSign.status === 200, `status ${adminSign.status}`)

// Arquivamento: apenas admin pode alterar archived_at.
const sample = adminRead.data?.[0]
if (sample?.id) {
  const original = sample.archived_at ?? null
  const patchArchive = (token, archivedAt) =>
    request(`/rest/v1/athletes?id=eq.${sample.id}`, {
      token,
      method: 'PATCH',
      body: { archived_at: archivedAt },
      headers: { Prefer: 'return=minimal' },
    })

  const ginastaArchive = await patchArchive(ginastaToken, new Date().toISOString())
  check('ginasta não arquiva ginasta', ginastaArchive.status === 401 || ginastaArchive.status === 403, `status ${ginastaArchive.status}`)

  const adminArchive = await patchArchive(adminToken, new Date().toISOString())
  check('admin arquiva ginasta', adminArchive.status === 200 || adminArchive.status === 204, `status ${adminArchive.status}`)

  const adminRestore = await patchArchive(adminToken, original)
  check('admin restaura ginasta', adminRestore.status === 200 || adminRestore.status === 204, `status ${adminRestore.status}`)
} else {
  console.log('skip  arquivamento — não há ginastas para testar')
}

console.log(failures ? `\n${failures} verificação(ões) falharam.` : '\nTodas as verificações passaram.')
process.exit(failures ? 1 : 0)
