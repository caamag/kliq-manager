import { screen, waitFor } from '@testing-library/react'
import { describe, expect, it, vi } from 'vitest'
import { addDays, longDate, monthName, monthRange } from '../../lib/format'
import { appointment, establishment, mockApi, renderApp, services, status, today } from '../../test/utils'

vi.mock('../../lib/pdf', () => ({ downloadReceipt: vi.fn(async () => {}), downloadQrPoster: vi.fn(async () => {}) }))

const info = {
  name: 'Barbearia Centro',
  slug: 'barbearia-centro',
  phone: '(11) 90000-0000',
  address: 'Rua das Flores, 120',
  today,
  bookingWindowDays: 60,
  hours: establishment.hours.map((h) => ({ ...h, isOpen: true })),
  services: services.filter((s) => s.active).map(({ active: _a, ...s }) => s),
  professionals: [
    { id: 'pro-1', name: 'Rafael Oliveira', serviceIds: ['svc-1', 'svc-2'], weekdays: [0, 1, 2, 3, 4, 5, 6] },
    { id: 'pro-2', name: 'Diego Santos', serviceIds: ['svc-1'], weekdays: [0, 1, 2, 3, 4, 5, 6] },
  ],
}
const slots = [
  { time: '09:00', available: false },
  { time: '10:00', available: true },
  { time: '10:30', available: true },
]

function mockBooking(over: { info?: unknown; slots?: unknown; book?: () => unknown } = {}) {
  return mockApi([
    { path: '/public/barbearia-centro', reply: () => over.info ?? info },
    { path: '/public/barbearia-centro/slots', reply: () => over.slots ?? slots },
    { method: 'POST', path: '/public/barbearia-centro/appointments', reply: over.book ?? (() => appointment()) },
  ])
}

async function fillAndPick(user: ReturnType<typeof renderApp>['user']) {
  await user.click(await screen.findByRole('button', { name: /Corte masculino/ }))
  await user.click(await screen.findByRole('button', { name: '10:00' }))
  await user.type(screen.getByLabelText('Nome completo'), 'Lucas Martins')
  await user.type(screen.getByLabelText('Telefone / WhatsApp'), '11987654321')
  await user.type(screen.getByLabelText('E-mail'), 'lucas@exemplo.com')
}

