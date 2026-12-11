/**
 * Gráficos simples em HTML/CSS na identidade Kliq.
 * Paleta validada (CVD ok): serviços #2E7D1A · produtos #87C53A. O verde-folha tem pouco contraste
 * com o branco, por isso todo gráfico traz legenda, valores visíveis e tabela/tooltip.
 */
import { Check, ChevronDown } from 'lucide-react'
import { useMediaQuery } from './ui'
import { useState, type ReactNode } from 'react'
import { t } from '../lib/i18n'

export const SERIES = { services: '#2E7D1A', products: '#87C53A' }

export function Legend({ items }: { items: { label: string; color: string }[] }) {
  return (
    <ul className="flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-ardosia">
      {items.map((i) => (
        <li key={i.label} className="flex items-center gap-1.5">
          <span className="h-2.5 w-2.5 rounded-[3px]" style={{ background: i.color }} />
          {i.label}
        </li>
      ))}
    </ul>
  )
}

/**
 * Legenda que filtra: cada série é um botão "chip" que liga/desliga.
 * Visual de controle (borda, check, hover) para deixar claro que é clicável; sempre sobra pelo menos uma série.
 */
export function SeriesToggle({ items, value, onChange }: {
  items: { key: string; label: string; color: string }[]
  value: string[]
  onChange: (next: string[]) => void
}) {
  return (
    <div role="group" aria-label={t('Filtrar séries do gráfico')} className="flex flex-wrap items-center gap-2">
      {items.map((i) => {
        const on = value.includes(i.key)
        const last = on && value.length === 1
        return (
          <button
            key={i.key}
            type="button"
            aria-pressed={on}
            title={last ? t('Pelo menos uma série fica visível') : t(on ? 'Esconder {name}' : 'Mostrar {name}', { name: i.label.toLowerCase() })}
            onClick={() => !last && onChange(on ? value.filter((k) => k !== i.key) : items.filter((x) => x.key === i.key || value.includes(x.key)).map((x) => x.key))}
            className={`group inline-flex min-h-[36px] cursor-pointer items-center gap-2 rounded-full border-[1.5px] py-1 pl-1.5 pr-3.5 text-sm font-semibold transition active:scale-[.97] ${
              on ? 'border-noite/15 bg-white text-noite shadow-card hover:border-noite/35' : 'border-dashed border-borda-forte bg-transparent text-salvia hover:border-ardosia hover:text-ardosia'
            } ${last ? 'cursor-default' : ''}`}
          >
            <span
              className="inline-flex h-6 w-6 items-center justify-center rounded-full border-2 transition"
              style={on ? { background: i.color, borderColor: i.color } : { borderColor: i.color }}
            >
              <Check size={13} strokeWidth={3.2} className={`transition ${on ? 'text-white' : 'text-transparent group-hover:text-current'}`} />
            </span>
            {i.label}
          </button>
        )
      })}
    </div>
  )
}

type StackPoint = { label: string; total: string; parts: { value: number; color: string; name: string; display: string }[]; extra?: string }

