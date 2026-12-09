import { screen } from '@testing-library/react'
import { describe, expect, it } from 'vitest'
import { confirmDialog, mockApi, renderApp, status, today } from '../../test/utils'

const ID = '8f3b1c2e-1111-4a2b-9c3d-0123456789ab'
const BASE = `/public/barbearia-centro/appointments/${ID}`
const URL = `/b/barbearia-centro/cancelar/${ID}`

const view = (over: Record<string, unknown> = {}) => ({
  id: ID,
  status: 'CONFIRMED',
  cancelledByCustomer: false,
  date: today,
  start: '10:00',
  end: '10:45',
  priceCents: 4500,
  customerFirstName: 'Lucas',
  service: { name: 'Corte masculino', durationMin: 45 },
  professional: { name: 'Rafael Oliveira' },
  establishment: { name: 'Barbearia Centro', slug: 'barbearia-centro', address: 'Rua das Flores, 120', phone: '(11) 90000-0000' },
  canCancel: true,
  ...over,
})

describe('Cancelamento pelo cliente', () => {
  it('confere o código e cancela o agendamento', async () => {
    const { calls } = mockApi([
      { method: 'POST', path: `${BASE}/lookup`, reply: () => view() },
      { method: 'POST', path: `${BASE}/cancel`, reply: () => view({ status: 'CANCELLED', cancelledByCustomer: true, canCancel: false }) },
    ])
    const { user } = renderApp(URL, { loggedIn: false })

    expect(await screen.findByRole('heading', { name: 'Cancelar agendamento' })).toBeInTheDocument()
    await user.click(screen.getByRole('button', { name: /Continuar/ }))
    expect(screen.getByRole('alert')).toHaveTextContent('Digite o código')

    await user.type(screen.getByLabelText('Código do agendamento'), 'kq-abcde')
    await user.click(screen.getByRole('button', { name: /Continuar/ }))
    expect(await screen.findByText('Seu agendamento')).toBeInTheDocument()
    expect(screen.getByText('Rafael Oliveira')).toBeInTheDocument()
    // o código vai no corpo, nunca na URL
    expect(calls[0]).toMatchObject({ method: 'POST', path: `${BASE}/lookup`, body: { code: 'kq-abcde' } })

    await user.click(screen.getByRole('button', { name: 'Cancelar agendamento' }))
    await confirmDialog(user, 'Cancelar agendamento')
    expect(await screen.findByText('Agendamento cancelado')).toBeInTheDocument()
    expect(calls[1]).toMatchObject({ path: `${BASE}/cancel`, body: { code: 'kq-abcde' } })
    expect(screen.getByRole('link', { name: /Fazer um novo agendamento/ })).toHaveAttribute('href', '/b/barbearia-centro')
  })

  it('mostra o erro do código incorreto', async () => {
    mockApi([{ method: 'POST', path: `${BASE}/lookup`, reply: () => status(404, { message: 'Não encontramos um agendamento com esse código.' }) }])
    const { user } = renderApp(URL, { loggedIn: false })
    await user.type(await screen.findByLabelText('Código do agendamento'), 'KQ-ZZZZZ')
    await user.click(screen.getByRole('button', { name: /Continuar/ }))
    expect(await screen.findByText('Não encontramos um agendamento com esse código.')).toBeInTheDocument()
  })

  it('não oferece cancelar um horário que já passou ou já foi cancelado', async () => {
    let reply = view({ canCancel: false })
    mockApi([{ method: 'POST', path: `${BASE}/lookup`, reply: () => reply }])
    const { user, unmount } = renderApp(URL, { loggedIn: false })
    await user.type(await screen.findByLabelText('Código do agendamento'), 'KQ-ABCDE')
    await user.click(screen.getByRole('button', { name: /Continuar/ }))
    expect(await screen.findByText(/já passou/)).toBeInTheDocument()
    expect(screen.getByRole('link', { name: /Falar com o estabelecimento/ })).toHaveAttribute('href', 'tel:+5511900000000')
    expect(screen.queryByRole('button', { name: 'Cancelar agendamento' })).not.toBeInTheDocument()
    unmount()

    reply = view({ status: 'CANCELLED', canCancel: false })
    const second = renderApp(URL, { loggedIn: false })
    await second.user.type(await screen.findByLabelText('Código do agendamento'), 'KQ-ABCDE')
    await second.user.click(screen.getByRole('button', { name: /Continuar/ }))
    expect(await screen.findByText('Este agendamento já foi cancelado.')).toBeInTheDocument()
  })

  it('mostra o erro se o cancelamento falhar', async () => {
    mockApi([
      { method: 'POST', path: `${BASE}/lookup`, reply: () => view() },
      { method: 'POST', path: `${BASE}/cancel`, reply: () => status(409, { message: 'Este horário já passou e não pode mais ser cancelado.' }) },
    ])
    const { user } = renderApp(URL, { loggedIn: false })
    await user.type(await screen.findByLabelText('Código do agendamento'), 'KQ-ABCDE')
    await user.click(screen.getByRole('button', { name: /Continuar/ }))
    await user.click(await screen.findByRole('button', { name: 'Cancelar agendamento' }))
    await confirmDialog(user, 'Cancelar agendamento')
    expect(await screen.findByText('Este horário já passou e não pode mais ser cancelado.')).toBeInTheDocument()
  })
})
