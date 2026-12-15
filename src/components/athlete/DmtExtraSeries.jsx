import { Plus, Trash2 } from 'lucide-react'
import {
  addDmtExtra,
  DMT_EXTRA_FIELDS,
  DMT_EXTRA_LABELS,
  DMT_EXTRA_PLACEHOLDERS,
  removeDmtExtraAt,
  updateDmtExtraAt,
} from '../../lib/dmtExtras'
import { scrollToId } from '../../lib/scroll'
import { Badge, Field, inputClass } from '../ui'

// Séries extra de DMT: linhas livres guardadas no perfil do ginasta, além das
// passagens oficiais F1/F2. Só são gravadas quando têm pelo menos um campo.
// Ficam geridas dentro da sessão de edição do DMT (junto com F1/F2), tal como
// as séries extra de TR vivem dentro do editor de trampolim.
export default function DmtExtraSeries({ profile, draft, setDraft, open }) {
  const extras = profile.dmtExtraPasses || []
  const draftExtras = draft?.dmtExtraPasses || []

  const updatePass = (index, key, value) =>
    setDraft({ ...draft, dmtExtraPasses: updateDmtExtraAt(draftExtras, index, key, value) })

  return (
    <div id="secao-dmt-extras" className="mt-3 scroll-mt-16">
      <div className="mb-1.5 flex flex-wrap items-center justify-between gap-2">
        <h4 className="text-xs font-extrabold text-[#50616c] dark:text-[#9cb0a4]">
          Séries extra
          {extras.length > 0 && <span className="ml-1 font-semibold">({extras.length})</span>}
        </h4>
        {open && draft && (
          <button
            type="button"
            onClick={() => {
              setDraft({ ...draft, dmtExtraPasses: addDmtExtra(draftExtras) })
              scrollToId(`serie-dmt-extra-${draftExtras.length}`)
            }}
            className="btn-secondary text-xs"
            title="Adicionar uma série extra a este ginasta"
          >
            <Plus size={14} /> Adicionar série
          </button>
        )}
      </div>
      {open && draft ? (
        <div className="no-print space-y-3 rounded-xl border border-[#dce5e0] p-3 dark:border-[#2f4037]">
          {draftExtras.length === 0 && (
            <p className="text-xs italic text-[#667085]">
              Ainda não há séries extra. Usa «Adicionar série» para criar a primeira.
            </p>
          )}
          {draftExtras.map((pass, index) => (
            <div
              key={index}
              id={`serie-dmt-extra-${index}`}
              className="rounded-xl border border-[#eef2ef] p-2 scroll-mt-16 dark:border-[#26352d]"
            >
              <div className="mb-2 flex items-center justify-between gap-2">
                <span className="text-[11px] font-extrabold uppercase tracking-wide text-[#667085] dark:text-[#9cb0a4]">
                  Série extra {index + 1}
                </span>
                <button
                  type="button"
                  onClick={() =>
                    setDraft({ ...draft, dmtExtraPasses: removeDmtExtraAt(draftExtras, index) })
                  }
                  className="rounded-lg p-1 text-red-600 hover:bg-red-50 dark:hover:bg-red-950/40"
                  title={`Remover série extra ${index + 1}`}
                  aria-label={`Remover série extra ${index + 1}`}
                >
                  <Trash2 size={14} />
                </button>
              </div>
              <div className="grid gap-2 sm:grid-cols-2 lg:grid-cols-4">
                {DMT_EXTRA_FIELDS.map((key) => (
                  <Field key={key} label={DMT_EXTRA_LABELS[key]}>
                    <input
                      value={pass[key] || ''}
                      onChange={(event) => updatePass(index, key, event.target.value)}
                      className={inputClass}
                      placeholder={DMT_EXTRA_PLACEHOLDERS[key]}
                    />
                  </Field>
                ))}
              </div>
            </div>
          ))}
        </div>
      ) : extras.length > 0 ? (
        <div className="flex flex-wrap gap-2">
          {extras.map((pass, index) => (
            <Badge key={index} tone="muted">
              {pass.label || pass.mount || `Série extra ${index + 1}`}
            </Badge>
          ))}
        </div>
      ) : (
        <p className="text-xs italic text-[#667085]">Sem séries extra.</p>
      )}
    </div>
  )
}
