import type { ReactNode } from 'react'
import { CalendarCheck, Check, TrendingUp } from 'lucide-react'
import { useI18n } from '../lib/i18n'
import LanguageSwitcher from './LanguageSwitcher'

/**
 * Layout de login/cadastro: cartão dividido ao meio.
 * Esquerda: ilustração clara da marca (peças do símbolo se encaixando + cartões flutuantes).
 * Direita: painel noite com o formulário. Uma curva orgânica separa os dois lados.
 */
export default function AuthShell({ title, subtitle, children, footer, extra }: {
  title: string
  subtitle: string
  children: ReactNode
  footer: ReactNode
  /** Abaixo do rodapé (ex.: botão Baixar Kliq no login) */
  extra?: ReactNode
}) {
  const { tr, t } = useI18n()
  return (
    <main className="relative flex min-h-svh items-stretch justify-center overflow-hidden bg-noite sm:items-center sm:px-4 sm:py-12">
      {/* Fundo: bolhas e brilho verde como no site */}
      <div aria-hidden="true" className="pointer-events-none absolute inset-0">
        <div className="absolute -left-40 -top-40 h-[520px] w-[520px] rounded-full bg-floresta/40 blur-[120px]" />
        <div className="absolute -bottom-48 -right-32 h-[560px] w-[560px] rounded-full bg-folha-simbolo/25 blur-[140px]" />
        <div className="absolute left-[8%] top-[14%] h-16 w-16 rounded-full bg-white/[.04]" />
        <div className="absolute bottom-[12%] left-[18%] h-28 w-28 rounded-full bg-white/[.03]" />
        <div className="absolute right-[10%] top-[10%] h-24 w-24 rounded-full bg-lima/[.06]" />
        <div className="absolute bottom-[20%] right-[6%] h-10 w-10 rounded-full bg-white/[.05]" />
      </div>

      {/* No celular ocupa a tela inteira (sem cartão); do tablet em diante vira o cartão dividido */}
      <div className="animate-fade-up relative grid min-h-svh w-full max-w-[1100px] grid-rows-[auto_1fr] overflow-hidden bg-musgo sm:min-h-0 sm:rounded-[32px] sm:shadow-[0_40px_100px_-30px_rgba(0,0,0,.6)] lg:min-h-[640px] lg:grid-cols-[1.1fr_1fr] lg:grid-rows-1">
        {/* Lado claro com ilustração */}
        <section className="bg-kliq relative flex flex-col justify-between gap-6 overflow-hidden px-6 pb-12 pt-[max(1.5rem,env(safe-area-inset-top))] sm:gap-8 sm:p-10 lg:rounded-r-none">
          <img src="/logos/kliq-manager-sem-fundo-colorido.svg" alt="kliq manager" className="enter-down relative z-10 h-9 w-auto self-start sm:h-10" />
          <Illustration />
          <div className="relative z-10 hidden max-w-sm flex-col gap-2 lg:flex">
            <p className="font-display text-2xl font-semibold leading-tight tracking-[-0.02em]">
              {tr('Aqui, todas as suas {pecas} se encaixam.', { pecas: <span className="text-floresta">{t('peças')}</span> })}
            </p>
            <p className="text-sm text-ardosia">{t('Agenda, equipe, produtos e resultados do seu estabelecimento num lugar só.')}</p>
          </div>
        </section>

        {/* Lado escuro com o formulário */}
        <section className="on-dark relative z-10 -mt-7 flex flex-col justify-start gap-7 rounded-t-[28px] bg-musgo px-6 pb-[max(2.25rem,env(safe-area-inset-bottom))] pt-9 text-white sm:mt-0 sm:justify-center sm:rounded-none sm:px-12 sm:py-9 lg:pl-6 lg:pr-14">
          {/* Curva orgânica que avança sobre o lado claro (só no desktop) */}
          <svg aria-hidden="true" className="absolute right-[calc(100%-1px)] top-0 hidden h-full w-[110px] lg:block" viewBox="0 0 110 640" preserveAspectRatio="none">
            <path d="M80 0C22 92 88 170 64 270C38 380 110 430 82 530C68 580 36 610 44 640H110V0Z" fill="#1D302C" />
          </svg>
          <LanguageSwitcher className="enter-right self-end" />
          <div className="enter-right -mt-3 flex flex-col gap-2">
            <h1 className="text-[32px] font-bold leading-tight tracking-[-0.025em] sm:text-4xl">{title}</h1>
            <p className="text-salvia-clara">{subtitle}</p>
          </div>
          <div className="enter-right">{children}</div>
          <p className="text-sm text-salvia-clara">{footer}</p>
          {extra}
        </section>
      </div>
    </main>
  )
}

