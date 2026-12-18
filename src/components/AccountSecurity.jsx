import { useState } from 'react'
import { LogOut, RefreshCw, ShieldCheck } from 'lucide-react'
import { useAuth } from '../context/useAuth'
import { isReauthenticationNeeded, roleLabel, validatePasswordChange } from '../lib/account'
import { Badge, Field } from './ui'
import { inputClass } from './inputStyles'

const emptyForm = { currentPassword: '', newPassword: '', confirmPassword: '' }

export default function AccountSecurity() {
  const { user, role, refreshRole, changePassword, markPasswordSet, signOutOthers, signOut } = useAuth()
  const [form, setForm] = useState(emptyForm)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const [notice, setNotice] = useState('')

  const set = (key) => (event) => setForm((current) => ({ ...current, [key]: event.target.value }))

  const onSubmit = async (event) => {
    event.preventDefault()
    setError('')
    setNotice('')
    const validation = validatePasswordChange(form)
    if (validation) {
      setError(validation)
      return
    }
    setBusy(true)
    try {
      await changePassword({
        currentPassword: form.currentPassword,
        newPassword: form.newPassword,
      })
      try {
        await markPasswordSet()
      } catch {
        // A migration 018 pode ainda não estar aplicada.
      }
      setForm(emptyForm)
      setNotice('Palavra-passe alterada.')
    } catch (err) {
      setError(
        isReauthenticationNeeded(err)
          ? 'A sessão é antiga. Entra novamente ou usa “Esqueci-me da palavra-passe” no login.'
          : err?.message || 'Não foi possível alterar a palavra-passe.',
      )
    } finally {
      setBusy(false)
    }
  }

  const onRefreshRole = async () => {
    setError('')
    setNotice('')
    try {
      await refreshRole()
      setNotice('Papel atualizado.')
    } catch (err) {
      setError(err?.message || 'Não foi possível atualizar o papel.')
    }
  }

  const onSignOutOthers = async () => {
    setError('')
    setNotice('')
    try {
      await signOutOthers()
      setNotice(
        'Outras sessões terminadas. Os outros dispositivos saem na próxima tentativa de renovação (até ~1 hora).',
      )
    } catch (err) {
      setError(err?.message || 'Não foi possível terminar as outras sessões.')
    }
  }

  return (
    <div className="space-y-5">
      <section className="card p-5">
        <h2 className="mb-4 text-base font-extrabold text-[#0b6b3a] dark:text-[#4ade80]">Dados da conta</h2>
        <dl className="grid gap-3 sm:grid-cols-2">
          <div className="rounded-xl bg-[#f4f7f5] p-3 dark:bg-[#121a15]">
            <dt className="text-[10px] font-bold uppercase tracking-wide text-[#667085]">Email</dt>
            <dd className="mt-1 break-all text-sm font-semibold">{user?.email || '—'}</dd>
          </div>
          <div className="rounded-xl bg-[#f4f7f5] p-3 dark:bg-[#121a15]">
            <dt className="text-[10px] font-bold uppercase tracking-wide text-[#667085]">Papel</dt>
            <dd className="mt-1"><Badge tone={role === 'admin' ? 'green' : role === 'treinador' ? 'amber' : 'muted'}>{roleLabel(role)}</Badge></dd>
          </div>
        </dl>
        <p className="mt-3 text-[11px] leading-relaxed text-[#667085] dark:text-[#9cb0a4]">
          Alterar o email da conta está desativado enquanto o Supabase usar o email integrado.
        </p>
      </section>

      <section className="card p-5">
        <div className="mb-4 flex items-center gap-2">
          <ShieldCheck size={17} className="text-[#0b6b3a] dark:text-[#4ade80]" />
          <h2 className="text-base font-extrabold text-[#0b6b3a] dark:text-[#4ade80]">Alterar palavra-passe</h2>
        </div>

        <form onSubmit={onSubmit} className="grid gap-3 sm:grid-cols-2">
          <Field label="Palavra-passe atual" className="sm:col-span-2">
            <input
              type="password"
              autoComplete="current-password"
              required
              value={form.currentPassword}
              onChange={set('currentPassword')}
              className={inputClass}
            />
          </Field>
          <Field label="Nova palavra-passe">
            <input
              type="password"
              autoComplete="new-password"
              required
              minLength={8}
              value={form.newPassword}
              onChange={set('newPassword')}
              className={inputClass}
            />
          </Field>
          <Field label="Confirmar nova palavra-passe">
            <input
              type="password"
              autoComplete="new-password"
              required
              minLength={8}
              value={form.confirmPassword}
              onChange={set('confirmPassword')}
              className={inputClass}
            />
          </Field>

          {(error || notice) && (
            <p
              className={`rounded-xl px-3 py-2 text-xs font-semibold sm:col-span-2 ${
                error
                  ? 'bg-red-50 text-red-700 dark:bg-red-950/50 dark:text-red-300'
                  : 'bg-[#e6f4ec] text-[#0b6b3a] dark:bg-[#193023] dark:text-[#4ade80]'
              }`}
            >
              {error || notice}
            </p>
          )}

          <div className="sm:col-span-2">
            <button type="submit" disabled={busy} className="btn-primary">
              {busy ? 'A guardar…' : 'Guardar palavra-passe'}
            </button>
          </div>
        </form>
      </section>

      <section className="card p-5">
        <h2 className="mb-4 text-base font-extrabold text-[#0b6b3a] dark:text-[#4ade80]">Sessões e papel</h2>
        <div className="flex flex-wrap gap-2">
          <button type="button" onClick={onRefreshRole} className="btn-secondary">
            <RefreshCw size={14} /> Atualizar papel
          </button>
          <button type="button" onClick={onSignOutOthers} className="btn-secondary">
            <ShieldCheck size={14} /> Terminar outras sessões
          </button>
          <button type="button" onClick={signOut} className="btn-secondary">
            <LogOut size={14} /> Terminar sessão
          </button>
        </div>
        <p className="mt-3 text-[11px] leading-relaxed text-[#667085] dark:text-[#9cb0a4]">
          «Terminar outras sessões» revoga os acessos dos outros dispositivos — eles
          saem na próxima tentativa de renovação de sessão (até ~1 hora). A tua
          sessão atual fica intacta.
        </p>
      </section>
    </div>
  )
}
