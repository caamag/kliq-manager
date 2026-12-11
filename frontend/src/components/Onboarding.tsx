import { useEffect, useState } from 'react'
import Joyride, { ACTIONS, EVENTS, STATUS, type CallBackProps, type Step } from 'react-joyride'
import { ArrowLeft, ArrowRight, BarChart3, CalendarDays, Clock, QrCode, Sparkles, UserRound, Users, X, type LucideIcon } from 'lucide-react'
import { useMediaQuery, useScrollLock } from './ui'
import { useI18n } from '../lib/i18n'

/**
 * Tutorial de primeiro acesso.
 * Desktop: tour guiado pelo menu (react-joyride), que pode ser pulado a qualquer momento.
 * Celular: apresentação em slides, no máximo cinco.
 */

type Role = 'admin' | 'professional'

const key = (role: Role, id: string) => `kliq.onboarding.${role}.${id}`

export function onboardingSeen(role: Role, id: string) {
  try { return localStorage.getItem(key(role, id)) === '1' } catch { return true }
}

export function markOnboardingSeen(role: Role, id: string) {
  try { localStorage.setItem(key(role, id), '1') } catch { /* sem storage */ }
}

const target = (to: string) => `[data-tour="${to}"]`

const ADMIN_TOUR: Step[] = [
  {
    target: 'body',
    placement: 'center',
    title: 'Boas-vindas ao Kliq',
    content: 'Um passeio rápido pelo que dá para fazer aqui. Leva menos de um minuto, e você pode pular quando quiser.',
  },
  { target: target('/admin'), title: 'Agenda', content: 'Todos os agendamentos do dia, da semana e do mês, com calendário. Também dá para marcar e cancelar horários por aqui.' },
  { target: target('/admin/equipe'), title: 'Equipe e serviços', content: 'Cadastre os serviços com preço e duração, os profissionais e a escala de cada um. Cada profissional pode ter o próprio acesso.' },
  { target: target('/admin/funcionamento'), title: 'Funcionamento', content: 'Os dias e horários em que o estabelecimento abre. Os clientes só conseguem agendar dentro deles.' },
  { target: target('/admin/estabelecimento'), title: 'Estabelecimento, link e QR code', content: 'Seus dados e o link de agendamento. Envie pelo WhatsApp ou baixe o cartaz com QR code para deixar no balcão.' },
  { target: target('/admin/produtos'), title: 'Produtos', content: 'Venda produtos no balcão e acompanhe o estoque.' },
  { target: target('/admin/resultados'), title: 'Resultados', content: 'Faturamento, serviços mais pedidos e desempenho da equipe no período que você escolher.' },
  { target: target('/admin/assinatura'), title: 'Assinatura', content: 'Seu plano do Kliq e as formas de pagamento.' },
  { target: target('install'), title: 'Kliq como app', content: 'Instale o Kliq no computador ou no celular para abrir direto, sem procurar o link.' },
  { target: target('help'), title: 'Pronto!', content: 'Para ver este tutorial de novo, é só clicar aqui.' },
]

const PRO_TOUR: Step[] = [
  {
    target: 'body',
    placement: 'center',
    title: 'Boas-vindas ao Kliq',
    content: 'Um passeio rápido pela sua área. Você pode pular quando quiser.',
  },
  { target: target('/admin'), title: 'Minha agenda', content: 'Os seus atendimentos de hoje, da semana e de todo o período, inclusive os cancelados.' },
  { target: target('/admin/funcionamento'), title: 'Funcionamento', content: 'Os horários em que o estabelecimento abre.' },
  { target: target('/admin/estabelecimento'), title: 'Estabelecimento, link e QR code', content: 'Os dados do estabelecimento e o link de agendamento para enviar aos seus clientes.' },
  { target: target('/admin/perfil'), title: 'Meu perfil', content: 'Seus dados, os serviços que você executa e a sua senha.' },
  { target: target('help'), title: 'Pronto!', content: 'Para ver este tutorial de novo, é só clicar aqui.' },
]

