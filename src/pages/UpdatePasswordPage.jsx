import { useEffect, useRef, useState } from 'react'
import { useNavigate, useSearchParams } from 'react-router-dom'
import { LockKeyhole } from 'lucide-react'
import simbolo from '../simbolo.webp'
import { useAuth } from '../context/useAuth'
import { authLinkErrorMessage, readAuthLinkError } from '../lib/authLinks'
import { isSupabaseConfigured } from '../lib/supabase'
import { seasonLabelFor } from '../lib/seasons'
import { Field, Spinner } from '../components/ui'
import { inputClass } from '../components/inputStyles'

const VALID_TYPES = ['invite', 'recovery']

export default function UpdatePasswordPage() {
  const {
    session,
    loading,
    mustSetPassword,
    verifyOtpForPassword,
    exchangeCodeForSession,
    updatePassword,
    markPasswordSet,
    clearError,
  } = useAuth()
  const [params] = useSearchParams()
  const navigate = useNavigate()

  const tokenHash = params.get('token_hash') || ''
  const linkType = params.get('type') || ''
  const code = params.get('code') || ''
  const urlError = params.get('error_description') || params.get('error') || ''
  const [hashError] = useState(() =>
    typeof window === 'undefined'
      ? ''
      : authLinkErrorMessage(readAuthLinkError({ hash: window.location.hash })),
  )

  const otpVerified = useRef(false)
  const codeExchanged = useRef(false)
  const [phase, setPhase] = useState('checking')
  const [password, setPassword] = useState('')
  const [confirm, setConfirm] = useState('')
  const [busy, setBusy] = useState(false)
  const [message, setMessage] = useState('')
  // A palavra-passe já foi alterada e só falta marcar o primeiro acesso: em
  // novas tentativas não se volta a pedir nem a alterar a palavra-passe.
  const [passwordChanged, setPasswordChanged] = useState(false)

  useEffect(() => {
    clearError()

    if (urlError) {
      setMessage(urlError)
      setPhase('error')
      return
    }

    if (hashError) {
      setMessage(hashError)
      setPhase('error')
      window.history.replaceState(null, '', window.location.pathname + window.location.search)
      return
    }

    // IMPORTANTE: não validar o token automaticamente ao abrir a página.
    // Filtros de email (Outlook SafeLinks, etc.) pré-visitam links e gastariam
    // o token de uso único. A validação só acontece no clique em "Continuar".
    if (tokenHash || code) {
      if (otpVerified.current || codeExchanged.current) {
        setPhase('form')
        return
      }
      setPhase('confirm')
      return
    }

    if (loading) return

    if (session) {
      setPhase('form')
      return
    }

    setMessage('Link inválido ou expirado. Pede um novo link de acesso.')
    setPhase('error')
  }, [
    tokenHash,
    code,
    urlError,
    hashError,
    loading,
    session,
    clearError,
  ])

  const confirmLink = async () => {
    setMessage('')
    setBusy(true)
    try {
      if (tokenHash) {
        if (!VALID_TYPES.includes(linkType)) {
          throw new Error('Link inválido: tipo de convite/recuperação desconhecido.')
        }
        await verifyOtpForPassword({ token_hash: tokenHash, type: linkType })
        otpVerified.current = true
      } else if (code) {
        await exchangeCodeForSession(code)
        codeExchanged.current = true
      }
      setPhase('form')
    } catch (err) {
      setMessage(err?.message || 'O link expirou ou é inválido.')
      setPhase('error')
    } finally {
      setBusy(false)
    }
  }

  const onSubmit = async (event) => {
    event.preventDefault()
    setMessage('')
    if (!passwordChanged) {
      if (password.length < 8) {
        setMessage('A palavra-passe deve ter pelo menos 8 caracteres.')
        return
      }
      if (password !== confirm) {
        setMessage('As palavras-passe não coincidem.')
        return
      }
    }
    setBusy(true)
    let changed = passwordChanged
    try {
      if (!changed) {
        await updatePassword(password)
        changed = true
        setPasswordChanged(true)
      }
      await markPasswordSet()
      setPhase('success')
    } catch (err) {
      setMessage(
        changed
          ? 'A palavra-passe foi alterada, mas não foi possível concluir o primeiro acesso. Tenta novamente.'
          : err?.message || 'Não foi possível alterar a palavra-passe.',
      )
    } finally {
      setBusy(false)
    }
  }

  // A conta fica pronta a usar: mantém a sessão criada pelo link.
  const onDone = () => navigate('/', { replace: true })

  return (
    <div className="flex min-h-screen items-center justify-center bg-[#f4f7f5] px-4 dark:bg-[#0f1612]">
      <div className="w-full max-w-sm">
        <div className="mb-6 text-center">
          <img
            src={simbolo}
            alt="Sporting Clube de Portugal"
            className="mx-auto mb-3 h-14 w-14 rounded-2xl object-contain shadow-sm"
          />
          <h1 className="text-xl font-extrabold tracking-tight text-[#0b6b3a] dark:text-[#4ade80]">
            Definir palavra-passe
          </h1>
          <p className="mt-1 text-xs text-[#667085] dark:text-[#9cb0a4]">
            EQUIPA GTR {seasonLabelFor()} · Acesso reservado
          </p>
        </div>

        {!isSupabaseConfigured && (
          <div className="mb-4 rounded-xl border border-amber-300 bg-amber-50 p-3 text-xs font-semibold text-amber-800">
            Supabase não está configurado neste dispositivo.
          </div>
        )}

        {phase === 'checking' && <Spinner label="A validar o link…" />}

        {phase === 'confirm' && (
          <div className="card space-y-3 p-6 text-center">
            <p className="text-sm font-bold text-[#1d2433] dark:text-white">
              Confirmar o link
            </p>
            <p className="text-xs leading-relaxed text-[#667085] dark:text-[#9cb0a4]">
              Clica em continuar para validar o convite e escolher a palavra-passe. Este passo
              evita que filtros de email (por exemplo Outlook SafeLinks) gastem o link antes de o
              abrires.
            </p>
            <button type="button" onClick={confirmLink} disabled={busy} className="btn-primary w-full">
              {busy ? 'A validar…' : 'Continuar'}
            </button>
          </div>
        )}

        {phase === 'error' && (
          <div className="card space-y-3 p-6 text-center">
            <p className="text-sm font-semibold text-red-700 dark:text-red-300">{message}</p>
            <button type="button" onClick={() => navigate('/?reset=1', { replace: true })} className="btn-primary w-full">
              Pedir novo link
            </button>
            <button type="button" onClick={() => navigate('/', { replace: true })} className="btn-secondary w-full">
              Voltar ao início
            </button>
          </div>
        )}

        {phase === 'form' && (
          <form onSubmit={onSubmit} className="card space-y-4 p-6">
            <div className="flex items-center gap-2 text-sm font-bold text-[#1d2433] dark:text-white">
              <LockKeyhole size={16} className="text-[#0b6b3a] dark:text-[#4ade80]" />
              {passwordChanged ? 'Falta concluir o primeiro acesso' : 'Escolhe uma palavra-passe'}
            </div>

            {mustSetPassword && !passwordChanged && (
              <p className="rounded-xl bg-amber-50 px-3 py-2 text-xs font-semibold text-amber-800 dark:bg-amber-950/40 dark:text-amber-300">
                Esta conta ainda não tem palavra-passe. Define uma para poderes entrar.
              </p>
            )}

            {message && (
              <p className="rounded-xl bg-red-50 px-3 py-2 text-xs font-semibold text-red-700 dark:bg-red-950/50 dark:text-red-300">
                {message}
              </p>
            )}

            {!passwordChanged && (
              <>
                <Field label="Nova palavra-passe">
                  <input
                    type="password"
                    autoComplete="new-password"
                    required
                    minLength={8}
                    value={password}
                    onChange={(event) => setPassword(event.target.value)}
                    className={inputClass}
                    placeholder="Mínimo 8 caracteres"
                  />
                </Field>

                <Field label="Confirmar palavra-passe">
                  <input
                    type="password"
                    autoComplete="new-password"
                    required
                    minLength={8}
                    value={confirm}
                    onChange={(event) => setConfirm(event.target.value)}
                    className={inputClass}
                    placeholder="Repete a palavra-passe"
                  />
                </Field>
              </>
            )}

            <button type="submit" disabled={busy} className="btn-primary w-full">
              {busy ? 'A guardar…' : passwordChanged ? 'Concluir primeiro acesso' : 'Guardar palavra-passe'}
            </button>
          </form>
        )}

        {phase === 'success' && (
          <div className="card p-6 text-center">
            <div className="mb-2 text-2xl">✅</div>
            <p className="mb-4 text-sm font-semibold text-[#0b6b3a] dark:text-[#4ade80]">
              Palavra-passe definida. A conta está pronta a utilizar.
            </p>
            <button type="button" onClick={onDone} className="btn-primary w-full">
              Entrar na aplicação
            </button>
          </div>
        )}
      </div>
    </div>
  )
}
