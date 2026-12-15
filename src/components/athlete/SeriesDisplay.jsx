// Apresentação das séries na ficha individual. Componentes sem estado,
// partilhados entre as secções TR e DMT.

import { Pencil } from 'lucide-react'
import { formatDifficulty } from '../../lib/difficulty'
import {
  DMT_ELEMENT_KEYS,
  DMT_ELEMENT_LABELS,
  formatDmtDifficulty,
} from '../../lib/dmtDifficulty'
import { trSeriesDifficultyBonus } from '../../lib/trDifficulty'
import { normalizeTrScore, resolveTrFinalScore } from '../../lib/trScores'
import { Badge } from '../ui'

export function Section({ title, subtitle, children, actions, id }) {
  return (
    <section id={id} className="card print-card mb-5 overflow-hidden scroll-mt-16">
      <div className="flex flex-wrap items-center justify-between gap-2 bg-[#263238] px-4 py-3 text-white">
        <div>
          <h2 className="text-sm font-extrabold tracking-tight sm:text-base">{title}</h2>
          {subtitle && <p className="mt-0.5 text-[11px] text-slate-300">{subtitle}</p>}
        </div>
        <div className="no-print flex flex-wrap items-center gap-2">{actions}</div>
      </div>
      <div className="p-4 sm:p-5">{children}</div>
    </section>
  )
}

export function EditButton({ onClick, children = 'Editar' }) {
  return (
    <button
      type="button"
      onClick={onClick}
      className="inline-flex items-center gap-1.5 rounded-lg bg-white/15 px-2.5 py-1.5 text-xs font-bold text-white transition hover:bg-white/25"
    >
      <Pencil size={12} /> {children}
    </button>
  )
}

