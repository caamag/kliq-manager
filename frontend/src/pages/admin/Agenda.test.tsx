import { screen, waitFor, within } from '@testing-library/react'
import { describe, expect, it } from 'vitest'
import { addDays, longDate, monthName, monthRange, weekdayOf } from '../../lib/format'
import { appointment, authHandlers, confirmDialog, mockApi, professionals, renderApp, services, today } from '../../test/utils'
import { periodRange } from './Agenda'

const defaultAppts = () => [
  appointment(),
  appointment({ id: 'appt-2', code: 'KQ-ZZZZZ', status: 'CANCELLED', cancelledByCustomer: true, customerName: 'Pedro Alves', start: '11:00', end: '11:30' }),
]

function mockAgenda(over: { appts?: unknown[]; pros?: unknown[]; svcs?: unknown[] } = {}) {
  return mockApi([
    ...authHandlers,
    { path: '/appointments', reply: () => over.appts ?? defaultAppts() },
    { path: '/appointments/slots', reply: () => [{ time: '09:00', available: false }, { time: '14:00', available: true }] },
    { method: 'POST', path: '/appointments', reply: () => appointment({ id: 'appt-3' }) },
    { method: 'PATCH', path: /\/appointments\/.+\/cancel/, reply: () => appointment({ status: 'CANCELLED' }) },
    { path: '/professionals', reply: () => over.pros ?? professionals },
    { path: '/services', reply: () => over.svcs ?? services },
  ])
}

const listCalls = (calls: { path: string }[]) => calls.filter((c) => c.path.startsWith('/appointments?')).map((c) => c.path)

