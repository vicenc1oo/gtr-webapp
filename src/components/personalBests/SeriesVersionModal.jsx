import { useEffect } from 'react'
import { createPortal } from 'react-dom'
import { History, X } from 'lucide-react'
import { formatCompetitionNumber } from '../../lib/competitionPbs'
import { formatDifficulty } from '../../lib/difficulty'
import { formatPbUpdatedAt } from '../../lib/personalBests'
import { Badge } from '../ui'

const SLOT_LABELS = {
  trF1: 'TR · F1',
  trF2: 'TR · F2',
  trPlan2: 'TR · 2.º Plano',
  dmtF1: 'DMT · F1',
  dmtF2: 'DMT · F2',
}

function slotLabel(version) {
  const key = version?.slot_key || ''
  if (SLOT_LABELS[key]) return SLOT_LABELS[key]
  const extra = /^(?:tr|dmt)Extra(\d+)$/.exec(key)
  if (extra) return `${version.apparatus} · Série extra ${extra[1]}`
  return `${version?.apparatus || ''} · ${key || 'Série'}`
}

function ElementsTable({ apparatus, elements = [] }) {
  if (!elements.length) return null
  return (
    <div className="mt-3 overflow-x-auto rounded-xl border border-[#dce5e0] dark:border-[#2f4037]">
      <table className="w-full border-collapse text-left text-xs">
        <thead className="bg-[#f4f7f5] text-[#50616c] dark:bg-[#101713] dark:text-[#9cb0a4]">
          <tr>
            {['#', 'Elemento', 'Código', 'DD'].map((heading) => (
              <th key={heading} className="whitespace-nowrap px-2.5 py-2 font-extrabold">
                {heading}
              </th>
            ))}
          </tr>
        </thead>
        <tbody className="divide-y divide-[#eef2ef] dark:divide-[#26352d]">
          {elements.map((element, index) => (
            <tr key={index}>
              <td className="px-2.5 py-1.5 text-[#667085]">{index + 1}</td>
              <td className="px-2.5 py-1.5 font-semibold">{element.name || '—'}</td>
              <td className="px-2.5 py-1.5 font-mono font-bold text-[#0b6b3a] dark:text-[#4ade80]">
                {element.code || '—'}
              </td>
              <td className="px-2.5 py-1.5">
                {element.dd
                  ? apparatus === 'TR'
                    ? formatDifficulty(element.dd)
                    : formatCompetitionNumber(element.dd, 3)
                  : '—'}
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  )
}

export default function SeriesVersionModal({ title, subtitle, version, onClose }) {
  useEffect(() => {
    const onKeyDown = (event) => {
      if (event.key === 'Escape') onClose()
    }
    document.addEventListener('keydown', onKeyDown)
    return () => document.removeEventListener('keydown', onKeyDown)
  }, [onClose])

  if (typeof document === 'undefined' || !version) return null
  const content = version.content || {}
  const apparatus = version.apparatus || 'TR'
  const summary =
    apparatus === 'TR'
      ? [
          ['DD', content.dd ? formatDifficulty(content.dd) : '—'],
          ['Execução alvo', content.execTarget || '—'],
        ]
      : [
          ['DD', content.dd || '—'],
          ['Exec.', content.exec || '—'],
          ['Total', content.total || '—'],
        ]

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
            aria-label="Fechar série usada"
          >
            <X size={15} />
          </button>
        </div>

        <div className="max-h-[65vh] overflow-y-auto p-4">
          <div className="flex flex-wrap items-center gap-2">
            <Badge tone="green">{slotLabel(version)}</Badge>
            {version.created_at && (
              <span className="text-[11px] font-semibold text-[#667085] dark:text-[#9cb0a4]">
                Versão de {formatPbUpdatedAt(version.created_at)}
              </span>
            )}
          </div>
          <p className="mt-2 text-sm font-extrabold">{content.label || '—'}</p>
          {content.meta && (
            <p className="mt-1 text-xs leading-relaxed text-[#667085] dark:text-[#9cb0a4]">
              {content.meta}
            </p>
          )}
          <dl className="mt-3 grid grid-cols-2 gap-2">
            {summary.map(([label, value]) => (
              <div key={label} className="rounded-lg bg-[#f4f7f5] p-2 dark:bg-[#121a15]">
                <dt className="text-[10px] font-semibold uppercase tracking-wide text-[#667085]">
                  {label}
                </dt>
                <dd className="mt-0.5 text-xs font-bold">{value}</dd>
              </div>
            ))}
          </dl>
          <ElementsTable apparatus={apparatus} elements={content.elements || []} />
          {apparatus === 'TR' && content.note && (
            <p className="mt-3 text-[11px] leading-relaxed text-[#667085] dark:text-[#9cb0a4]">
              {content.note}
            </p>
          )}
        </div>
      </div>
    </div>,
    document.body,
  )
}
