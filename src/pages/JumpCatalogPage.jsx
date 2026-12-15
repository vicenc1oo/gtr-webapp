import { ArrowLeft, BookOpen, Plus } from 'lucide-react'
import { Link, Navigate } from 'react-router-dom'
import { scrollToId } from '../lib/scroll'
import { useAuth } from '../context/AuthContext'
import { useJumpCatalog } from '../hooks/useJumpCatalog'
import { useDmtPresetCatalog } from '../hooks/useDmtPresetCatalog'
import { useTrPresetCatalog } from '../hooks/useTrPresetCatalog'
import { ErrorBox, Spinner } from '../components/ui'
import CatalogNotice from '../components/catalog/CatalogNotice'
import DmtPresetCatalog from '../components/catalog/DmtPresetCatalog'
import TrPresetCatalog from '../components/catalog/TrPresetCatalog'
import JumpCatalogForm from '../components/catalog/JumpCatalogForm'
import JumpCatalogTable from '../components/catalog/JumpCatalogTable'
import SkillCatalogPanel from '../components/SkillCatalogPanel'

const TABS = [
  { key: 'dd', label: 'DD de saltos' },
  { key: 'trSeries', label: 'Séries TR' },
  { key: 'dmtSeries', label: 'Séries DMT' },
  { key: 'skills', label: 'Saltos a treinar' },
]

export default function JumpCatalogPage() {
  const { isAdmin } = useAuth()
  const {
    jumpCatalog,
    catalogError,
    loading,
    error,
    refresh,
    tab,
    setTab,
    editing,
    setEditing,
    busy,
    formError,
    notice,
    filtered,
    query,
    setQuery,
    startCreate,
    startEdit,
    cancelEdit,
    save,
    remove,
  } = useJumpCatalog()
  const dmtPresets = useDmtPresetCatalog()
  const trPresets = useTrPresetCatalog()

  if (!isAdmin) return <Navigate to="/" replace />

  if (loading && !jumpCatalog.length) {
    return <Spinner label="A carregar catálogo de saltos…" />
  }

  return (
    <div className="mx-auto max-w-5xl">
      <div className="mb-5 flex flex-wrap items-start justify-between gap-3">
        <div>
          <Link
            to="/"
            className="mb-2 inline-flex items-center gap-1.5 text-xs font-bold text-[#0b6b3a] dark:text-[#4ade80]"
          >
            <ArrowLeft size={15} /> Voltar ao Mapa Geral
          </Link>
          <h1 className="flex items-center gap-2 text-xl font-extrabold tracking-tight text-[#0b6b3a] dark:text-[#4ade80]">
            <BookOpen size={21} /> Catálogo de saltos
          </h1>
          <p className="mt-1 max-w-2xl text-xs text-[#667085] dark:text-[#9cb0a4]">
            DD fixa para saltos sem código FIG reconhecido (TR e DMT), em décimos
            (13 = 1,3 pontos). O catálogo tem prioridade sobre a fórmula
            automática. A aba «Séries TR» gere as séries de 10 elementos, com DD
            automática e dados de voo; a aba «Séries DMT» gere as séries completas
            F1/F2 e as respetivas observações.
          </p>
        </div>
        <div className="flex gap-2">
          {tab === 'dd' && (
            <button
              type="button"
              onClick={() => { startCreate(); scrollToId('editor-salto-catalogo') }}
              disabled={busy}
              className="btn-primary"
            >
              <Plus size={16} /> Novo salto
            </button>
          )}
        </div>
      </div>

      <div className="mb-4 flex gap-1 rounded-xl border border-[#dce5e0] bg-white p-1 dark:border-[#2f4037] dark:bg-[#151f19]">
        {TABS.map((item) => (
          <button
            key={item.key}
            type="button"
            onClick={() => setTab(item.key)}
            className={`rounded-lg px-3 py-1.5 text-xs font-bold transition ${
              tab === item.key
                ? 'bg-[#0b6b3a] text-white'
                : 'text-[#50616c] hover:bg-[#e6f4ec] dark:text-[#9cb0a4] dark:hover:bg-[#23332a]'
            }`}
          >
            {item.label}
          </button>
        ))}
      </div>

      {tab === 'skills' && <SkillCatalogPanel />}

      {tab === 'trSeries' && (
        <TrPresetCatalog
          {...trPresets}
          jumpCatalog={jumpCatalog}
        />
      )}

      {tab === 'dmtSeries' && (
        <DmtPresetCatalog
          {...dmtPresets}
          jumpCatalog={jumpCatalog}
        />
      )}

      {tab === 'dd' && (
        <>
          {notice && <CatalogNotice tone="success" className="mb-3">{notice}</CatalogNotice>}
          {catalogError && <CatalogNotice tone="warning" className="mb-3">{catalogError}</CatalogNotice>}
          {error && <ErrorBox message={error} onRetry={refresh} />}
          {formError && <CatalogNotice tone="error" className="mb-3">{formError}</CatalogNotice>}

          {editing && (
            <div id="editor-salto-catalogo" className="scroll-mt-16">
              <JumpCatalogForm
                editing={editing}
                setEditing={setEditing}
                save={save}
                cancelEdit={cancelEdit}
                busy={busy}
              />
            </div>
          )}

          <JumpCatalogTable
            filtered={filtered}
            query={query}
            setQuery={setQuery}
            startEdit={(entry) => { startEdit(entry); scrollToId('editor-salto-catalogo') }}
            remove={remove}
            busy={busy}
          />
        </>
      )}
    </div>
  )
}
