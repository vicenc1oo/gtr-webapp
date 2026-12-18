import { useEffect, useState } from 'react'
import { LockKeyhole } from 'lucide-react'
import simbolo from '../simbolo.webp'
import { useAuth } from '../context/useAuth'
import { getMissingConfig, isSupabaseConfigured } from '../lib/supabase'
import { authLinkErrorMessage, readAuthLinkError } from '../lib/authLinks'
import { seasonLabelFor } from '../lib/seasons'
import { Field } from '../components/ui'
import { inputClass } from '../components/inputStyles'

export default function LoginPage() {
  const { signIn, requestPasswordReset, error, clearError } = useAuth()
  const [mode, setMode] = useState(() =>
    typeof window !== 'undefined' &&
    new URLSearchParams(window.location.search).get('reset') === '1'
      ? 'reset'
      : 'signin',
  )
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [busy, setBusy] = useState(false)
  const [localError, setLocalError] = useState('')
  const [linkError, setLinkError] = useState('')
  const [notice, setNotice] = useState('')

  // Convites/recuperações inválidos chegam com `#error=...` (fluxo antigo do
  // Supabase). Mostrar a razão e sugerir logo a recuperação de palavra-passe.
  useEffect(() => {
    if (typeof window === 'undefined') return
    const parsed = readAuthLinkError({
      hash: window.location.hash,
      search: window.location.search,
    })
    if (!parsed) return

    setLinkError(authLinkErrorMessage(parsed))
    setMode('reset')
    window.history.replaceState(null, '', window.location.pathname)
  }, [])

  const switchMode = (nextMode) => {
    setMode(nextMode)
    setLocalError('')
    setLinkError('')
    setNotice('')
    clearError()
  }

  const onSubmit = async (event) => {
    event.preventDefault()
    setBusy(true)
    setLocalError('')
    setLinkError('')
    setNotice('')
    clearError()
    try {
      if (mode === 'signin') {
        await signIn(email.trim(), password)
      } else {
        await requestPasswordReset(email.trim())
        setNotice('Se a conta existir, foi enviado um email com as instruções.')
      }
    } catch (err) {
      setLocalError(
        err?.message === 'Invalid login credentials'
          ? 'Email ou palavra-passe incorretos.'
          : err?.message || 'Não foi possível concluir o pedido.',
      )
    } finally {
      setBusy(false)
    }
  }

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
            EQUIPA GTR {seasonLabelFor()}
          </h1>
          <p className="mt-1 text-xs text-[#667085] dark:text-[#9cb0a4]">
            Sporting Clube de Portugal · Área reservada
          </p>
        </div>

        {!isSupabaseConfigured && (
          <div className="mb-4 rounded-xl border border-amber-300 bg-amber-50 p-3 text-xs font-semibold text-amber-800 dark:border-amber-800 dark:bg-amber-950/50 dark:text-amber-200">
            Configura o Supabase: cria <code className="font-mono">.env.local</code> a partir de{' '}
            <code className="font-mono">.env.example</code> e preenche{' '}
            {getMissingConfig().join(' e ')}. Depois reinicia o servidor.
          </div>
        )}

        <form onSubmit={onSubmit} className="card space-y-4 p-6">
          <div className="flex items-center gap-2 text-sm font-bold text-[#1d2433] dark:text-white">
            <LockKeyhole size={16} className="text-[#0b6b3a] dark:text-[#4ade80]" />
            {mode === 'signin' ? 'Iniciar sessão' : 'Recuperar palavra-passe'}
          </div>

          <Field label="Email">
            <input
              type="email"
              autoComplete="username"
              required
              value={email}
              onChange={(event) => setEmail(event.target.value)}
              className={inputClass}
              placeholder="nome@exemplo.pt"
            />
          </Field>

          {mode === 'signin' && (
            <Field label="Palavra-passe">
              <input
                type="password"
                autoComplete="current-password"
                required
                value={password}
                onChange={(event) => setPassword(event.target.value)}
                className={inputClass}
                placeholder="••••••••"
              />
            </Field>
          )}

          {(linkError || localError || error) && (
            <p className="rounded-xl bg-red-50 px-3 py-2 text-xs font-semibold text-red-700 dark:bg-red-950/50 dark:text-red-300">
              {linkError || localError || error}
            </p>
          )}

          {notice && (
            <p className="rounded-xl bg-[#e6f4ec] px-3 py-2 text-xs font-semibold text-[#0b6b3a] dark:bg-[#193023] dark:text-[#4ade80]">
              {notice}
            </p>
          )}

          <button type="submit" disabled={busy} className="btn-primary w-full">
            {busy
              ? mode === 'signin'
                ? 'A entrar…'
                : 'A enviar…'
              : mode === 'signin'
                ? 'Entrar'
                : 'Enviar link'}
          </button>

          <button
            type="button"
            onClick={() => switchMode(mode === 'signin' ? 'reset' : 'signin')}
            className="w-full text-center text-[11px] font-bold text-[#0b6b3a] underline dark:text-[#4ade80]"
          >
            {mode === 'signin' ? 'Esqueci-me da palavra-passe' : 'Voltar a iniciar sessão'}
          </button>

          <p className="text-center text-[11px] leading-relaxed text-[#667085] dark:text-[#9cb0a4]">
            Área reservada a treinadores e ginastas do clube. Sem registo público.
          </p>
        </form>
      </div>
    </div>
  )
}
