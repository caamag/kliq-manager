import { screen, waitFor, within } from '@testing-library/react'
import { describe, expect, it, vi } from 'vitest'
import { authHandlers, mockApi, professionals, renderApp, services, status } from '../../test/utils'

function mockTeam(over: { pros?: unknown[]; svcs?: unknown[]; putPro?: () => unknown } = {}) {
  return mockApi([
    ...authHandlers,
    { path: '/services', reply: () => over.svcs ?? services },
    { path: '/professionals', reply: () => over.pros ?? professionals },
    { method: 'POST', path: '/services', reply: (c) => ({ id: 'svc-new', ...(c.body as object) }) },
    { method: 'PUT', path: /^\/services\//, reply: (c) => c.body },
    { method: 'DELETE', path: /^\/services\/svc-1/, reply: () => ({ deactivated: true }) },
    { method: 'DELETE', path: /^\/services\//, reply: () => ({ deleted: true }) },
    { method: 'POST', path: '/professionals', reply: (c) => ({ id: 'pro-new', ...(c.body as object) }) },
    { method: 'PUT', path: /^\/professionals\//, reply: over.putPro ?? ((c) => c.body) },
    { method: 'DELETE', path: /^\/professionals\//, reply: () => ({ deleted: true }) },
  ])
}

describe('Equipe e serviços', () => {
  it('mostra métricas, catálogo, profissionais e escala', async () => {
    mockTeam()
    renderApp('/admin/equipe')
    expect(await screen.findByText('Serviços ativos')).toBeInTheDocument()
    expect(screen.getAllByText('Corte masculino').length).toBeGreaterThan(0)
    expect(screen.getByText('inativo')).toBeInTheDocument()
    expect(screen.getByText('Quem faz o quê')).toBeInTheDocument()
    expect(screen.getByText('Escala da semana')).toBeInTheDocument()
    expect(screen.getAllByText(/Vaga \d de 5/)).toHaveLength(3)
    // "Pigmentação" (inativo) não conta na cobertura
    expect(screen.getByText('2/2')).toBeInTheDocument()
  })

  it('liga e desliga serviço de um profissional na tabela', async () => {
    const { calls } = mockTeam()
    const { user } = renderApp('/admin/equipe')
    const cell = await screen.findByRole('button', { name: 'Diego Santos não faz Barba' })
    await user.click(cell)
    expect(await screen.findByRole('button', { name: 'Diego Santos faz Barba' })).toHaveAttribute('aria-pressed', 'true')
    const put = calls.find((c) => c.method === 'PUT' && c.path === '/professionals/pro-2')!
    expect(put.body).toMatchObject({ serviceIds: ['svc-1', 'svc-2'] })

    await user.click(screen.getByRole('button', { name: 'Rafael Oliveira faz Corte masculino' }))
    await waitFor(() => expect(calls.filter((c) => c.method === 'PUT').length).toBe(2))
  })

  it('erro ao atualizar a tabela mostra aviso', async () => {
    mockTeam({ putPro: () => status(400, { message: 'Serviço inválido.' }) })
    const { user } = renderApp('/admin/equipe')
    await user.click(await screen.findByRole('button', { name: 'Diego Santos não faz Barba' }))
    expect(await screen.findByText('Serviço inválido.')).toBeInTheDocument()
  })

  it('cria e edita serviço pelo formulário', async () => {
    const { calls } = mockTeam()
    const { user } = renderApp('/admin/equipe')
    await user.click(await screen.findByRole('button', { name: /Novo serviço/ }))
    let dialog = within(await screen.findByRole('dialog'))
    await user.type(dialog.getByLabelText('Nome'), 'Sobrancelha')
    await user.selectOptions(dialog.getByLabelText('Duração'), '15')
    await user.type(dialog.getByLabelText('Preço (R$)'), ',')
    await user.click(dialog.getByRole('button', { name: /Salvar serviço/ }))
    expect(await dialog.findByText('Informe um preço válido.')).toBeInTheDocument()
    await user.clear(dialog.getByLabelText('Preço (R$)'))
    await user.type(dialog.getByLabelText('Preço (R$)'), '20,00')
    await user.click(dialog.getByRole('button', { name: /Salvar serviço/ }))
    await waitFor(() => expect(calls.some((c) => c.method === 'POST' && c.path === '/services')).toBe(true))
    expect(calls.find((c) => c.method === 'POST')!.body).toMatchObject({ name: 'Sobrancelha', durationMin: 15, priceCents: 2000, active: true })

    await user.click(await screen.findByRole('button', { name: 'Editar Barba' }))
    dialog = within(await screen.findByRole('dialog'))
    expect(dialog.getByLabelText('Nome')).toHaveValue('Barba')
    await user.click(dialog.getByLabelText(/Disponível para agendamento/))
    await user.click(dialog.getByRole('button', { name: /Salvar serviço/ }))
    await waitFor(() => expect(calls.some((c) => c.method === 'PUT' && c.path === '/services/svc-2')).toBe(true))
  })

  it('remove serviço (com histórico vira inativo) e profissional', async () => {
    const { calls } = mockTeam()
    vi.spyOn(window, 'confirm').mockReturnValue(true)
    const alertSpy = vi.spyOn(window, 'alert').mockImplementation(() => {})
    const { user } = renderApp('/admin/equipe')
    await user.click(await screen.findByRole('button', { name: 'Remover Corte masculino' }))
    await waitFor(() => expect(alertSpy).toHaveBeenCalled())
    await user.click(screen.getByRole('button', { name: 'Remover Diego Santos' }))
    await waitFor(() => expect(calls.some((c) => c.method === 'DELETE' && c.path === '/professionals/pro-2')).toBe(true))
  })

  it('cadastra profissional com escala e valida campos', async () => {
    const { calls } = mockTeam()
    const { user } = renderApp('/admin/equipe')
    await user.click(await screen.findByRole('button', { name: /Adicionar profissional/ }))
    const dialog = within(await screen.findByRole('dialog'))
    await user.type(dialog.getByLabelText('Nome'), 'Bruno Ferreira')
    await user.type(dialog.getByLabelText('Telefone'), '119')
    await user.click(dialog.getByRole('button', { name: /Salvar profissional/ }))
    expect(await dialog.findByText('Informe um telefone válido com DDD.')).toBeInTheDocument()
    await user.type(dialog.getByLabelText('Telefone'), '87654321')
    await user.type(dialog.getByLabelText('E-mail'), 'bruno@exemplo')
    await user.click(dialog.getByRole('button', { name: /Salvar profissional/ }))
    expect(await dialog.findByText('Informe um e-mail válido.')).toBeInTheDocument()
    await user.type(dialog.getByLabelText('E-mail'), '.com')

    await user.click(dialog.getByRole('button', { name: 'Barba' }))
    // liga o sábado e coloca fim antes do início na segunda
    await user.click(dialog.getByRole('checkbox', { name: 'Sáb' }))
    const seg = dialog.getByLabelText('Fim Seg')
    await user.clear(seg)
    await user.type(seg, '08:00')
    await user.click(dialog.getByRole('button', { name: /Salvar profissional/ }))
    expect(await dialog.findByText(/início precisa ser antes do fim/)).toBeInTheDocument()
    await user.clear(seg)
    await user.type(seg, '18:00')
    await user.click(dialog.getByRole('checkbox', { name: /Ativo/ }))
    await user.click(dialog.getByRole('button', { name: /Salvar profissional/ }))

    await waitFor(() => expect(calls.some((c) => c.method === 'POST' && c.path === '/professionals')).toBe(true))
    const body = calls.find((c) => c.method === 'POST' && c.path === '/professionals')!.body as { shifts: { weekday: number }[]; serviceIds: string[]; active: boolean }
    expect(body.serviceIds).toEqual(['svc-2'])
    expect(body.active).toBe(false)
    expect(body.shifts.map((s) => s.weekday)).toEqual([1, 2, 3, 4, 5, 6])
  })

  it('edita profissional existente e mostra erro da API', async () => {
    mockTeam({ putPro: () => status(400, { message: 'Só um turno por dia da semana.' }) })
    const { user } = renderApp('/admin/equipe')
    await user.click(await screen.findByRole('button', { name: 'Editar Rafael Oliveira' }))
    const dialog = within(await screen.findByRole('dialog'))
    expect(dialog.getByLabelText('Nome')).toHaveValue('Rafael Oliveira')
    await user.click(dialog.getByRole('button', { name: 'Corte masculino' }))
    await user.click(dialog.getByRole('button', { name: /Salvar profissional/ }))
    expect(await dialog.findByText('Só um turno por dia da semana.')).toBeInTheDocument()
  })

  it('catálogo vazio', async () => {
    mockTeam({ svcs: [], pros: [] })
    renderApp('/admin/equipe')
    expect(await screen.findByText(/Nenhum serviço ainda/)).toBeInTheDocument()
    expect(screen.getAllByText(/Vaga \d de 5/)).toHaveLength(5)
  })

  it('rotas antigas levam para a tela unificada', async () => {
    mockTeam()
    renderApp('/admin/servicos')
    expect(await screen.findByText('O que você oferece e quem faz')).toBeInTheDocument()
  })
})
