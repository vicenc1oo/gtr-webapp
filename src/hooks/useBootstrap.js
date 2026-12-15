import { useCallback, useEffect, useRef, useState } from 'react'
import { fetchBootstrapData } from '../lib/data'
import { isStale } from '../lib/freshness'
import { EMPTY_DATA } from '../context/data/state'

// Carregamento inicial, recarga manual e recarga silenciosa ao voltar à app.
// O contador de pedidos garante que uma autenticação antiga não sobrescreve
// os dados da sessão mais recente. Mudar de época (seasonId) recarrega o
// bootstrap com os dados dessa época.
export function useBootstrap({ userId, role, seasonId }) {
  const [data, setData] = useState(EMPTY_DATA)
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState('')
  const refreshIdRef = useRef(0)
  const lastLoadedAtRef = useRef(0)

  const refresh = useCallback(async ({ silent = false } = {}) => {
    if (!userId || !role) return
    const requestId = ++refreshIdRef.current
    if (!silent) {
      setLoading(true)
      setError('')
    }
    try {
      const result = await fetchBootstrapData(seasonId)
      if (requestId !== refreshIdRef.current) return
      lastLoadedAtRef.current = Date.now()
      setData(result)
    } catch (err) {
      if (requestId !== refreshIdRef.current) return
      // Recarga silenciosa: mantém os dados em memória e não atualiza
      // lastLoadedAt — o próximo regresso à app volta a tentar.
      if (silent) {
        console.warn('Recarga em segundo plano falhou:', err?.message)
        return
      }
      setError(err.message || 'Não foi possível carregar os dados.')
    } finally {
      if (requestId === refreshIdRef.current) setLoading(false)
    }
  }, [userId, role, seasonId])

  // A tab do browser móvel pode ficar viva durante dias: ao voltar a
  // primeiro plano, os dados em memória são recarregados em silêncio depois
  // de 5 minutos de inatividade, sem logout nem ecrã de carregamento.
  useEffect(() => {
    if (!userId || !role) return
    const onVisible = () => {
      if (document.visibilityState !== 'visible') return
      if (!isStale(lastLoadedAtRef.current)) return
      refresh({ silent: true })
    }
    const onPageShow = (event) => {
      if (!event.persisted) return
      refresh({ silent: true })
    }
    document.addEventListener('visibilitychange', onVisible)
    window.addEventListener('focus', onVisible)
    window.addEventListener('pageshow', onPageShow)
    return () => {
      document.removeEventListener('visibilitychange', onVisible)
      window.removeEventListener('focus', onVisible)
      window.removeEventListener('pageshow', onPageShow)
    }
  }, [userId, role, refresh])

  useEffect(() => {
    refresh()
  }, [refresh])

  return { data, setData, loading, error, refresh }
}
