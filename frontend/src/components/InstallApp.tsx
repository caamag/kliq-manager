import { useState } from 'react'
import { createPortal } from 'react-dom'
import { Download, EllipsisVertical, Share } from 'lucide-react'
import { useI18n } from '../lib/i18n'
import { installGuide, promptInstall, useInstall, type InstallGuide } from '../lib/install'
import { Modal } from './ui'

/** Passos em texto (traduzidos na hora de mostrar); {share} e {menu} viram os ícones do navegador */
const STEPS: Record<InstallGuide, { intro?: string; steps: string[] }> = {
  ios: {
    steps: [
      'Toque em <b>Compartilhar</b> {share} na barra do navegador.',
      'Role a lista e toque em <b>Adicionar à Tela de Início</b>.',
      'Toque em <b>Adicionar</b>. O Kliq aparece na sua tela inicial como um app.',
    ],
  },
  android: {
    steps: [
      'Abra o menu do navegador {menu}.',
      'Toque em <b>Instalar app</b> ou <b>Adicionar à tela inicial</b>.',
      'Confirme. O Kliq aparece junto com os seus outros apps.',
    ],
  },
  chromium: {
    intro: 'Se o Kliq já estiver instalado, o navegador mostra a opção de abrir no app.',
    steps: [
      'Clique no ícone de instalar no fim da barra de endereço, ou abra o menu {menu}.',
      'Escolha <b>Instalar Kliq</b>. No Chrome fica em <i>Transmitir, salvar e compartilhar</i>; no Edge, em <i>Aplicativos</i>.',
      'O Kliq ganha um ícone na área de trabalho e abre em janela própria.',
    ],
  },
  'safari-mac': {
    steps: [
      'No menu <b>Arquivo</b> do Safari, escolha <b>Adicionar ao Dock</b>.',
      'Clique em <b>Adicionar</b>. O Kliq passa a abrir pelo Dock, em janela própria.',
    ],
  },
  firefox: {
    intro: 'O Firefox no computador não instala sites como app.',
    steps: [
      'Abra o Kliq no <b>Chrome</b> ou no <b>Edge</b>.',
      'Clique em <b>Baixar Kliq</b> no menu lateral.',
    ],
  },
}

/**
 * Botão "Baixar Kliq" (menu lateral e tela de login). Some quando o Kliq já está aberto como app.
 * `surface`: fundo onde o botão fica (noite no menu, musgo no login), só muda o hover.
 */
export default function InstallApp({ surface = 'noite' }: { surface?: 'noite' | 'musgo' }) {
  const { installed } = useInstall()
  const [help, setHelp] = useState<InstallGuide | null>(null)
  const { t, tr } = useI18n()

  if (installed) return null

  const onClick = async () => {
    // Chrome/Edge: janela de instalação do navegador. Sem ela, o passo a passo.
    if (!(await promptInstall())) setHelp(installGuide())
  }

  const guide = help ? STEPS[help] : null
  return (
    <>
      <button
        type="button"
        onClick={onClick}
        className={`flex min-h-[44px] w-full items-center gap-3 rounded-xl border px-3.5 text-[15px] font-semibold text-white transition [&_svg]:text-lima ${
          surface === 'musgo' ? 'border-white/20 hover:bg-noite/40' : 'border-borda-escura hover:bg-musgo/50'
        }`}
      >
        <Download size={18} aria-hidden="true" />
        {t('Baixar Kliq')}
      </button>
      {/* No body: fora de áreas escuras (.on-dark) que mudariam as cores do modal */}
      {createPortal(<Modal open={!!guide} title={t('Instalar o Kliq')} size="sm" onClose={() => setHelp(null)}
        footer={<button type="button" className="btn-primary btn-plain" onClick={() => setHelp(null)}>{t('Entendi')}</button>}
      >
        {guide && (
          <div className="flex flex-col gap-4">
            <p className="text-ardosia">{t('Instale o Kliq para abrir direto da tela inicial, em tela cheia, sem procurar o link.')}</p>
            {guide.intro && <p className="text-sm text-ardosia">{t(guide.intro)}</p>}
            <ol className="flex flex-col gap-3">
              {guide.steps.map((step, i) => (
                <li key={i} className="flex gap-3">
                  <span className="inline-flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-broto text-sm font-semibold text-floresta">{i + 1}</span>
                  <span className="pt-0.5">{tr(step, {
                    share: <Share size={16} className="inline align-[-3px]" aria-label={t('(ícone de compartilhar)')} />,
                    menu: <EllipsisVertical size={16} className="inline align-[-3px]" aria-label={t('(três pontinhos)')} />,
                  })}</span>
                </li>
              ))}
            </ol>
          </div>
        )}
      </Modal>, document.body)}
    </>
  )
}
