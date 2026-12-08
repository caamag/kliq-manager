import { describe, expect, it, vi } from 'vitest'
import { api, ApiError, setUnauthorizedHandler, tokenStore } from './api'
import { EMAIL_RE, addDays, brl, dayParts, duration, initials, longDate, longDateYear, maskPhone, onlyDigits, todayLocal, weekdayOf } from './format'
import { mockApi, status } from '../test/utils'

describe('format', () => {
  it('formata dinheiro e duração', () => {
    expect(brl(4500)).toMatch(/R\$\s?45$/)
    expect(brl(4550)).toMatch(/R\$\s?45,50/)
    expect(duration(30)).toBe('30 min')
    expect(duration(60)).toBe('1h')
    expect(duration(75)).toBe('1h 15min')
  })

  it('trabalha com datas sem sofrer com fuso', () => {
    expect(weekdayOf('2026-12-08')).toBe(2)
    expect(addDays('2026-12-31', 1)).toBe('2027-01-01')
    expect(addDays('2026-03-01', -1)).toBe('2026-02-28')
    expect(dayParts('2026-12-08')).toEqual({ dow: 'Ter', num: '08', month: 'dez' })
    expect(longDate('2026-12-08')).toBe('Terça, 08 de dezembro')
    expect(longDateYear('2026-12-08')).toBe('Terça, 08 de dezembro de 2026')
    expect(todayLocal()).toMatch(/^\d{4}-\d{2}-\d{2}$/)
  })

  it('máscara de telefone, iniciais e e-mail', () => {
    expect(onlyDigits('(11) 9-8765 4321 extra 99')).toBe('11987654321')
    expect(maskPhone('')).toBe('')
    expect(maskPhone('1')).toBe('(1')
    expect(maskPhone('1198')).toBe('(11) 98')
    expect(maskPhone('1134567890')).toBe('(11) 3456-7890')
    expect(maskPhone('11987654321')).toBe('(11) 98765-4321')
    expect(initials('Rafael Oliveira')).toBe('RO')
    expect(initials('Diego')).toBe('DI')
    expect(EMAIL_RE.test('a@b.co')).toBe(true)
    expect(EMAIL_RE.test('a@b')).toBe(false)
  })
})

describe('api', () => {
  it('envia JSON com token e devolve o corpo', async () => {
    tokenStore.set('abc')
    const { calls, fetchMock } = mockApi([{ method: 'POST', path: '/coisa', reply: (c) => ({ eco: c.body }) }])
    await expect(api('/coisa', { method: 'POST', json: { a: 1 } })).resolves.toEqual({ eco: { a: 1 } })
    expect(calls[0]).toMatchObject({ method: 'POST', path: '/coisa' })
    const headers = fetchMock.mock.calls[0][1]!.headers as Headers
    expect(headers.get('Authorization')).toBe('Bearer abc')
    expect(headers.get('Content-Type')).toBe('application/json')
  })

  it('transforma erros da API em ApiError com a mensagem', async () => {
    mockApi([
      { path: '/lista', reply: () => status(400, { message: ['Primeiro erro', 'Segundo'] }) },
      { path: '/texto', reply: () => status(409, { message: 'Conflito' }) },
      { path: '/vazio', reply: () => status(204) },
    ])
    await expect(api('/lista')).rejects.toMatchObject({ status: 400, message: 'Primeiro erro' })
    await expect(api('/texto')).rejects.toBeInstanceOf(ApiError)
    await expect(api('/vazio')).resolves.toBeUndefined()
  })

  it('usa mensagem padrão quando o corpo não é JSON', async () => {
    vi.stubGlobal('fetch', vi.fn(async () => new Response('falhou', { status: 500 })))
    await expect(api('/x')).rejects.toMatchObject({ status: 500, message: 'Algo deu errado. Tente novamente.' })
  })

  it('avisa quando o servidor está fora do ar', async () => {
    vi.stubGlobal('fetch', vi.fn(async () => { throw new TypeError('network') }))
    await expect(api('/x')).rejects.toMatchObject({ status: 0 })
  })

  it('chama o handler de sessão expirada em 401 com token', async () => {
    const onUnauthorized = vi.fn()
    setUnauthorizedHandler(onUnauthorized)
    mockApi([{ path: '/privado', reply: () => status(401, { message: 'Sessão expirada' }) }])
    await expect(api('/privado')).rejects.toBeInstanceOf(ApiError)
    expect(onUnauthorized).not.toHaveBeenCalled()
    tokenStore.set('velho')
    await expect(api('/privado')).rejects.toBeInstanceOf(ApiError)
    expect(onUnauthorized).toHaveBeenCalled()
  })

  it('tokenStore sobrevive a storage bloqueado', () => {
    vi.spyOn(Storage.prototype, 'getItem').mockImplementation(() => { throw new Error('bloqueado') })
    vi.spyOn(Storage.prototype, 'setItem').mockImplementation(() => { throw new Error('bloqueado') })
    vi.spyOn(Storage.prototype, 'removeItem').mockImplementation(() => { throw new Error('bloqueado') })
    expect(tokenStore.get()).toBeNull()
    expect(() => tokenStore.set('x')).not.toThrow()
    expect(() => tokenStore.clear()).not.toThrow()
  })
})
