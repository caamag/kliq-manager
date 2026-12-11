import { useState, type FormEvent } from 'react'
import { Check, Clock, Copy, Loader2 } from 'lucide-react'
import { api } from '../../lib/api'
import { useAuth } from '../../lib/auth'
import type { Establishment, Hour } from '../../lib/types'
import { todayLocal, weekdayName, weekdayOf } from '../../lib/format'
import { useI18n } from '../../lib/i18n'
import { Alert, PageHeader, ReadOnlyNote } from '../../components/ui'

const WEEK_ORDER = [1, 2, 3, 4, 5, 6, 0]
// Janela da régua visual de cada dia
const RULER_START = 6 * 60
const RULER_END = 23 * 60
const toMin = (t: string) => Number(t.slice(0, 2)) * 60 + Number(t.slice(3, 5))

export default function Hours() {
  const { establishment, setEstablishment, isAdmin } = useAuth()
  const [hours, setHours] = useState<Hour[]>(() => establishment!.hours)
  const [msg, setMsg] = useState<{ tone: 'error' | 'success'; text: string } | null>(null)
  const [busy, setBusy] = useState(false)
  const { t } = useI18n()
  const today = weekdayOf(todayLocal())

  const set = (wd: number, patch: Partial<Hour>) => setHours((hs) => hs.map((h) => (h.weekday === wd ? { ...h, ...patch } : h)))
  const open = hours.filter((h) => h.isOpen)
  const weeklyMin = open.reduce((s, h) => s + Math.max(0, toMin(h.close) - toMin(h.open)), 0)

  /** Copia o horário de segunda para os outros dias abertos de terça a sexta */
  function copyMonday() {
    const mon = hours.find((h) => h.weekday === 1)!
    setHours((hs) => hs.map((h) => (h.weekday >= 2 && h.weekday <= 5 ? { ...h, isOpen: mon.isOpen, open: mon.open, close: mon.close } : h)))
  }

  async function submit(e: FormEvent) {
    e.preventDefault()
    setBusy(true)
    setMsg(null)
    try {
      const est = await api<Establishment>('/establishment/hours', { method: 'PUT', json: { hours } })
      setEstablishment(est)
      setMsg({ tone: 'success', text: t('Horário de funcionamento salvo.') })
    } catch (err) {
      setMsg({ tone: 'error', text: err instanceof Error ? err.message : t('Não foi possível salvar.') })
    } finally {
      setBusy(false)
    }
  }

  const saveButton = (
    <button type="submit" disabled={busy} className="btn-primary">
      {busy ? t('Salvando…') : t('Salvar horários')}
      <span className="btn-dot">{busy ? <Loader2 size={16} className="animate-spin" /> : <Check size={16} />}</span>
    </button>
  )

  return (
    <form onSubmit={submit} className="flex flex-col gap-7">
      {/* Profissional: tudo desativado, só para ver */}
      <fieldset disabled={!isAdmin} className="contents">
      <PageHeader
        eyebrow={t('Funcionamento')}
        title={t('Dias e horários')}
        description={t('Os clientes só conseguem agendar dentro deste horário e da escala de cada profissional.')}
        actions={isAdmin ? saveButton : undefined}
      />
      {!isAdmin && <ReadOnlyNote />}

      <div className="stagger grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
        {/* Resumo da semana */}
        <section className="flex flex-col justify-between gap-5 rounded-[20px] bg-noite p-6 text-white shadow-[0_16px_36px_-20px_rgba(25,86,9,.55)]">
          <div className="flex flex-col gap-1">
            <span className="tile-icon bg-musgo text-lima"><Clock size={18} /></span>
            <span className="mt-3 text-sm text-salvia-clara">{t('Aberto por semana')}</span>
            <span className="font-display text-4xl font-bold text-lima">
              {Math.floor(weeklyMin / 60)}h{weeklyMin % 60 ? String(weeklyMin % 60).padStart(2, '0') : ''}
            </span>
            <span className="text-sm text-salvia-clara">{t('em {n} dia(s)', { n: open.length })}</span>
          </div>
          {isAdmin && <button type="button" onClick={copyMonday} className="inline-flex min-h-[44px] items-center justify-center gap-2 rounded-full border border-borda-escura px-4 text-sm font-semibold transition hover:border-lima hover:text-lima">
            <Copy size={15} /> {t('Copiar segunda para ter–sex')}
          </button>}
        </section>

        {WEEK_ORDER.map((wd) => {
          const h = hours.find((x) => x.weekday === wd)!
          const start = ((toMin(h.open) - RULER_START) / (RULER_END - RULER_START)) * 100
          const width = ((toMin(h.close) - toMin(h.open)) / (RULER_END - RULER_START)) * 100
          return (
            <section key={wd} className={`flex flex-col gap-4 rounded-[20px] border p-5 transition ${h.isOpen ? 'border-borda bg-white shadow-card' : 'border-dashed border-borda-forte bg-white/50'}`}>
              <header className="flex items-center justify-between gap-3">
                <div className="flex flex-col">
                  <h2 className="text-lg font-semibold">{weekdayName(wd)}</h2>
                  {wd === today && <span className="text-xs font-semibold text-floresta">{t('Hoje')}</span>}
                </div>
                {/* Interruptor aberto/fechado */}
                <label className="relative inline-flex cursor-pointer items-center gap-2 text-sm font-medium">
                  <span className={h.isOpen ? 'text-floresta' : 'text-ardosia'}>{h.isOpen ? t('Aberto') : t('Fechado')}</span>
                  <input type="checkbox" className="peer sr-only" checked={h.isOpen} onChange={(e) => set(wd, { isOpen: e.target.checked })} />
                  <span className="h-7 w-12 rounded-full bg-borda-forte transition peer-checked:bg-floresta peer-focus-visible:ring-2 peer-focus-visible:ring-lima" />
                  <span className="pointer-events-none absolute right-[26px] top-1/2 h-5 w-5 -translate-y-1/2 rounded-full bg-white shadow transition peer-checked:translate-x-6" />
                </label>
              </header>

              {h.isOpen ? (
                <>
                  <div className="grid grid-cols-2 gap-2">
                    <label className="field-label text-xs">
                      {t('Abre')}
                      <input type="time" step={1800} className="field min-h-[44px] px-3" value={h.open} onChange={(e) => set(wd, { open: e.target.value })} />
                    </label>
                    <label className="field-label text-xs">
                      {t('Fecha')}
                      <input type="time" step={1800} className="field min-h-[44px] px-3" value={h.close} onChange={(e) => set(wd, { close: e.target.value })} />
                    </label>
                  </div>
                  {/* Régua do dia: 6h às 23h */}
                  <div className="flex flex-col gap-1.5" aria-hidden="true">
                    <div className="relative h-2.5 rounded-full bg-broto">
                      <span className="absolute inset-y-0 rounded-full bg-floresta" style={{ left: `${Math.max(0, start)}%`, width: `${Math.max(0, Math.min(100 - start, width))}%` }} />
                    </div>
                    <div className="flex justify-between text-[10px] text-salvia"><span>6h</span><span>12h</span><span>18h</span><span>23h</span></div>
                  </div>
                </>
              ) : (
                <p className="flex flex-1 items-center text-sm text-ardosia">{t('Sem agendamentos neste dia.')}</p>
              )}
            </section>
          )
        })}
      </div>

      {msg && <Alert tone={msg.tone}>{msg.text}</Alert>}
      {isAdmin && <div className="sm:hidden">{saveButton}</div>}
      </fieldset>
    </form>
  )
}
