import { useCallback, useEffect, useRef, useState } from 'react'
import { RefreshCw, X } from 'lucide-react'
import {
  BUNDLE_CHECK_INTERVAL_MS,
  BUNDLE_RECHECK_MS,
  bundleNameFromHtml,
  isStale,
  runningBundleName,
} from '../lib/freshness'

// Detecta deploys em tabs abertas há dias: compara o bundle JS em execução
// com o servido pelo site. Se diferirem, mostra um banner discreto — o
// utilizador decide quando recarregar; nada é recarregado por baixo dele.
export default function UpdateBanner() {
  const [updateAvailable, setUpdateAvailable] = useState(false)
  const [dismissed, setDismissed] = useState(false)
  const lastCheckAtRef = useRef(0)

  const check = useCallback(async () => {
    lastCheckAtRef.current = Date.now()
    try {
      const running = runningBundleName(
        Array.from(document.querySelectorAll('script[src]'), (script) => script.getAttribute('src')),
      )
      if (!running) return
      const response = await fetch(window.location.href, { cache: 'no-store' })
      if (!response.ok) return
      const served = bundleNameFromHtml(await response.text())
      if (served && served !== running) setUpdateAvailable(true)
    } catch {
      // Sem rede ou resposta inválida: o banner não é crítico, ignora.
    }
  }, [])

  useEffect(() => {
    check()
    const interval = setInterval(() => {
      if (document.visibilityState === 'visible') check()
    }, BUNDLE_CHECK_INTERVAL_MS)
    const onVisible = () => {
      if (document.visibilityState !== 'visible') return
      if (!isStale(lastCheckAtRef.current, Date.now(), BUNDLE_RECHECK_MS)) return
      check()
    }
    document.addEventListener('visibilitychange', onVisible)
    window.addEventListener('focus', onVisible)
    return () => {
      clearInterval(interval)
      document.removeEventListener('visibilitychange', onVisible)
      window.removeEventListener('focus', onVisible)
    }
  }, [check])

  if (!updateAvailable || dismissed) return null
  return (
    <div className="no-print fixed inset-x-3 bottom-3 z-50 mx-auto flex max-w-md items-center justify-between gap-3 rounded-xl border border-[#dce5e0] bg-white p-3 shadow-lg dark:border-[#2f4037] dark:bg-[#101713]">
      <p className="text-xs font-semibold text-[#50616c] dark:text-[#9cb0a4]">
        Nova versão disponível.
      </p>
      <div className="flex shrink-0 items-center gap-1">
        <button
          type="button"
          onClick={() => setDismissed(true)}
          className="rounded-lg p-1.5 text-[#667085] hover:bg-slate-100 dark:hover:bg-slate-800"
          title="Ignorar por agora"
        >
          <X size={14} />
        </button>
        <button
          type="button"
          onClick={() => window.location.reload()}
          className="btn-primary text-xs"
        >
          <RefreshCw size={13} /> Recarregar
        </button>
      </div>
    </div>
  )
}
