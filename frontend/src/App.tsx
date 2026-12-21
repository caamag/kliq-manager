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
import Settings from './pages/admin/Settings'
import Profile from './pages/admin/Profile'
import Subscription from './pages/admin/Subscription'
import TeamSeats from './pages/admin/TeamSeats'
import { useAuth } from './lib/auth'
import { useEntitlements, type Feature } from './lib/plans'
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
        <Route index element={<Plan feature="agenda"><Agenda /></Plan>} />
        <Route path="equipe" element={<AdminOnly><Plan feature="equipe"><Team /></Plan></AdminOnly>} />
        <Route path="servicos" element={<Navigate to="/admin/equipe" replace />} />
        <Route path="profissionais" element={<Navigate to="/admin/equipe" replace />} />
        <Route path="produtos" element={<AdminOnly><Plan feature="produtos"><Products /></Plan></AdminOnly>} />
        <Route path="resultados" element={<AdminOnly><Plan feature="resultados"><Results /></Plan></AdminOnly>} />
        <Route path="funcionamento" element={<Plan feature="funcionamento"><Hours /></Plan>} />
        {/* Link e QR code agora fazem parte de Estabelecimento */}
        <Route path="link" element={<Navigate to="/admin/estabelecimento" replace />} />
        <Route path="estabelecimento" element={<Plan feature="estabelecimento"><Settings /></Plan>} />
        <Route path="perfil" element={<ProfessionalOnly><Profile /></ProfessionalOnly>} />
        <Route path="assinatura" element={<AdminOnly><Subscription /></AdminOnly>} />
        <Route path="assinatura/equipe" element={<AdminOnly><TeamSeats /></AdminOnly>} />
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

/**
 * Tela que depende do plano da conta. Sem o plano, o admin vai para a Assinatura.
 * Hoje não bloqueia nada: a cobrança ainda está desligada (ver lib/plans).
 */
function Plan({ feature, children }: { feature: Feature; children: ReactNode }) {
  const { isAdmin } = useAuth()
  const { can } = useEntitlements()
  return !isAdmin || can(feature) ? <>{children}</> : <Navigate to="/admin/assinatura" replace />
}
