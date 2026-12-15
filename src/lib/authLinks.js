// Erros devolvidos pelo Supabase nos links de email (convite, recuperação,
// confirmação). Chegam no fragmento (`#error=...`) quando o link passa pelo
// endpoint de verificação, ou na query quando o template usa `token_hash`.

export function readAuthLinkError({ hash = '', search = '' } = {}) {
  const fromHash = new URLSearchParams(String(hash).replace(/^#/, ''))
  const fromQuery = new URLSearchParams(String(search).replace(/^\?/, ''))

  const pick = (key) => fromHash.get(key) || fromQuery.get(key) || ''
  const error = pick('error')
  const code = pick('error_code')
  const description = pick('error_description')

  if (!error && !code && !description) return null
  return { error, code, description }
}

export function authLinkErrorMessage(linkError) {
  if (!linkError) return ''
  const code = String(linkError.code || '')
  const description = String(linkError.description || '')

  if (code === 'otp_expired' || /expired/i.test(description)) {
    return 'O link do email expirou ou já foi usado. Pede um novo link para continuares.'
  }

  if (code === 'access_denied' || /access denied|invalid/i.test(description)) {
    return 'Este link já não é válido. Pede um novo convite ou usa “Esqueci-me da palavra-passe”.'
  }

  return description || 'O link do email é inválido ou expirou.'
}
