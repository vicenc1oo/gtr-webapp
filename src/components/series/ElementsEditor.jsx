import { Fragment } from 'react'
import {
  formatDifficulty,
  pointsToTenths,
  tenthsToPoints,
} from '../../lib/difficulty'
import { repeatedJumpIndexes } from '../../lib/repeatedJumps'
import { applyTrDifficulties, resolveTrElement, resolveTrName, TR_DIRECTIONS, trJumpIdentity } from '../../lib/trDifficulty'
import { inputClass } from '../inputStyles'
import TenthsInput from '../TenthsInput'

const compactSelectClass =
  'w-full rounded-lg border border-[#dce5e0] bg-white px-1.5 py-1.5 text-[11px] font-semibold outline-none transition focus:border-[#0b6b3a] focus:ring-2 focus:ring-[#0b6b3a]/15 dark:border-[#2f4037] dark:bg-[#101713] dark:text-white'

// A dificuldade é introduzida em décimos; guardamos em pontos (13 -> 1.3).
// O input é controlado para acompanhar alterações externas (ex.: mudar o código).
export function DifficultyInput({ value, onChange, ...props }) {
  return (
    <TenthsInput
      value={pointsToTenths(value)}
      onChange={(next) => onChange(tenthsToPoints(next))}
      {...props}
    />
  )
}