describe('Agenda', () => {
  it('calcula os intervalos dos filtros', () => {
    const wed = '2026-12-09'
    expect(periodRange({ kind: 'today' }, wed)).toEqual([wed, wed])
    expect(periodRange({ kind: 'week' }, wed)).toEqual(['2026-12-06', '2026-12-12'])
    expect(periodRange({ kind: 'month' }, wed)).toEqual(['2026-12-01', '2026-12-31'])
    expect(periodRange({ kind: 'all' }, wed)).toEqual(['2000-01-01', '2099-12-31'])
    expect(periodRange({ kind: 'day', date: '2026-12-20' }, wed)).toEqual(['2026-12-20', '2026-12-20'])
    expect(monthRange('2026-12-09', 1)).toEqual(['2027-01-01', '2027-01-31'])
    expect(monthRange('2027-02-10')).toEqual(['2027-02-01', '2027-02-28'])
    expect(monthName('2027-01-01')).toBe('Janeiro de 2027')
  })

  it('lista os agendamentos de hoje com métricas e cancela', async () => {
    const { calls } = mockAgenda()
    const { user } = renderApp('/admin')

    expect(await screen.findByRole('heading', { name: 'Seus agendamentos' })).toBeInTheDocument()
    expect(await screen.findByText('Lucas Martins')).toBeInTheDocument()
    expect(screen.getByText('Cancelado pelo cliente')).toBeInTheDocument()
    expect(screen.getByText('1 pelo cliente')).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Hoje' })).toHaveAttribute('aria-pressed', 'true')
    expect(listCalls(calls)).toContain(`/appointments?from=${today}&to=${today}`)

    await user.click(screen.getByRole('button', { name: 'Cancelar agendamento de Lucas Martins' }))
    await confirmDialog(user, 'Cancelar agendamento')
    await waitFor(() => expect(calls.some((c) => c.method === 'PATCH' && c.path === '/appointments/appt-1/cancel')).toBe(true))
  })

  it('troca o período e filtra por profissional', async () => {
    const { calls } = mockAgenda({
      appts: [appointment(), appointment({ id: 'appt-4', customerName: 'Bia Souza', professional: { id: 'pro-2', name: 'Diego Santos' } })],
    })
    const { user } = renderApp('/admin')
    await screen.findByText('Bia Souza')

    const filters = within(screen.getByRole('group', { name: 'Período' }))
    await user.click(filters.getByRole('button', { name: 'Esta semana' }))
    const sunday = addDays(today, -weekdayOf(today))
    await waitFor(() => expect(listCalls(calls)).toContain(`/appointments?from=${sunday}&to=${addDays(sunday, 6)}`))

    await user.click(filters.getByRole('button', { name: 'Este mês' }))
    await user.click(filters.getByRole('button', { name: 'Todos' }))
    await waitFor(() => expect(listCalls(calls)).toContain('/appointments?from=2000-01-01&to=2099-12-31'))
    expect(filters.getByRole('button', { name: 'Todos' })).toHaveAttribute('aria-pressed', 'true')

    await user.selectOptions(screen.getByLabelText('Profissional'), 'pro-2')
    expect(screen.queryByText('Lucas Martins')).not.toBeInTheDocument()
    expect(screen.getByText('Bia Souza')).toBeInTheDocument()
  })

  it('mostra o mês e o próximo no calendário e abre o dia escolhido', async () => {
    const { calls } = mockAgenda({ appts: [] })
    const { user } = renderApp('/admin')
    const cal = within((await screen.findByRole('group', { name: 'Mês do calendário' })).closest('section')!)
    expect(cal.getByRole('heading', { name: monthName(monthRange(today)[0]) })).toBeInTheDocument()

    await user.click(cal.getByRole('button', { name: 'Próximo mês' }))
    const [nFrom, nTo] = monthRange(today, 1)
    expect(await cal.findByRole('heading', { name: monthName(nFrom) })).toBeInTheDocument()
    await waitFor(() => expect(listCalls(calls)).toContain(`/appointments?from=${nFrom}&to=${nTo}`))

    await user.click(cal.getByRole('button', { name: new RegExp(`^${longDate(nFrom)}:`) }))
    await waitFor(() => expect(listCalls(calls)).toContain(`/appointments?from=${nFrom}&to=${nFrom}`))
    expect(screen.getByText(`Nenhum agendamento ${longDate(nFrom)}.`)).toBeInTheDocument()

    await user.click(screen.getByRole('button', { name: 'Limpar dia escolhido' }))
    expect(screen.getByRole('button', { name: 'Hoje' })).toHaveAttribute('aria-pressed', 'true')
  })

  it('mostra 10 agendamentos por página', async () => {
    const many = Array.from({ length: 23 }, (_, i) =>
      appointment({ id: `a-${i}`, code: `KQ-${i}`, customerName: `Cliente ${String(i + 1).padStart(2, '0')}` }),
    )
    mockAgenda({ appts: many })
    const { user } = renderApp('/admin')
    expect(await screen.findByText('Cliente 01')).toBeInTheDocument()
    expect(screen.getByText('Cliente 10')).toBeInTheDocument()
    expect(screen.queryByText('Cliente 11')).not.toBeInTheDocument()
    expect(screen.getByText('Página 1 de 3')).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Página anterior' })).toBeDisabled()

    await user.click(screen.getByRole('button', { name: 'Próxima página' }))
    expect(screen.getByText('Cliente 11')).toBeInTheDocument()
    expect(screen.queryByText('Cliente 01')).not.toBeInTheDocument()
    await user.click(screen.getByRole('button', { name: 'Próxima página' }))
    expect(screen.getByText('Página 3 de 3')).toBeInTheDocument()
    expect(screen.getByText('Cliente 23')).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Próxima página' })).toBeDisabled()
    await user.click(screen.getByRole('button', { name: 'Página anterior' }))
    expect(screen.getByText('Página 2 de 3')).toBeInTheDocument()

    // trocar o filtro volta para a primeira página
    await user.click(within(screen.getByRole('group', { name: 'Período' })).getByRole('button', { name: 'Esta semana' }))
    await waitFor(() => expect(screen.getByText('Página 1 de 3')).toBeInTheDocument())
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
})