describe('Página pública de agendamento', () => {
  it('faz o agendamento completo e baixa o comprovante', async () => {
    const { calls } = mockBooking()
    const { user } = renderApp('/b/barbearia-centro', { loggedIn: false })

    expect(await screen.findByText('Barbearia Centro')).toBeInTheDocument()
    expect(screen.getByText('Escolha um serviço')).toBeInTheDocument()

    await fillAndPick(user)
    expect(screen.getByLabelText('Telefone / WhatsApp')).toHaveValue('(11) 98765-4321')
    expect(screen.getByText('Você recebe um PDF com todos os dados.')).toBeInTheDocument()
    // horário ocupado vem desabilitado
    expect(screen.getByRole('button', { name: '09:00' })).toBeDisabled()

    await user.click(screen.getByRole('button', { name: /Confirmar agendamento/ }))
    expect(await screen.findByText('Horário reservado')).toBeInTheDocument()
    expect(screen.getByText('KQ-ABCDE')).toBeInTheDocument()

    const post = calls.find((c) => c.method === 'POST')!
    expect(post.body).toMatchObject({ serviceId: 'svc-1', professionalId: null, time: '10:00', customerPhone: '11987654321' })

    expect(screen.getByRole('note')).toHaveTextContent('Importante: baixe o comprovante em PDF.')

    const pdf = await import('../../lib/pdf')
    await user.click(screen.getByRole('button', { name: /Baixar comprovante/ }))
    await waitFor(() => expect(pdf.downloadReceipt).toHaveBeenCalledWith(expect.objectContaining({ code: 'KQ-ABCDE' }), window.location.origin))

    await user.click(screen.getByRole('button', { name: 'Fazer outro agendamento' }))
    expect(await screen.findByText('Reserve o seu')).toBeInTheDocument()
  })

  it('escolhe profissional e troca de data', async () => {
    const { calls } = mockBooking()
    const { user } = renderApp('/b/barbearia-centro', { loggedIn: false })
    await user.click(await screen.findByRole('button', { name: /Barba/ }))
    // Diego não faz barba: não aparece
    expect(screen.queryByRole('button', { name: /Diego Santos/ })).not.toBeInTheDocument()
    await user.click(screen.getByRole('button', { name: /Corte masculino/ }))
    await user.click(screen.getByRole('button', { name: /Diego Santos/ }))
    const tomorrow = addDays(today, 1)
    if (tomorrow > monthRange(today)[1]) await user.click(screen.getByRole('button', { name: 'Próximo mês' }))
    await user.click(screen.getByRole('button', { name: longDate(tomorrow) }))
    await waitFor(() => expect(calls.some((c) => c.path.includes('professionalId=pro-2') && c.path.includes(`date=${tomorrow}`))).toBe(true))

    // Diego não faz barba: ao trocar o serviço, volta para "Qualquer um"
    await user.click(screen.getByRole('button', { name: /Barba/ }))
    expect(screen.getByRole('button', { name: /Qualquer um/ })).toHaveAttribute('aria-pressed', 'true')
  })

  it('mostra o calendário deste mês e do próximo', async () => {
    const { calls } = mockBooking()
    const { user } = renderApp('/b/barbearia-centro', { loggedIn: false })
    await user.click(await screen.findByRole('button', { name: /Corte masculino/ }))
    // dias passados do mês ficam indisponíveis
    if (today.slice(8, 10) !== '01') {
      expect(screen.getByRole('button', { name: `${longDate(monthRange(today)[0])} (indisponível)` })).toBeDisabled()
    }
    await user.click(screen.getByRole('button', { name: 'Próximo mês' }))
    const [nFrom, nTo] = monthRange(today, 1)
    expect(screen.getByText(monthName(nFrom))).toBeInTheDocument()
    const open = [...Array(Number(nTo.slice(8, 10))).keys()].map((i) => addDays(nFrom, i))
      .map((d) => screen.getByRole('button', { name: new RegExp(`^${longDate(d)}`) }))
      .find((b) => !(b as HTMLButtonElement).disabled)!
    await user.click(open)
    expect(open).toHaveAttribute('aria-pressed', 'true')
    await waitFor(() => expect(calls.some((c) => c.path.includes(`date=${nFrom.slice(0, 7)}`))).toBe(true))
    await user.click(screen.getByRole('button', { name: 'Este mês' }))
    expect(screen.getByText(monthName(today))).toBeInTheDocument()
  })

  it('avisa quando o horário foi pego por outra pessoa', async () => {
    mockBooking({ book: () => status(409, { message: 'Este horário acabou de ser reservado ou não está disponível.' }) })
    const { user } = renderApp('/b/barbearia-centro', { loggedIn: false })
    await fillAndPick(user)
    await user.click(screen.getByRole('button', { name: /Confirmar agendamento/ }))
    expect(await screen.findByText(/acabou de ser reservado/)).toBeInTheDocument()
  })

  it('mostra quando não há horários livres', async () => {
    mockBooking({ slots: [{ time: '09:00', available: false }] })
    const { user } = renderApp('/b/barbearia-centro', { loggedIn: false })
    await user.click(await screen.findByRole('button', { name: /Corte masculino/ }))
    expect(await screen.findByText(/Nenhum horário livre/)).toBeInTheDocument()
  })

  it('link inexistente mostra a página de não encontrado', async () => {
    mockApi([{ path: '/public/sumiu', reply: () => status(404, { message: 'Estabelecimento não encontrado.' }) }])
    renderApp('/b/sumiu', { loggedIn: false })
    expect(await screen.findByText('Peça fora do lugar')).toBeInTheDocument()
  })

  it('mostra erro de servidor e estabelecimento sem serviços', async () => {
    mockApi([{ path: '/public/quebrado', reply: () => status(500, { message: 'Falha geral' }) }])
    const first = renderApp('/b/quebrado', { loggedIn: false })
    expect(await screen.findByText('Falha geral')).toBeInTheDocument()
    first.unmount()

    mockBooking({ info: { ...info, services: [], phone: null, address: null } })
    renderApp('/b/barbearia-centro', { loggedIn: false })
    expect(await screen.findByText(/ainda não liberou serviços/)).toBeInTheDocument()
  })
})
