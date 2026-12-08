import { fireEvent, screen, waitFor } from '@testing-library/react'
import { describe, expect, it } from 'vitest'
import { authHandlers, mockApi, renderApp } from '../../test/utils'

const month = (m: string, s: number, p: number) => ({ month: m, servicesCount: s / 50, servicesCents: s * 100, productsUnits: p / 40, productsCents: p * 100, cancelled: 2 })
const report = {
  from: '2026-07-01',
  to: '2026-12-08',
  months: [month('2026-07', 14000, 600), month('2026-08', 15000, 1000), month('2026-09', 17000, 1400), month('2026-10', 18000, 1400), month('2026-11', 16000, 1600), month('2026-12', 4000, 400)],
  totals: { revenueCents: 9004200, servicesCents: 8345000, productsCents: 659200, servicesCount: 1792, productsUnits: 173, avgTicketCents: 4657, cancelRate: 0.0758, uniqueCustomers: 140, stockValueCents: 167100 },
  byService: [{ id: 's1', name: 'Corte + barba', count: 423, revenueCents: 3172500 }, { id: 's2', name: 'Barba', count: 518, revenueCents: 1813000 }],
  byProfessional: [{ id: 'p1', name: 'Rafael Oliveira', count: 723, revenueCents: 3699500 }, { id: 'p2', name: 'Diego Santos', count: 585, revenueCents: 2720500 }],
  byProduct: [{ id: 'x1', name: 'Cera matte', units: 37, revenueCents: 155400 }],
  matrix: {
    services: [{ id: 's1', name: 'Corte + barba' }, { id: 's2', name: 'Barba' }],
    professionals: [{ id: 'p1', name: 'Rafael Oliveira' }, { id: 'p2', name: 'Diego Santos' }],
    cells: [{ serviceId: 's1', professionalId: 'p1', count: 237, revenueCents: 1777500 }, { serviceId: 's2', professionalId: 'p2', count: 30, revenueCents: 90000 }],
  },
  weekdays: [0, 219, 306, 232, 337, 389, 309],
}

describe('Resultados', () => {
  it('mostra indicadores, gráfico, tabela, rankings e mapa de calor', async () => {
    mockApi([...authHandlers, { path: '/reports', reply: () => report }])
    const { user } = renderApp('/admin/resultados')
    expect(await screen.findByText('Faturamento total')).toBeInTheDocument()
    // novembro (1.760,00) vs outubro (1.940,00) = queda
    expect(screen.getByText(/em novembro vs\. outubro/)).toBeInTheDocument()
    expect(screen.getByText('140')).toBeInTheDocument()
    expect(screen.getByText('Serviços × profissionais')).toBeInTheDocument()
    expect(screen.getByText('237×')).toBeInTheDocument()
    expect(screen.getByText('Cera matte')).toBeInTheDocument()
    expect(screen.getByText('Sex')).toBeInTheDocument()

    // no celular (jsdom não casa a media query) o gráfico vira linhas que abrem o detalhe ao tocar
    await user.click(screen.getByRole('button', { name: /^jul:/ }))
    expect(screen.getByRole('button', { name: /^jul:/ })).toHaveAttribute('aria-expanded', 'true')
    expect(screen.getByText('2 cancelamento(s)')).toBeInTheDocument()
    await user.click(screen.getByRole('button', { name: /^jul:/ }))
    expect(screen.queryByText('2 cancelamento(s)')).not.toBeInTheDocument()

    await user.click(screen.getByRole('button', { name: /Ver tabela/ }))
    expect(screen.getByRole('columnheader', { name: 'Atendimentos' })).toBeInTheDocument()
    expect(screen.getByText('julho')).toBeInTheDocument()
    await user.click(screen.getByRole('button', { name: /Ver gráfico/ }))
  })

  it('filtra serviços e produtos clicando nas séries', async () => {
    mockApi([...authHandlers, { path: '/reports', reply: () => report }])
    const { user } = renderApp('/admin/resultados')
    const servicos = await screen.findByRole('button', { name: 'Serviços', pressed: true })
    const produtos = screen.getByRole('button', { name: 'Produtos', pressed: true })

    await user.click(produtos)
    expect(produtos).toHaveAttribute('aria-pressed', 'false')
    expect(screen.getByRole('button', { name: /^jul:/ }).getAttribute('aria-label')).not.toMatch(/Produtos/)
    // a última série visível não pode ser desligada
    await user.click(servicos)
    expect(servicos).toHaveAttribute('aria-pressed', 'true')

    await user.click(screen.getByRole('button', { name: /Ver tabela/ }))
    expect(screen.queryByRole('columnheader', { name: 'Produtos' })).not.toBeInTheDocument()
    expect(screen.getByRole('columnheader', { name: 'Serviços' })).toBeInTheDocument()

    // liga produtos e desliga serviços
    await user.click(produtos)
    await user.click(servicos)
    expect(screen.queryByRole('columnheader', { name: 'Atendimentos' })).not.toBeInTheDocument()
    expect(screen.getByRole('columnheader', { name: 'Unid. vendidas' })).toBeInTheDocument()
  })

  it('troca o período e mostra estados vazios', async () => {
    const empty = { ...report, months: [month('2026-12', 0, 0)], byService: [], byProduct: [], byProfessional: [], matrix: { services: [], professionals: [], cells: [] }, weekdays: [0, 0, 0, 0, 0, 0, 0] }
    const { calls } = mockApi([...authHandlers, { path: '/reports', reply: (c) => (c.path.includes('months=1') ? empty : report) }])
    const { user } = renderApp('/admin/resultados')
    await screen.findByText('Faturamento total')
    await user.click(screen.getByRole('button', { name: 'Este mês' }))
    await waitFor(() => expect(calls.some((c) => c.path === '/reports?months=1')).toBe(true))
    expect(await screen.findByText('Nenhum atendimento no período.')).toBeInTheDocument()
    expect(screen.getByText('Nenhuma venda de produto no período.')).toBeInTheDocument()
    await user.click(screen.getByRole('button', { name: '3 meses' }))
    await waitFor(() => expect(calls.some((c) => c.path === '/reports?months=3')).toBe(true))
  })

  it('crescimento positivo', async () => {
    const up = { ...report, months: [month('2026-10', 10000, 0), month('2026-11', 20000, 0), month('2026-12', 1000, 0)] }
    mockApi([...authHandlers, { path: '/reports', reply: () => up }])
    renderApp('/admin/resultados')
    expect(await screen.findByText('+100%')).toBeInTheDocument()
  })
})
