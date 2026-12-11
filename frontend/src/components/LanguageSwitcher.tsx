import { Globe } from 'lucide-react'
import { LANGS, useI18n } from '../lib/i18n'

/**
 * Troca de idioma: PT · EN · ES, um toque para mudar. A escolha fica salva no aparelho.
 * `tone`: fundo escuro (menu, login) ou claro (página de agendamento).
 */
export default function LanguageSwitcher({ tone = 'dark', className = '' }: { tone?: 'dark' | 'light'; className?: string }) {
  const { lang, setLang, t } = useI18n()
  const dark = tone === 'dark'
  return (
    <div
      role="radiogroup"
      aria-label={t('Idioma')}
      className={`inline-flex items-center gap-0.5 rounded-full border p-1 ${dark ? 'border-borda-escura' : 'border-borda bg-white'} ${className}`}
    >
      <Globe size={15} aria-hidden="true" className={`mx-1.5 shrink-0 ${dark ? 'text-salvia-clara' : 'text-floresta'}`} />
      {LANGS.map((l) => {
        const on = l.id === lang
        return (
          <button
            key={l.id}
            type="button"
            role="radio"
            aria-checked={on}
            aria-label={l.label}
            title={l.label}
            lang={l.locale}
            onClick={() => setLang(l.id)}
            className={`min-h-[32px] min-w-[38px] rounded-full px-2 text-xs font-semibold tracking-[0.04em] transition ${
              on
                ? dark ? 'bg-lima text-noite' : 'bg-floresta text-white'
                : dark ? 'text-salvia-clara hover:text-white' : 'text-ardosia hover:text-noite'
            }`}
          >
            {l.short}
          </button>
        )
      })}
    </div>
  )
}
