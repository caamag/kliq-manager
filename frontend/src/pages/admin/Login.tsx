import { useState, type FormEvent } from 'react'
import { Link, Navigate } from 'react-router-dom'
import { ArrowRight, Loader2 } from 'lucide-react'
import { useAuth } from '../../lib/auth'
import { useI18n } from '../../lib/i18n'
import AuthShell from '../../components/AuthShell'
import InstallApp from '../../components/InstallApp'
import { Alert, PasswordInput } from '../../components/ui'

export default function Login() {
  const { establishment, login } = useAuth()
  const { t } = useI18n()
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
      await login(email, password)
    } catch (err) {
      setError(err instanceof Error ? err.message : t('Não foi possível entrar.'))
    } finally {
      setBusy(false)
    }
  }

  return (
    <AuthShell
      title={t('Entrar')}
      subtitle={t('Acesse a agenda do seu estabelecimento.')}
      footer={<>{t('Ainda não tem conta?')} <Link to="/admin/cadastro" className="font-semibold">{t('Criar conta grátis')}</Link></>}
      extra={<InstallApp surface="musgo" />}
    >
      <form onSubmit={submit} className="flex flex-col gap-4">
        <label className="field-label">
          {t('E-mail')}
          <input className="field" type="email" autoComplete="email" value={email} onChange={(e) => setEmail(e.target.value)} required />
        </label>
        <label className="field-label">
          {t('Senha')}
          <PasswordInput autoComplete="current-password" value={password} onChange={(e) => setPassword(e.target.value)} required />
        </label>
        {error && <Alert>{error}</Alert>}
        <button type="submit" disabled={busy} className="btn-primary mt-2 justify-between">
          {busy ? t('Entrando…') : t('Entrar')}
          <span className="btn-dot">{busy ? <Loader2 size={16} className="animate-spin" /> : <ArrowRight size={16} />}</span>
        </button>
      </form>
    </AuthShell>
  )
}