function ElementTable({ data, note }) {
  return (
    <div>
      <div className="overflow-x-auto">
        <table className="w-full border-collapse text-left text-xs">
          <thead className="bg-[#f4f7f5] text-[#50616c] dark:bg-[#101713] dark:text-[#9cb0a4]">
            <tr>
              {['#', 'Elemento', 'Código', 'DD'].map((heading) => (
                <th key={heading} className="whitespace-nowrap px-2.5 py-2 font-extrabold">{heading}</th>
              ))}
            </tr>
          </thead>
          <tbody className="divide-y divide-[#eef2ef] dark:divide-[#26352d]">
            {(data || []).map((element, index) => (
              <tr key={index}>
                <td className="px-2.5 py-1.5 text-[#667085]">{index + 1}</td>
                <td className="px-2.5 py-1.5 font-semibold">{element.name || ''}</td>
                <td className="px-2.5 py-1.5 font-mono font-bold text-[#0b6b3a] dark:text-[#4ade80]">{element.code || ''}</td>
                <td className="px-2.5 py-1.5">
                  {formatDifficulty(element.dd)}
                  {element.isRepeated && !element.repeatConfirmed && (
                    <span className="ml-1 text-[10px] font-bold text-amber-700 dark:text-amber-300">(rep.)</span>
                  )}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      {note && <p className="mt-2 text-[11px] leading-relaxed text-[#667085] dark:text-[#9cb0a4]">{note}</p>}
    </div>
  )
}

export function DmtCard({ title, data, tone = 'green' }) {
  const jumps = DMT_ELEMENT_KEYS.map((key, index) => {
    const element = data?.elements?.[index]
    return {
      key,
      label: DMT_ELEMENT_LABELS[key],
      name: element?.name || data?.[key] || '',
      code: element?.code || '',
      dd: formatDmtDifficulty(data?.jumpDifficulties?.[key] ?? element?.dd),
    }
  })
  const summary = [
    ['DD', formatDifficulty(data?.dd)],
    ['Exec.', data?.exec],
    ['Total', data?.total],
  ]
  const cleared = data?.isCleared === true
  const hasData = !cleared && [data?.label, ...jumps.map((jump) => jump.name), ...summary.map(([, value]) => value)]
    .some((value) => String(value ?? '').trim().length > 0)

  return (
    <div className="rounded-xl border border-[#dce5e0] p-3 dark:border-[#2f4037]">
      <div className="mb-2 flex items-center justify-between gap-2">
        <h4 className="text-xs font-extrabold text-[#0b6b3a] dark:text-[#4ade80]">{title}</h4>
        {cleared ? (
          <Badge tone="muted">Sem série</Badge>
        ) : (
          hasData && <Badge tone={data?.isCustom ? 'amber' : tone}>{data?.isCustom ? 'Personalizada' : 'Automática'}</Badge>
        )}
      </div>
      <p className="mb-2 text-[11px] font-semibold text-[#50616c] dark:text-[#9cb0a4]">
        {cleared ? '—' : data?.label || ''}
      </p>
      {!cleared && data?.meta && (
        <p className="mb-2 text-[10px] leading-relaxed text-[#667085] dark:text-[#9cb0a4]">{data.meta}</p>
      )}
      {!cleared && (
        <div className="mb-2 space-y-1">
          {jumps.map((jump) => (
            <div
              key={jump.key}
              className="flex items-baseline justify-between gap-2 rounded-lg bg-[#f4f7f5] px-2 py-1.5 dark:bg-[#121a15]"
            >
              <span className="min-w-0 truncate text-xs font-bold">
                <span className="mr-1.5 text-[10px] font-semibold uppercase text-[#667085]">{jump.label}</span>
                {jump.code && (
                  <span className="mr-1 font-mono text-[11px] font-extrabold text-[#0b6b3a] dark:text-[#4ade80]">
                    {jump.code} ·
                  </span>
                )}
                {jump.name || '—'}
              </span>
              {jump.dd && (
                <span className="shrink-0 text-[10px] font-extrabold text-[#0b6b3a] dark:text-[#4ade80]">
                  {jump.dd} pts
                </span>
              )}
            </div>
          ))}
        </div>
      )}
      <dl className="grid grid-cols-3 gap-2">
        {summary.map(([label, value]) => (
          <div key={label} className="rounded-lg bg-[#f4f7f5] p-2 dark:bg-[#121a15]">
            <dt className="text-[10px] font-semibold uppercase tracking-wide text-[#667085]">{label}</dt>
            <dd className="mt-0.5 text-xs font-bold">{value || '—'}</dd>
          </div>
        ))}
      </dl>
    </div>
  )
}

export function TrSeriesCard({ title, series, sex = '' }) {
  const cleared = series?.isCleared === true
  const seriesBonus = trSeriesDifficultyBonus(series?.elements, sex)
  const score = normalizeTrScore(series?.score)
  const finalScore = resolveTrFinalScore({
    score,
    dd: series?.dd,
    execTarget: series?.execTarget,
  })
  const hasData = !cleared && (
    String(series?.label ?? '').trim().length > 0 ||
    Object.values(score).some((value) => String(value ?? '').trim().length > 0) ||
    (Array.isArray(series?.elements) && series.elements.some((element) =>
      [element?.name, element?.code, element?.dd].some((value) => String(value ?? '').trim()),
    ))
  )

  return (
    <details open={hasData} className="rounded-xl border border-[#dce5e0] p-3 dark:border-[#2f4037]">
      <summary className="cursor-pointer list-none">
        <div className="flex flex-wrap items-center gap-2">
          <h3 className="text-sm font-extrabold text-[#0b6b3a] dark:text-[#4ade80]">{title}</h3>
          {cleared ? (
            <Badge tone="muted">Sem série</Badge>
          ) : (
            hasData && (
              <Badge tone={series?.isCustom ? 'amber' : 'green'}>
                {series?.isCustom ? 'Personalizada' : 'Automática'}
              </Badge>
            )
          )}
        </div>
      </summary>
      <div className="mt-3">
        {!cleared && (
          <div className="mb-2 flex flex-wrap gap-3 text-[11px] font-semibold text-[#50616c] dark:text-[#9cb0a4]">
            <span>
              DD (calculada): <strong>{formatDifficulty(series?.dd) || '—'}</strong>
              {seriesBonus > 0 && (
                <em className="ml-1 font-bold not-italic text-[#0b6b3a] dark:text-[#4ade80]">
                  (inclui +{formatDifficulty(seriesBonus)} de bónus de série)
                </em>
              )}
            </span>
            <span>Execução alvo: <strong>{series?.execTarget || '—'}</strong></span>
            <span>TOF: <strong>{score.tof || '—'}</strong></span>
            <span>TOF (crono): <strong>{score.tofCrono || '—'}</strong></span>
            <span>HD: <strong>{score.hd || '—'}</strong></span>
            <span>
              Nota final: <strong>{finalScore.value || '—'}</strong>
              {finalScore.isManual && (
                <em className="ml-1 font-bold not-italic text-amber-800 dark:text-amber-300">(manual)</em>
              )}
            </span>
          </div>
        )}
        <ElementTable
          data={series?.elements}
          note={cleared ? 'Série limpa. Utiliza “Personalizar séries” para voltar a atribuir uma série.' : series?.note}
        />
      </div>
    </details>
  )
}
