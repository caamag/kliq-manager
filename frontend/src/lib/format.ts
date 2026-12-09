export const WEEKDAYS = ['Domingo', 'Segunda', 'Terça', 'Quarta', 'Quinta', 'Sexta', 'Sábado']
export const WEEKDAYS_SHORT = ['Dom', 'Seg', 'Ter', 'Qua', 'Qui', 'Sex', 'Sáb']
const MONTHS_SHORT = ['jan', 'fev', 'mar', 'abr', 'mai', 'jun', 'jul', 'ago', 'set', 'out', 'nov', 'dez']
const MONTHS = ['janeiro', 'fevereiro', 'março', 'abril', 'maio', 'junho', 'julho', 'agosto', 'setembro', 'outubro', 'novembro', 'dezembro']

export const brl = (cents: number) =>
  (cents / 100).toLocaleString('pt-BR', { style: 'currency', currency: 'BRL', minimumFractionDigits: cents % 100 ? 2 : 0 })

export function duration(min: number) {
  const h = Math.floor(min / 60)
  const m = min % 60
  if (!h) return `${m} min`
  return m ? `${h}h ${m}min` : `${h}h`
}

/** Datas como "YYYY-MM-DD", tratadas em UTC para não sofrer com fuso */
const parse = (date: string) => {
  const [y, m, d] = date.split('-').map(Number)
  return new Date(Date.UTC(y, m - 1, d))
}
export const weekdayOf = (date: string) => parse(date).getUTCDay()
export const addDays = (date: string, n: number) => {
  const d = parse(date)
  d.setUTCDate(d.getUTCDate() + n)
  return d.toISOString().slice(0, 10)
}
export const dayParts = (date: string) => {
  const d = parse(date)
  return { dow: WEEKDAYS_SHORT[d.getUTCDay()], num: String(d.getUTCDate()).padStart(2, '0'), month: MONTHS_SHORT[d.getUTCMonth()] }
}
export const longDate = (date: string) => {
  const d = parse(date)
  return `${WEEKDAYS[d.getUTCDay()]}, ${String(d.getUTCDate()).padStart(2, '0')} de ${MONTHS[d.getUTCMonth()]}`
}

/** Primeiro e último dia do mês de `date`, deslocado `offset` meses */
export function monthRange(date: string, offset = 0): [string, string] {
  const [y, m] = date.split('-').map(Number)
  const first = new Date(Date.UTC(y, m - 1 + offset, 1))
  const last = new Date(Date.UTC(y, m + offset, 0))
  return [first.toISOString().slice(0, 10), last.toISOString().slice(0, 10)]
}

/** "Dezembro de 2026" */
export const monthName = (date: string) => {
  const s = new Date(`${date}T00:00:00Z`).toLocaleDateString('pt-BR', { month: 'long', year: 'numeric', timeZone: 'UTC' })
  return s.charAt(0).toUpperCase() + s.slice(1)
}

export const longDateYear = (date: string) => `${longDate(date)} de ${parse(date).getUTCFullYear()}`

/** Hoje no fuso de São Paulo */
export function todayLocal() {
  return new Intl.DateTimeFormat('en-CA', { timeZone: 'America/Sao_Paulo' }).format(new Date())
}

export const onlyDigits = (v: string) => v.replace(/\D/g, '').slice(0, 11)
export function maskPhone(v: string) {
  const d = onlyDigits(v)
  if (d.length <= 2) return d.length ? `(${d}` : ''
  if (d.length <= 6) return `(${d.slice(0, 2)}) ${d.slice(2)}`
  if (d.length <= 10) return `(${d.slice(0, 2)}) ${d.slice(2, 6)}-${d.slice(6)}`
  return `(${d.slice(0, 2)}) ${d.slice(2, 7)}-${d.slice(7)}`
}

export const initials = (name: string) => {
  const parts = name.trim().split(/\s+/)
  return ((parts[0]?.[0] ?? '') + (parts.length > 1 ? parts[parts.length - 1][0] : parts[0]?.[1] ?? '')).toUpperCase()
}

export const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/
