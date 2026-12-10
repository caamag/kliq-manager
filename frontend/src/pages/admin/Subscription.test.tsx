import { screen, within } from '@testing-library/react'
import { describe, expect, it } from 'vitest'
import { annualSavingsCents, chargeCents, getPlan, planAllows } from '../../lib/plans'
import { authHandlers, mockApi, renderApp } from '../../test/utils'

describe('Planos', () => {
  it('preços e o que cada plano libera', () => {
    const standard = getPlan('standard')
    const pro = getPlan('pro')
    expect(chargeCents(standard, 'monthly')).toBe(4499)
    expect(chargeCents(standard, 'annual')).toBe(47988)
    expect(chargeCents(pro, 'monthly')).toBe(7999)
    expect(chargeCents(pro, 'annual')).toBe(83988)
    expect(annualSavingsCents(standard)).toBe(6000)
    expect(planAllows('standard', 'equipe')).toBe(true)
    expect(planAllows('standard', 'resultados')).toBe(false)
    expect(planAllows('pro', 'produtos')).toBe(true)
    expect(planAllows(null, 'agenda')).toBe(false)
  })
})

describe('Assinatura', () => {
  it('escolhe o plano, alterna mensal e anual e paga no cartão em 12x', async () => {
    mockApi(authHandlers)
    const { user } = renderApp('/admin/assinatura')
    expect(await screen.findByRole('heading', { name: 'Escolha o seu plano' })).toBeInTheDocument()

    const standard = screen.getByRole('article', { name: 'Plano Standard' })
    expect(within(standard).getByText('39,99')).toBeInTheDocument()
    expect(within(standard).getByText(/R\$\s?479,88 por ano/)).toBeInTheDocument()
    expect(within(standard).getByText('Resultados e faturamento').parentElement).toHaveTextContent('(não incluído)')

    await user.click(screen.getByRole('radio', { name: 'Mensal' }))
    expect(within(standard).getByText('44,99')).toBeInTheDocument()
    await user.click(screen.getByRole('radio', { name: /Anual/ }))

    await user.click(within(standard).getByRole('button', { name: /Escolher Standard/ }))
    expect(await screen.findByRole('heading', { name: 'Forma de pagamento' })).toBeInTheDocument()

    await user.click(screen.getByRole('radio', { name: /Cartão de crédito/ }))
    await user.click(screen.getByRole('button', { name: /Assinar Standard/ }))
    expect(screen.getByText('Confira o número do cartão.')).toBeInTheDocument()

    await user.type(screen.getByLabelText('Número do cartão'), '4242424242424242')
    await user.type(screen.getByLabelText('Nome impresso no cartão'), 'Maria Silva')
    await user.type(screen.getByLabelText('Validade'), '1230')
    await user.type(screen.getByLabelText('Código de segurança'), '123')
    expect(screen.getByLabelText('Número do cartão')).toHaveValue('4242 4242 4242 4242')
    expect(screen.getByLabelText('Parcelas')).toHaveDisplayValue(/12x de R\$\s?39,99/)
    await user.click(screen.getByRole('button', { name: /Assinar Standard/ }))

    expect(await screen.findByRole('heading', { name: 'Plano Standard ativado' }, { timeout: 3000 })).toBeInTheDocument()
  })

  it('paga com Apple Pay ou Google Pay', async () => {
    mockApi(authHandlers)
    const { user } = renderApp('/admin/assinatura')
    await user.click(await screen.findByRole('radio', { name: 'Mensal' }))
    await user.click(within(screen.getByRole('article', { name: 'Plano Standard' })).getByRole('button', { name: /Escolher Standard/ }))

    expect(screen.getByText(/Cobrança de R\$\s?44,99 todo mês/)).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Pagar com Apple Pay' })).toBeInTheDocument()
    await user.click(screen.getByRole('button', { name: 'Pagar com Google Pay' }))
    expect(await screen.findByRole('heading', { name: 'Plano Standard ativado' }, { timeout: 3000 })).toBeInTheDocument()
    expect(screen.getByText(/Assinatura mensal paga com Google Pay/)).toBeInTheDocument()
  })

  it('paga o Pro com Pix à vista', async () => {
    mockApi(authHandlers)
    const { user } = renderApp('/admin/assinatura')
    const pro = await screen.findByRole('article', { name: 'Plano Pro' })
    expect(within(pro).getByText('Mais popular')).toBeInTheDocument()
    await user.click(within(pro).getByRole('button', { name: /Escolher Pro/ }))

    await user.click(screen.getByRole('button', { name: /Gerar Pix de R\$\s?839,88/ }))
    expect(await screen.findByAltText('QR code do Pix (demonstração)', {}, { timeout: 3000 })).toBeInTheDocument()
    expect(screen.getByText(/KLIQ-DEMO-PRO-ANNUAL/)).toBeInTheDocument()
    await user.click(screen.getByRole('button', { name: /Já paguei/ }))
    expect(screen.getByRole('heading', { name: 'Plano Pro ativado' })).toBeInTheDocument()
  })
})
