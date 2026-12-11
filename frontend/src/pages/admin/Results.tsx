import { useEffect, useState } from 'react'
import { ArrowDownRight, ArrowUpRight, BarChart3, CalendarDays, Package, Percent, Receipt, Scissors, Table2, Users, Wallet } from 'lucide-react'
import { api } from '../../lib/api'
import type { Report } from '../../lib/types'
import { brl, monthLong, monthShort, num, weekdayShort } from '../../lib/format'
import { t, useI18n } from '../../lib/i18n'
import { Alert, Avatar, PageHeader, Spinner } from '../../components/ui'
import { HBarList, Heatmap, SERIES, SeriesToggle, StackedBars } from '../../components/charts'

const PERIODS = [1, 3, 6] as const
const pct = (v: number) => `${num(v * 100)}%`
/** Valores grandes encurtados para rótulos de gráfico: R$ 13,4 mil / R$ 13.4k */
const brlShort = (cents: number) => {
  const v = cents / 100
  return v >= 1000 ? t('R$ {n} mil', { n: num(v / 1000) }) : brl(cents)
}

export default function Results() {
  useI18n()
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
        eyebrow={t('Resultados')}
        title={t('Como o seu negócio está indo')}
        description={t('Serviços realizados e produtos vendidos, com no máximo seis meses de histórico.')}
        actions={
          <div role="group" aria-label={t('Período')} className="inline-flex rounded-full border border-borda-forte bg-white p-1">
            {PERIODS.map((m) => (
              <button
                key={m}
                type="button"
                aria-pressed={months === m}
                onClick={() => setMonths(m)}
                className={`min-h-[38px] rounded-full px-4 text-sm font-semibold transition ${months === m ? 'bg-floresta text-white' : 'text-ardosia hover:text-noite'}`}
              >
                {m === 1 ? t('Este mês') : t('{n} meses', { n: m })}
              </button>
            ))}
          </div>
        }
      />
      {error && <Alert>{error}</Alert>}

      {!data ? (
        <Spinner label={t('Calculando resultados…')} />
      ) : (
        <>
          {/* Indicadores */}
          <div className="stagger grid grid-cols-2 gap-3 sm:gap-4 lg:grid-cols-3 2xl:grid-cols-6">
            <div className="tile col-span-2 bg-noite text-white lg:col-span-1">
              <span className="tile-icon bg-musgo text-lima"><Wallet size={18} /></span>
              <span className="text-sm font-medium text-salvia-clara">{t('Faturamento total')}</span>
              <span className="tile-value text-lima">{brl(data.totals.revenueCents)}</span>
              {growth !== null && (
                <span className="flex items-center gap-1 text-xs text-salvia-clara">
                  {growth >= 0 ? <ArrowUpRight size={14} className="text-lima" /> : <ArrowDownRight size={14} className="text-[#F4A38C]" />}
                  <strong className="text-white">{growth >= 0 ? '+' : ''}{pct(growth)}</strong> {t('em {month} vs. {prev}', { month: monthLong(last.month), prev: monthLong(prev.month) })}
                </span>
              )}
            </div>
            <div className="tile bg-[#E6F2D3]">
              <span className="tile-icon bg-floresta text-lima"><Scissors size={18} /></span>
              <span className="text-sm font-medium text-ardosia">{t('Serviços')}</span>
              <span className="font-display text-2xl font-bold">{brl(data.totals.servicesCents)}</span>
              <span className="text-xs text-ardosia">{t('{n} atendimentos', { n: data.totals.servicesCount })}</span>
            </div>
            <div className="tile bg-[#F3F9DC]">
              <span className="tile-icon bg-lima text-noite"><Package size={18} /></span>
              <span className="text-sm font-medium text-ardosia">{t('Produtos')}</span>
              <span className="font-display text-2xl font-bold">{brl(data.totals.productsCents)}</span>
              <span className="text-xs text-ardosia">{t('{n} unidades vendidas', { n: data.totals.productsUnits })}</span>
            </div>
            <div className="tile bg-[#E4EBEA]">
              <span className="tile-icon bg-ardosia text-white"><Receipt size={18} /></span>
              <span className="text-sm font-medium text-ardosia">{t('Ticket médio')}</span>
              <span className="font-display text-2xl font-bold">{brl(data.totals.avgTicketCents)}</span>
              <span className="text-xs text-ardosia">{t('por atendimento')}</span>
            </div>
            <div className="tile bg-broto">
              <span className="tile-icon bg-folha-simbolo text-white"><Users size={18} /></span>
              <span className="text-sm font-medium text-ardosia">{t('Clientes atendidos')}</span>
              <span className="font-display text-2xl font-bold">{data.totals.uniqueCustomers}</span>
              <span className="text-xs text-ardosia">{t('pessoas diferentes')}</span>
            </div>
            <div className="tile col-span-2 border border-borda bg-white lg:col-span-1">
              <span className="tile-icon bg-nevoa text-ardosia"><Percent size={18} /></span>
              <span className="text-sm font-medium text-ardosia">{t('Cancelamentos')}</span>
              <span className="font-display text-2xl font-bold">{pct(data.totals.cancelRate)}</span>
              <span className="text-xs text-ardosia">{t('dos agendamentos')}</span>
            </div>
          </div>

          {/* Faturamento por mês */}
          <section className="card p-5 sm:p-6">
            <header className="mb-5 flex flex-wrap items-start justify-between gap-3">
              <div className="flex flex-col gap-1">
                <h2 className="flex items-center gap-2 text-lg font-semibold"><BarChart3 size={18} className="text-floresta" /> {t('Faturamento por mês')}</h2>
                <p className="text-xs text-ardosia">{t('Toque em uma série para mostrar ou esconder.')}</p>
                <div className="mt-1.5">
                  <SeriesToggle
                    items={[{ key: 'services', label: t('Serviços'), color: SERIES.services }, { key: 'products', label: t('Produtos'), color: SERIES.products }]}
                    value={series}
                    onChange={setSeries}
                  />
                </div>
              </div>
              <button type="button" onClick={() => setShowTable((v) => !v)} aria-pressed={showTable} className="btn-secondary min-h-[38px] px-4">
                <Table2 size={15} /> {showTable ? t('Ver gráfico') : t('Ver tabela')}
              </button>
            </header>
            {showTable ? (
              <div className="overflow-x-auto">
                <table className="w-full min-w-[560px] text-sm">
                  <thead className="text-left text-xs text-ardosia">
                    <tr className="border-b border-borda">
                      <th className="py-2 font-medium">{t('Mês')}</th>
                      {showS && <th className="py-2 text-right font-medium">{t('Atendimentos')}</th>}
                      {showS && <th className="py-2 text-right font-medium">{t('Serviços')}</th>}
                      {showP && <th className="py-2 text-right font-medium">{t('Unid. vendidas')}</th>}
                      {showP && <th className="py-2 text-right font-medium">{t('Produtos')}</th>}
                      <th className="py-2 text-right font-medium">{t('Total')}</th>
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
                  label: monthShort(m.month) + (i === data.months.length - 1 ? '*' : ''),
                  total: brlShort(visibleTotal(m)),
                  parts: [
                    ...(showS ? [{ name: t('Serviços'), value: m.servicesCents, color: SERIES.services, display: `${brl(m.servicesCents)} · ${t('{n} atend.', { n: m.servicesCount })}` }] : []),
                    ...(showP ? [{ name: t('Produtos'), value: m.productsCents, color: SERIES.products, display: `${brl(m.productsCents)} · ${t('{n} un.', { n: m.productsUnits })}` }] : []),
                  ],
                  extra: m.cancelled ? t('{n} cancelamento(s)', { n: m.cancelled }) : undefined,
                }))}
              />
            )}
            <p className="mt-3 text-xs text-salvia">{t('* mês atual, até hoje.')}</p>
          </section>

          <div className="grid gap-5 lg:grid-cols-2">
            <section className="card p-5 sm:p-6">
              <h2 className="mb-5 flex items-center gap-2 text-lg font-semibold"><Scissors size={18} className="text-floresta" /> {t('Serviços que mais faturam')}</h2>
              <HBarList
                items={data.byService.map((s) => ({ label: s.name, value: s.revenueCents, display: brl(s.revenueCents), sub: `${s.count}×` }))}
              />
            </section>
            <section className="card p-5 sm:p-6">
              <h2 className="mb-5 flex items-center gap-2 text-lg font-semibold"><Package size={18} className="text-floresta" /> {t('Produtos mais vendidos')}</h2>
              <HBarList
                color={SERIES.services}
                items={data.byProduct.map((p) => ({ label: p.name, value: p.revenueCents, display: brl(p.revenueCents), sub: t('{n} un.', { n: p.units }) }))}
                empty={t('Nenhuma venda de produto no período.')}
              />
            </section>
          </div>

          {/* Serviços × profissionais */}
          <section className="card p-5 sm:p-6">
            <header className="mb-4 flex flex-col gap-1">
              <h2 className="flex items-center gap-2 text-lg font-semibold"><Users size={18} className="text-floresta" /> {t('Serviços × profissionais')}</h2>
              <p className="text-sm text-ardosia">{t('Quantos atendimentos cada profissional fez de cada serviço, e quanto isso faturou.')}</p>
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
              <p className="py-6 text-center text-sm text-ardosia">{t('Nenhum atendimento no período.')}</p>
            )}
          </section>

          <div className="grid gap-5 lg:grid-cols-[1.2fr_1fr]">
            <section className="card p-5 sm:p-6">
              <h2 className="mb-5 flex items-center gap-2 text-lg font-semibold"><Wallet size={18} className="text-floresta" /> {t('Faturamento por profissional')}</h2>
              <HBarList
                items={data.byProfessional.map((p) => ({
                  label: (
                    <span className="flex items-center gap-2"><Avatar name={p.name} size={26} /> {p.name}</span>
                  ),
                  value: p.revenueCents,
                  display: brl(p.revenueCents),
                  sub: `${t('{n} atend.', { n: p.count })} · ${pct(p.revenueCents / Math.max(1, data.totals.servicesCents))}`,
                }))}
              />
            </section>
            <section className="card p-5 sm:p-6">
              <h2 className="mb-5 flex items-center gap-2 text-lg font-semibold"><CalendarDays size={18} className="text-floresta" /> {t('Dias mais movimentados')}</h2>
              <HBarList
                items={[1, 2, 3, 4, 5, 6, 0]
                  .map((wd) => ({ label: weekdayShort(wd), value: data.weekdays[wd], display: t('{n} atend.', { n: data.weekdays[wd] }) }))
                  .filter((x) => x.value > 0)}
              />
            </section>
          </div>
        </>
      )}
    </div>
  )
}
