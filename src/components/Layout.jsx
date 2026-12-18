import { useEffect, useLayoutEffect, useState } from 'react'
import { BookOpen, LogOut, Moon, Sun, UserRound } from 'lucide-react'
import { Link, Outlet, useLocation, useNavigate } from 'react-router-dom'
import { useAuth } from '../context/useAuth'
import { useData } from '../context/useData'
import { Badge } from './ui'
import UpdateBanner from './UpdateBanner'
import { roleLabel } from '../lib/account'
import { seasonLabelFor } from '../lib/seasons'
import simbolo from '../simbolo.webp'

const THEME_KEY = 'gtr-scp-theme'

export default function Layout() {
  const { user, isAdmin, canEdit, role, homePath, signOut } = useAuth()
  const { season, athletes } = useData()
  const navigate = useNavigate()
  const { pathname } = useLocation()
  const [dark, setDark] = useState(() => localStorage.getItem(THEME_KEY) === 'dark')
  const seasonLabel = season?.label || seasonLabelFor()

  useEffect(() => {
    document.documentElement.classList.toggle('dark', dark)
    localStorage.setItem(THEME_KEY, dark ? 'dark' : 'light')
  }, [dark])

  useEffect(() => {
    document.title = `EQUIPA GTR ${seasonLabel} · SCP`
  }, [seasonLabel])

  // Navegação SPA: abrir uma ficha (ou trocar de ginasta) começa sempre no
  // cabeçalho, em vez de herdar o scroll do Mapa Geral.
  useEffect(() => {
    if ('scrollRestoration' in window.history) window.history.scrollRestoration = 'manual'
  }, [])

  useLayoutEffect(() => {
    window.scrollTo(0, 0)
  }, [pathname])

  const onLogout = async () => {
    await signOut()
    navigate('/')
  }

  return (
    <div className="min-h-screen">
      <header className="no-print sticky top-0 z-40 border-b border-[#dce5e0] bg-white/95 backdrop-blur dark:border-[#2c3c33] dark:bg-[#151f19]/95">
        <div className="mx-auto flex h-14 max-w-[1400px] items-center justify-between gap-2 px-3 sm:px-6">
          <Link to={homePath} className="flex min-w-0 items-center gap-2.5 text-left">
            <img
              src={simbolo}
              alt="Sporting Clube de Portugal"
              className="h-9 w-9 shrink-0 rounded-xl object-contain"
            />
            <div className="min-w-0">
              <div className="truncate text-sm font-extrabold tracking-tight text-[#0b6b3a] dark:text-[#4ade80]">
                EQUIPA GTR {seasonLabel}
              </div>
              <div className="hidden truncate text-[11px] text-[#667085] dark:text-[#9cb0a4] sm:block">
                {role === 'ginasta'
                  ? 'Perfil de ginasta'
                  : `${athletes.length} ginastas · ${isAdmin ? 'Edição ativa' : 'Modo leitura'}`}
              </div>
            </div>
          </Link>

          <div className="flex shrink-0 items-center gap-1.5 sm:gap-2">
            <Badge tone={role === 'admin' ? 'green' : role === 'treinador' ? 'amber' : 'muted'}>
            {roleLabel(role)}
          </Badge>
            {canEdit && (
              <Link
                to="/catalogo"
                title="Catálogo Técnico"
                className="rounded-xl border border-[#dce5e0] p-2.5 text-[#344054] transition hover:bg-[#e6f4ec] dark:border-[#2f4037] dark:text-[#d0ddd5] dark:hover:bg-[#23332a]"
              >
                <BookOpen size={16} />
              </Link>
            )}
            <Link
              to="/conta"
              title="A minha conta"
              className="rounded-xl border border-[#dce5e0] p-2.5 text-[#344054] transition hover:bg-[#e6f4ec] dark:border-[#2f4037] dark:text-[#d0ddd5] dark:hover:bg-[#23332a]"
            >
              <UserRound size={16} />
            </Link>
            <button
              type="button"
              onClick={() => setDark((value) => !value)}
              title="Alternar tema"
              className="rounded-xl border border-[#dce5e0] p-2.5 text-[#344054] transition hover:bg-[#e6f4ec] dark:border-[#2f4037] dark:text-[#d0ddd5] dark:hover:bg-[#23332a]"
            >
              {dark ? <Sun size={16} /> : <Moon size={16} />}
            </button>
            <button
              type="button"
              onClick={onLogout}
              title="Terminar sessão"
              className="rounded-xl border border-[#dce5e0] p-2.5 text-[#344054] transition hover:bg-red-50 hover:text-red-700 dark:border-[#2f4037] dark:text-[#d0ddd5] dark:hover:bg-red-950/40"
            >
              <LogOut size={16} />
            </button>
          </div>
        </div>
      </header>

      <main className="mx-auto max-w-[1400px] px-2.5 py-4 sm:px-6 sm:py-6">
        <Outlet />
      </main>

      <footer className="no-print mx-auto max-w-[1400px] px-4 py-5 text-center text-xs text-[#667085] dark:text-[#8fa397] sm:text-right">
        Equipa GTR · Sporting Clube de Portugal · Acesso restrito {user?.email ? `· ${user.email}` : ''}
        {role ? '' : ' · Sem papel atribuído'}
      </footer>

      <UpdateBanner />
    </div>
  )
}
