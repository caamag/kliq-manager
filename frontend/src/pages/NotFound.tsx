import { Link } from 'react-router-dom'
import { useI18n } from '../lib/i18n'
import LanguageSwitcher from '../components/LanguageSwitcher'

export default function NotFound({ message }: { message?: string }) {
  const { t } = useI18n()
  return (
    <main className="bg-kliq flex min-h-svh flex-col items-center justify-center gap-6 px-4 text-center">
      <img src="/logos/kliq-simbolo-sem-fundo.svg" alt="" className="h-16 w-16" />
      <h1 className="text-3xl font-bold">{t('Peça fora do lugar')}</h1>
      <p className="max-w-md text-ardosia">{message ?? t('Esta página não existe.')}</p>
      <Link to="/admin" className="btn-secondary">{t('Ir para o kliq manager')}</Link>
      <LanguageSwitcher tone="light" />
    </main>
  )
}
