import { useEffect, useState } from 'react'
import { ArrowDownRight, ArrowUpRight, BarChart3, CalendarDays, Package, Percent, Receipt, Scissors, Table2, Users, Wallet } from 'lucide-react'
import { api } from '../../lib/api'
import type { Report } from '../../lib/types'
import { WEEKDAYS_SHORT, brl } from '../../lib/format'
import { Alert, Avatar, PageHeader, Spinner } from '../../components/ui'
import { HBarList, Heatmap, SERIES, SeriesToggle, StackedBars } from '../../components/charts'

const MONTHS = ['jan', 'fev', 'mar', 'abr', 'mai', 'jun', 'jul', 'ago', 'set', 'out', 'nov', 'dez']
const MONTHS_LONG = ['janeiro', 'fevereiro', 'março', 'abril', 'maio', 'junho', 'julho', 'agosto', 'setembro', 'outubro', 'novembro', 'dezembro']
const monthLabel = (k: string) => MONTHS[Number(k.slice(5, 7)) - 1]
const monthLong = (k: string) => MONTHS_LONG[Number(k.slice(5, 7)) - 1]
const PERIODS = [1, 3, 6] as const
const pct = (v: number) => `${(v * 100).toLocaleString('pt-BR', { maximumFractionDigits: 1 })}%`
/** Valores grandes encurtados para rótulos de gráfico: R$ 13,4 mil */
const brlShort = (cents: number) => {
  const v = cents / 100
  return v >= 1000 ? `R$ ${(v / 1000).toLocaleString('pt-BR', { maximumFractionDigits: 1 })} mil` : brl(cents)
}

