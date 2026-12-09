import { useState, type ReactNode } from 'react'
import { createPortal } from 'react-dom'
import { Download, EllipsisVertical, Share } from 'lucide-react'
import { installGuide, promptInstall, useInstall, type InstallGuide } from '../lib/install'
import { Modal } from './ui'

const STEPS: Record<InstallGuide, { intro?: string; steps: ReactNode[] }> = {
  ios: {
    steps: [
      <>Toque em <strong>Compartilhar</strong> <Share size={16} className="inline align-[-3px]" aria-label="(ícone de compartilhar)" /> na barra do navegador.</>,
      <>Role a lista e toque em <strong>Adicionar à Tela de Início</strong>.</>,
      <>Toque em <strong>Adicionar</strong>. O Kliq aparece na sua tela inicial como um app.</>,
    ],
  },
  android: {
    steps: [
      <>Abra o menu do navegador <EllipsisVertical size={16} className="inline align-[-3px]" aria-label="(três pontinhos)" />.</>,
      <>Toque em <strong>Instalar app</strong> ou <strong>Adicionar à tela inicial</strong>.</>,
      <>Confirme. O Kliq aparece junto com os seus outros apps.</>,
    ],
  },
  chromium: {
    intro: 'Se o Kliq já estiver instalado, o navegador mostra a opção de abrir no app.',
    steps: [
      <>Clique no ícone de instalar no fim da barra de endereço, ou abra o menu <EllipsisVertical size={16} className="inline align-[-3px]" aria-label="(três pontinhos)" />.</>,
      <>Escolha <strong>Instalar Kliq</strong>. No Chrome fica em <em>Transmitir, salvar e compartilhar</em>; no Edge, em <em>Aplicativos</em>.</>,
      <>O Kliq ganha um ícone na área de trabalho e abre em janela própria.</>,
    ],
  },
  'safari-mac': {
    steps: [
      <>No menu <strong>Arquivo</strong> do Safari, escolha <strong>Adicionar ao Dock</strong>.</>,
      <>Clique em <strong>Adicionar</strong>. O Kliq passa a abrir pelo Dock, em janela própria.</>,
    ],
  },
  firefox: {
    intro: 'O Firefox no computador não instala sites como app.',
    steps: [
      <>Abra o Kliq no <strong>Chrome</strong> ou no <strong>Edge</strong>.</>,
      <>Clique em <strong>Baixar Kliq</strong> no menu lateral.</>,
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
        Baixar Kliq
      </button>
      {/* No body: fora de áreas escuras (.on-dark) que mudariam as cores do modal */}
      {createPortal(<Modal open={!!guide} title="Instalar o Kliq" size="sm" onClose={() => setHelp(null)}
        footer={<button type="button" className="btn-primary btn-plain" onClick={() => setHelp(null)}>Entendi</button>}
      >
        {guide && (
          <div className="flex flex-col gap-4">
            <p className="text-ardosia">Instale o Kliq para abrir direto da tela inicial, em tela cheia, sem procurar o link.</p>
            {guide.intro && <p className="text-sm text-ardosia">{guide.intro}</p>}
            <ol className="flex flex-col gap-3">
              {guide.steps.map((step, i) => (
                <li key={i} className="flex gap-3">
                  <span className="inline-flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-broto text-sm font-semibold text-floresta">{i + 1}</span>
                  <span className="pt-0.5">{step}</span>
                </li>
              ))}
            </ol>
          </div>
        )}
      </Modal>, document.body)}
    </>
  )
}
