import { beforeEach, describe, expect, it, vi } from 'vitest'
import { downloadQrPoster, downloadReceipt } from './pdf'
import { appointment } from '../test/utils'

// jsPDF falso: registra cada chamada de desenho (o jsPDF real precisa de canvas, que o jsdom não tem)
const calls: { method: string; args: unknown[] }[] = []
vi.mock('jspdf', () => {
  class FakePdf {
    internal = { pageSize: { getWidth: () => 148, getHeight: () => 210 } }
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

  it('gera o comprovante do agendamento', async () => {
    await downloadReceipt(appointment() as never)
    expect(saved()).toEqual(['agendamento-KQ-ABCDE.pdf'])
    expect(texts()).toContain('Barbearia Centro')
    expect(texts()).toContain('Código: KQ-ABCDE')
    expect(texts()).toContain('Rafael Oliveira')
    expect(texts()).toContain('Rua das Flores, 120 · (11) 90000-0000')
    // símbolo da marca desenhado com linhas e círculos
    expect(calls.filter((c) => c.method === 'circle').length).toBeGreaterThanOrEqual(9)
  })

  it('funciona sem endereço/telefone do estabelecimento', async () => {
    await downloadReceipt(appointment({ establishment: { name: 'Sem dados', address: null, phone: null } }) as never)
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
