import { screen, waitFor } from '@testing-library/react'
import { describe, expect, it, vi } from 'vitest'
import { authHandlers, establishment, mockApi, renderApp, status } from '../../test/utils'

vi.mock('qrcode', () => ({ toDataURL: vi.fn(async () => 'data:image/png;base64,iVBORw0KGgo=') }))
vi.mock('../../lib/pdf', () => ({ downloadReceipt: vi.fn(async () => {}), downloadQrPoster: vi.fn(async () => {}) }))

describe('Funcionamento', () => {
  it('liga/desliga dias, copia segunda e salva', async () => {
    const { calls } = mockApi([...authHandlers, { method: 'PUT', path: '/establishment/hours', reply: (c) => ({ ...establishment, ...(c.body as object) }) }])
    const { user } = renderApp('/admin/funcionamento')
    expect(await screen.findByText('Aberto por semana')).toBeInTheDocument()
    expect(screen.getByText('60h')).toBeInTheDocument()

    // fecha a quarta e abre o domingo
    const toggles = screen.getAllByRole('checkbox')
    await user.click(toggles[2])
    await user.click(toggles[6])
    const abre = screen.getAllByLabelText('Abre')[0]
    await user.clear(abre)
    await user.type(abre, '08:30')
    expect(screen.getByText('60h30')).toBeInTheDocument()

    await user.click(screen.getByRole('button', { name: /Copiar segunda/ }))
    await user.click(screen.getAllByRole('button', { name: /Salvar horários/ })[0])
    expect(await screen.findByText('Horário de funcionamento salvo.')).toBeInTheDocument()

    const body = calls.find((c) => c.method === 'PUT')!.body as { hours: { weekday: number; isOpen: boolean; open: string }[] }
    // a cópia reabre a quarta com o horário de segunda
    expect(body.hours.find((h) => h.weekday === 3)).toMatchObject({ isOpen: true, open: '08:30' })
    expect(body.hours.find((h) => h.weekday === 0)?.isOpen).toBe(true)
  })

  it('mostra erro ao salvar', async () => {
    mockApi([...authHandlers, { method: 'PUT', path: '/establishment/hours', reply: () => status(400, { message: 'O horário de abertura precisa ser antes do fechamento.' }) }])
    const { user } = renderApp('/admin/funcionamento')
    await user.click((await screen.findAllByRole('button', { name: /Salvar horários/ }))[0])
    expect(await screen.findByText(/precisa ser antes do fechamento/)).toBeInTheDocument()
  })
})

describe('Estabelecimento', () => {
  it('edita dados com prévia ao vivo e salva', async () => {
    const { calls } = mockApi([...authHandlers, { method: 'PATCH', path: '/establishment', reply: (c) => ({ ...establishment, ...(c.body as object) }) }])
    const { user } = renderApp('/admin/estabelecimento')
    const nome = await screen.findByLabelText('Nome do estabelecimento')
    await user.clear(nome)
    await user.type(nome, 'Studio Bella')
    expect(screen.getByText('Studio Bella', { selector: 'span' })).toBeInTheDocument()

    const link = screen.getByDisplayValue('barbearia-centro')
    await user.clear(link)
    await user.type(link, 'Studio Bella!')
    expect(link).toHaveValue('studio-bella-')

    const phone = screen.getByLabelText('Telefone / WhatsApp')
    await user.clear(phone)
    expect(screen.getByText('Telefone não informado')).toBeInTheDocument()
    await user.type(phone, '11977776666')
    const address = screen.getByLabelText('Endereço')
    await user.clear(address)
    expect(screen.getByText('Endereço não informado')).toBeInTheDocument()

    await user.click(screen.getAllByRole('button', { name: /Salvar alterações/ })[0])
    expect(await screen.findByText('Dados salvos.')).toBeInTheDocument()
    expect(calls.find((c) => c.method === 'PATCH')!.body).toMatchObject({ name: 'Studio Bella', slug: 'studio-bella-', phone: '(11) 97777-6666', address: '' })
  })

  it('mostra erro de link em uso', async () => {
    mockApi([...authHandlers, { method: 'PATCH', path: '/establishment', reply: () => status(409, { message: 'Este link já está em uso. Escolha outro.' }) }])
    const { user } = renderApp('/admin/estabelecimento')
    await user.click((await screen.findAllByRole('button', { name: /Salvar alterações/ }))[0])
    expect(await screen.findByText(/link já está em uso/)).toBeInTheDocument()
  })
})

describe('Estabelecimento: link e QR code', () => {
  it('mostra link, copia, gera QR e baixa o cartaz', async () => {
    mockApi(authHandlers)
    const { user } = renderApp('/admin/estabelecimento')
    // o user-event instala a própria área de transferência no setup: substituímos depois
    const writeText = vi.fn(async () => {})
    Object.defineProperty(navigator, 'clipboard', { value: { writeText }, configurable: true })
    expect(await screen.findByText(/\/b\/barbearia-centro$/)).toBeInTheDocument()
    expect(await screen.findByAltText(/QR code para/)).toBeInTheDocument()

    await user.click(screen.getByRole('button', { name: /Copiar/ }))
    expect(writeText).toHaveBeenCalledWith(expect.stringContaining('/b/barbearia-centro'))
    expect(await screen.findByText('Copiado')).toBeInTheDocument()

    const pdf = await import('../../lib/pdf')
    await user.click(screen.getByRole('button', { name: /Baixar cartaz/ }))
    await waitFor(() => expect(pdf.downloadQrPoster).toHaveBeenCalledWith('Barbearia Centro', expect.stringContaining('/b/barbearia-centro')))
  })

  it('sem área de transferência, mostra o link para copiar (o endereço antigo leva para Estabelecimento)', async () => {
    mockApi(authHandlers)
    const { user } = renderApp('/admin/link')
    expect(await screen.findByRole('heading', { name: 'Estabelecimento' })).toBeInTheDocument()
    Object.defineProperty(navigator, 'clipboard', { value: { writeText: vi.fn(async () => { throw new Error('negado') }) }, configurable: true })
    const promptSpy = vi.spyOn(window, 'prompt').mockReturnValue(null)
    await user.click(await screen.findByRole('button', { name: /Copiar/ }))
    await waitFor(() => expect(promptSpy).toHaveBeenCalled())
  })
})
