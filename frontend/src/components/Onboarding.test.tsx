import { screen } from '@testing-library/react'
import { describe, expect, it } from 'vitest'
import { authHandlers, mockApi, proHandlers, renderApp } from '../test/utils'

// No jsdom a tela é "celular" (matchMedia não casa), então o tutorial aparece em slides
describe('Tutorial de primeiro acesso', () => {
  it('mostra os slides no primeiro acesso, uma vez só', async () => {
    mockApi([...authHandlers, { path: '/appointments', reply: () => [] }, { path: '/professionals', reply: () => [] }, { path: '/services', reply: () => [] }])
    const { user, unmount } = renderApp('/admin', { onboarding: true })

    const dialog = await screen.findByRole('dialog', { name: 'Boas-vindas ao Kliq' }, { timeout: 3000 })
    expect(dialog).toHaveTextContent('1 de 5')
    for (let i = 0; i < 4; i++) await user.click(screen.getByRole('button', { name: /Próximo/ }))
    expect(screen.getByRole('dialog')).toHaveTextContent('5 de 5')
    await user.click(screen.getByRole('button', { name: 'Voltar' }))
    expect(screen.getByRole('dialog')).toHaveTextContent('4 de 5')
    await user.click(screen.getByRole('button', { name: /Próximo/ }))
    await user.click(screen.getByRole('button', { name: /Começar a usar/ }))
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument()
    expect(localStorage.getItem('kliq.onboarding.admin.est-1')).toBe('1')

    // Não aparece de novo, mas dá para rever pelo botão do menu
    unmount()
    renderApp('/admin', { onboarding: true })
    await user.click(await screen.findByRole('button', { name: 'Ver tutorial' }))
    await user.click(await screen.findByRole('button', { name: /Pular/ }))
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument()
  })

  it('o profissional tem o próprio tutorial, mais curto', async () => {
    mockApi([...proHandlers, { path: '/appointments', reply: () => [] }])
    renderApp('/admin', { onboarding: true })
    const dialog = await screen.findByRole('dialog', { name: 'Boas-vindas ao Kliq' }, { timeout: 3000 })
    expect(dialog).toHaveTextContent('1 de 4')
  })
})