type Slide = { icon: LucideIcon; title: string; text: string }

const ADMIN_SLIDES: Slide[] = [
  { icon: Sparkles, title: 'Boas-vindas ao Kliq', text: 'Agenda, equipe, clientes e resultados do seu estabelecimento num lugar só.' },
  { icon: CalendarDays, title: 'Sua agenda sempre à mão', text: 'Veja os atendimentos de hoje, da semana e do mês, marque horários e cancele quando precisar.' },
  { icon: Users, title: 'Equipe, serviços e horários', text: 'Cadastre serviços, profissionais e escalas, e defina quando o estabelecimento abre.' },
  { icon: QrCode, title: 'Clientes agendam sozinhos', text: 'Em Estabelecimento fica o seu link e o QR code. O cliente escolhe serviço, profissional e horário, a qualquer hora.' },
  { icon: BarChart3, title: 'Acompanhe e cresça', text: 'Venda produtos, veja o faturamento em Resultados e instale o Kliq pelo botão Baixar Kliq do menu.' },
]

const PRO_SLIDES: Slide[] = [
  { icon: Sparkles, title: 'Boas-vindas ao Kliq', text: 'Aqui você acompanha os seus atendimentos no estabelecimento.' },
  { icon: CalendarDays, title: 'Minha agenda', text: 'Seus horários de hoje, da semana e de todo o período, inclusive os cancelados.' },
  { icon: Clock, title: 'Funcionamento e link', text: 'Consulte os horários do estabelecimento e envie o link de agendamento para os seus clientes.' },
  { icon: UserRound, title: 'Meu perfil', text: 'Atualize seus dados, os serviços que você executa e a sua senha.' },
]

export default function Onboarding({ role, open, onClose }: { role: Role; open: boolean; onClose: () => void }) {
  const desktop = useMediaQuery('(min-width: 1024px)')
  useI18n()
  if (!open) return null
  return desktop
    ? <Tour steps={role === 'admin' ? ADMIN_TOUR : PRO_TOUR} onClose={onClose} />
    : <Slides slides={role === 'admin' ? ADMIN_SLIDES : PRO_SLIDES} onClose={onClose} />
}

function Tour({ steps, onClose }: { steps: Step[]; onClose: () => void }) {
  const [index, setIndex] = useState(0)
  const { t } = useI18n()
  // Itens que não estão na tela (ex.: botão de instalar quando já é app) saem do tour
  const [available] = useState(() => steps.filter((s) => {
    if (s.target === 'body') return true
    const el = document.querySelector(s.target as string)
    return !!el && el.getBoundingClientRect().width > 0
  }))

  function callback({ action, index: i, status, type }: CallBackProps) {
    if (status === STATUS.FINISHED || status === STATUS.SKIPPED || action === ACTIONS.CLOSE) {
      onClose()
      return
    }
    if (type === EVENTS.STEP_AFTER || type === EVENTS.TARGET_NOT_FOUND) {
      setIndex(i + (action === ACTIONS.PREV ? -1 : 1))
    }
  }

  return (
    <Joyride
      steps={available.map((s) => ({ disableBeacon: true, placement: 'right', ...s, title: t(s.title as string), content: t(s.content as string) }))}
      stepIndex={index}
      run
      continuous
      showProgress
      showSkipButton
      disableScrolling
      callback={callback}
      locale={{ back: t('Voltar'), close: t('Fechar'), last: t('Concluir'), next: t('Próximo'), nextLabelWithProgress: t('Próximo ({step} de {steps})'), skip: t('Pular tutorial') }}
      styles={{
        options: { primaryColor: '#195609', textColor: '#031C04', zIndex: 60, arrowColor: '#FFFFFF', overlayColor: 'rgba(3, 28, 4, 0.55)' },
        tooltip: { borderRadius: 20, padding: 20, fontFamily: 'inherit' },
        tooltipTitle: { fontSize: 18, fontWeight: 700, textAlign: 'left', margin: '0 0 6px' },
        tooltipContent: { padding: '4px 0 0', textAlign: 'left', fontSize: 15, lineHeight: 1.5, color: '#435559' },
        buttonNext: { borderRadius: 999, padding: '10px 18px', fontWeight: 600, fontSize: 14 },
        buttonBack: { color: '#195609', fontWeight: 600, fontSize: 14 },
        buttonSkip: { color: '#435559', fontSize: 14 },
        spotlight: { borderRadius: 12 },
      }}
    />
  )
}

