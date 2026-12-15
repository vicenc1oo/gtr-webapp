export const ROLE_OPTIONS = [
  { value: 'ginasta', label: 'Ginasta (só o seu perfil)' },
  { value: 'treinador', label: 'Treinador (edição de ginastas e séries)' },
  { value: 'admin', label: 'Admin (edição + administração)' },
]

// O papel já se chamou "viewer" na base de dados; normalizar mantém contas
// antigas utilizáveis enquanto a migration 017 não é executada.
export const normalizeRole = (role) => (role === 'viewer' ? 'ginasta' : role || null)

export const roleLabel = (role) => {
  const normalized = normalizeRole(role)
  if (normalized === 'admin') return 'Admin'
  if (normalized === 'treinador') return 'Treinador'
  return 'Ginasta'
}

// Página inicial de cada papel: o ginasta entra directamente no seu perfil.
export function homePathFor({ role, athleteId } = {}) {
  return normalizeRole(role) === 'ginasta' && athleteId
    ? `/ginasta/${athleteId}`
    : '/'
}

export function formatLastSignIn(value) {
  if (!value) return 'Nunca'
  const date = new Date(value)
  if (Number.isNaN(date.getTime())) return '—'
  return new Intl.DateTimeFormat('pt-PT', {
    dateStyle: 'short',
    timeStyle: 'short',
  }).format(date)
}

export function isReauthenticationNeeded(error) {
  const code = error?.code || error?.message || ''
  return String(code).includes('reauthentication') || String(code).includes('nonce')
}

export function validatePasswordChange({ currentPassword, newPassword, confirmPassword }) {
  if (!currentPassword) return 'Introduz a palavra-passe atual.'
  if (newPassword.length < 8) return 'A nova palavra-passe deve ter pelo menos 8 caracteres.'
  if (newPassword !== confirmPassword) return 'As palavras-passe não coincidem.'
  return ''
}