export default function Results() {
  const [months, setMonths] = useState<(typeof PERIODS)[number]>(6)
  const [data, setData] = useState<Report | null>(null)
  const [error, setError] = useState('')
  const [showTable, setShowTable] = useState(false)
  const [series, setSeries] = useState<string[]>(['services', 'products'])
  const showS = series.includes('services')
  const showP = series.includes('products')
  const visibleTotal = (m: Report['months'][number]) => (showS ? m.servicesCents : 0) + (showP ? m.productsCents : 0)

  useEffect(() => {
    setData(null)
    api<Report>(`/reports?months=${months}`).then(setData).catch((e) => setError(e.message))
  }, [months])

  // Comparação: último mês fechado vs. o anterior
  const full = data?.months.slice(0, -1) ?? []
  const last = full[full.length - 1]
  const prev = full[full.length - 2]
  const growth = last && prev ? (last.servicesCents + last.productsCents) / Math.max(1, prev.servicesCents + prev.productsCents) - 1 : null

  return (
    <div className="flex flex-col gap-7">
      <PageHeader
        eyebrow="Resultados"
        title="Como o seu negócio está indo"
        description="Serviços realizados e produtos vendidos, com no máximo seis meses de histórico."
        actions={
          <div role="group" aria-label="Período" className="inline-flex rounded-full border border-borda-forte bg-white p-1">
            {PERIODS.map((m) => (
              <button
                key={m}
                type="button"
                aria-pressed={months === m}
                onClick={() => setMonths(m)}
                className={`min-h-[38px] rounded-full px-4 text-sm font-semibold transition ${months === m ? 'bg-floresta text-white' : 'text-ardosia hover:text-noite'}`}
              >
                {m === 1 ? 'Este mês' : `${m} meses`}
              </button>
            ))}
          </div>
        }
      />
      {error && <Alert>{error}</Alert>}

      {!data ? (
        <Spinner label="Calculando resultados…" />
      ) : (
        <>
          {/* Indicadores */}
          <div className="stagger grid grid-cols-2 gap-3 sm:gap-4 lg:grid-cols-3 2xl:grid-cols-6">
            <div className="tile col-span-2 bg-noite text-white lg:col-span-1">
              <span className="tile-icon bg-musgo text-lima"><Wallet size={18} /></span>
              <span className="text-sm font-medium text-salvia-clara">Faturamento total</span>
              <span className="font-display text-3xl font-bold text-lima">{brl(data.totals.revenueCents)}</span>
              {growth !== null && (
                <span className="flex items-center gap-1 text-xs text-salvia-clara">
                  {growth >= 0 ? <ArrowUpRight size={14} className="text-lima" /> : <ArrowDownRight size={14} className="text-[#F4A38C]" />}
                  <strong className="text-white">{growth >= 0 ? '+' : ''}{pct(growth)}</strong> em {monthLong(last.month)} vs. {monthLong(prev.month)}
                </span>
              )}
            </div>
            <div className="tile bg-[#E6F2D3]">
              <span className="tile-icon bg-floresta text-lima"><Scissors size={18} /></span>
              <span className="text-sm font-medium text-ardosia">Serviços</span>
              <span className="font-display text-2xl font-bold">{brl(data.totals.servicesCents)}</span>
              <span className="text-xs text-ardosia">{data.totals.servicesCount} atendimentos</span>
            </div>
            <div className="tile bg-[#F3F9DC]">
              <span className="tile-icon bg-lima text-noite"><Package size={18} /></span>
              <span className="text-sm font-medium text-ardosia">Produtos</span>
              <span className="font-display text-2xl font-bold">{brl(data.totals.productsCents)}</span>
              <span className="text-xs text-ardosia">{data.totals.productsUnits} unidades vendidas</span>
            </div>
            <div className="tile bg-[#E4EBEA]">
              <span className="tile-icon bg-ardosia text-white"><Receipt size={18} /></span>
              <span className="text-sm font-medium text-ardosia">Ticket médio</span>
              <span className="font-display text-2xl font-bold">{brl(data.totals.avgTicketCents)}</span>
              <span className="text-xs text-ardosia">por atendimento</span>
            </div>
            <div className="tile bg-broto">
              <span className="tile-icon bg-folha-simbolo text-white"><Users size={18} /></span>
              <span className="text-sm font-medium text-ardosia">Clientes atendidos</span>
              <span className="font-display text-2xl font-bold">{data.totals.uniqueCustomers}</span>
              <span className="text-xs text-ardosia">pessoas diferentes</span>
            </div>
            <div className="tile col-span-2 border border-borda bg-white lg:col-span-1">
              <span className="tile-icon bg-nevoa text-ardosia"><Percent size={18} /></span>
              <span className="text-sm font-medium text-ardosia">Cancelamentos</span>
              <span className="font-display text-2xl font-bold">{pct(data.totals.cancelRate)}</span>
              <span className="text-xs text-ardosia">dos agendamentos</span>
            </div>
          </div>

          {/* Faturamento por mês */}
          <section className="card p-5 sm:p-6">
            <header className="mb-5 flex flex-wrap items-start justify-between gap-3">
              <div className="flex flex-col gap-1">
                <h2 className="flex items-center gap-2 text-lg font-semibold"><BarChart3 size={18} className="text-floresta" /> Faturamento por mês</h2>
                <p className="text-xs text-ardosia">Toque em uma série para mostrar ou esconder.</p>
                <div className="mt-1.5">
                  <SeriesToggle
                    items={[{ key: 'services', label: 'Serviços', color: SERIES.services }, { key: 'products', label: 'Produtos', color: SERIES.products }]}
                    value={series}
                    onChange={setSeries}
                  />
                </div>
              </div>
              <button type="button" onClick={() => setShowTable((v) => !v)} aria-pressed={showTable} className="btn-secondary min-h-[38px] px-4">
                <Table2 size={15} /> {showTable ? 'Ver gráfico' : 'Ver tabela'}
              </button>
            </header>
            {showTable ? (
              <div className="overflow-x-auto">
                <table className="w-full min-w-[560px] text-sm">
                  <thead className="text-left text-xs text-ardosia">
                    <tr className="border-b border-borda">
                      <th className="py-2 font-medium">Mês</th>
                      {showS && <th className="py-2 text-right font-medium">Atendimentos</th>}
                      {showS && <th className="py-2 text-right font-medium">Serviços</th>}
                      {showP && <th className="py-2 text-right font-medium">Unid. vendidas</th>}
                      {showP && <th className="py-2 text-right font-medium">Produtos</th>}
                      <th className="py-2 text-right font-medium">Total</th>
                    </tr>
                  </thead>
                  <tbody>
                    {data.months.map((m) => (
                      <tr key={m.month} className="border-b border-borda last:border-0">
                        <td className="py-2.5 capitalize">{monthLong(m.month)}</td>
                        {showS && <td className="py-2.5 text-right">{m.servicesCount}</td>}
                        {showS && <td className="py-2.5 text-right">{brl(m.servicesCents)}</td>}
                        {showP && <td className="py-2.5 text-right">{m.productsUnits}</td>}
                        {showP && <td className="py-2.5 text-right">{brl(m.productsCents)}</td>}
                        <td className="py-2.5 text-right font-semibold">{brl(visibleTotal(m))}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            ) : (
              <StackedBars
                data={data.months.map((m, i) => ({
                  label: monthLabel(m.month) + (i === data.months.length - 1 ? '*' : ''),
                  total: brlShort(visibleTotal(m)),
                  parts: [
                    ...(showS ? [{ name: 'Serviços', value: m.servicesCents, color: SERIES.services, display: `${brl(m.servicesCents)} · ${m.servicesCount} atend.` }] : []),
                    ...(showP ? [{ name: 'Produtos', value: m.productsCents, color: SERIES.products, display: `${brl(m.productsCents)} · ${m.productsUnits} un.` }] : []),
                  ],
                  extra: m.cancelled ? `${m.cancelled} cancelamento(s)` : undefined,
                }))}
              />
            )}
            <p className="mt-3 text-xs text-salvia">* mês atual, até hoje.</p>
          </section>

          <div className="grid gap-5 lg:grid-cols-2">
            <section className="card p-5 sm:p-6">
              <h2 className="mb-5 flex items-center gap-2 text-lg font-semibold"><Scissors size={18} className="text-floresta" /> Serviços que mais faturam</h2>
              <HBarList
                items={data.byService.map((s) => ({ label: s.name, value: s.revenueCents, display: brl(s.revenueCents), sub: `${s.count}×` }))}
              />
            </section>
            <section className="card p-5 sm:p-6">
              <h2 className="mb-5 flex items-center gap-2 text-lg font-semibold"><Package size={18} className="text-floresta" /> Produtos mais vendidos</h2>
              <HBarList
                color={SERIES.services}
                items={data.byProduct.map((p) => ({ label: p.name, value: p.revenueCents, display: brl(p.revenueCents), sub: `${p.units} un.` }))}
                empty="Nenhuma venda de produto no período."
              />
            </section>
          </div>

          {/* Serviços × profissionais */}
          <section className="card p-5 sm:p-6">
            <header className="mb-4 flex flex-col gap-1">
              <h2 className="flex items-center gap-2 text-lg font-semibold"><Users size={18} className="text-floresta" /> Serviços × profissionais</h2>
              <p className="text-sm text-ardosia">Quantos atendimentos cada profissional fez de cada serviço, e quanto isso faturou.</p>
            </header>
            {data.matrix.services.length ? (
              <Heatmap
                rows={data.matrix.services}
                cols={data.matrix.professionals}
                cell={(sid, pid) => {
                  const c = data.matrix.cells.find((x) => x.serviceId === sid && x.professionalId === pid)
                  return c ? { value: c.count, display: `${c.count}×`, sub: brlShort(c.revenueCents) } : null
                }}
              />
            ) : (
              <p className="py-6 text-center text-sm text-ardosia">Nenhum atendimento no período.</p>
            )}
          </section>

          <div className="grid gap-5 lg:grid-cols-[1.2fr_1fr]">
            <section className="card p-5 sm:p-6">
              <h2 className="mb-5 flex items-center gap-2 text-lg font-semibold"><Wallet size={18} className="text-floresta" /> Faturamento por profissional</h2>
              <HBarList
                items={data.byProfessional.map((p) => ({
                  label: (
                    <span className="flex items-center gap-2"><Avatar name={p.name} size={26} /> {p.name}</span>
                  ),
                  value: p.revenueCents,
                  display: brl(p.revenueCents),
                  sub: `${p.count} atend. · ${pct(p.revenueCents / Math.max(1, data.totals.servicesCents))}`,
                }))}
              />
            </section>
            <section className="card p-5 sm:p-6">
              <h2 className="mb-5 flex items-center gap-2 text-lg font-semibold"><CalendarDays size={18} className="text-floresta" /> Dias mais movimentados</h2>
              <HBarList
                items={[1, 2, 3, 4, 5, 6, 0]
                  .map((wd) => ({ label: WEEKDAYS_SHORT[wd], value: data.weekdays[wd], display: `${data.weekdays[wd]} atend.` }))
                  .filter((x) => x.value > 0)}
              />
            </section>
          </div>
        </>
      )}
    </div>
  )
}
