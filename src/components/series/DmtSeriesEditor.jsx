import {
  applyDmtDifficulties,
  DMT_ELEMENT_KEYS,
  DMT_ELEMENT_LABELS,
  dmtJumpIdentity,
  resolveDmtElement,
  sumDmtSeriesDifficulty,
} from '../../lib/dmtDifficulty'
import { repeatedJumpIndexes } from '../../lib/repeatedJumps'
import { formatDifficulty } from '../../lib/difficulty'
import { inputClass } from '../inputStyles'
import { DifficultyInput } from './ElementsEditor'

const codeClass =
  'w-full rounded-lg border border-[#dce5e0] bg-white px-1.5 py-1.5 font-mono text-[11px] font-bold outline-none transition focus:border-[#0b6b3a] focus:ring-2 focus:ring-[#0b6b3a]/15 dark:border-[#2f4037] dark:bg-[#101713] dark:text-white'

// Editor compacto das três passagens DMT. Código e nome partilham a mesma
// linha; a DD é calculada pela fórmula do aparelho e só fica manual quando o
// código não é reconhecido.
export default function DmtSeriesEditor({ value, onChange, catalog = [], category = '' }) {
  const source = Array.isArray(value?.elements) ? value.elements : []
  const elements = DMT_ELEMENT_KEYS.map((key, index) => ({
    key,
    name: source[index]?.name ?? value?.[key] ?? '',
    code: source[index]?.code ?? '',
    dd: source[index]?.dd ?? '',
    repeatConfirmed: source[index]?.repeatConfirmed === true,
    ddBeforeRepeat: source[index]?.ddBeforeRepeat ?? '',
  }))
  // A regra de repetição (DD 0) é avaliada ao vivo sobre a passagem inteira.
  const repeated = repeatedJumpIndexes(elements, dmtJumpIdentity)

  const update = (index, field, next) => {
    const copy = elements.map((element) => ({ ...element }))
    const element = { ...copy[index], [field]: next }

    if (field === 'repeatConfirmed') {
      // Confirmar: repõe a DD de origem (auto/catálogo ou a manual guardada).
      // Desconfirmar: volta a contar 0 como repetição.
      element.repeatConfirmed = next
      if (next) {
        const resolution = resolveDmtElement(element, { catalog, category })
        const automatic = resolution.source === 'catalog' || resolution.source === 'calculated'
        element.dd = automatic ? resolution.dd : element.ddBeforeRepeat || ''
      } else {
        element.dd = '0'
      }
    }

    if (field === 'code' || field === 'name') {
      const resolution = resolveDmtElement(element, { catalog, category })
      const automatic = resolution.source === 'catalog' || resolution.source === 'calculated'
      if (automatic) element.dd = resolution.dd
      if (field === 'code' && resolution.name) element.name = resolution.name
    }

    copy[index] = element
    // Recalcula a passagem inteira: DDs individuais + regra de repetição.
    const applied = applyDmtDifficulties(copy, { catalog, category })
    onChange({
      ...value,
      elements: applied,
      mount: applied[0].name,
      spotter: applied[1].name,
      dismount: applied[2].name,
      dd: sumDmtSeriesDifficulty(applied),
    })
  }

  const dmtCatalog = catalog.filter((entry) => !entry?.apparatus || entry.apparatus === 'DMT')

  return (
    <div>
      <datalist id="dmt-catalog-codes">
        {dmtCatalog.map((entry) => (
          <option key={entry.id || entry.code} value={entry.code}>
            {entry.name || ''}
          </option>
        ))}
      </datalist>
      <p className="mb-1.5 text-xs font-bold text-[#50616c] dark:text-[#9cb0a4]">
        Saltos · código + nome na mesma linha · DD em décimos (13 = 1,3 pontos)
      </p>
      <div className="space-y-1.5">
        {elements.map((element, index) => {
          const resolution = resolveDmtElement(element, { catalog, category })
          const automatic = resolution.source === 'catalog' || resolution.source === 'calculated'
          const isRepeated = repeated.has(index) && !element.repeatConfirmed
          return (
            <div key={element.key}>
              <div className="grid grid-cols-[64px_minmax(0,100px)_minmax(0,1fr)_62px] items-center gap-1.5">
                <span className="text-[11px] font-bold text-[#50616c] dark:text-[#9cb0a4]">
                  {DMT_ELEMENT_LABELS[element.key]}
                </span>
                <input
                  value={element.code}
                  onChange={(event) => update(index, 'code', event.target.value)}
                  className={codeClass}
                  list="dmt-catalog-codes"
                  placeholder="4-o"
                  aria-label={`Código do salto ${DMT_ELEMENT_LABELS[element.key]}`}
                />
                <input
                  value={element.name}
                  onChange={(event) => update(index, 'name', event.target.value)}
                  className={inputClass}
                  placeholder="Nome do salto"
                  aria-label={`Nome do salto ${DMT_ELEMENT_LABELS[element.key]}`}
                />
                <div className="text-center">
                  {isRepeated ? (
                    <div
                      title="Salto repetido na passagem: a DD conta 0"
                      className="rounded-lg border border-amber-300 bg-amber-50 px-1 py-1 text-center dark:border-amber-700 dark:bg-amber-950/40"
                    >
                      <span className="block text-sm font-extrabold leading-tight text-amber-700 dark:text-amber-300">
                        0
                      </span>
                      <span className="block text-[8px] font-bold uppercase leading-tight text-amber-700 dark:text-amber-300">
                        repetido
                      </span>
                    </div>
                  ) : automatic ? (
                    <div title={resolution.source === 'catalog' ? 'DD do catálogo' : 'DD calculada'}>
                      <span className="block text-sm font-extrabold leading-tight text-[#0b6b3a] dark:text-[#4ade80]">
                        {formatDifficulty(resolution.dd) || '—'}
                      </span>
                      <span className="block text-[8px] font-bold uppercase leading-tight text-[#667085] dark:text-[#9cb0a4]">
                        {resolution.source === 'catalog' ? 'catálogo' : 'auto'}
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
                <p className="mt-0.5 pl-[170px] flex flex-wrap items-center gap-2 text-[10px] font-semibold text-amber-700 dark:text-amber-300">
                  <span>Salto repetido na passagem: a DD conta 0.</span>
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
                <p className="mt-0.5 pl-[170px] flex flex-wrap items-center gap-2 text-[10px] font-semibold text-[#50616c] dark:text-[#9cb0a4]">
                  <span>Confirmado como salto diferente — a DD conta na passagem.</span>
                  <button
                    type="button"
                    onClick={() => update(index, 'repeatConfirmed', false)}
                    className="rounded-lg border border-[#dce5e0] px-1.5 py-0.5 text-[10px] font-extrabold text-[#50616c] transition hover:bg-[#f4f7f5] dark:border-[#2f4037] dark:hover:bg-[#223028]"
                  >
                    Contar como repetição
                  </button>
                </p>
              )}
              {resolution.warning && (
                <p className="mt-0.5 pl-[170px] text-[10px] font-semibold text-amber-700 dark:text-amber-300">
                  {resolution.warning}
                </p>
              )}
            </div>
          )
        })}
      </div>
      <p className="mt-2 text-right text-[11px] font-semibold text-[#50616c] dark:text-[#9cb0a4]">
        DD da passagem:{' '}
        <strong>{formatDifficulty(sumDmtSeriesDifficulty(elements)) || '—'}</strong>
      </p>
    </div>
  )
}
