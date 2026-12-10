import { screen, waitFor } from '@testing-library/react'
import { describe, expect, it } from 'vitest'
import { authHandlers, establishment, mockApi, renderApp, status } from '../../test/utils'

const agendaHandlers = [
  ...authHandlers,
  { path: '/appointments', reply: () => [] },
  { path: '/professionals', reply: () => [] },
  { path: '/services', reply: () => [] },
]

describe('Login, cadastro e layout do admin', () => {
  it('sem sessão, o admin manda para o login', async () => {
    mockApi([])
    renderApp('/admin', { loggedIn: false })
    expect(await screen.findByRole('heading', { name: 'Entrar' })).toBeInTheDocument()
  })

  it('o login oferece baixar o Kliq', async () => {
    mockApi([])
    const { user } = renderApp('/admin/login', { loggedIn: false })
    await user.click(await screen.findByRole('button', { name: 'Baixar Kliq' }))
    expect(screen.getByRole('heading', { name: 'Instalar o Kliq' })).toBeInTheDocument()
  })

  it('entra com e-mail e senha e mostra a abertura da marca', async () => {
    const { calls } = mockApi([{ method: 'POST', path: '/auth/login', reply: () => ({ token: 'novo' }) }, ...agendaHandlers])
    const { user } = renderApp('/admin/login', { loggedIn: false })
    await user.type(screen.getByLabelText('E-mail'), 'dono@exemplo.com')
    await user.type(screen.getByLabelText('Senha'), 'senha-forte-1')
    await user.click(screen.getByRole('button', { name: /Entrar/ }))
    expect(await screen.findByRole('status', { name: 'Carregando kliq manager' })).toBeInTheDocument()
    expect(localStorage.getItem('kliq.token')).toBe('novo')
    expect(calls[0].body).toEqual({ email: 'dono@exemplo.com', password: 'senha-forte-1' })
  })

  it('mostra erro de login', async () => {
    mockApi([{ method: 'POST', path: '/auth/login', reply: () => status(401, { message: 'E-mail ou senha incorretos.' }) }])
    const { user } = renderApp('/admin/login', { loggedIn: false })
    await user.type(screen.getByLabelText('E-mail'), 'dono@exemplo.com')
    await user.type(screen.getByLabelText('Senha'), 'errada')
    await user.click(screen.getByRole('button', { name: /Entrar/ }))
    expect(await screen.findByText('E-mail ou senha incorretos.')).toBeInTheDocument()
  })

  it('cria conta e trata erro de cadastro', async () => {
    let attempt = 0
    mockApi([
      { method: 'POST', path: '/auth/register', reply: () => (attempt++ === 0 ? status(409, { message: 'Já existe uma conta com este e-mail.' }) : { token: 'novo' }) },
      ...agendaHandlers,
    ])
    const { user } = renderApp('/admin/cadastro', { loggedIn: false })
    await user.type(screen.getByLabelText('Nome do estabelecimento'), 'Studio Bella')
    await user.type(screen.getByLabelText('E-mail'), 'bella@exemplo.com')
    await user.type(screen.getByLabelText(/^Senha/), 'senha-forte-1')
    // Confirmação diferente: avisa e não envia
    await user.type(screen.getByLabelText(/Confirmar senha/), 'senha-forte-2')
    expect(screen.getByText('As senhas não conferem.')).toBeInTheDocument()
    await user.click(screen.getByRole('button', { name: /Criar conta/ }))
    expect(screen.getByText(/As senhas não conferem. Digite/)).toBeInTheDocument()
    await user.clear(screen.getByLabelText(/Confirmar senha/))
    await user.type(screen.getByLabelText(/Confirmar senha/), 'senha-forte-1')
    expect(screen.getByText('As senhas conferem.')).toBeInTheDocument()
    await user.click(screen.getByRole('button', { name: /Criar conta/ }))
    expect(await screen.findByText('Já existe uma conta com este e-mail.')).toBeInTheDocument()
    await user.click(screen.getByRole('button', { name: /Criar conta/ }))
    await waitFor(() => expect(localStorage.getItem('kliq.token')).toBe('novo'))
  })

  it('logado, login e cadastro redirecionam para o admin', async () => {
    mockApi(agendaHandlers)
    renderApp('/admin/cadastro')
    expect(await screen.findByRole('navigation', { name: 'Menu principal' })).toBeInTheDocument()
  })

  it('menu, sair e token inválido', async () => {
    mockApi(agendaHandlers)
    const { user } = renderApp('/admin')
    expect(await screen.findByText(establishment.email)).toBeInTheDocument()
    // o menu do celular abre em tela cheia, trava a rolagem e fecha pelo X ou pelo Esc
    await user.click(screen.getByRole('button', { name: 'Abrir menu' }))
    expect(screen.getByRole('button', { name: 'Abrir menu' })).toHaveAttribute('aria-expanded', 'true')
    expect(document.documentElement).toHaveClass('scroll-lock')
    await user.click(screen.getByRole('button', { name: 'Fechar menu' }))
    expect(document.documentElement).not.toHaveClass('scroll-lock')
    await user.click(screen.getByRole('button', { name: 'Abrir menu' }))
    await user.keyboard('{Escape}')
    expect(screen.getByRole('button', { name: 'Abrir menu' })).toHaveAttribute('aria-expanded', 'false')
    await user.click(screen.getByRole('button', { name: 'Abrir menu' }))
    await user.click(screen.getByRole('button', { name: 'Sair' }))
    expect(await screen.findByRole('heading', { name: 'Entrar' })).toBeInTheDocument()
    expect(localStorage.getItem('kliq.token')).toBeNull()
  })

  it('sessão expirada volta para o login', async () => {
    mockApi([{ path: '/establishment', reply: () => status(401, { message: 'Sessão expirada.' }) }])
    renderApp('/admin')
    expect(await screen.findByRole('heading', { name: 'Entrar' })).toBeInTheDocument()
  })

  it('rota desconhecida mostra não encontrado e / vai para o admin', async () => {
    mockApi([])
    const a = renderApp('/qualquer-coisa', { loggedIn: false })
    expect(await screen.findByText('Peça fora do lugar')).toBeInTheDocument()
    a.unmount()
    renderApp('/', { loggedIn: false })
    expect(await screen.findByRole('heading', { name: 'Entrar' })).toBeInTheDocument()
  })
})
