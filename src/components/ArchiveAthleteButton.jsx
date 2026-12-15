import { useState } from 'react'
import { Archive, X } from 'lucide-react'

// Botão vermelho para arquivar um ginasta, com confirmação em popup.
// Usado dentro do diálogo de edição (Mapa Geral e ficha individual).
export default function ArchiveAthleteButton({ athlete, onConfirm }) {
  const [open, setOpen] = useState(false)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')

  if (!athlete?.id || !onConfirm) return null

  const confirm = async () => {
    setBusy(true)
    setError('')
    try {
      await onConfirm(athlete.id)
      setOpen(false)
    } catch (err) {
      setError(err?.message || 'Não foi possível arquivar o ginasta.')
    } finally {
      setBusy(false)
    }
  }

  return (
    <>
      <button
        type="button"
        onClick={() => { setError(''); setOpen(true) }}
        className="inline-flex items-center gap-1.5 rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-xs font-bold text-red-700 transition hover:bg-red-100 dark:border-red-900/60 dark:bg-red-950/40 dark:text-red-300 dark:hover:bg-red-900/40"
      >
        <Archive size={14} /> Arquivar ginasta
      </button>

      {open && (
        <div className="no-print fixed inset-0 z-[60] flex items-center justify-center bg-black/70 p-4 backdrop-blur-sm">
          <div className="card w-full max-w-md p-5 shadow-xl">
            <div className="mb-3 flex items-start justify-between gap-3">
              <h3 className="text-base font-extrabold text-red-700 dark:text-red-300">
                Arquivar {athlete.name}?
              </h3>
              <button
                type="button"
                onClick={() => setOpen(false)}
                className="rounded-lg p-1 text-[#667085] hover:bg-slate-100 dark:hover:bg-slate-800"
                aria-label="Fechar"
              >
                <X size={18} />
              </button>
            </div>
            <p className="mb-4 text-xs leading-relaxed text-[#50616c] dark:text-[#9cb0a4]">
              O ginasta desaparece do Mapa Geral e da ficha. O perfil, as séries e a
              fotografia são <strong>mantidos</strong> e podem ser restaurados pelo
              administrador na secção «Arquivados» do Mapa Geral.
            </p>
            {error && (
              <p className="mb-3 rounded-lg bg-red-50 px-2 py-1.5 text-[11px] font-semibold text-red-700 dark:bg-red-950/50 dark:text-red-300">
                {error}
              </p>
            )}
            <div className="flex justify-end gap-2">
              <button type="button" onClick={() => setOpen(false)} className="btn-secondary">
                Cancelar
              </button>
              <button
                type="button"
                onClick={confirm}
                disabled={busy}
                className="inline-flex items-center gap-1.5 rounded-lg bg-red-600 px-3 py-2 text-xs font-bold text-white transition hover:bg-red-700 disabled:opacity-60"
              >
                <Archive size={14} /> {busy ? 'A arquivar…' : 'Arquivar'}
              </button>
            </div>
          </div>
        </div>
      )}
    </>
  )
}
