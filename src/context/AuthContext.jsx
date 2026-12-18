import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { supabase } from '../lib/supabase'
import { homePathFor, normalizeRole } from '../lib/account'
import { AuthContext } from './authContext'

export function AuthProvider({ children }) {
  const [session, setSession] = useState(null)
  const [role, setRole] = useState(null)
  const [athleteId, setAthleteId] = useState(null)
  const [passwordSet, setPasswordSet] = useState(false)
  const [passwordFlagKnown, setPasswordFlagKnown] = useState(false)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')

  // Marca local: a palavra-passe foi definida nesta sessão. Evita que uma
  // leitura de `app_roles` iniciada antes do RPC reponha `password_set_at` a
  // null e faça a app pedir a palavra-passe outra vez.
  const passwordSetRef = useRef(false)

  const loadRole = useCallback(async (userId) => {
    if (!supabase || !userId) {
      setRole(null)
      setAthleteId(null)
      setPasswordSet(false)
      setPasswordFlagKnown(false)
      passwordSetRef.current = false
      return
    }

    // Consulta progressiva: se `password_set_at`/`athlete_id` ainda não
    // existirem (migrations 017/018 por correr), a app continua a funcionar.
    const attempts = [
      'role, athlete_id, password_set_at',
      'role, athlete_id',
      'role',
    ]
    let data = null
    let roleError = null

    for (const columns of attempts) {
      const result = await supabase
        .from('app_roles')
        .select(columns)
        .eq('user_id', userId)
        .maybeSingle()

      if (!result.error) {
        data = result.data
        roleError = null
        break
      }

      roleError = result.error
      if (!/does not exist|column/i.test(result.error.message || '')) break
    }

    if (roleError) {
      setError(`Não foi possível ler o papel do utilizador: ${roleError.message}`)
      setRole(null)
      setAthleteId(null)
      setPasswordSet(false)
      setPasswordFlagKnown(false)
      passwordSetRef.current = false
      return
    }

    setRole(normalizeRole(data?.role))
    setAthleteId(data?.athlete_id || null)
    setPasswordFlagKnown(Boolean(data && 'password_set_at' in data))
    setPasswordSet(Boolean(data?.password_set_at) || passwordSetRef.current)
  }, [])

  useEffect(() => {
    if (!supabase) {
      setLoading(false)
      return
    }

    let active = true

    const initialize = async () => {
      const { data, error: sessionError } = await supabase.auth.getSession()
      if (!active) return
      if (sessionError) setError(sessionError.message)
      setSession(data.session)
      await loadRole(data.session?.user?.id)
      if (active) setLoading(false)
    }

    initialize()

    const { data: subscription } = supabase.auth.onAuthStateChange(async (_event, nextSession) => {
      if (!active) return
      setSession(nextSession)
      setError('')
      await loadRole(nextSession?.user?.id)
      setLoading(false)
    })

    return () => {
      active = false
      subscription?.subscription?.unsubscribe()
    }
  }, [loadRole])

  const signIn = useCallback(async (email, password) => {
    if (!supabase) throw new Error('Supabase não está configurado.')
    const { error: signInError } = await supabase.auth.signInWithPassword({ email, password })
    if (signInError) throw signInError
  }, [])

  const signOut = useCallback(async () => {
    if (!supabase) return
    await supabase.auth.signOut()
    setSession(null)
    setRole(null)
    setAthleteId(null)
    setPasswordSet(false)
    setPasswordFlagKnown(false)
    passwordSetRef.current = false
  }, [])

  const requestPasswordReset = useCallback(async (email) => {
    if (!supabase) throw new Error('Supabase não está configurado.')
    const { error: resetError } = await supabase.auth.resetPasswordForEmail(email, {
      redirectTo: `${window.location.origin}/update-password`,
    })
    if (resetError) throw resetError
  }, [])

  const verifyOtpForPassword = useCallback(
    async ({ token_hash, type }) => {
      if (!supabase) throw new Error('Supabase não está configurado.')
      const { data, error: otpError } = await supabase.auth.verifyOtp({ token_hash, type })
      if (otpError) throw otpError
      setSession(data.session)
      await loadRole(data.session?.user?.id)
      setLoading(false)
      return data
    },
    [loadRole],
  )

  const exchangeCodeForSession = useCallback(
    async (code) => {
      if (!supabase) throw new Error('Supabase não está configurado.')
      const { data, error: codeError } = await supabase.auth.exchangeCodeForSession(code)
      if (codeError) throw codeError
      setSession(data.session)
      await loadRole(data.session?.user?.id)
      setLoading(false)
      return data
    },
    [loadRole],
  )

  const updatePassword = useCallback(async (password) => {
    if (!supabase) throw new Error('Supabase não está configurado.')
    const { error: updateError } = await supabase.auth.updateUser({ password })
    if (updateError) throw updateError
  }, [])

  const markPasswordSet = useCallback(async () => {
    if (!supabase) {
      passwordSetRef.current = true
      setPasswordSet(true)
      setPasswordFlagKnown(true)
      return
    }
    // O estado local só muda depois de o RPC confirmar. Se falhar, a conta
    // continua a ser tratada como sem palavra-passe e o erro sobe a quem chama.
    const { error: rpcError } = await supabase.rpc('mark_password_set')
    if (rpcError) throw rpcError
    // Marca local: uma leitura de `app_roles` iniciada antes do RPC não pode
    // repor `password_set_at` a null nesta sessão.
    passwordSetRef.current = true
    setPasswordSet(true)
    setPasswordFlagKnown(true)
    await loadRole(session?.user?.id)
  }, [loadRole, session?.user?.id])

  const setUserRole = useCallback(
    async (email, roleName, athleteIdValue = null) => {
      if (!supabase) throw new Error('Supabase não está configurado.')
      const { error: rpcError } = await supabase.rpc('set_user_role_by_email', {
        p_email: email,
        p_role: roleName,
        p_athlete_id: athleteIdValue,
      })
      if (rpcError) throw rpcError
      await loadRole(session?.user?.id)
    },
    [loadRole, session?.user?.id],
  )

  const changePassword = useCallback(async ({ currentPassword, newPassword }) => {
    if (!supabase) throw new Error('Supabase não está configurado.')
    const attributes = { password: newPassword }
    if (currentPassword) attributes.current_password = currentPassword
    const { error: updateError } = await supabase.auth.updateUser(attributes)
    if (updateError) throw updateError
  }, [])

  const signOutOthers = useCallback(async () => {
    if (!supabase) return
    const { error: signOutError } = await supabase.auth.signOut({ scope: 'others' })
    if (signOutError) throw signOutError
  }, [])

  const listUsersWithRoles = useCallback(async () => {
    if (!supabase) throw new Error('Supabase não está configurado.')
    const { data, error: rpcError } = await supabase.rpc('list_users_with_roles')
    if (rpcError) throw rpcError
    return data || []
  }, [])

  const getRoleAudit = useCallback(async (limit = 20) => {
    if (!supabase) throw new Error('Supabase não está configurado.')
    const { data, error: rpcError } = await supabase.rpc('get_role_audit', { p_limit: limit })
    if (rpcError) throw rpcError
    return data || []
  }, [])

  const refreshRole = useCallback(() => loadRole(session?.user?.id), [loadRole, session?.user?.id])

  const value = useMemo(
    () => ({
      session,
      user: session?.user || null,
      role,
      athleteId,
      homePath: homePathFor({ role, athleteId }),
      passwordSet,
      mustSetPassword: Boolean(role) && passwordFlagKnown && !passwordSet,
      isAdmin: role === 'admin',
      isTreinador: role === 'treinador',
      isGinasta: role === 'ginasta',
      canEdit: role === 'admin' || role === 'treinador',
      loading,
      error,
      signIn,
      signOut,
      requestPasswordReset,
      verifyOtpForPassword,
      exchangeCodeForSession,
      updatePassword,
      markPasswordSet,
      changePassword,
      signOutOthers,
      setUserRole,
      listUsersWithRoles,
      getRoleAudit,
      clearError: () => setError(''),
      refreshRole,
    }),
    [
      session,
      role,
      athleteId,
      passwordSet,
      passwordFlagKnown,
      loading,
      error,
      signIn,
      signOut,
      requestPasswordReset,
      verifyOtpForPassword,
      exchangeCodeForSession,
      updatePassword,
      markPasswordSet,
      changePassword,
      signOutOthers,
      setUserRole,
      listUsersWithRoles,
      getRoleAudit,
      refreshRole,
    ],
  )

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>
}
