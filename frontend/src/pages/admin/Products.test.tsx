import { fireEvent, screen, waitFor, within } from '@testing-library/react'
import { describe, expect, it, vi } from 'vitest'
import { authHandlers, confirmDialog, mockApi, renderApp, status, today } from '../../test/utils'

const products = [
  { id: 'p1', name: 'Pomada modeladora', description: 'Fixação média', priceCents: 4500, stock: 18 },
  { id: 'p2', name: 'Balm pós-barba', description: null, priceCents: 3500, stock: 2 },
  { id: 'p3', name: 'Cera matte', description: null, priceCents: 4200, stock: 0 },
]
const sales = [
  { id: 's1', productId: 'p1', productName: 'Pomada modeladora', quantity: 2, unitPriceCents: 4500, totalCents: 9000, date: today, createdAt: '' },
  { id: 's2', productId: 'p2', productName: 'Balm pós-barba', quantity: 1, unitPriceCents: 3500, totalCents: 3500, date: '2020-01-10', createdAt: '' },
]

function mockProducts(over: { list?: unknown[]; sales?: unknown[]; sell?: () => unknown } = {}) {
  return mockApi([
    ...authHandlers,
    { path: '/products', reply: () => over.list ?? products },
    { path: '/products/sales', reply: () => over.sales ?? sales },
    { method: 'POST', path: '/products', reply: (c) => ({ id: 'new', ...(c.body as object) }) },
    { method: 'PUT', path: /^\/products\//, reply: (c) => c.body },
    { method: 'DELETE', path: /^\/products\/sales\//, reply: () => ({ undone: true }) },
    { method: 'DELETE', path: /^\/products\//, reply: () => ({ deleted: true }) },
    { method: 'POST', path: /^\/products\/.+\/sales$/, reply: over.sell ?? (() => ({ sale: {}, product: {} })) },
    { method: 'POST', path: /^\/products\/.+\/restock$/, reply: () => ({}) },
  ])
}

describe('Produtos', () => {
  it('mostra estoque, alertas, métricas e vendas recentes', async () => {
    mockProducts()
    renderApp('/admin/produtos')
    expect(await screen.findByText('Unidades em estoque')).toBeInTheDocument()
    expect(screen.getByText('20')).toBeInTheDocument()
    expect(screen.getByText(/Atenção ao estoque/)).toBeInTheDocument()
    expect(screen.getByText('Esgotado')).toBeInTheDocument()
    expect(screen.getByText('2 em estoque')).toBeInTheDocument()
    // esgotado não pode vender
    const rows = screen.getAllByRole('button', { name: /Vender/ })
    expect(rows[2]).toBeDisabled()
  })

  it('busca produtos', async () => {
    mockProducts()
    const { user } = renderApp('/admin/produtos')
    await user.type(await screen.findByPlaceholderText('Buscar produto'), 'fixação')
    expect(screen.getByRole('button', { name: 'Editar Pomada modeladora' })).toBeInTheDocument()
    expect(screen.queryByRole('button', { name: 'Editar Cera matte' })).not.toBeInTheDocument()
    await user.clear(screen.getByPlaceholderText('Buscar produto'))
    await user.type(screen.getByPlaceholderText('Buscar produto'), 'xyz')
    expect(screen.getByText(/Nenhum produto encontrado/)).toBeInTheDocument()
  })

  it('registra venda com quantidade e data', async () => {
    const { calls } = mockProducts()
    const { user } = renderApp('/admin/produtos')
    await user.click((await screen.findAllByRole('button', { name: /Vender/ }))[0])
    const dialog = within(await screen.findByRole('dialog'))
    await user.click(dialog.getByRole('button', { name: 'Aumentar' }))
    await user.click(dialog.getByRole('button', { name: 'Aumentar' }))
    await user.click(dialog.getByRole('button', { name: 'Diminuir' }))
    expect(dialog.getByLabelText('Quantidade')).toHaveValue(2)
    await user.click(dialog.getByRole('button', { name: /Registrar venda/ }))
    await waitFor(() => expect(calls.some((c) => c.method === 'POST' && c.path === '/products/p1/sales')).toBe(true))
    expect(calls.find((c) => c.path === '/products/p1/sales')!.body).toEqual({ quantity: 2, date: today })
  })

  it('mostra erro da venda', async () => {
    mockProducts({ sell: () => status(400, { message: 'Estoque insuficiente.' }) })
    const { user } = renderApp('/admin/produtos')
    await user.click((await screen.findAllByRole('button', { name: /Vender/ }))[1])
    const dialog = within(await screen.findByRole('dialog'))
    await user.click(dialog.getByRole('button', { name: /Registrar venda/ }))
    expect(await dialog.findByText('Estoque insuficiente.')).toBeInTheDocument()
  })

  it('repõe estoque', async () => {
    const { calls } = mockProducts()
    const { user } = renderApp('/admin/produtos')
    await user.click(await screen.findByRole('button', { name: 'Repor estoque de Cera matte' }))
    const dialog = within(await screen.findByRole('dialog'))
    const qty = dialog.getByLabelText('Quantidade')
    fireEvent.change(qty, { target: { value: '12' } })
    expect(qty).toHaveValue(12)
    expect(dialog.getByText(/Estoque depois da reposição/)).toHaveTextContent('12')
    await user.click(dialog.getByRole('button', { name: /Repor estoque/ }))
    await waitFor(() => expect(calls.find((c) => c.path === '/products/p3/restock')?.body).toEqual({ quantity: 12 }))
  })

  it('cria, edita, remove produto e desfaz venda', async () => {
    const { calls } = mockProducts()
    const { user } = renderApp('/admin/produtos')

    await user.click(await screen.findByRole('button', { name: /Novo produto/ }))
    let dialog = within(await screen.findByRole('dialog'))
    await user.type(dialog.getByLabelText('Nome'), 'Shampoo')
    await user.type(dialog.getByLabelText('Preço de venda (R$)'), ',')
    await user.click(dialog.getByRole('button', { name: /Salvar produto/ }))
    expect(await dialog.findByText('Informe um preço válido.')).toBeInTheDocument()
    await user.clear(dialog.getByLabelText('Preço de venda (R$)'))
    await user.type(dialog.getByLabelText('Preço de venda (R$)'), '32,00')
    const stock = dialog.getByLabelText('Quantidade em estoque')
    await user.clear(stock)
    await user.type(stock, '9')
    await user.click(dialog.getByRole('button', { name: /Salvar produto/ }))
    await waitFor(() => expect(calls.find((c) => c.method === 'POST' && c.path === '/products')?.body).toMatchObject({ name: 'Shampoo', priceCents: 3200, stock: 9 }))

    await user.click(await screen.findByRole('button', { name: 'Editar Pomada modeladora' }))
    dialog = within(await screen.findByRole('dialog'))
    expect(dialog.getByLabelText('Preço de venda (R$)')).toHaveValue('45,00')
    await user.click(dialog.getByRole('button', { name: /Salvar produto/ }))
    await waitFor(() => expect(calls.some((c) => c.method === 'PUT' && c.path === '/products/p1')).toBe(true))

    await user.click(screen.getByRole('button', { name: 'Remover Cera matte' }))
    await confirmDialog(user, 'Remover produto')
    await waitFor(() => expect(calls.some((c) => c.method === 'DELETE' && c.path === '/products/p3')).toBe(true))

    await user.click(screen.getByRole('button', { name: 'Desfazer venda de Pomada modeladora' }))
    expect(await screen.findByRole('heading', { name: 'Desfazer venda?' })).toBeInTheDocument()
    expect(screen.getByText('2× Pomada modeladora')).toBeInTheDocument()
    await confirmDialog(user, 'Desfazer venda')
    await waitFor(() => expect(calls.some((c) => c.method === 'DELETE' && c.path === '/products/sales/s1')).toBe(true))
  })

  it('sem produtos nem vendas', async () => {
    mockProducts({ list: [], sales: [] })
    renderApp('/admin/produtos')
    expect(await screen.findByText(/Nenhum produto ainda/)).toBeInTheDocument()
    expect(screen.getByText('Nenhuma venda registrada ainda.')).toBeInTheDocument()
  })
})
