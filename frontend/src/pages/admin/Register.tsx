import { useState, type FormEvent } from 'react'
import { Link, Navigate } from 'react-router-dom'
import { ArrowRight, Loader2 } from 'lucide-react'
import { useAuth } from '../../lib/auth'
import AuthShell from '../../components/AuthShell'
import { Alert } from '../../components/ui'

export default function Register() {
  const { establishment, register } = useAuth()
  const [name, setName] = useState('')
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)

  if (establishment) return <Navigate to="/admin" replace />

  async function submit(e: FormEvent) {
    e.preventDefault()
    setBusy(true)
    setError('')
    try {
      await register({ name: name.trim(), email, password })
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Não foi possível criar a conta.')
    } finally {
      setBusy(false)
    }
  }

  return (
    <AuthShell
      title="Criar conta"
      subtitle="Cadastre o seu estabelecimento e comece a receber agendamentos."
      footer={<>Já tem conta? <Link to="/admin/login" className="font-semibold">Entrar</Link></>}
    >
      <form onSubmit={submit} className="flex flex-col gap-4">
        <label className="field-label">
          Nome do estabelecimento
          <input className="field" autoComplete="organization" maxLength={80} value={name} onChange={(e) => setName(e.target.value)} placeholder="Ex.: Studio Bella" required minLength={2} />
        </label>
        <label className="field-label">
          E-mail
          <input className="field" type="email" autoComplete="email" value={email} onChange={(e) => setEmail(e.target.value)} required />
        </label>
        <label className="field-label">
          Senha
          <input className="field" type="password" autoComplete="new-password" minLength={8} value={password} onChange={(e) => setPassword(e.target.value)} required />
          <span className="text-xs font-normal text-salvia">Pelo menos 8 caracteres.</span>
        </label>
        {error && <Alert>{error}</Alert>}
        <button type="submit" disabled={busy} className="btn-primary mt-2 justify-between">
          {busy ? 'Criando conta…' : 'Criar conta'}
          <span className="btn-dot">{busy ? <Loader2 size={16} className="animate-spin" /> : <ArrowRight size={16} />}</span>
        </button>
      </form>
    </AuthShell>
  )
}
