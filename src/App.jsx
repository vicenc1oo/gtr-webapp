import { BrowserRouter, Navigate, Route, Routes, useLocation, useParams } from 'react-router-dom'
import { AuthProvider, useAuth } from './context/AuthContext'
import { DataProvider } from './context/DataContext'
import { Spinner } from './components/ui'
import Layout from './components/Layout'
import LoginPage from './pages/LoginPage'
import UpdatePasswordPage from './pages/UpdatePasswordPage'
import IndexPage from './pages/IndexPage'
import AthletePage from './pages/AthletePage'
import AccountPage from './pages/AccountPage'
import JumpCatalogPage from './pages/JumpCatalogPage'

// O ginasta entra sempre no seu próprio perfil; os restantes papéis no Mapa Geral.
function HomeRoute() {
  const { role, athleteId } = useAuth()
  if (role === 'ginasta') return <Navigate to={`/ginasta/${athleteId}`} replace />
  return <IndexPage />
}

// Impede que um ginasta abra a ficha de outro ginasta por URL.
function AthleteRoute() {
  const { role, athleteId } = useAuth()
  const { athleteId: routeAthleteId } = useParams()
  if (role === 'ginasta' && routeAthleteId !== athleteId) {
    return <Navigate to={`/ginasta/${athleteId}`} replace />
  }
  return <AthletePage />
}

// Ecrã de bloqueio (sem papel ou sem ginasta associado) com saída de sessão,
// para não ficar preso numa conta sem permissões.
function AccessNotice({ icon, title, children, onSignOut }) {
  return (
    <div className="flex min-h-screen items-center justify-center px-4">
      <div className="card max-w-md p-6 text-center">
        <div className="mb-2 text-2xl">{icon}</div>
        <h1 className="mb-2 text-lg font-extrabold text-[#0b6b3a] dark:text-[#4ade80]">{title}</h1>
        <p className="text-sm text-[#50616c] dark:text-[#9cb0a4]">{children}</p>
        <button type="button" onClick={onSignOut} className="btn-secondary mt-5 w-full">
          Terminar sessão
        </button>
      </div>
    </div>
  )
}

function ProtectedApp() {
  const { session, role, athleteId, mustSetPassword, loading, signOut } = useAuth()

  if (loading) return <Spinner label="A verificar sessão…" />
  if (!session) return <LoginPage />

  if (!role) {
    return (
      <AccessNotice
        icon="🔒"
        title="Sem papel atribuído"
        onSignOut={() => signOut()}
      >
        A tua conta ainda não tem um papel configurado. Pede ao administrador para o atribuir
        em “Gerir acessos” e depois entra novamente.
      </AccessNotice>
    )
  }

  // Convites entram com sessão mas sem palavra-passe: forçar a definição antes
  // de mostrar qualquer dado (mesmo antes de o perfil estar associado).
  if (mustSetPassword) return <Navigate to="/update-password" replace />

  if (role === 'ginasta' && !athleteId) {
    return (
      <AccessNotice
        icon="👤"
        title="Perfil por associar"
        onSignOut={() => signOut()}
      >
        A tua conta ainda não está ligada a um ginasta. Pede ao administrador para associar o
        teu perfil em “Gerir acessos”.
      </AccessNotice>
    )
  }

  return (
    <DataProvider>
      <Routes>
        <Route element={<Layout />}>
          <Route path="/" element={<HomeRoute />} />
          <Route path="/ginasta/:athleteId" element={<AthleteRoute />} />
          <Route path="/catalogo" element={<JumpCatalogPage />} />
          <Route path="/conta" element={<AccountPage />} />
          <Route path="*" element={<Navigate to="/" replace />} />
        </Route>
      </Routes>
    </DataProvider>
  )
}

function AppRoutes() {
  const location = useLocation()
  if (location.pathname === '/update-password') return <UpdatePasswordPage />
  return <ProtectedApp />
}

export default function App() {
  return (
    <BrowserRouter useTransitions={false}>
      <AuthProvider>
        <AppRoutes />
      </AuthProvider>
    </BrowserRouter>
  )
}