function Slides({ slides, onClose }: { slides: Slide[]; onClose: () => void }) {
  const [i, setI] = useState(0)
  const { t } = useI18n()
  useScrollLock(true)
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && onClose()
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [onClose])

  const slide = slides[i]
  const last = i === slides.length - 1
  const Icon = slide.icon

  return (
    <div role="dialog" aria-modal="true" aria-labelledby="onboarding-title" className="fixed inset-0 z-[60] flex flex-col bg-noite text-white">
      <div className="flex items-center justify-between px-5 pt-[max(1rem,env(safe-area-inset-top))]">
        <span className="text-sm text-salvia-clara">{t('{n} de {total}', { n: i + 1, total: slides.length })}</span>
        <button type="button" onClick={onClose} className="inline-flex min-h-[44px] items-center gap-1.5 rounded-full px-3 text-sm font-semibold text-salvia-clara hover:text-white">
          {t('Pular')} <X size={16} />
        </button>
      </div>

      <div key={i} className="animate-fade-up flex flex-1 flex-col items-center justify-center gap-8 px-8 text-center">
        <div className="relative flex h-44 w-44 items-center justify-center">
          <div className="absolute inset-0 rounded-full bg-floresta/50" />
          <div className="absolute inset-6 rounded-full bg-musgo" />
          <div className="absolute right-2 top-4 h-5 w-5 rounded-full bg-lima/70" />
          <div className="absolute bottom-6 left-1 h-3 w-3 rounded-full bg-white/30" />
          <Icon size={56} className="relative text-lima" aria-hidden="true" />
        </div>
        <div className="flex max-w-sm flex-col gap-3">
          <h2 id="onboarding-title" className="text-[28px] font-bold leading-tight tracking-[-0.02em]">{t(slide.title)}</h2>
          <p className="text-salvia-clara">{t(slide.text)}</p>
        </div>
      </div>

      <div className="flex flex-col gap-5 px-5 pb-[max(1.5rem,env(safe-area-inset-bottom))]">
        <div className="flex justify-center gap-2" aria-hidden="true">
          {slides.map((_, n) => (
            <span key={n} className={`h-2 rounded-full transition-all ${n === i ? 'w-6 bg-lima' : 'w-2 bg-white/25'}`} />
          ))}
        </div>
        <div className="flex items-center gap-3">
          {i > 0 && (
            <button type="button" onClick={() => setI(i - 1)} aria-label={t('Voltar')} className="inline-flex h-12 w-12 shrink-0 items-center justify-center rounded-full border border-borda-escura text-white">
              <ArrowLeft size={18} />
            </button>
          )}
          <button
            type="button"
            onClick={() => (last ? onClose() : setI(i + 1))}
            className="inline-flex min-h-[48px] flex-1 items-center justify-between gap-3 rounded-full bg-lima py-1.5 pl-5 pr-1.5 font-semibold text-noite"
          >
            {last ? t('Começar a usar') : t('Próximo')}
            <span className="inline-flex h-[36px] w-[36px] items-center justify-center rounded-full bg-noite text-lima"><ArrowRight size={16} /></span>
          </button>
        </div>
      </div>
    </div>
  )
}
