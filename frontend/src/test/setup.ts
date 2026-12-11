import '@testing-library/jest-dom/vitest'
import { cleanup } from '@testing-library/react'
import { afterAll, afterEach, expect, vi } from 'vitest'

// Os testes rodam em português, qualquer que seja o idioma da máquina
Object.defineProperty(navigator, 'language', { value: 'pt-BR', configurable: true })
Object.defineProperty(navigator, 'languages', { value: ['pt-BR'], configurable: true })
const { missingTranslations, setLang } = await import('../lib/i18n')
const { setBillingStatus } = await import('../lib/billing')

// jsdom não implementa <dialog>.showModal/close
if (!HTMLDialogElement.prototype.showModal) {
  HTMLDialogElement.prototype.showModal = function (this: HTMLDialogElement) {
    this.setAttribute('open', '')
  }
  HTMLDialogElement.prototype.close = function (this: HTMLDialogElement) {
    this.removeAttribute('open')
    this.dispatchEvent(new Event('close'))
  }
}

window.scrollTo = vi.fn() as unknown as typeof window.scrollTo
window.matchMedia ??= ((q: string) => ({ matches: false, media: q, addEventListener() {}, removeEventListener() {}, addListener() {}, removeListener() {}, onchange: null, dispatchEvent: () => false })) as unknown as typeof window.matchMedia

afterEach(() => {
  cleanup()
  setLang('pt')
  setBillingStatus(null)
  localStorage.clear()
  sessionStorage.clear()
  vi.restoreAllMocks()
  vi.unstubAllGlobals()
  vi.unstubAllEnvs()
})

// Todo texto que as telas usaram nos testes precisa estar traduzido em lib/translations.ts
afterAll(() => {
  expect([...missingTranslations], 'textos sem tradução em lib/translations.ts').toEqual([])
})
