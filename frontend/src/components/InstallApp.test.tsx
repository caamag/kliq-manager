import { act, render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { installGuide, resetInstallState } from '../lib/install'
import InstallApp from './InstallApp'

function firePrompt(outcome: 'accepted' | 'dismissed' = 'accepted') {
  const e = Object.assign(new Event('beforeinstallprompt', { cancelable: true }), {
    prompt: vi.fn(() => Promise.resolve()),
    userChoice: Promise.resolve({ outcome }),
  })
  act(() => { window.dispatchEvent(e) })
  return e
}

describe('Baixar Kliq', () => {
  beforeEach(() => resetInstallState())

  it('abre a janela de instalação do navegador quando ela está disponível', async () => {
    render(<InstallApp />)
    const e = firePrompt('accepted')
    expect(e.defaultPrevented).toBe(true)

    await userEvent.click(screen.getByRole('button', { name: 'Baixar Kliq' }))
    expect(e.prompt).toHaveBeenCalledOnce()
    // Instalado: o botão some
    expect(screen.queryByRole('button', { name: 'Baixar Kliq' })).not.toBeInTheDocument()
  })

  it('mostra o passo a passo quando o navegador não oferece a janela', async () => {
    render(<InstallApp />)
    await userEvent.click(screen.getByRole('button', { name: 'Baixar Kliq' }))
    expect(screen.getByRole('heading', { name: 'Instalar o Kliq' })).toBeInTheDocument()
    expect(screen.getByRole('list')).toBeInTheDocument()
  })

  it('some quando o Kliq instalado é aberto como app', () => {
    act(() => { window.dispatchEvent(new Event('appinstalled')) })
    render(<InstallApp />)
    expect(screen.queryByRole('button', { name: 'Baixar Kliq' })).not.toBeInTheDocument()
  })

  it('escolhe o passo a passo pelo navegador', () => {
    expect(installGuide('Mozilla/5.0 (iPhone; CPU iPhone OS 17_5 like Mac OS X) AppleWebKit/605.1.15 Version/17.5 Mobile/15E148 Safari/604.1', 5)).toBe('ios')
    expect(installGuide('Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/605.1.15 Version/17.5 Safari/605.1.15', 5)).toBe('ios')
    expect(installGuide('Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/605.1.15 Version/17.5 Safari/605.1.15', 0)).toBe('safari-mac')
    expect(installGuide('Mozilla/5.0 (Linux; Android 14; Pixel 8) AppleWebKit/537.36 Chrome/126.0 Mobile Safari/537.36', 5)).toBe('android')
    expect(installGuide('Mozilla/5.0 (Windows NT 10.0; Win64; x64; rv:128.0) Gecko/20100101 Firefox/128.0', 0)).toBe('firefox')
    expect(installGuide('Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 Chrome/126.0 Safari/537.36 Edg/126.0', 0)).toBe('chromium')
  })
})
