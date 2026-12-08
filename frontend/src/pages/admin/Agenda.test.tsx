import { screen, waitFor, within } from '@testing-library/react'
import { describe, expect, it, vi } from 'vitest'
import { addDays, longDate } from '../../lib/format'
import { appointment, authHandlers, mockApi, professionals, renderApp, services, today, confirmDialog } from '../../test/utils'

function mockAgenda(over: { appts?: unknown[]; pros?: unknown[]; svcs?: unknown[] } = {}) {
  return mockApi([
    ...authHandlers,
    { path: '/appointments', reply: () => over.appts ?? [appointment(), appointment({ id: 'appt-2', code: 'KQ-ZZZZZ', status: 'CANCELLED', customerName: 'Pedro Alves', start: '11:00', end: '11:30' })] },
    { path: '/appointments/slots', reply: () => [{ time: '09:00', available: false }, { time: '14:00', available: true }] },
    { method: 'POST', path: '/appointments', reply: () => appointment({ id: 'appt-3' }) },
    { method: 'PATCH', path: /\/appointments\/.+\/cancel/, reply: () => appointment({ status: 'CANCELLED' }) },
    { path: '/professionals', reply: () => over.pros ?? professionals },
    { path: '/services', reply: () => over.svcs ?? services },
  ])
}

describe('Agenda', () => {
  it('mostra métricas, colunas por profissional e cancela', async () => {
    const { calls } = mockAgenda()
    const { user } = renderApp('/admin')

    expect(await screen.findByRole('heading', { name: longDate(today) })).toBeInTheDocument()
    expect(await screen.findByText('Lucas Martins')).toBeInTheDocument()
    expect(screen.getByText('Cancelado')).toBeInTheDocument()
    expect(screen.getByText('Rafael Oliveira')).toBeInTheDocument()

    await user.click(screen.getByRole('button', { name: /Cancelar/ }))
    await confirmDialog(user, 'Cancelar agendamento')
    await waitFor(() => expect(calls.some((c) => c.method === 'PATCH' && c.path === '/appointments/appt-1/cancel')).toBe(true))
  })

  it('navega entre os dias', async () => {
    const { calls } = mockAgenda({ appts: [] })
    const { user } = renderApp('/admin')
    await screen.findByRole('heading', { name: longDate(today) })
    await user.click(screen.getByRole('button', { name: 'Próximo dia' }))
    expect(await screen.findByRole('heading', { name: longDate(addDays(today, 1)) })).toBeInTheDocument()
    await user.click(screen.getByRole('button', { name: 'Dia anterior' }))
    await user.click(screen.getByRole('button', { name: 'Dia anterior' }))
    expect(await screen.findByRole('heading', { name: longDate(addDays(today, -1)) })).toBeInTheDocument()
    await user.click(screen.getByRole('button', { name: 'Hoje' }))
    expect(await screen.findByRole('heading', { name: longDate(today) })).toBeInTheDocument()
    expect(calls.filter((c) => c.path.startsWith('/appointments?')).length).toBeGreaterThanOrEqual(3)
  })

  it('cria agendamento manual pelo modal', async () => {
    const { calls } = mockAgenda({ appts: [] })
    const { user } = renderApp('/admin')
    await user.click(await screen.findByRole('button', { name: /Novo agendamento/ }))
    const dialog = await screen.findByRole('dialog')
    const scope = within(dialog)
    await user.selectOptions(scope.getByLabelText('Profissional'), 'pro-1')
    await waitFor(() => expect(scope.getByRole('option', { name: '14:00' })).toBeInTheDocument())
    await user.selectOptions(scope.getByLabelText('Horário'), '14:00')
    await user.type(scope.getByLabelText('Nome do cliente'), 'Ana Lima')
    await user.type(scope.getByLabelText('Telefone'), '11912345678')
    await user.type(scope.getByLabelText('E-mail'), 'ana@exemplo.com')
    await user.click(scope.getByRole('button', { name: /Agendar/ }))
    await waitFor(() => expect(calls.some((c) => c.method === 'POST' && c.path === '/appointments')).toBe(true))
    const post = calls.find((c) => c.method === 'POST')!
    expect(post.body).toMatchObject({ serviceId: 'svc-1', professionalId: 'pro-1', time: '14:00', customerName: 'Ana Lima' })
  })

  it('sem cadastros mostra o passo a passo', async () => {
    mockAgenda({ appts: [], pros: [], svcs: [] })
    renderApp('/admin')
    expect(await screen.findByText('Vamos montar a sua agenda')).toBeInTheDocument()
  })

  it('dia sem ninguém na escala', async () => {
    mockAgenda({ appts: [], pros: [{ ...professionals[0], shifts: [] }] })
    renderApp('/admin')
    expect(await screen.findByText('Ninguém na escala neste dia')).toBeInTheDocument()
  })
})