/** Barras empilhadas verticais com rótulo de total em cima e tooltip ao passar o mouse/tocar */
export function StackedBars({ data, height = 240 }: { data: StackPoint[]; height?: number }) {
  const [hover, setHover] = useState<number | null>(null)
  const wide = useMediaQuery('(min-width: 640px)')
  const max = Math.max(1, ...data.map((d) => d.parts.reduce((s, p) => s + p.value, 0)))
  if (!wide) return <StackedRows data={data} max={max} />
  return (
    <div className="relative">
      <div className="relative flex items-end gap-2 border-b border-borda sm:gap-4" style={{ height }}>
        {/* Grade recessiva */}
        {[0.25, 0.5, 0.75].map((g) => (
          <span key={g} aria-hidden="true" className="pointer-events-none absolute inset-x-0 border-t border-dashed border-borda/70" style={{ bottom: `${g * 100}%` }} />
        ))}
        {data.map((d, i) => {
          const sum = d.parts.reduce((s, p) => s + p.value, 0)
          return (
            <button
              key={d.label}
              type="button"
              onMouseEnter={() => setHover(i)}
              onMouseLeave={() => setHover(null)}
              onFocus={() => setHover(i)}
              onBlur={() => setHover(null)}
              onClick={() => setHover(hover === i ? null : i)}
              aria-label={`${d.label}: ${d.total}. ${d.parts.map((p) => `${p.name} ${p.display}`).join(', ')}`}
              className="group relative flex h-full flex-1 flex-col items-center justify-end"
            >
              <span className={`mb-1.5 whitespace-nowrap text-[11px] font-semibold sm:text-xs ${hover === i ? 'text-noite' : 'text-ardosia'}`}>{d.total}</span>
              <span className="flex w-full max-w-[56px] flex-col-reverse gap-[2px]" style={{ height: `${(sum / max) * (height - 28)}px` }}>
                {d.parts.map((p, j) => (
                  <span
                    key={p.name}
                    className={`block w-full transition-opacity ${j === d.parts.length - 1 ? 'rounded-t-[4px]' : ''} ${hover !== null && hover !== i ? 'opacity-50' : ''}`}
                    style={{ height: `${sum ? (p.value / sum) * 100 : 0}%`, background: p.color, minHeight: p.value ? 2 : 0 }}
                  />
                ))}
              </span>
            </button>
          )
        })}
      </div>
      <div className="mt-2 flex gap-2 sm:gap-4">
        {data.map((d) => (
          <span key={d.label} className="flex-1 text-center text-xs font-medium capitalize text-ardosia">{d.label}</span>
        ))}
      </div>
      {hover !== null && (
        <div
          role="tooltip"
          className="pointer-events-none absolute top-0 z-10 w-max min-w-[170px] -translate-x-1/2 rounded-xl border border-borda bg-white px-3.5 py-2.5 text-xs shadow-lift"
          style={{ left: `${((hover + 0.5) / data.length) * 100}%` }}
        >
          <p className="mb-1.5 font-semibold capitalize">{data[hover].label}</p>
          {data[hover].parts.map((p) => (
            <p key={p.name} className="flex items-center justify-between gap-4 text-ardosia">
              <span className="flex items-center gap-1.5"><span className="h-2 w-2 rounded-[2px]" style={{ background: p.color }} />{p.name}</span>
              <span className="font-semibold text-noite">{p.display}</span>
            </p>
          ))}
          <p className="mt-1.5 flex justify-between gap-4 border-t border-borda pt-1.5 font-semibold"><span>Total</span><span>{data[hover].total}</span></p>
          {data[hover].extra && <p className="mt-1 text-ardosia">{data[hover].extra}</p>}
        </div>
      )}
    </div>
  )
}

/**
 * Versão celular das barras empilhadas: uma linha por mês (barra horizontal + total),
 * que cabe em qualquer largura. Tocar na linha abre o detalhe logo abaixo.
 */
function StackedRows({ data, max }: { data: StackPoint[]; max: number }) {
  const [open, setOpen] = useState<number | null>(null)
  return (
    <ul className="flex flex-col gap-1">
      {data.map((d, i) => {
        const sum = d.parts.reduce((s, p) => s + p.value, 0)
        const isOpen = open === i
        return (
          <li key={d.label} className={`rounded-xl transition ${isOpen ? 'bg-nevoa' : ''}`}>
            <button
              type="button"
              aria-expanded={isOpen}
              aria-label={`${d.label}: ${d.total}. ${d.parts.map((p) => `${p.name} ${p.display}`).join(', ')}`}
              onClick={() => setOpen(isOpen ? null : i)}
              className="grid min-h-[44px] w-full grid-cols-[38px_minmax(0,1fr)_auto_16px] items-center gap-2.5 px-2 text-left"
            >
              <span className="text-xs font-semibold capitalize text-ardosia">{d.label}</span>
              <span className="flex h-3.5 gap-[2px] overflow-hidden rounded-r-[4px]" style={{ width: `${Math.max(2, (sum / max) * 100)}%` }}>
                {d.parts.map((p) => (
                  <span key={p.name} className="block h-full" style={{ width: `${sum ? (p.value / sum) * 100 : 0}%`, background: p.color, minWidth: p.value ? 2 : 0 }} />
                ))}
              </span>
              <span className="whitespace-nowrap text-right text-xs font-semibold">{d.total}</span>
              <ChevronDown size={15} className={`text-salvia transition ${isOpen ? 'rotate-180' : ''}`} />
            </button>
            {isOpen && (
              <div className="flex flex-col gap-1 px-3 pb-3 pt-0.5 text-xs">
                {d.parts.map((p) => (
                  <p key={p.name} className="flex items-center justify-between gap-3 text-ardosia">
                    <span className="flex items-center gap-1.5"><span className="h-2 w-2 rounded-[2px]" style={{ background: p.color }} />{p.name}</span>
                    <span className="font-semibold text-noite">{p.display}</span>
                  </p>
                ))}
                {d.extra && <p className="text-ardosia">{d.extra}</p>}
              </div>
            )}
          </li>
        )
      })}
    </ul>
  )
}

