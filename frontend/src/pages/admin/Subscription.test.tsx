import { useEffect, type ReactNode } from 'react'
import { screen, waitFor, within } from '@testing-library/react'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import type { BillingStatus } from '../../lib/billing'
import { annualSavingsCents, chargeCents, getPlan, planAllows } from '../../lib/plans'
import { authHandlers, mockApi, renderApp, status, type Call } from '../../test/utils'

/* ---------- Stripe simulada: sem rede e sem iframes ---------- */

const stripeMock = vi.hoisted(() => ({
  configured: true,
  wallets: true,
  createPaymentMethod: vi.fn(),
  handleNextAction: vi.fn(),
  submit: vi.fn(),
  paymentFailed: vi.fn(),
}))

vi.mock('../../lib/stripe', () => ({
  getStripe: () => Promise.resolve(null),
  get stripeConfigured() { return stripeMock.configured },
  stripeTestMode: true,
}))

vi.mock('@stripe/react-stripe-js', () => ({
  Elements: ({ children }: { children: ReactNode }) => <>{children}</>,
  useStripe: () => ({ createPaymentMethod: stripeMock.createPaymentMethod, handleNextAction: stripeMock.handleNextAction }),
  useElements: () => ({ submit: stripeMock.submit }),
  PaymentElement: ({ onReady }: { onReady?: () => void }) => {
    useEffect(() => { onReady?.() }, [onReady])
    return <div data-testid="stripe-card-fields" />
  },
  ExpressCheckoutElement: ({ onReady, onConfirm }: {
    onReady: (e: { availablePaymentMethods?: { applePay: boolean; googlePay: boolean } }) => void
    onConfirm: (e: { expressPaymentType: string; paymentFailed: (p: unknown) => void }) => void
  }) => {
    useEffect(() => {
      onReady({ availablePaymentMethods: stripeMock.wallets ? { applePay: true, googlePay: true } : undefined })
    }, [onReady])
    return (
      <>
        <button type="button" onClick={() => onConfirm({ expressPaymentType: 'apple_pay', paymentFailed: stripeMock.paymentFailed })}>Apple Pay</button>
        <button type="button" onClick={() => onConfirm({ expressPaymentType: 'google_pay', paymentFailed: stripeMock.paymentFailed })}>Google Pay</button>
      </>
    )
  },
}))

beforeEach(() => {
  stripeMock.configured = true
  stripeMock.wallets = true
  stripeMock.createPaymentMethod.mockResolvedValue({ paymentMethod: { id: 'pm_teste_1' } })
  stripeMock.handleNextAction.mockResolvedValue({})
  stripeMock.submit.mockResolvedValue({})
})

const noPlan: BillingStatus = { enabled: true, plan: null, period: null, expiresAt: null, active: false, inGrace: false, autoRenew: false, subscription: false }
const inDays = (d: number) => new Date(Date.now() + d * 86_400_000).toISOString()
const paidStatus = (over: Partial<BillingStatus> = {}): BillingStatus => ({ ...noPlan, plan: 'standard', period: 'annual', expiresAt: inDays(365), active: true, ...over })

/** API com assinatura: checkout e sync configuráveis por teste */
function billingApi(opts: {
  billing?: BillingStatus
  checkout?: (call: Call) => unknown
  sync?: (call: Call) => unknown
  extra?: Parameters<typeof mockApi>[0]
} = {}) {
  return mockApi([
    ...authHandlers,
    ...(opts.extra ?? []),
    { path: '/billing/status', reply: () => opts.billing ?? noPlan },
    { method: 'POST', path: '/billing/checkout', reply: opts.checkout ?? (() => ({ id: 'pay-1', status: 'paid' })) },
    { method: 'POST', path: /^\/billing\/payments\/[^/]+\/sync$/, reply: opts.sync ?? (() => ({ id: 'pay-1', status: 'paid', billing: paidStatus() })) },
  ])
}

