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
        <Route path="equipe" element={<Team />} />
        <Route path="servicos" element={<Navigate to="/admin/equipe" replace />} />
        <Route path="profissionais" element={<Navigate to="/admin/equipe" replace />} />
        <Route path="produtos" element={<Products />} />
        <Route path="resultados" element={<Results />} />
        <Route path="funcionamento" element={<Hours />} />
        <Route path="link" element={<ShareLink />} />
        <Route path="estabelecimento" element={<Settings />} />
      </Route>
      <Route path="*" element={<NotFound />} />
    </Routes>
  )
}
