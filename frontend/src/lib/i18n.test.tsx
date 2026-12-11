import { render, screen, within } from '@testing-library/react'
import { describe, expect, it } from 'vitest'
import { TRANSLATIONS } from './translations'
import { detectLang, getLang, locale, missingTranslations, setLang, t, translateServer, tr } from './i18n'
import { brl, brlAmount, dayParts, longDate, longDateYear, monthName, num, weekdayName } from './format'
import { api } from './api'
import { authHandlers, mockApi, renderApp, status } from '../test/utils'

describe('i18n', () => {
  it('troca o idioma, salva a escolha e ajusta o <html lang>', () => {
    expect(getLang()).toBe('pt')
    expect(t('Salvar perfil')).toBe('Salvar perfil')
    setLang('en')
    expect(t('Salvar perfil')).toBe('Save profile')
    expect(localStorage.getItem('kliq.lang')).toBe('en')
    expect(document.documentElement.lang).toBe('en-US')
    expect(locale()).toBe('en-US')
    setLang('es')
    expect(t('Salvar perfil')).toBe('Guardar perfil')
    expect(t('Página {n} de {total}', { n: 2, total: 5 })).toBe('Página 2 de 5')
  })

  it('texto sem tradução cai no português e mantém variáveis desconhecidas', () => {
    setLang('en')
    expect(t('Texto que não existe {x}')).toBe('Texto que não existe {x}')
    expect(missingTranslations.has('Texto que não existe {x}')).toBe(true)
    missingTranslations.delete('Texto que não existe {x}')
    expect(t('Ligar para {name}', {})).toBe('Call {name}')
  })

  it('detecta o idioma salvo ou o do navegador', () => {
    localStorage.setItem('kliq.lang', 'es')
    expect(detectLang()).toBe('es')
    localStorage.setItem('kliq.lang', 'xx')
    expect(detectLang()).toBe('pt')
    Object.defineProperty(navigator, 'languages', { value: ['en-GB'], configurable: true })
    expect(detectLang()).toBe('en')
    Object.defineProperty(navigator, 'languages', { value: ['fr-FR'], configurable: true })
    expect(detectLang()).toBe('pt')
    Object.defineProperty(navigator, 'languages', { value: ['pt-BR'], configurable: true })
  })

  it('tr monta negrito, itálico e elementos no meio do texto', () => {
    setLang('en')
    const { container } = render(<p>{tr('Escolha <b>Instalar Kliq</b>. No Chrome fica em <i>Transmitir, salvar e compartilhar</i>; no Edge, em <i>Aplicativos</i>.')}</p>)
    expect(container.querySelector('strong')).toHaveTextContent('Install Kliq')
    expect(container.querySelectorAll('em')).toHaveLength(2)
    render(<p data-testid="x">{tr('Mostrando {range} de {total}', { range: <strong>1–10</strong>, total: 30 })}</p>)
    expect(screen.getByTestId('x')).toHaveTextContent('Showing 1–10 of 30')
    render(<p data-testid="y">{tr('Mostrando {range} de {total}')}</p>)
    expect(screen.getByTestId('y')).toHaveTextContent('Showing {range} of {total}')
  })

  it('traduz as mensagens de erro do servidor, inclusive as com valores', async () => {
    expect(translateServer('E-mail ou senha incorretos.')).toBe('E-mail ou senha incorretos.')
    setLang('en')
    expect(translateServer('E-mail ou senha incorretos.')).toBe('Incorrect email or password.')
    expect(translateServer('Estoque insuficiente: há 2 unidade(s) de Pomada (100g).')).toBe('Not enough stock: there are 2 unit(s) of Pomada (100g).')
    expect(translateServer('O limite é de 5 profissionais por estabelecimento.')).toBe('The limit is 5 professionals per business.')
    expect(translateServer('Mensagem nova do servidor')).toBe('Mensagem nova do servidor')

    mockApi([{ path: '/x', reply: () => status(409, { message: 'Este horário acabou de ser reservado ou não está disponível.' }) }])
    await expect(api('/x')).rejects.toThrow('This time was just booked or isn’t available.')
  })

  it('datas, meses e valores seguem o idioma', () => {
    setLang('en')
    expect(longDate('2026-12-08')).toBe('Tuesday, December 08')
    expect(longDateYear('2026-12-08')).toBe('Tuesday, December 08, 2026')
    expect(monthName('2026-12-01')).toBe('December 2026')
    expect(dayParts('2026-12-08')).toEqual({ dow: 'Tue', num: '08', month: 'Dec' })
    expect(brl(123450)).toBe('R$1,234.50')
    setLang('es')
    expect(brl(4550)).toMatch(/^45,50\sR\$$/)
    setLang('en')
    expect(brlAmount(4499)).toBe('44.99')
    expect(num(13.45)).toBe('13.5')
    setLang('es')
    expect(longDate('2026-12-08')).toBe('Martes, 08 de diciembre')
    expect(longDateYear('2026-12-08')).toBe('Martes, 08 de diciembre de 2026')
    expect(monthName('2026-12-01')).toBe('Diciembre de 2026')
    expect(weekdayName(3)).toBe('Miércoles')
    setLang('pt')
    expect(brlAmount(4499)).toBe('44,99')
    expect(monthName('2026-12-01')).toBe('Dezembro de 2026')
  })

  it('todo texto passado a t()/tr() no código tem inglês e espanhol', () => {
    const files = import.meta.glob(['../**/*.{ts,tsx}', '!../**/*.test.{ts,tsx}', '!./i18n.tsx', '!./translations.ts', '!../test/**'], { query: '?raw', import: 'default', eager: true }) as Record<string, string>
    const str = `'((?:[^'\\\\]|\\\\.)*)'`
    const used = new Set<string>()
    for (const src of Object.values(files)) {
      for (const m of src.matchAll(new RegExp(`\\btr?\\(\\s*${str}`, 'g'))) used.add(m[1])
      for (const m of src.matchAll(new RegExp(`\\btr?\\([^()'\\n]*?\\?\\s*${str}\\s*:\\s*${str}`, 'g'))) used.add(m[1]).add(m[2])
    }
    expect(used.size).toBeGreaterThan(400)
    expect([...used].filter((k) => !TRANSLATIONS[k])).toEqual([])
    // Mesmas variáveis em todas as línguas
    const vars = (s: string) => (s.match(/\{\w+\}/g) ?? []).sort().join()
    expect(Object.entries(TRANSLATIONS).filter(([pt, [en, es]]) => vars(pt) !== vars(en) || vars(pt) !== vars(es)).map(([k]) => k)).toEqual([])
  })
})

