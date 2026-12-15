import { ArrowLeft, UserRound } from 'lucide-react'
import { Link, useSearchParams } from 'react-router-dom'
import AccountSecurity from '../components/AccountSecurity'
import UsersPanel from '../components/UsersPanel'
import { useAuth } from '../context/AuthContext'

export default function AccountPage() {
  const { isAdmin } = useAuth()
  const [searchParams, setSearchParams] = useSearchParams()
  const tab = searchParams.get('tab') === 'acessos' && isAdmin ? 'acessos' : 'conta'

  const setTab = (next) => {
    setSearchParams(next === 'acessos' ? { tab: 'acessos' } : {})
  }

  return (
    <div className="mx-auto max-w-5xl">
      <div className="mb-5 flex flex-wrap items-center justify-between gap-3">
        <div>
          <Link
            to="/"
            className="mb-2 inline-flex items-center gap-1.5 text-xs font-bold text-[#0b6b3a] dark:text-[#4ade80]"
          >
            <ArrowLeft size={15} /> Voltar ao Mapa Geral
          </Link>
          <h1 className="flex items-center gap-2 text-xl font-extrabold tracking-tight text-[#0b6b3a] dark:text-[#4ade80]">
            <UserRound size={21} /> A minha conta
          </h1>
        </div>
        {isAdmin && (
          <div className="no-print flex gap-1 rounded-xl border border-[#dce5e0] bg-white p-1 dark:border-[#2f4037] dark:bg-[#151f19]">
            {[
              { key: 'conta', label: 'Conta' },
              { key: 'acessos', label: 'Utilizadores e papéis' },
            ].map((item) => (
              <button
                key={item.key}
                type="button"
                onClick={() => setTab(item.key)}
                className={`rounded-lg px-3 py-2 text-xs font-bold transition ${
                  tab === item.key
                    ? 'bg-[#0b6b3a] text-white'
                    : 'text-[#50616c] hover:bg-[#e6f4ec] dark:text-[#9cb0a4] dark:hover:bg-[#23332a]'
                }`}
              >
                {item.label}
              </button>
            ))}
          </div>
        )}
      </div>

      {tab === 'acessos' && isAdmin ? <UsersPanel /> : <AccountSecurity />}

      {!isAdmin && (
        <p className="mt-5 text-center text-[11px] text-[#667085] dark:text-[#9cb0a4]">
          <Link to="/" className="font-bold text-[#0b6b3a] dark:text-[#4ade80]">Voltar ao Mapa Geral</Link>
        </p>
      )}
    </div>
  )
}
