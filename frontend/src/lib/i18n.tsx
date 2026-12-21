import { Fragment, createElement, useSyncExternalStore, type ReactNode } from 'react'
import { TRANSLATIONS } from './translations'

/**
 * Idiomas do Kliq: português (padrão), inglês e espanhol.
 *
 * O texto em português é a própria chave: `t('Salvar')` devolve "Salvar", "Save" ou "Guardar".
 * Assim o código continua legível e o que falta traduzir cai no português, nunca numa chave crua.
 * As traduções ficam em ./translations.ts.
 */

export type Lang = 'pt' | 'en' | 'es'
type Vars = Record<string, ReactNode>

export const LANGS: { id: Lang; short: string; label: string; locale: string }[] = [
  { id: 'pt', short: 'PT', label: 'Português', locale: 'pt-BR' },
  { id: 'en', short: 'EN', label: 'English', locale: 'en-US' },
  { id: 'es', short: 'ES', label: 'Español', locale: 'es-ES' },
]

const KEY = 'kliq.lang'
const isLang = (v: unknown): v is Lang => v === 'pt' || v === 'en' || v === 'es'

/** Escolha salva; sem ela, o idioma do navegador (português se não for inglês nem espanhol) */
export function detectLang(): Lang {
  try {
    const saved = localStorage.getItem(KEY)
    if (isLang(saved)) return saved
  } catch { /* sem storage */ }
  const nav = typeof navigator === 'undefined' ? '' : (navigator.languages?.[0] ?? navigator.language ?? '')
  const code = nav.slice(0, 2).toLowerCase()
  return code === 'en' || code === 'es' ? code : 'pt'
}

let current: Lang = detectLang()
const listeners = new Set<() => void>()

const applyDocumentLang = () => {
  if (typeof document !== 'undefined') document.documentElement.lang = locale()
}
applyDocumentLang()

export const getLang = () => current
/** Locale do Intl para o idioma atual (pt-BR, en-US, es-ES) */
export function locale() {
  return LANGS.find((l) => l.id === current)!.locale
}

export function setLang(lang: Lang) {
  try { localStorage.setItem(KEY, lang) } catch { /* modo privado */ }
  if (lang === current) return
  current = lang
  applyDocumentLang()
  listeners.forEach((l) => l())
}

/** Chaves usadas que não têm tradução (conferido nos testes) */
export const missingTranslations = new Set<string>()

function lookup(text: string): string {
  const entry = TRANSLATIONS[text]
  if (!entry) {
    missingTranslations.add(text)
    return text
  }
  return current === 'pt' ? text : entry[current === 'en' ? 0 : 1]
}

const interpolate = (s: string, vars?: Vars) => (vars ? s.replace(/\{(\w+)\}/g, (m, k) => (k in vars ? String(vars[k]) : m)) : s)

/** Texto traduzido. `{nome}` é trocado pelo valor em `vars`. */
export function t(text: string, vars?: Vars): string {
  return interpolate(lookup(text), vars)
}

/**
 * Como `t`, mas devolve JSX: `{nome}` aceita elementos e `<b>…</b>` vira negrito, `<i>…</i>` itálico.
 * Ex.: tr('Toque em <b>Adicionar</b>.') ou tr('O horário de {quando} será liberado.', { quando: <strong>…</strong> })
 */
export function tr(text: string, vars?: Vars): ReactNode {
  const s = lookup(text)
  const out: ReactNode[] = []
  const re = /<b>(.*?)<\/b>|<i>(.*?)<\/i>|\{(\w+)\}/g
  let last = 0
  let m: RegExpExecArray | null
  while ((m = re.exec(s))) {
    if (m.index > last) out.push(s.slice(last, m.index))
    if (m[1] !== undefined) out.push(createElement('strong', { key: out.length }, interpolate(m[1], vars)))
    else if (m[2] !== undefined) out.push(createElement('em', { key: out.length }, interpolate(m[2], vars)))
    else out.push(createElement(Fragment, { key: out.length }, vars && m[3] in vars ? vars[m[3]] : m[0]))
    last = re.lastIndex
  }
  if (last < s.length) out.push(s.slice(last))
  return createElement(Fragment, null, ...out)
}

/**
 * Mensagens de erro do servidor (sempre em português): traduz as conhecidas,
 * inclusive as que têm números ou nomes no meio. Desconhecidas passam como vieram.
 */
const SERVER_TEMPLATES = [
  'Estoque insuficiente: há {n} unidade(s) de {name}.',
  'O limite é de {n} profissionais por estabelecimento.',
  'Só é possível agendar com até {n} dias de antecedência.',
  'Dá para adicionar até {n} profissionais por compra.',
]
export function translateServer(message: string): string {
  if (current === 'pt') return message
  if (TRANSLATIONS[message]) return t(message)
  for (const tpl of SERVER_TEMPLATES) {
    const names: string[] = []
    const pattern = tpl.replace(/[.*+?^$()|[\]\\]/g, '\\$&').replace(/\\?\{(\w+)\\?\}/g, (_, k) => {
      names.push(k)
      return '(.+?)'
    })
    const m = new RegExp(`^${pattern}$`).exec(message)
    if (m) return t(tpl, Object.fromEntries(names.map((k, i) => [k, m[i + 1]])))
  }
  return message
}

/** Idioma atual e as funções de tradução; o componente volta a renderizar quando o idioma muda */
export function useI18n() {
  const lang = useSyncExternalStore(
    (l) => {
      listeners.add(l)
      return () => listeners.delete(l)
    },
    () => current,
  )
  return { lang, setLang, t, tr }
}