export default function ElementsEditor({ value, onChange, catalog = [] }) {
  // A regra de repetição (DD 0) é avaliada ao vivo sobre a série inteira.
  const repeated = repeatedJumpIndexes(value, trJumpIdentity)

  const update = (index, key, next) => {
    const copy = value.map((element) => ({ ...element }))
    const element = { ...copy[index], [key]: next }

    if (key === 'repeatConfirmed') {
      // Confirmar: repõe a DD de origem (auto/catálogo ou a manual guardada).
      // Desconfirmar: volta a contar 0 como repetição.
      element.repeatConfirmed = next
      if (next) {
        const resolution = resolveTrElement(element, catalog)
        element.dd =
          resolution.status === 'calculated' || resolution.status === 'catalog'
            ? resolution.dd
            : element.ddBeforeRepeat || ''
      } else {
        element.dd = '0'
      }
    }

    if (key === 'code') {
      // Importar o nome: catálogo tem prioridade, depois a tabela padrão.
      const resolvedName = resolveTrName(element.code, catalog)
      if (resolvedName) element.name = resolvedName
    }

    copy[index] = element
    // Recalcula a série inteira: DDs individuais + regra de repetição.
    onChange(applyTrDifficulties(copy, catalog))
  }

  return (
    <div>
      <p className="mb-1.5 text-xs font-bold text-[#50616c] dark:text-[#9cb0a4]">
        Elementos (10) · DD em décimos (13 = 1,3 pontos)
      </p>
      <div className="grid grid-cols-[18px_minmax(0,1fr)_minmax(0,1fr)_72px_56px] gap-1.5">
        {value.map((element, index) => {
          const resolution = resolveTrElement(element, catalog)
          const isAuto =
            resolution.status === 'calculated' || resolution.status === 'catalog'
          const isRepeated = repeated.has(index) && !element.repeatConfirmed
          const needsDirection =
            resolution.status === 'calculated' && resolution.parsed?.somersaults >= 2
          const directionValue = needsDirection
            ? element.direction || resolution.direction || 'back'
            : ''
          const warning =
            resolution.status === 'ambiguous'
              ? 'Código ambíguo: escolhe um código único ou define a DD no catálogo.'
              : resolution.status === 'unknown' || resolution.status === 'missing-shape'
                ? 'Código não reconhecido: a DD fica manual. Podes acrescentá-lo ao catálogo.'
                : ''

          return (
            <Fragment key={index}>
              <div className="contents">
                <span className="self-center text-[11px] font-bold text-[#667085]">{index + 1}</span>
                <input
                  value={element.name}
                  onChange={(event) => update(index, 'name', event.target.value)}
                  className={inputClass}
                  placeholder="Elemento"
                />
                <input
                  value={element.code}
                  onChange={(event) => update(index, 'code', event.target.value)}
                  className={inputClass}
                  placeholder="Código"
                />
                <div className="self-center">
                  {needsDirection ? (
                    <div className="space-y-0.5">
                      <select
                        value={directionValue}
                        onChange={(event) => update(index, 'direction', event.target.value)}
                        className={compactSelectClass}
                        title="Direção do salto"
                      >
                        <option value="front">{TR_DIRECTIONS.front}</option>
                        <option value="back">{TR_DIRECTIONS.back}</option>
                      </select>
                      {resolution.assumedDirection && (
                        <span className="block text-center text-[9px] font-bold leading-tight text-amber-700 dark:text-amber-300">
                          {resolution.direction === 'back' ? 'Atrás' : 'Frente'}
                          <br />
                          (assumido)
                        </span>
                      )}
                    </div>
                  ) : (
                    <span className="block text-center text-[10px] font-semibold text-[#98a2b3]">—</span>
                  )}
                </div>
                <div className="self-center">
                  {isRepeated ? (
                    <div
                      title="Salto repetido na série: a DD conta 0"
                      className="rounded-xl border border-amber-300 bg-amber-50 px-1 py-1.5 text-center dark:border-amber-700 dark:bg-amber-950/40"
                    >
                      <span className="block text-sm font-extrabold leading-tight text-amber-700 dark:text-amber-300">
                        0
                      </span>
                      <span className="block text-[8px] font-bold uppercase leading-tight tracking-wide text-amber-700 dark:text-amber-300">
                        repetido
                      </span>
                    </div>
                  ) : isAuto ? (
                    <div className="rounded-xl border border-[#dce5e0] bg-[#f4f7f5] px-1 py-1.5 text-center dark:border-[#2f4037] dark:bg-[#121a15]">
                      <span className="block text-sm font-extrabold leading-tight text-[#0b6b3a] dark:text-[#4ade80]">
                        {formatDifficulty(resolution.dd)}
                      </span>
                      <span className="block text-[8px] font-bold uppercase leading-tight tracking-wide text-[#667085] dark:text-[#9cb0a4]">
                        {resolution.status === 'catalog' ? 'catálogo' : 'auto'}
                      </span>
                    </div>
                  ) : (
                    <DifficultyInput
                      value={element.dd}
                      onChange={(next) => update(index, 'dd', next)}
                      placeholder="DD"
                    />
                  )}
                </div>
              </div>
              {isRepeated && (
                <p className="col-span-5 -mt-0.5 mb-1 flex flex-wrap items-center gap-2 text-[10px] font-semibold text-amber-700 dark:text-amber-300">
                  <span>Salto repetido na série: a DD conta 0.</span>
                  <button
                    type="button"
                    onClick={() => update(index, 'repeatConfirmed', true)}
                    className="rounded-lg border border-amber-300 px-1.5 py-0.5 text-[10px] font-extrabold text-amber-900 transition hover:bg-amber-100 dark:border-amber-700 dark:text-amber-200 dark:hover:bg-amber-950/60"
                  >
                    Não é repetição
                  </button>
                </p>
              )}
              {!isRepeated && repeated.has(index) && element.repeatConfirmed && (
                <p className="col-span-5 -mt-0.5 mb-1 flex flex-wrap items-center gap-2 text-[10px] font-semibold text-[#50616c] dark:text-[#9cb0a4]">
                  <span>Confirmado como salto diferente — a DD conta na série.</span>
                  <button
                    type="button"
                    onClick={() => update(index, 'repeatConfirmed', false)}
                    className="rounded-lg border border-[#dce5e0] px-1.5 py-0.5 text-[10px] font-extrabold text-[#50616c] transition hover:bg-[#f4f7f5] dark:border-[#2f4037] dark:hover:bg-[#223028]"
                  >
                    Contar como repetição
                  </button>
                </p>
              )}
              {warning && (
                <p className="col-span-5 -mt-0.5 mb-1 text-[10px] font-semibold text-amber-700 dark:text-amber-300">
                  {warning}
                </p>
              )}
            </Fragment>
          )
        })}
      </div>
    </div>
  )
}
