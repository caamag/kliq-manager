import { beforeEach, describe, expect, it, vi } from 'vitest'
import { cancelUrl, downloadQrPoster, downloadReceipt } from './pdf'
import { appointment } from '../test/utils'

// jsPDF falso: registra cada chamada de desenho (o jsPDF real precisa de canvas, que o jsdom não tem)
const calls: { method: string; args: unknown[] }[] = []
vi.mock('jspdf', () => {
  class FakePdf {
    internal = { pageSize: { getWidth: () => 148, getHeight: () => 210 } }
    // quebra de linha simples: textos com mais de 60 caracteres viram duas linhas
    splitTextToSize = (t: string) => (t.length > 60 ? [t.slice(0, 60), t.slice(60)] : [t])
    constructor() {
      return new Proxy(this, {
        get(target, prop) {
          if (prop in target) return target[prop as keyof typeof target]
          return (...args: unknown[]) => {
            calls.push({ method: String(prop), args })
            return target
          }
        },
      })
    }
  }
  return { jsPDF: FakePdf }
})
vi.mock('qrcode', () => ({ toDataURL: vi.fn(async () => 'data:image/png;base64,AAAA') }))

const texts = () => calls.filter((c) => c.method === 'text').map((c) => String(c.args[0])).join(' | ')
const saved = () => calls.filter((c) => c.method === 'save').map((c) => c.args[0])

describe('pdf', () => {
  beforeEach(() => {
    calls.length = 0
  })

  it('gera o comprovante com o código e o link de cancelamento', async () => {
    const a = appointment()
    await downloadReceipt(a as never, 'https://kliq.test')
    expect(saved()).toEqual(['agendamento-KQ-ABCDE.pdf'])
    expect(texts()).toContain('Barbearia Centro')
    expect(texts()).toContain('Código do agendamento: KQ-ABCDE')
    expect(texts()).toContain('Rafael Oliveira')
    expect(texts()).toContain('Rua das Flores, 120 · (11) 90000-0000')
    // link clicável e QR code apontando para a página de cancelamento
    const url = cancelUrl('https://kliq.test', a as never)
    expect(url).toBe(`https://kliq.test/b/barbearia-centro/cancelar/${a.id}`)
    expect(calls.some((c) => c.method === 'link' && (c.args[4] as { url: string }).url === url)).toBe(true)
    expect(calls.some((c) => c.method === 'addImage')).toBe(true)
    // símbolo da marca desenhado com linhas e círculos
    expect(calls.filter((c) => c.method === 'circle').length).toBeGreaterThanOrEqual(9)
  })

  it('corta textos longos e funciona sem endereço/telefone do estabelecimento', async () => {
    await downloadReceipt(appointment({ establishment: { name: 'Sem dados', slug: 'sem-dados', address: null, phone: null }, customerName: 'Maria '.repeat(15) }) as never, 'https://kliq.test')
    expect(texts()).toContain('…')
    expect(saved()).toEqual(['agendamento-KQ-ABCDE.pdf'])
    expect(texts()).not.toContain('Rua das Flores')
  })

  it('gera o cartaz com QR code', async () => {
    await downloadQrPoster('Barbearia Centro', 'http://localhost/b/barbearia-centro')
    expect(calls.some((c) => c.method === 'addImage' && String(c.args[0]).startsWith('data:image/png'))).toBe(true)
    expect(texts()).toContain('http://localhost/b/barbearia-centro')
    expect(saved()).toEqual(['qrcode-agendamento.pdf'])
  })
})
