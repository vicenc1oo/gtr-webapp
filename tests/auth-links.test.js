import { describe, expect, it } from 'vitest'
import { authLinkErrorMessage, readAuthLinkError } from '../src/lib/authLinks'

const expiredHash =
  '#error=access_denied&error_code=otp_expired&error_description=Email+link+is+invalid+or+has+expired&sb='

describe('erros dos links de autenticação', () => {
  it('lê o erro devolvido no fragmento do URL', () => {
    expect(readAuthLinkError({ hash: expiredHash })).toEqual({
      error: 'access_denied',
      code: 'otp_expired',
      description: 'Email link is invalid or has expired',
    })
  })

  it('lê o erro devolvido na query', () => {
    expect(
      readAuthLinkError({
        search: '?error=access_denied&error_code=otp_expired&error_description=Email+link+expired',
      }),
    ).toMatchObject({ error: 'access_denied', code: 'otp_expired' })
  })

  it('devolve null quando não há erro', () => {
    expect(readAuthLinkError({ hash: '#access_token=abc&type=invite' })).toBeNull()
    expect(readAuthLinkError({})).toBeNull()
  })

  it('traduz o erro de token expirado', () => {
    const message = authLinkErrorMessage(readAuthLinkError({ hash: expiredHash }))
    expect(message).toContain('expirou')
    expect(message).toContain('novo link')
  })

  it('traduz erros genéricos de acesso', () => {
    expect(authLinkErrorMessage({ code: 'access_denied' })).toContain('já não é válido')
    expect(authLinkErrorMessage({ description: 'Algo falhou' })).toBe('Algo falhou')
    expect(authLinkErrorMessage(null)).toBe('')
  })
})
