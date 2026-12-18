import { useEffect } from 'react'
import { createPortal } from 'react-dom'
import { ArrowRight, History, X } from 'lucide-react'
import { formatPbDate, formatPbUpdatedAt, formatPbValue } from '../../lib/personalBests'
import { Badge } from '../ui'

const ACTION = {
  insert: { label: 'Registo', tone: 'green' },
  update: { label: 'Alteração', tone: 'amber' },
  delete: { label: 'Remoção', tone: 'red' },
}

function HistoryEntry({ row }) {
  const action = ACTION[row.action] || { label: row.action, tone: 'muted' }
  const hasPrevious = row.previous_value !== null && row.previous_value !== undefined
  const hasValue = row.value !== null && row.value !== undefined

  return (
    <li className="relative border-l-2 border-[#dce5e0] pb-4 pl-4 last:pb-0 dark:border-[#2f4037]">
      <span className="absolute -left-[5px] top-1 h-2 w-2 rounded-full bg-[#0b6b3a] dark:bg-[#4ade80]" />
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex flex-wrap items-center gap-2">
          <Badge tone={action.tone}>{action.label}</Badge>
          <span className="text-[11px] font-semibold text-[#667085] dark:text-[#9cb0a4]">
            {formatPbUpdatedAt(row.changed_at)}
          </span>
        </div>
        {row.achieved_on && (
          <span className="text-[11px] text-[#667085] dark:text-[#9cb0a4]">
            Marca: {formatPbDate(row.achieved_on)}
          </span>
        )}
      </div>

      <div className="mt-2 flex flex-wrap items-center gap-1.5 text-sm font-extrabold text-[#0b6b3a] dark:text-[#4ade80]">
        {row.action === 'update' ? (
          <>
            <span className="text-[#50616c] line-through decoration-1 dark:text-[#9cb0a4]">
              {hasPrevious ? formatPbValue(row.previous_value) : '—'}
            </span>
            <ArrowRight size={14} className="text-[#667085]" />
            <span>{hasValue ? formatPbValue(row.value) : '—'}</span>
          </>
        ) : row.action === 'delete' ? (
          <>
            <span className="text-[#50616c] line-through decoration-1 dark:text-[#9cb0a4]">
              {hasPrevious ? formatPbValue(row.previous_value) : '—'}
            </span>
            <ArrowRight size={14} className="text-[#667085]" />
            <span>—</span>
          </>
        ) : (
          <span>{hasValue ? formatPbValue(row.value) : '—'}</span>
        )}
      </div>
    </li>
  )
}

export default function PersonalBestHistoryModal({
  title,
  subtitle,
  history = [],
  loading = false,
  onClose,
}) {
  useEffect(() => {
    const onKeyDown = (event) => {
      if (event.key === 'Escape') onClose()
    }
    document.addEventListener('keydown', onKeyDown)
    return () => document.removeEventListener('keydown', onKeyDown)
  }, [onClose])

  if (typeof document === 'undefined') return null

  return createPortal(
    <div
      className="fixed inset-0 z-[60] flex items-center justify-center bg-black/50 p-3"
      onMouseDown={(event) => {
        if (event.target === event.currentTarget) onClose()
      }}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-label={title}
        className="max-h-[85vh] w-full max-w-lg overflow-hidden rounded-2xl border border-[#dce5e0] bg-white shadow-xl dark:border-[#2f4037] dark:bg-[#18221c]"
      >
        <div className="flex items-start justify-between gap-3 border-b border-[#eef2ef] p-4 dark:border-[#26352d]">
          <div>
            <h2 className="flex items-center gap-2 text-sm font-extrabold text-[#0b6b3a] dark:text-[#4ade80]">
              <History size={16} /> {title}
            </h2>
            {subtitle && (
              <p className="mt-0.5 text-xs text-[#667085] dark:text-[#9cb0a4]">{subtitle}</p>
            )}
          </div>
          <button
            type="button"
            onClick={onClose}
            className="rounded-lg border border-[#dce5e0] p-1.5 text-[#50616c] transition hover:bg-[#f4f7f5] dark:border-[#2f4037] dark:text-[#9cb0a4] dark:hover:bg-[#223028]"
            title="Fechar"
            aria-label="Fechar histórico"
          >
            <X size={15} />
          </button>
        </div>

        <div className="max-h-[65vh] overflow-y-auto p-4">
          {loading ? (
            <p className="text-sm text-[#667085] dark:text-[#9cb0a4]">
              A carregar histórico…
            </p>
          ) : history.length ? (
            <ol className="space-y-1">
              {history.map((row) => (
                <HistoryEntry key={row.id} row={row} />
              ))}
            </ol>
          ) : (
            <p className="text-sm italic text-[#667085] dark:text-[#9cb0a4]">
              Sem alterações registadas.
            </p>
          )}
        </div>
      </div>
    </div>,
    document.body,
  )
}
