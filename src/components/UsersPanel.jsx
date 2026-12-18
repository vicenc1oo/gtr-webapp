import { useCallback, useEffect, useState } from 'react'
import { RefreshCw } from 'lucide-react'
import { useAuth } from '../context/useAuth'
import { useData } from '../context/useData'
import { ROLE_OPTIONS, formatLastSignIn, normalizeRole } from '../lib/account'
import AuditList from './AuditList'
import { Field } from './ui'
import { inputClass } from './inputStyles'

export default function UsersPanel() {
  const [manualEmail, setManualEmail] = useState('')
  const [manualRole, setManualRole] = useState('ginasta')
  const [manualAthlete, setManualAthlete] = useState('')
  const [users, setUsers] = useState([])
  const [audit, setAudit] = useState([])
  const [roles, setRoles] = useState({})
  const [links, setLinks] = useState({})
  const [loading, setLoading] = useState(true)
  const [busyEmail, setBusyEmail] = useState('')
  const [error, setError] = useState('')
  const [notice, setNotice] = useState('')

  const { user, setUserRole, listUsersWithRoles, getRoleAudit } = useAuth()
  const { athletes } = useData()

  const reload = useCallback(async () => {
    setLoading(true)
    setError('')
    try {
      const [nextUsers, nextAudit] = await Promise.all([
        listUsersWithRoles(),
        getRoleAudit(20),
      ])
      setUsers(nextUsers)
      setAudit(nextAudit)
      setRoles(Object.fromEntries(nextUsers.map((item) => [item.email, normalizeRole(item.role)])))
      setLinks(Object.fromEntries(nextUsers.map((item) => [item.email, item.athlete_id || ''])))
    } catch (err) {
      setError(err?.message || 'Não foi possível carregar os utilizadores.')
    } finally {
      setLoading(false)
    }
  }, [listUsersWithRoles, getRoleAudit])

  useEffect(() => {
    reload()
  }, [reload])

  // Ginastas associados: lista ativa + o ginasta já ligado, mesmo que esteja
  // arquivado (para não perder o vínculo ao mudar o papel).
  const athleteOptions = (linkedId, linkedName) => {
    const options = athletes.map((athlete) => ({
      id: athlete.id,
      label: `${athlete.name} (${athlete.autoCategory || '—'})`,
    }))
    if (linkedId && !options.some((option) => option.id === linkedId)) {
      options.unshift({ id: linkedId, label: linkedName || 'Ginasta associado' })
    }
    return options
  }

  const save = async (email, roleName, athleteId) => {
    if (roleName === 'ginasta' && !athleteId) {
      setError('Escolhe o ginasta associado a esta conta.')
      return
    }

    setBusyEmail(email)
    setError('')
    setNotice('')
    try {
      await setUserRole(email, roleName, roleName === 'ginasta' ? athleteId : null)
      setNotice(`Papel de ${email} atualizado.`)
      setManualEmail('')
      setManualAthlete('')
      await reload()
    } catch (err) {
      setError(err?.message || 'Não foi possível alterar o papel.')
    } finally {
      setBusyEmail('')
    }
  }

  const saveManual = (event) => {
    event.preventDefault()
    if (!manualEmail.trim()) return
    save(manualEmail.trim(), manualRole, manualAthlete)
  }

  if (loading) {
    return <p className="py-8 text-center text-sm text-[#667085]">A carregar utilizadores…</p>
  }

  return (
    <div className="space-y-5">
      <section className="card p-5">
        <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
          <div>
            <h2 className="text-base font-extrabold text-[#0b6b3a] dark:text-[#4ade80]">Utilizadores</h2>
            <p className="mt-1 text-xs text-[#667085] dark:text-[#9cb0a4]">
              Cada conta de ginasta tem de estar associada a um ginasta. Alterações de papel exigem
              novo login por parte do utilizador.
            </p>
          </div>
          <button type="button" onClick={reload} className="btn-secondary">
            <RefreshCw size={14} /> Atualizar
          </button>
        </div>

        {(error || notice) && (
          <p
            className={`mb-4 rounded-xl px-3 py-2 text-xs font-semibold ${
              error
                ? 'bg-red-50 text-red-700 dark:bg-red-950/50 dark:text-red-300'
                : 'bg-[#e6f4ec] text-[#0b6b3a] dark:bg-[#193023] dark:text-[#4ade80]'
            }`}
          >
            {error || notice}
          </p>
        )}

        <div className="space-y-3">
          {users.map((item) => {
            const currentRole = normalizeRole(item.role)
            const nextRole = roles[item.email] ?? currentRole
            const nextAthlete = links[item.email] ?? ''
            const changed =
              nextRole !== currentRole ||
              (nextRole === 'ginasta'
                ? nextAthlete !== (item.athlete_id || '')
                : Boolean(item.athlete_id))
            const saving = busyEmail === item.email

            return (
              <div
                key={item.user_id}
                className="flex flex-col gap-2 rounded-xl border border-[#dce5e0] p-3 dark:border-[#2f4037] sm:flex-row sm:items-end"
              >
                <div className="min-w-0 flex-1">
                  <p className="break-all text-sm font-bold">{item.email}</p>
                  <p className="text-[11px] text-[#667085] dark:text-[#9cb0a4]">
                    Último login: {formatLastSignIn(item.last_sign_in_at)}
                    {item.email === user?.email ? ' · Esta conta' : ''}
                    {nextRole === 'ginasta' && item.athlete_name
                      ? ` · Ginasta: ${item.athlete_name}`
                      : ''}
                    {'password_set_at' in item && !item.password_set_at
                      ? ' · Convite pendente (sem palavra-passe)'
                      : ''}
                  </p>
                </div>
                <Field label="Papel" className="w-full sm:w-52">
                  <select
                    value={nextRole}
                    onChange={(event) =>
                      setRoles((current) => ({ ...current, [item.email]: event.target.value }))
                    }
                    className={inputClass}
                  >
                    {ROLE_OPTIONS.map((option) => (
                      <option key={option.value} value={option.value}>{option.label}</option>
                    ))}
                  </select>
                </Field>
                {nextRole === 'ginasta' && (
                  <Field label="Ginasta associado" className="w-full sm:w-60">
                    <select
                      value={nextAthlete}
                      onChange={(event) =>
                        setLinks((current) => ({ ...current, [item.email]: event.target.value }))
                      }
                      className={inputClass}
                    >
                      <option value="">— Escolher ginasta —</option>
                      {athleteOptions(item.athlete_id, item.athlete_name).map((option) => (
                        <option key={option.id} value={option.id}>{option.label}</option>
                      ))}
                    </select>
                  </Field>
                )}
                <button
                  type="button"
                  onClick={() => save(item.email, nextRole, nextAthlete)}
                  disabled={!changed || saving || (nextRole === 'ginasta' && !nextAthlete)}
                  className="btn-primary h-fit"
                >
                  {saving ? 'A guardar…' : 'Guardar'}
                </button>
              </div>
            )
          })}
        </div>
      </section>

      <section className="card p-5">
        <h2 className="mb-1 text-base font-extrabold text-[#0b6b3a] dark:text-[#4ade80]">Alterar por email</h2>
        <p className="mb-4 text-xs text-[#667085] dark:text-[#9cb0a4]">
          Fallback caso a listagem não mostre o utilizador pretendido.
        </p>
        <form
          onSubmit={saveManual}
          className={`grid gap-3 sm:items-end ${
            manualRole === 'ginasta'
              ? 'sm:grid-cols-[1fr,200px,240px,auto]'
              : 'sm:grid-cols-[1fr,200px,auto]'
          }`}
        >
          <Field label="Email do utilizador">
            <input
              type="email"
              required
              value={manualEmail}
              onChange={(event) => setManualEmail(event.target.value)}
              className={inputClass}
              placeholder="nome@exemplo.pt"
            />
          </Field>
          <Field label="Papel">
            <select value={manualRole} onChange={(event) => setManualRole(event.target.value)} className={inputClass}>
              {ROLE_OPTIONS.map((option) => (
                <option key={option.value} value={option.value}>{option.label}</option>
              ))}
            </select>
          </Field>
          {manualRole === 'ginasta' && (
            <Field label="Ginasta associado">
              <select
                value={manualAthlete}
                onChange={(event) => setManualAthlete(event.target.value)}
                className={inputClass}
              >
                <option value="">— Escolher ginasta —</option>
                {athleteOptions(null, '').map((option) => (
                  <option key={option.id} value={option.id}>{option.label}</option>
                ))}
              </select>
            </Field>
          )}
          <button
            type="submit"
            disabled={!!busyEmail || !manualEmail.trim() || (manualRole === 'ginasta' && !manualAthlete)}
            className="btn-primary h-fit"
          >
            Guardar
          </button>
        </form>
      </section>

      <section className="card p-5">
        <h2 className="mb-4 text-base font-extrabold text-[#0b6b3a] dark:text-[#4ade80]">Histórico de alterações</h2>
        <AuditList entries={audit} />
      </section>
    </div>
  )
}