/** Ranking em barras horizontais (uma série): rótulo, barra e valor */
export function HBarList({ items, color = SERIES.services, empty }: {
  items: { label: ReactNode; value: number; display: string; sub?: string }[]
  color?: string
  empty?: string
}) {
  if (!items.length) return <p className="py-6 text-center text-sm text-ardosia">{empty ?? t('Sem dados no período.')}</p>
  const max = Math.max(1, ...items.map((i) => i.value))
  return (
    <ul className="flex flex-col gap-3.5">
      {items.map((i, k) => (
        <li key={k} className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-x-3 gap-y-1.5">
          <span className="truncate text-sm font-medium">{i.label}</span>
          <span className="text-right text-sm font-semibold">
            {i.display}
            {i.sub && <span className="ml-1.5 text-xs font-normal text-ardosia">{i.sub}</span>}
          </span>
          <span className="col-span-2 h-2.5 overflow-hidden rounded-full bg-broto">
            <span className="block h-full rounded-full" style={{ width: `${Math.max(2, (i.value / max) * 100)}%`, background: color }} />
          </span>
        </li>
      ))}
    </ul>
  )
}

// Rampa sequencial (um tom, claro → escuro) para o mapa de calor
const RAMP = ['#F1F6EC', '#D6EAB8', '#A6D06E', '#5E9E35', '#195609']

/** Mapa de calor serviços × profissionais */
export function Heatmap({ rows, cols, cell }: {
  rows: { id: string; name: string }[]
  cols: { id: string; name: string }[]
  cell: (rowId: string, colId: string) => { value: number; display: string; sub: string } | null
}) {
  const values = rows.flatMap((r) => cols.map((c) => cell(r.id, c.id)?.value ?? 0))
  const max = Math.max(1, ...values)
  return (
    <div className="overflow-x-auto">
      <table className="w-full min-w-[520px] border-separate border-spacing-1.5 text-sm">
        <thead>
          <tr>
            <th className="text-left text-xs font-medium text-ardosia">{t('Serviço ↓ · Profissional →')}</th>
            {cols.map((c) => (
              <th key={c.id} className="px-1 text-xs font-semibold">{c.name.split(' ')[0]}</th>
            ))}
          </tr>
        </thead>
        <tbody>
          {rows.map((r) => (
            <tr key={r.id}>
              <td className="whitespace-nowrap pr-2 font-medium">{r.name}</td>
              {cols.map((c) => {
                const v = cell(r.id, c.id)
                const step = v && v.value ? Math.min(RAMP.length - 1, Math.ceil((v.value / max) * (RAMP.length - 1))) : 0
                const dark = step >= 3
                return (
                  <td
                    key={c.id}
                    title={v ? `${r.name} · ${c.name}: ${v.display} (${v.sub})` : t('{name} não fez {service}', { name: c.name, service: r.name })}
                    className="h-14 min-w-[88px] rounded-xl px-2 text-center align-middle"
                    style={{ background: v ? RAMP[step] : 'transparent', border: v ? 'none' : '1.5px dashed #E3EAE0' }}
                  >
                    {v ? (
                      <span className={`flex flex-col leading-tight ${dark ? 'text-white' : 'text-noite'}`}>
                        <span className="font-display text-base font-bold">{v.display}</span>
                        <span className={`text-[11px] ${dark ? 'text-white/85' : 'text-ardosia'}`}>{v.sub}</span>
                      </span>
                    ) : (
                      <span className="text-xs text-salvia-clara">—</span>
                    )}
                  </td>
                )
              })}
            </tr>
          ))}
        </tbody>
      </table>
      <div className="mt-3 flex items-center gap-2 text-xs text-ardosia">
        {t('menos')}
        {RAMP.map((c) => <span key={c} className="h-3 w-6 rounded-[3px]" style={{ background: c }} />)}
        {t('mais atendimentos')}
      </div>
    </div>
  )
}
