import { Pencil, Trash2 } from 'lucide-react'
import { initials } from '../../lib/rules'
import { Badge, inputClass } from '../ui'

export default function AthleteHeader({
  athlete,
  season,
  photoUrl,
  canEdit,
  teamsLabel,
  trDiv,
  dmtDiv,
  beginEdit,
  draft,
  editingSection,
  setDraft,
  profile,
  profileActions,
  syncPartnersLabel,
}) {
  const updateLink = (index, key, value) => {
    const copy = [...draft.links]
    copy[index] = { ...copy[index], [key]: value }
    setDraft({ ...draft, links: copy })
  }

  return (
    <section className="card print-card mb-5 overflow-hidden">
      <div className="flex flex-wrap items-center justify-between gap-2 bg-[#0b6b3a] px-4 py-3 text-white">
        <span className="text-[11px] font-extrabold uppercase tracking-wider text-emerald-100">
          Sporting Clube de Portugal · Equipa GTR {season?.label || '2026/27'}
        </span>
        <span className="rounded-full bg-white/15 px-2.5 py-0.5 text-xs font-bold">Ficha Individual de Ginasta</span>
      </div>
      <div className="flex flex-col gap-5 p-4 sm:p-6 md:flex-row">
        <div className="flex shrink-0 flex-col items-center gap-2 self-center md:self-start">
          <div className="flex h-24 w-24 items-center justify-center overflow-hidden rounded-2xl border-2 border-[#0b6b3a]/30 bg-[#e6f4ec] text-2xl font-extrabold text-[#0b6b3a] dark:bg-[#1f3629] dark:text-[#4ade80] sm:h-28 sm:w-28 sm:text-3xl">
            {photoUrl ? <img src={photoUrl} alt={`Fotografia de ${athlete.name}`} className="h-full w-full object-cover" /> : initials(athlete.name)}
          </div>
          <span className="text-[10px] font-bold uppercase tracking-wider text-[#667085]">GTR SCP</span>
        </div>
        <div className="min-w-0 flex-1">
          <div className="mb-1 flex flex-wrap items-center gap-2">
            <h1 className="text-2xl font-extrabold tracking-tight text-[#1d2433] dark:text-white sm:text-3xl">{athlete.name}</h1>
            <Badge tone={athlete.sex === 'M' ? 'dark' : 'green'}>{athlete.sex === 'M' ? 'Masculino' : 'Feminino'}</Badge>
            {canEdit && (
              <button onClick={() => beginEdit('dados')} className="no-print rounded-lg bg-[#e6f4ec] p-1.5 text-[#0b6b3a] dark:bg-[#193023] dark:text-[#4ade80]" title="Editar dados base">
                <Pencil size={13} />
              </button>
            )}
          </div>
          <p className="mb-2 text-xs text-[#667085] dark:text-[#9cb0a4]">Dados base sincronizados automaticamente com o Mapa Geral da Equipa.</p>
          {teamsLabel && (
            <p className="mb-4 text-xs font-bold text-[#0b6b3a] dark:text-[#4ade80]">Equipas: {teamsLabel}</p>
          )}

          <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-3 lg:grid-cols-6">
            {[
              ['Data Nasc.', athlete.birth_raw || '—'],
              ['Idade', athlete.age == null ? '—' : `${athlete.age} anos`],
              ['Escalão', athlete.autoCategory],
              ['Divisão TR', trDiv.label],
              ['Divisão DMT', dmtDiv.label],
              ['TRS / Sincronizado', syncPartnersLabel || '—'],
            ].map(([label, value], index) => (
              <div key={label} className={`rounded-xl border p-3 ${index === 2 ? 'border-[#0b6b3a]/30 bg-[#e6f4ec] dark:bg-[#193023]' : 'border-[#dce5e0] bg-[#f4f7f5] dark:border-[#2c3c33] dark:bg-[#121a15]'}`}>
                <div className="text-[11px] font-semibold text-[#667085] dark:text-[#9cb0a4]">{label}</div>
                <div className="mt-0.5 text-sm font-extrabold">{value}</div>
              </div>
            ))}
          </div>

          <div id="secao-links" className="mt-4 scroll-mt-16 border-t border-[#eef2ef] pt-3.5 dark:border-[#26352d]">
            <div className="mb-2 flex flex-wrap items-center justify-between gap-2">
              <span className="text-xs font-extrabold uppercase tracking-wider text-[#50616c] dark:text-[#9cb0a4]">📎 Ficheiros &amp; Links OneDrive</span>
              {canEdit && editingSection !== 'links' && (
                <button onClick={() => beginEdit('links')} className="no-print text-xs font-bold text-[#0b6b3a] hover:underline dark:text-[#4ade80]">+ Gerir links</button>
              )}
            </div>
            {profile.links.length ? (
              <div className="flex flex-wrap gap-2">
                {profile.links.map((link, index) => (
                  <a key={index} href={link.url} target="_blank" rel="noopener noreferrer" className="inline-flex items-center gap-1 rounded-xl border border-[#dce5e0] bg-[#f4f7f5] px-3 py-1.5 text-xs font-semibold text-[#0b6b3a] hover:underline dark:border-[#2f4037] dark:bg-[#121a15] dark:text-[#4ade80]">
                    🔗 {link.title || 'Documento'} ↗
                  </a>
                ))}
              </div>
            ) : (
              <p className="text-xs italic text-[#667085]">Sem documentos externos associados.</p>
            )}
            {canEdit && editingSection === 'links' && draft && (
              <div className="no-print mt-3 space-y-2 rounded-xl border border-[#dce5e0] p-3 dark:border-[#2f4037]">
                {draft.links.map((link, index) => (
                  <div key={index} className="grid grid-cols-[1fr_2fr_auto] gap-2">
                    <input
                      value={link.title || ''}
                      onChange={(event) => updateLink(index, 'title', event.target.value)}
                      className={inputClass}
                      placeholder="Título"
                    />
                    <input
                      value={link.url || ''}
                      onChange={(event) => updateLink(index, 'url', event.target.value)}
                      className={inputClass}
                      placeholder="https://…"
                    />
                    <button
                      type="button"
                      onClick={() => setDraft({ ...draft, links: draft.links.filter((_, i) => i !== index) })}
                      className="text-red-600"
                    >
                      <Trash2 size={14} />
                    </button>
                  </div>
                ))}
                <button
                  type="button"
                  onClick={() => setDraft({ ...draft, links: [...draft.links, { title: '', url: '' }] })}
                  className="text-xs font-bold text-[#0b6b3a] dark:text-[#4ade80]"
                >
                  + Adicionar link
                </button>
                <div className="flex justify-end gap-2 pt-2">{profileActions}</div>
              </div>
            )}
          </div>
        </div>
      </div>
    </section>
  )
}
