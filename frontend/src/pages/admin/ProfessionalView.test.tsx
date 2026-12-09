import { screen, waitFor, within } from '@testing-library/react'
import { describe, expect, it } from 'vitest'
import { appointment, authHandlers, mockApi, proHandlers, proMe, renderApp, status } from '../../test/utils'

function mockPro(extra: Parameters<typeof mockApi>[0] = []) {
  return mockApi([
    ...extra,
    ...proHandlers,
    {
      path: '/appointments',
      reply: () => [
        appointment(),
        appointment({ id: 'appt-2', code: 'KQ-ZZZZZ', status: 'CANCELLED', customerName: 'Pedro Alves', start: '11:00', end: '11:30' }),
      ],
    },
  ])
}

describe('Visão do profissional', () => {
  it('mostra só o menu do profissional e a própria agenda, sem ações de admin', async () => {
    const { calls } = mockPro()
    renderApp('/admin')

    expect(await screen.findByRole('heading', { name: 'Seus atendimentos' })).toBeInTheDocument()
    const nav = within(screen.getByRole('navigation', { name: 'Menu principal' }))
    for (const item of ['Minha agenda', 'Funcionamento', 'Link e QR code', 'Estabelecimento', 'Meu perfil']) {
      expect(nav.getByRole('link', { name: item })).toBeInTheDocument()
    }
    for (const item of ['Equipe e serviços', 'Produtos', 'Resultados']) {
      expect(nav.queryByRole('link', { name: item })).not.toBeInTheDocument()
    }
    expect(nav.getByText('Profissional · Barbearia Centro')).toBeInTheDocument()

    // agenda completa, com cancelados, e só leitura
    expect(await screen.findByText('Lucas Martins')).toBeInTheDocument()
    expect(screen.getByText('Pedro Alves')).toBeInTheDocument()
    expect(screen.queryByRole('button', { name: /Novo agendamento/ })).not.toBeInTheDocument()
    expect(screen.queryByRole('button', { name: /Cancelar agendamento de/ })).not.toBeInTheDocument()
    expect(screen.queryByLabelText('Profissional')).not.toBeInTheDocument()
    expect(calls.some((c) => c.path === '/professionals' || c.path === '/services')).toBe(false)
  })

  it('telas do admin voltam para a agenda', async () => {
    mockPro()
    renderApp('/admin/produtos')
    expect(await screen.findByRole('heading', { name: 'Seus atendimentos' })).toBeInTheDocument()
  })

  it('funcionamento e estabelecimento só para ver', async () => {
    mockPro()
    const { user } = renderApp('/admin/funcionamento')
    expect(await screen.findByRole('heading', { name: 'Dias e horários' })).toBeInTheDocument()
    expect(screen.getByRole('note')).toHaveTextContent('Somente visualização')
    expect(screen.queryByRole('button', { name: /Salvar horários/ })).not.toBeInTheDocument()
    expect(screen.queryByRole('button', { name: /Copiar segunda/ })).not.toBeInTheDocument()
    expect(screen.getAllByLabelText('Abre')[0]).toBeDisabled()

    await user.click(screen.getByRole('link', { name: 'Estabelecimento' }))
    expect(await screen.findByLabelText('Nome do estabelecimento')).toBeDisabled()
    expect(screen.queryByRole('button', { name: /Salvar alterações/ })).not.toBeInTheDocument()

    // QR code continua disponível para baixar
    await user.click(screen.getByRole('link', { name: 'Link e QR code' }))
    expect(await screen.findByRole('button', { name: /Baixar cartaz em PDF/ })).toBeInTheDocument()
    expect(screen.queryByText(/Para mudar o final do link/)).not.toBeInTheDocument()
  })

  it('edita o próprio perfil e troca a senha', async () => {
    const { calls } = mockPro([
      {
        method: 'PUT',
        path: '/me',
        reply: (c) => ({ ...proMe(), professional: { ...proMe().professional, ...(c.body as object) } }),
      },
      { method: 'POST', path: '/me/password', reply: (c) => ((c.body as { currentPassword: string }).currentPassword === 'certa-123' ? { token: 'token-novo' } : status(400, { message: 'A senha atual não confere.' })) },
    ])
    const { user } = renderApp('/admin/perfil')

    const name = await screen.findByLabelText('Nome')
    await user.clear(name)
    await user.type(name, 'Rafael O.')
    // tira a barba dos serviços
    const services = within(screen.getByRole('group', { name: 'Serviços que executo' }))
    expect(services.getByRole('button', { name: /Barba/ })).toHaveAttribute('aria-pressed', 'true')
    await user.click(services.getByRole('button', { name: /Barba/ }))
    await user.click(screen.getAllByRole('button', { name: /Salvar perfil/ })[0])
    expect(await screen.findByText('Perfil salvo.')).toBeInTheDocument()
    const put = calls.find((c) => c.method === 'PUT' && c.path === '/me')!
    expect(put.body).toEqual({ name: 'Rafael O.', email: 'rafael@exemplo.com', phone: '(11) 91234-5678', serviceIds: ['svc-1'] })
    // o rodapé do menu acompanha o nome novo
    expect(within(screen.getByRole('navigation', { name: 'Menu principal' })).getByText('Rafael O.')).toBeInTheDocument()

    await user.type(screen.getByLabelText('Senha atual'), 'errada-12')
    await user.type(screen.getByLabelText('Nova senha'), 'nova-senha-1')
    await user.click(screen.getByRole('button', { name: /Alterar senha/ }))
    expect(await screen.findByText('A senha atual não confere.')).toBeInTheDocument()

    await user.clear(screen.getByLabelText('Senha atual'))
    await user.type(screen.getByLabelText('Senha atual'), 'certa-123')
    await user.click(screen.getByRole('button', { name: /Alterar senha/ }))
    expect(await screen.findByText(/Senha alterada/)).toBeInTheDocument()
    expect(localStorage.getItem('kliq.token')).toBe('token-novo')
  })

  it('valida e-mail e telefone no perfil', async () => {
    mockPro()
    const { user } = renderApp('/admin/perfil')
    const email = await screen.findByLabelText('E-mail (usado para entrar)')
    await user.clear(email)
    await user.type(email, 'sem-arroba')
    await user.click(screen.getAllByRole('button', { name: /Salvar perfil/ })[0])
    expect(await screen.findByText('Informe um e-mail válido.')).toBeInTheDocument()
  })

  it('o admin não tem a tela de perfil', async () => {
    mockApi([...authHandlers, { path: '/appointments', reply: () => [] }, { path: '/professionals', reply: () => [] }, { path: '/services', reply: () => [] }])
    renderApp('/admin/perfil')
    expect(await screen.findByRole('heading', { name: 'Seus agendamentos' })).toBeInTheDocument()
    expect(screen.queryByRole('link', { name: 'Meu perfil' })).not.toBeInTheDocument()
  })
})