async function choose(user: ReturnType<typeof renderApp>['user'], plan: 'Standard' | 'Pro', period: 'Mensal' | 'Anual' = 'Anual') {
  await user.click(await screen.findByRole('radio', { name: new RegExp(`^${period}`) }))
  await user.click(within(screen.getByRole('article', { name: `Plano ${plan}` })).getByRole('button', { name: new RegExp(`Escolher ${plan}`) }))
  expect(await screen.findByRole('heading', { name: 'Forma de pagamento' })).toBeInTheDocument()
}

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
  it('escolhe o plano, alterna mensal e anual e paga o anual no cartão', async () => {
    const { calls } = billingApi()
    const { user } = renderApp('/admin/assinatura')
    expect(await screen.findByRole('heading', { name: 'Escolha o seu plano' })).toBeInTheDocument()
    expect(screen.getByText(/Modo de teste/)).toBeInTheDocument()

    const standard = screen.getByRole('article', { name: 'Plano Standard' })
    expect(within(standard).getByText('39,99')).toBeInTheDocument()
    expect(within(standard).getByText(/R\$\s?479,88 por ano/)).toBeInTheDocument()
    expect(within(standard).getByText('Resultados e faturamento').parentElement).toHaveTextContent('(não incluído)')
    await user.click(screen.getByRole('radio', { name: 'Mensal' }))
    expect(within(standard).getByText('44,99')).toBeInTheDocument()

    await choose(user, 'Standard', 'Anual')
    await user.click(screen.getByRole('radio', { name: /Cartão de crédito/ }))
    expect(screen.getByTestId('stripe-card-fields')).toBeInTheDocument()
    expect(screen.getByText(/Cobrança única de R\$\s?479,88, válida por 12 meses/)).toBeInTheDocument()
    await user.click(screen.getByRole('button', { name: /Assinar Standard/ }))

    expect(await screen.findByRole('heading', { name: 'Plano Standard ativado' })).toBeInTheDocument()
    expect(screen.getByText(/Assinatura anual paga com cartão de crédito/)).toBeInTheDocument()
    expect(calls.find((c) => c.path === '/billing/checkout')?.body).toEqual({ plan: 'standard', period: 'annual', method: 'card', paymentMethodId: 'pm_teste_1' })
  })

  it('cartão com confirmação do banco (3D Secure) e cartão recusado', async () => {
    let attempt = 0
    billingApi({
      checkout: () => (++attempt === 1
        ? status(400, { message: 'O pagamento foi recusado. Confira os dados ou use outro cartão.' })
        : { id: 'pay-2', status: 'requires_action', clientSecret: 'pi_123_secret' }),
    })
    const { user } = renderApp('/admin/assinatura')
    await choose(user, 'Pro', 'Mensal')
    await user.click(screen.getByRole('radio', { name: /Cartão de crédito/ }))
    expect(screen.getByText(/R\$\s?79,99 é cobrado automaticamente todo mês/)).toBeInTheDocument()

    await user.click(screen.getByRole('button', { name: /Assinar Pro/ }))
    expect(await screen.findByText('O pagamento foi recusado. Confira os dados ou use outro cartão.')).toBeInTheDocument()

    await user.click(screen.getByRole('button', { name: /Assinar Pro/ }))
    expect(await screen.findByRole('heading', { name: 'Plano Pro ativado' })).toBeInTheDocument()
    expect(stripeMock.handleNextAction).toHaveBeenCalledWith({ clientSecret: 'pi_123_secret' })
    expect(screen.getByText(/A renovação é automática/)).toBeInTheDocument()
  })

  it('erros do formulário da Stripe e do 3D Secure aparecem na tela', async () => {
    billingApi({
      checkout: () => ({ id: 'pay-3', status: 'requires_action', clientSecret: 'pi_9_secret' }),
      sync: () => ({ id: 'pay-3', status: 'failed', billing: noPlan }),
    })
    const { user } = renderApp('/admin/assinatura')
    await choose(user, 'Standard')
    await user.click(screen.getByRole('radio', { name: /Cartão de crédito/ }))
    const pay = () => user.click(screen.getByRole('button', { name: /Assinar Standard/ }))

    stripeMock.submit.mockResolvedValueOnce({ error: { message: 'O número do cartão está incompleto.' } })
    await pay()
    expect(await screen.findByText('O número do cartão está incompleto.')).toBeInTheDocument()

    stripeMock.createPaymentMethod.mockResolvedValueOnce({ error: { message: 'Cartão inválido.' } })
    await pay()
    expect(await screen.findByText('Cartão inválido.')).toBeInTheDocument()

    stripeMock.handleNextAction.mockResolvedValueOnce({ error: { message: 'Não foi possível autenticar.' } })
    await pay()
    expect(await screen.findByText('Não foi possível autenticar.')).toBeInTheDocument()

    await pay()
    expect(await screen.findByText('O pagamento foi recusado. Confira os dados ou use outro cartão.')).toBeInTheDocument()
  })

  it('pagamento ainda em processamento no banco', async () => {
    billingApi({
      checkout: () => ({ id: 'pay-4', status: 'pending' }),
      sync: () => ({ id: 'pay-4', status: 'pending', billing: noPlan }),
    })
    const { user } = renderApp('/admin/assinatura')
    await choose(user, 'Standard')
    await user.click(screen.getByRole('radio', { name: /Cartão de crédito/ }))
    await user.click(screen.getByRole('button', { name: /Assinar Standard/ }))
    expect(await screen.findByText('Pagamento em processamento')).toBeInTheDocument()
  })

  it('paga com Google Pay; falha na carteira avisa a Stripe', async () => {
    let attempt = 0
    const { calls } = billingApi({
      checkout: () => (++attempt === 1 ? status(502, { message: 'Não foi possível processar o pagamento. Tente novamente.' }) : { id: 'pay-5', status: 'paid' }),
    })
    const { user } = renderApp('/admin/assinatura')
    await choose(user, 'Standard', 'Mensal')
    expect(screen.getByText(/Cobrança de R\$\s?44,99 todo mês/)).toBeInTheDocument()

    await user.click(screen.getByRole('button', { name: 'Apple Pay' }))
    expect(await screen.findByText('Não foi possível processar o pagamento. Tente novamente.')).toBeInTheDocument()
    expect(stripeMock.paymentFailed).toHaveBeenCalledWith({ reason: 'fail' })

    await user.click(screen.getByRole('button', { name: 'Google Pay' }))
    expect(await screen.findByRole('heading', { name: 'Plano Standard ativado' })).toBeInTheDocument()
    expect(screen.getByText(/Assinatura mensal paga com Google Pay/)).toBeInTheDocument()
    expect(calls.filter((c) => c.path === '/billing/checkout').map((c) => (c.body as { method: string }).method)).toEqual(['apple_pay', 'google_pay'])
  })

  it('sem carteira no aparelho, o pagamento rápido não aparece', async () => {
    stripeMock.wallets = false
    billingApi()
    const { user } = renderApp('/admin/assinatura')
    await choose(user, 'Pro')
    // Fica montado (a Stripe decide se há carteira), mas escondido; o jsdom não aplica o CSS do Tailwind
    expect(screen.getByText('Pagamento rápido').closest('.hidden')).not.toBeNull()
    expect(screen.queryByText('ou pague com')).not.toBeInTheDocument()
  })

  it('paga o Pro com Pix: QR, aguardando, simulação de teste e confirmação', async () => {
    let syncs = 0
    const { calls } = billingApi({
      checkout: () => ({
        id: 'pay-6',
        status: 'pending',
        pix: { copyPaste: '00020101pix-copia-e-cola', imageUrl: null, expiresAt: inDays(1), testUrl: 'https://payments.stripe.test/qr' },
      }),
      sync: () => (++syncs === 1 ? { id: 'pay-6', status: 'pending', billing: noPlan } : { id: 'pay-6', status: 'paid', billing: paidStatus({ plan: 'pro' }) }),
    })
    const { user } = renderApp('/admin/assinatura')
    await choose(user, 'Pro')

    await user.click(screen.getByRole('button', { name: /Gerar Pix de R\$\s?839,88/ }))
    expect(await screen.findByAltText('QR code do Pix')).toBeInTheDocument()
    expect(screen.getByText('00020101pix-copia-e-cola')).toBeInTheDocument()
    expect(screen.getByText('Aguardando o pagamento…')).toBeInTheDocument()
    expect(screen.getByRole('link', { name: /Simular o pagamento/ })).toHaveAttribute('href', 'https://payments.stripe.test/qr')

    await user.click(screen.getByRole('button', { name: /Já paguei/ }))
    expect(await screen.findByText(/Ainda não recebemos o pagamento/)).toBeInTheDocument()
    await user.click(screen.getByRole('button', { name: /Já paguei/ }))
    expect(await screen.findByRole('heading', { name: 'Plano Pro ativado' })).toBeInTheDocument()
    expect(calls.find((c) => c.path === '/billing/checkout')?.body).toEqual({ plan: 'pro', period: 'annual', method: 'pix' })
  })

  it('Pix expirado pede um código novo; erro ao gerar aparece', async () => {
    let checkouts = 0
    billingApi({
      checkout: () => (++checkouts === 1
        ? status(503, { message: 'Pagamentos indisponíveis no momento.' })
        : { id: 'pay-7', status: 'pending', pix: { copyPaste: 'pix-7', imageUrl: null, expiresAt: inDays(1), testUrl: null } }),
      sync: () => ({ id: 'pay-7', status: 'failed', billing: noPlan }),
    })
    const { user } = renderApp('/admin/assinatura')
    await choose(user, 'Standard', 'Mensal')
    expect(screen.getByText(/um novo Pix é gerado a cada mês/)).toBeInTheDocument()

    await user.click(screen.getByRole('button', { name: /Gerar Pix/ }))
    expect(await screen.findByText('Pagamentos indisponíveis no momento.')).toBeInTheDocument()

    await user.click(screen.getByRole('button', { name: /Gerar Pix/ }))
    expect(await screen.findByText('pix-7')).toBeInTheDocument()
    expect(screen.queryByRole('link', { name: /Simular o pagamento/ })).not.toBeInTheDocument()
    await user.click(screen.getByRole('button', { name: /Já paguei/ }))
    expect(await screen.findByText(/Este Pix expirou/)).toBeInTheDocument()
    expect(screen.getByRole('button', { name: /Gerar Pix/ })).toBeInTheDocument()
  })

  it('mostra o plano atual e liga/desliga a renovação automática', async () => {
    const { calls } = billingApi({
      billing: paidStatus({ plan: 'pro', period: 'monthly', expiresAt: '2027-01-10T12:00:00.000Z', autoRenew: true, subscription: true }),
      extra: [
        { method: 'POST', path: '/billing/auto-renew/cancel', reply: () => paidStatus({ plan: 'pro', period: 'monthly', expiresAt: '2027-01-10T12:00:00.000Z', autoRenew: false, subscription: true }) },
        { method: 'POST', path: '/billing/auto-renew/resume', reply: () => status(400, { message: 'Não há renovação automática para alterar.' }) },
      ],
    })
    const { user } = renderApp('/admin/assinatura')
    const card = await screen.findByRole('region', { name: 'Seu plano' })
    expect(within(card).getByText(/Seu plano: Pro/)).toBeInTheDocument()
    expect(within(card).getByText(/Renova automaticamente em 10 de janeiro de 2027/)).toBeInTheDocument()

    await user.click(within(card).getByRole('button', { name: /Cancelar renovação/ }))
    expect(await within(card).findByText(/Ativo até 10 de janeiro de 2027/)).toBeInTheDocument()
    expect(calls.some((c) => c.method === 'POST' && c.path === '/billing/auto-renew/cancel')).toBe(true)

    await user.click(within(card).getByRole('button', { name: /Retomar renovação/ }))
    expect(await within(card).findByText('Não há renovação automática para alterar.')).toBeInTheDocument()
  })

  it('avisa quando o plano venceu (com e sem tolerância)', async () => {
    billingApi({ billing: paidStatus({ expiresAt: inDays(-1), inGrace: true }) })
    renderApp('/admin/assinatura')
    expect(await screen.findByText(/Renove para não perder o acesso/)).toBeInTheDocument()
  })

  it('plano vencido de vez', async () => {
    billingApi({ billing: paidStatus({ expiresAt: inDays(-10), active: false }) })
    renderApp('/admin/assinatura')
    expect(await screen.findByText(/Escolha um plano para continuar/)).toBeInTheDocument()
    expect(screen.queryByRole('button', { name: /renovação/ })).not.toBeInTheDocument()
  })

  it('sem Stripe configurada, avisa que os pagamentos estão indisponíveis', async () => {
    billingApi({ billing: { ...noPlan, enabled: false } })
    const { user } = renderApp('/admin/assinatura')
    expect(await screen.findByText('Os pagamentos ainda não estão disponíveis. Tente novamente mais tarde.')).toBeInTheDocument()
    await choose(user, 'Standard')
    expect(screen.getByRole('alert')).toHaveTextContent('Os pagamentos ainda não estão disponíveis')
    expect(screen.queryByRole('radio', { name: /Pix à vista/ })).not.toBeInTheDocument()
  })

  it('sem a chave publicável no navegador, também fica indisponível', async () => {
    stripeMock.configured = false
    billingApi()
    renderApp('/admin/assinatura')
    expect(await screen.findByText('Os pagamentos ainda não estão disponíveis. Tente novamente mais tarde.')).toBeInTheDocument()
  })
})

describe('Bloqueio por plano (VITE_BILLING_ENFORCED)', () => {
  it('sem plano ativo, a tela leva para a Assinatura', async () => {
    vi.stubEnv('VITE_BILLING_ENFORCED', 'true')
    billingApi()
    renderApp('/admin/funcionamento')
    expect(await screen.findByRole('heading', { name: 'Escolha o seu plano' })).toBeInTheDocument()
  })

  it('o Standard não libera Resultados, mas libera Funcionamento', async () => {
    vi.stubEnv('VITE_BILLING_ENFORCED', 'true')
    billingApi({ billing: paidStatus({ plan: 'standard' }) })
    renderApp('/admin/resultados')
    expect(await screen.findByRole('heading', { name: 'Escolha o seu plano' })).toBeInTheDocument()
    await waitFor(() => expect(screen.getAllByLabelText('Disponível em outro plano').length).toBeGreaterThan(0))
  })
})