const PIECES = [
  { c: '#B2E32A', a: [18, 18], b: [50, 18], tx: -46, ty: 0, d: '.2s' },
  { c: '#87C53A', a: [82, 18], b: [82, 50], tx: 0, ty: -46, d: '.32s' },
  { c: '#195609', a: [82, 82], b: [50, 82], tx: 46, ty: 0, d: '.44s' },
  { c: '#435559', a: [18, 82], b: [18, 50], tx: 0, ty: 46, d: '.56s' },
]

function Illustration() {
  const { t } = useI18n()
  return (
    <div aria-hidden="true" className="relative z-10 mx-auto flex h-[220px] w-full max-w-[440px] items-center justify-center sm:h-[300px] lg:h-[340px]">
      {/* Bolhas */}
      <div className="absolute h-[78%] w-[78%] rounded-full bg-[#E6F2D3]" />
      <div className="absolute h-[54%] w-[54%] rounded-full bg-white/70" />
      <div className="absolute left-[6%] top-[8%] h-10 w-10 rounded-full bg-white shadow-card" />
      <div className="absolute bottom-[6%] right-[10%] h-6 w-6 rounded-full bg-lima/60" />
      <div className="absolute right-[4%] top-[22%] h-4 w-4 rounded-full bg-folha/50" />

      {/* Símbolo: as peças se encaixam ao abrir a página */}
      <svg viewBox="0 0 100 100" className="relative h-[42%] w-auto overflow-visible">
        {PIECES.map((p, i) => (
          <g key={i} style={{ animation: `auth-snap .9s cubic-bezier(.34,1.56,.64,1) ${p.d} both`, ['--tx' as string]: `${p.tx}px`, ['--ty' as string]: `${p.ty}px` }}>
            <line x1={p.a[0]} y1={p.a[1]} x2={p.b[0]} y2={p.b[1]} stroke={p.c} strokeWidth={15} strokeLinecap="round" />
            <circle cx={p.a[0]} cy={p.a[1]} r={12} fill={p.c} />
            <circle cx={p.b[0]} cy={p.b[1]} r={12} fill={p.c} />
          </g>
        ))}
        <circle cx={50} cy={50} r={12} fill="#031C04" style={{ animation: 'auth-pop .6s cubic-bezier(.3,1.7,.5,1) .8s both', transformOrigin: '50px 50px' }} />
      </svg>
      <style>{`
        @keyframes auth-snap { from { opacity: 0; transform: translate(var(--tx), var(--ty)); } to { opacity: 1; transform: none; } }
        @keyframes auth-pop { from { opacity: 0; transform: scale(0); } to { opacity: 1; transform: scale(1); } }
      `}</style>

      {/* Cartões flutuantes */}
      <div className="float-y absolute left-0 top-[12%] hidden items-center gap-2.5 rounded-2xl border border-borda bg-white px-3.5 py-2.5 shadow-lift sm:flex">
        <span className="inline-flex h-8 w-8 items-center justify-center rounded-lg bg-noite"><CalendarCheck size={16} className="text-lima" /></span>
        <span className="flex flex-col leading-tight">
          <span className="text-xs font-semibold">{t('Horário reservado')}</span>
          <span className="text-[11px] text-ardosia">{t('Corte + barba')} · 14:00</span>
        </span>
      </div>
      <div className="float-y-slow absolute bottom-[8%] left-[4%] hidden items-center gap-2 rounded-full border border-borda bg-white py-1.5 pl-1.5 pr-3.5 shadow-lift sm:flex">
        <span className="inline-flex h-7 w-7 items-center justify-center rounded-full bg-lima"><Check size={14} strokeWidth={3} /></span>
        <span className="text-xs font-semibold">{t('Clique! Tudo encaixado')}</span>
      </div>
      <div className="float-y absolute right-0 top-[52%] hidden flex-col gap-1 rounded-2xl border border-borda bg-white px-3.5 py-2.5 shadow-lift sm:flex" style={{ animationDelay: '-3s' }}>
        <span className="flex items-center gap-1.5 text-[11px] font-semibold text-floresta"><TrendingUp size={13} /> {t('Resultados')}</span>
        <span className="flex h-7 items-end gap-1">
          {[40, 55, 48, 70, 85].map((h, i) => (
            <span key={i} className="w-2 rounded-t-[3px] bg-floresta" style={{ height: `${h}%`, opacity: 0.45 + i * 0.13 }} />
          ))}
        </span>
      </div>
    </div>
  )
}
