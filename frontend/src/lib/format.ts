import { getLang, locale, type Lang } from './i18n'

const NAMES: Record<Lang, { weekdays: string[]; weekdaysShort: string[]; months: string[]; monthsShort: string[] }> = {
  pt: {
    weekdays: ['Domingo', 'Segunda', 'Terça', 'Quarta', 'Quinta', 'Sexta', 'Sábado'],
    weekdaysShort: ['Dom', 'Seg', 'Ter', 'Qua', 'Qui', 'Sex', 'Sáb'],
    months: ['janeiro', 'fevereiro', 'março', 'abril', 'maio', 'junho', 'julho', 'agosto', 'setembro', 'outubro', 'novembro', 'dezembro'],
    monthsShort: ['jan', 'fev', 'mar', 'abr', 'mai', 'jun', 'jul', 'ago', 'set', 'out', 'nov', 'dez'],
  },
  en: {
    weekdays: ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'],
    weekdaysShort: ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'],
    months: ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'],
    monthsShort: ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'],
  },
  es: {
    weekdays: ['Domingo', 'Lunes', 'Martes', 'Miércoles', 'Jueves', 'Viernes', 'Sábado'],
    weekdaysShort: ['Dom', 'Lun', 'Mar', 'Mié', 'Jue', 'Vie', 'Sáb'],
    months: ['enero', 'febrero', 'marzo', 'abril', 'mayo', 'junio', 'julio', 'agosto', 'septiembre', 'octubre', 'noviembre', 'diciembre'],
    monthsShort: ['ene', 'feb', 'mar', 'abr', 'may', 'jun', 'jul', 'ago', 'sep', 'oct', 'nov', 'dic'],
  },
}
const names = () => NAMES[getLang()]

/** Nome do dia da semana (0 = domingo) no idioma atual */
export const weekdayName = (wd: number) => names().weekdays[wd]
/** Abreviação do dia da semana (0 = domingo), ex.: "Seg" */
export const weekdayShort = (wd: number) => names().weekdaysShort[wd]
/** As sete abreviações, de domingo a sábado */
export const weekdaysShort = () => names().weekdaysShort
/** Mês "YYYY-MM" (ou data) por extenso / abreviado: "dezembro", "dez" */
export const monthLong = (ym: string) => names().months[Number(ym.slice(5, 7)) - 1]
export const monthShort = (ym: string) => names().monthsShort[Number(ym.slice(5, 7)) - 1]

/** Valores em reais ("R$" em todos os idiomas); a separação de milhar/decimal segue o idioma */
export const brl = (cents: number) =>
  (cents / 100).toLocaleString(locale(), { style: 'currency', currency: 'BRL', currencyDisplay: 'narrowSymbol', minimumFractionDigits: cents % 100 ? 2 : 0 })

/** Só o número do valor em reais, sem o "R$" (ex.: 44,99 / 44.99) */
export const brlAmount = (cents: number) =>
  (cents / 100).toLocaleString(locale(), { minimumFractionDigits: cents % 100 ? 2 : 0, maximumFractionDigits: 2 })

/** Número com o separador decimal do idioma */
export const num = (v: number, maxDecimals = 1) => v.toLocaleString(locale(), { maximumFractionDigits: maxDecimals })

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
  const n = names()
  return { dow: n.weekdaysShort[d.getUTCDay()], num: String(d.getUTCDate()).padStart(2, '0'), month: n.monthsShort[d.getUTCMonth()] }
}
/** "Terça, 08 de dezembro" / "Tuesday, December 08" / "Martes, 08 de diciembre" */
export const longDate = (date: string) => {
  const d = parse(date)
  const n = names()
  const day = String(d.getUTCDate()).padStart(2, '0')
  const wd = n.weekdays[d.getUTCDay()]
  const month = n.months[d.getUTCMonth()]
  return getLang() === 'en' ? `${wd}, ${month} ${day}` : `${wd}, ${day} de ${month}`
}

/** Primeiro e último dia do mês de `date`, deslocado `offset` meses */
export function monthRange(date: string, offset = 0): [string, string] {
  const [y, m] = date.split('-').map(Number)
  const first = new Date(Date.UTC(y, m - 1 + offset, 1))
  const last = new Date(Date.UTC(y, m + offset, 0))
  return [first.toISOString().slice(0, 10), last.toISOString().slice(0, 10)]
}

/** "Dezembro de 2026" / "December 2026" / "Diciembre de 2026" */
export const monthName = (date: string) => {
  const m = monthLong(date)
  const s = getLang() === 'en' ? `${m} ${date.slice(0, 4)}` : `${m} de ${date.slice(0, 4)}`
  return s.charAt(0).toUpperCase() + s.slice(1)
}

export const longDateYear = (date: string) => {
  const y = parse(date).getUTCFullYear()
  return getLang() === 'en' ? `${longDate(date)}, ${y}` : `${longDate(date)} de ${y}`
}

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
