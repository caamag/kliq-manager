import { useState, type FormEvent } from 'react'
import { Link, Navigate } from 'react-router-dom'
import { ArrowRight, Loader2 } from 'lucide-react'
import { useAuth } from '../../lib/auth'
import { useI18n } from '../../lib/i18n'
import AuthShell from '../../components/AuthShell'
import { Alert, PasswordInput } from '../../components/ui'

export default function Register() {
  const { establishment, register } = useAuth()
  const { t } = useI18n()
  const [name, setName] = useState('')
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [confirm, setConfirm] = useState('')
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)

  if (establishment) return <Navigate to="/admin" replace />

  // Só avisa depois que a pessoa começou a digitar a confirmação
  const mismatch = confirm !== '' && confirm !== password

  async function submit(e: FormEvent) {
    e.preventDefault()
    if (password !== confirm) {
      setError(t('As senhas não conferem. Digite a mesma senha nos dois campos.'))
      return
    }
    setBusy(true)
    setError('')
    try {
      await register({ name: name.trim(), email, password })
    } catch (err) {
      setError(err instanceof Error ? err.message : t('Não foi possível criar a conta.'))
    } finally {
      setBusy(false)
    }
  }

  return (
    <AuthShell
      title={t('Criar conta')}
      subtitle={t('Cadastre o seu estabelecimento e comece a receber agendamentos.')}
      footer={<>{t('Já tem conta?')} <Link to="/admin/login" className="font-semibold">{t('Entrar')}</Link></>}
    >
      <form onSubmit={submit} className="flex flex-col gap-4">
        <label className="field-label">
          {t('Nome do estabelecimento')}
          <input className="field" autoComplete="organization" maxLength={80} value={name} onChange={(e) => setName(e.target.value)} placeholder={t('Ex.: Studio Bella')} required minLength={2} />
        </label>
        <label className="field-label">
          {t('E-mail')}
          <input className="field" type="email" autoComplete="email" value={email} onChange={(e) => setEmail(e.target.value)} required />
        </label>
        <label className="field-label">
          {t('Senha')}
          <PasswordInput autoComplete="new-password" minLength={8} value={password} onChange={(e) => setPassword(e.target.value)} required />
          <span className="text-xs font-normal text-salvia">{t('Pelo menos 8 caracteres.')}</span>
        </label>
        <label className="field-label">
          {t('Confirmar senha')}
          <PasswordInput
            autoComplete="new-password"
            value={confirm}
            onChange={(e) => setConfirm(e.target.value)}
            required
            aria-invalid={mismatch}
            aria-describedby="confirm-hint"
          />
          <span id="confirm-hint" className={`text-xs font-normal ${mismatch ? 'text-red-300' : 'text-salvia'}`}>
            {mismatch ? t('As senhas não conferem.') : confirm && confirm === password ? t('As senhas conferem.') : t('Digite a mesma senha de novo.')}
          </span>
        </label>
        {error && <Alert>{error}</Alert>}
        <button type="submit" disabled={busy} className="btn-primary mt-2 justify-between">
          {busy ? t('Criando conta…') : t('Criar conta')}
          <span className="btn-dot">{busy ? <Loader2 size={16} className="animate-spin" /> : <ArrowRight size={16} />}</span>
        </button>
      </form>
    </AuthShell>
  )
}
