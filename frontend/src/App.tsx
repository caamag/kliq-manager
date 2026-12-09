import { Navigate, Route, Routes } from 'react-router-dom'
import Booking from './pages/public/Booking'
import CancelBooking from './pages/public/CancelBooking'
import Login from './pages/admin/Login'
import Register from './pages/admin/Register'
import AdminLayout from './components/AdminLayout'
import Agenda from './pages/admin/Agenda'
import Team from './pages/admin/Team'
import Products from './pages/admin/Products'
import Results from './pages/admin/Results'
import Hours from './pages/admin/Hours'
import ShareLink from './pages/admin/ShareLink'
import Settings from './pages/admin/Settings'
import Profile from './pages/admin/Profile'
import { useAuth } from './lib/auth'
import type { ReactNode } from 'react'
import NotFound from './pages/NotFound'

export default function App() {
  return (
    <Routes>
      <Route path="/" element={<Navigate to="/admin" replace />} />
      <Route path="/b/:slug" element={<Booking />} />
      <Route path="/b/:slug/cancelar/:id" element={<CancelBooking />} />
      <Route path="/admin/login" element={<Login />} />
      <Route path="/admin/cadastro" element={<Register />} />
      <Route path="/admin" element={<AdminLayout />}>
        <Route index element={<Agenda />} />
        <Route path="equipe" element={<AdminOnly><Team /></AdminOnly>} />
        <Route path="servicos" element={<Navigate to="/admin/equipe" replace />} />
        <Route path="profissionais" element={<Navigate to="/admin/equipe" replace />} />
        <Route path="produtos" element={<AdminOnly><Products /></AdminOnly>} />
        <Route path="resultados" element={<AdminOnly><Results /></AdminOnly>} />
        <Route path="funcionamento" element={<Hours />} />
        <Route path="link" element={<ShareLink />} />
        <Route path="estabelecimento" element={<Settings />} />
        <Route path="perfil" element={<ProfessionalOnly><Profile /></ProfessionalOnly>} />
      </Route>
      <Route path="*" element={<NotFound />} />
    </Routes>
  )
}

/** Telas só do admin: o profissional volta para a própria agenda (o servidor também recusa) */
function AdminOnly({ children }: { children: ReactNode }) {
  const { isAdmin } = useAuth()
  return isAdmin ? <>{children}</> : <Navigate to="/admin" replace />
}

function ProfessionalOnly({ children }: { children: ReactNode }) {
  const { me } = useAuth()
  return me?.role === 'professional' ? <>{children}</> : <Navigate to="/admin" replace />
}