describe('seletor de idioma', () => {
  it('no login: troca o texto da tela na hora e lembra a escolha', async () => {
    mockApi([])
    const { user } = renderApp('/admin/login', { loggedIn: false })
    expect(await screen.findByRole('heading', { name: 'Entrar' })).toBeInTheDocument()
    const group = screen.getByRole('radiogroup', { name: 'Idioma' })
    expect(within(group).getByRole('radio', { name: 'Português' })).toHaveAttribute('aria-checked', 'true')

    await user.click(within(group).getByRole('radio', { name: 'English' }))
    expect(screen.getByRole('heading', { name: 'Sign in' })).toBeInTheDocument()
    expect(screen.getByRole('radiogroup', { name: 'Language' })).toBeInTheDocument()
    expect(localStorage.getItem('kliq.lang')).toBe('en')

    await user.click(screen.getByRole('radio', { name: 'Español' }))
    expect(screen.getByText('¿Todavía no tienes cuenta?')).toBeInTheDocument()
  })

  it('no menu do admin, em espanhol', async () => {
    mockApi([...authHandlers, { path: /^\/(appointments|professionals|services)/, reply: () => [] }])
    const { user } = renderApp('/admin')
    await screen.findByRole('heading', { name: 'Vamos montar a sua agenda' })
    await user.click(screen.getByRole('radio', { name: 'Español' }))
    expect(screen.getByRole('heading', { name: 'Armemos tu agenda' })).toBeInTheDocument()
    expect(screen.getByRole('link', { name: /Equipo y servicios/ })).toBeInTheDocument()
  })
})
