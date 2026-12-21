import { screen, waitFor, within } from '@testing-library/react'
import { describe, expect, it, vi } from 'vitest'
import { addDays, weekdayOf } from '../../lib/format'
import { authHandlers, confirmDialog, mockApi, professionals, renderApp, services, status, today, wideScreen } from '../../test/utils'

function mockTeam(over: { pros?: unknown[]; svcs?: unknown[]; putPro?: () => unknown; timeOff?: unknown[]; addOff?: (c: { body: unknown }) => unknown; limit?: number } = {}) {
  return mockApi([
    ...authHandlers,
    {
      path: '/billing/status',
      reply: () => ({
        enabled: true, plan: null, period: null, expiresAt: null, active: false, inGrace: false, autoRenew: false, subscription: false,
        seats: { included: 5, extra: (over.limit ?? 5) - 5, limit: over.limit ?? 5, packs: [] },
      }),
    },
    { path: '/professionals/time-off', reply: () => over.timeOff ?? [] },
    { method: 'POST', path: '/professionals/time-off', reply: over.addOff ?? ((c) => ({ id: 'off-new', ...(c.body as object) })) },
    { method: 'DELETE', path: /^\/professionals\/time-off\//, reply: () => ({ deleted: true }) },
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
    const { user } = renderApp('/admin/equipe')
    await user.click(await screen.findByRole('button', { name: 'Remover Corte masculino' }))
    await confirmDialog(user, 'Remover serviço')
    expect(await screen.findByText(/foi desativado em vez de apagado/)).toBeInTheDocument()
    // voltar não remove nada
    await user.click(screen.getByRole('button', { name: 'Remover Diego Santos' }))
    await confirmDialog(user, 'Voltar')
    expect(calls.some((c) => c.method === 'DELETE' && c.path === '/professionals/pro-2')).toBe(false)
    await user.click(screen.getByRole('button', { name: 'Remover Diego Santos' }))
    await confirmDialog(user, 'Remover profissional')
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
    // senha de acesso obrigatória ao criar
    await user.click(dialog.getByRole('button', { name: /Salvar profissional/ }))
    expect(await dialog.findByText(/senha de acesso precisa ter pelo menos 8/)).toBeInTheDocument()
    await user.type(dialog.getByLabelText('Senha de acesso'), 'senha-do-bruno')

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
    expect(body).toMatchObject({ email: 'bruno@exemplo.com', phone: '(11) 98765-4321', password: 'senha-do-bruno' })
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

describe('Folgas avulsas', () => {
  const offs = [
    { id: 'off-1', professionalId: 'pro-1', professionalName: 'Rafael Oliveira', date: today, reason: 'Consulta médica' },
    { id: 'off-2', professionalId: 'pro-2', professionalName: 'Diego Santos', date: addDays(today, 3), reason: null },
  ]

  it('lista as próximas folgas e marca quem está de folga hoje', async () => {
    mockTeam({ timeOff: offs })
    renderApp('/admin/equipe')
    expect(await screen.findByText('Próximas folgas')).toBeInTheDocument()
    expect(screen.getByText('Hoje · Consulta médica')).toBeInTheDocument()
    expect(screen.getByText('De folga hoje')).toBeInTheDocument()
    expect(screen.getByRole('button', { name: `Desmarcar folga de Diego Santos em ${offs[1].date}` })).toBeInTheDocument()
  })

  it('marca uma folga para um dia específico', async () => {
    const { calls } = mockTeam()
    const { user } = renderApp('/admin/equipe')
    expect(await screen.findByText(/Nenhuma folga marcada/)).toBeInTheDocument()
    await user.selectOptions(screen.getByLabelText('Profissional'), 'pro-2')
    // Diego só trabalha seg–qua: um domingo mostra o aviso
    const sunday = [1, 2, 3, 4, 5, 6, 7].map((n) => addDays(today, n)).find((d) => weekdayOf(d) === 0)!
    const day = screen.getByLabelText('Dia da folga')
    await user.clear(day)
    await user.type(day, sunday)
    expect(screen.getByText(/já não trabalha neste dia/)).toBeInTheDocument()
    await user.type(screen.getByLabelText(/Motivo/), '  Curso ')
    await user.click(screen.getByRole('button', { name: /Marcar folga/ }))
    expect(await screen.findByText(/Folga marcada para/)).toBeInTheDocument()
    expect(calls.find((c) => c.method === 'POST' && c.path === '/professionals/time-off')!.body).toEqual({ professionalId: 'pro-2', date: sunday, reason: 'Curso' })
  })

  it('mostra o motivo quando a folga é recusada e desmarca folga', async () => {
    const { calls } = mockTeam({ timeOff: offs, addOff: () => status(409, { message: 'Há 2 agendamento(s) confirmado(s) com este profissional neste dia.' }) })
    const { user } = renderApp('/admin/equipe')
    await user.click(await screen.findByRole('button', { name: /Marcar folga/ }))
    expect(await screen.findByText(/Há 2 agendamento/)).toBeInTheDocument()

    await user.click(screen.getByRole('button', { name: `Desmarcar folga de Rafael Oliveira em ${today}` }))
    await confirmDialog(user, 'Desmarcar folga')
    await waitFor(() => expect(calls.some((c) => c.method === 'DELETE' && c.path === '/professionals/time-off/off-1')).toBe(true))
  })
})

describe('Equipe e serviços no desktop', () => {
  it('mostra a matriz e a escala em tabela e liga serviço pelo quadrado', async () => {
    wideScreen()
    const { calls } = mockTeam()
    const { user } = renderApp('/admin/equipe')
    expect(await screen.findByText(/Clique num quadrado/)).toBeInTheDocument()
    expect(screen.getAllByRole('table').length).toBeGreaterThanOrEqual(2)
    await user.click(screen.getByRole('button', { name: 'Diego Santos não faz Barba' }))
    await waitFor(() => expect(calls.some((c) => c.method === 'PUT' && c.path === '/professionals/pro-2')).toBe(true))
  })

  it('no limite da equipe, o botão abre o aviso e leva para aumentar o time', async () => {
    const five = Array.from({ length: 5 }, (_, i) => ({ ...professionals[0], id: `pro-${i}`, name: `Pessoa ${i + 1}`, email: `p${i}@x.com` }))
    const { calls } = mockTeam({ pros: five })
    const { user } = renderApp('/admin/equipe')
    expect((await screen.findAllByText('Pessoa 5')).length).toBeGreaterThan(0)
    expect(screen.queryByText(/Vaga \d de 5/)).not.toBeInTheDocument()

    const add = screen.getByRole('button', { name: /^Adicionar profissional/ })
    expect(add).toBeEnabled()
    await user.click(add)
    let dialog = within(await screen.findByRole('dialog', { name: 'Sua equipe está completa' }))
    expect(dialog.getByText('Você atingiu o limite de 5 profissionais.')).toBeInTheDocument()
    expect(dialog.getByText(/R\$\s?8,99 por mês/)).toBeInTheDocument()
    await user.click(dialog.getByRole('button', { name: 'Cancelar' }))
    await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument())
    expect(calls.some((c) => c.method === 'POST' && c.path === '/professionals')).toBe(false)

    // Atalho na lista também abre o aviso
    await user.click(screen.getByRole('button', { name: /Aumentar minha equipe/ }))
    dialog = within(await screen.findByRole('dialog', { name: 'Sua equipe está completa' }))
    await user.click(dialog.getByRole('button', { name: /Aumentar time/ }))
    expect(await screen.findByRole('heading', { name: 'Aumente sua equipe' })).toBeInTheDocument()
  })

  it('com vagas extras pagas, o limite sobe; sem vaga, o profissional sai do agendamento', async () => {
    const pros = [...professionals, { ...professionals[0], id: 'pro-9', name: 'Sem Vaga', email: 'sv@x.com', bookable: false }]
    mockTeam({ pros, limit: 7 })
    const { user } = renderApp('/admin/equipe')
    expect((await screen.findAllByText('Sem Vaga')).length).toBeGreaterThan(0)
    expect(screen.getAllByText(/Vaga \d de 7/)).toHaveLength(4)
    expect(screen.getByText('Fora do agendamento')).toBeInTheDocument()
    await user.click(screen.getByRole('button', { name: /^Adicionar profissional/ }))
    expect(await screen.findByRole('dialog', { name: 'Novo profissional' })).toBeInTheDocument()
  })
})
