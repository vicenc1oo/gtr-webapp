import { Pencil, Search, Trash2 } from 'lucide-react'
import { formatDifficulty } from '../../lib/difficulty'
import { Badge } from '../ui'
import { inputClass } from '../inputStyles'

export default function JumpCatalogTable({ filtered, query, setQuery, startEdit, remove, busy }) {
  return (
    <div className="card p-3">
      <div className="mb-3 flex flex-wrap items-center gap-2">
        <div className="relative min-w-[200px] flex-1">
          <Search
            size={15}
            className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-[#98a2b3]"
          />
          <input
            value={query}
            onChange={(event) => setQuery(event.target.value)}
            className={`${inputClass} pl-9`}
            placeholder="Pesquisar por código, nome ou notas…"
          />
        </div>
        <Badge tone="muted">{filtered.length} saltos</Badge>
      </div>

      <div className="overflow-x-auto">
        <table className="w-full text-left text-sm">
          <thead>
            <tr className="border-b border-[#eef2ef] text-[11px] uppercase tracking-wide text-[#667085] dark:border-[#26352d] dark:text-[#9cb0a4]">
              <th className="px-2 py-2 font-bold">Aparelho</th>
              <th className="px-2 py-2 font-bold">Código</th>
              <th className="px-2 py-2 font-bold">Nome</th>
              <th className="px-2 py-2 font-bold">DD</th>
              <th className="px-2 py-2 font-bold">Notas</th>
              <th className="px-2 py-2 text-right font-bold">Ações</th>
            </tr>
          </thead>
          <tbody>
            {filtered.map((entry) => (
              <tr
                key={entry.id}
                className="border-b border-[#f1f5f2] last:border-0 dark:border-[#23332a]"
              >
                <td className="px-2 py-2">
                  <Badge tone={entry.apparatus === 'DMT' ? 'green' : 'muted'}>
                    {entry.apparatus === 'DMT' ? 'DMT' : 'TR'}
                  </Badge>
                </td>
                <td className="px-2 py-2 font-mono text-xs font-bold text-[#0b6b3a] dark:text-[#4ade80]">
                  {entry.code}
                </td>
                <td className="px-2 py-2">{entry.name || '—'}</td>
                <td className="px-2 py-2 font-extrabold">{formatDifficulty(entry.dd)}</td>
                <td className="max-w-[240px] truncate px-2 py-2 text-xs text-[#667085] dark:text-[#9cb0a4]">
                  {entry.notes || '—'}
                </td>
                <td className="px-2 py-2">
                  <div className="flex justify-end gap-1">
                    <button
                      type="button"
                      onClick={() => startEdit(entry)}
                      disabled={busy}
                      className="rounded-lg p-1.5 text-[#50616c] transition hover:bg-[#e6f4ec] hover:text-[#0b6b3a] disabled:opacity-40 dark:text-[#9cb0a4] dark:hover:bg-[#23332a] dark:hover:text-[#4ade80]"
                      title="Editar"
                    >
                      <Pencil size={14} />
                    </button>
                    <button
                      type="button"
                      onClick={() => remove(entry)}
                      disabled={busy}
                      className="rounded-lg p-1.5 text-[#50616c] transition hover:bg-red-50 hover:text-red-700 disabled:opacity-40 dark:text-[#9cb0a4] dark:hover:bg-red-950/40 dark:hover:text-red-300"
                      title="Apagar"
                    >
                      <Trash2 size={14} />
                    </button>
                  </div>
                </td>
              </tr>
            ))}
            {!filtered.length && (
              <tr>
                <td colSpan={6} className="px-2 py-8 text-center text-xs text-[#667085] dark:text-[#9cb0a4]">
                  {query
                    ? 'Nenhum salto corresponde à pesquisa.'
                    : 'Ainda não há saltos no catálogo. Clica em “Novo salto” para adicionar os saltos antigos (Straddle, Seat, Tuck, Pike, To feet, 02/, etc.) com a DD fixa.'}
                  <br />
                  <span className="mt-1 inline-block">
                    Se a lista não carregar, confirma que o schema do Supabase
                    (<code className="font-mono">001_schema.sql</code>) foi aplicado.
                  </span>
                </td>
              </tr>
            )}
          </tbody>
        </table>
      </div>
    </div>
  )
}
