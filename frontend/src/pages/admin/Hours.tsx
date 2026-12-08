import { useState, type FormEvent } from 'react'
import { Check, Loader2 } from 'lucide-react'
import { api } from '../../lib/api'
import { useAuth } from '../../lib/auth'
import type { Establishment, Hour } from '../../lib/types'
import { WEEKDAYS } from '../../lib/format'
import { Alert, PageHeader } from '../../components/ui'

const WEEK_ORDER = [1, 2, 3, 4, 5, 6, 0]

export default function Hours() {
  const { establishment, setEstablishment } = useAuth()
  const [hours, setHours] = useState<Hour[]>(() => establishment!.hours)
  const [msg, setMsg] = useState<{ tone: 'error' | 'success'; text: string } | null>(null)
  const [busy, setBusy] = useState(false)

  const set = (wd: number, patch: Partial<Hour>) => setHours((hs) => hs.map((h) => (h.weekday === wd ? { ...h, ...patch } : h)))

  async function submit(e: FormEvent) {
    e.preventDefault()
    setBusy(true)
    setMsg(null)
    try {
      const est = await api<Establishment>('/establishment/hours', { method: 'PUT', json: { hours } })
      setEstablishment(est)
      setMsg({ tone: 'success', text: 'Horário de funcionamento salvo.' })
    } catch (err) {
      setMsg({ tone: 'error', text: err instanceof Error ? err.message : 'Não foi possível salvar.' })
    } finally {
      setBusy(false)
    }
  }

  return (
    <form onSubmit={submit} className="flex max-w-3xl flex-col gap-8">
      <PageHeader
        eyebrow="Funcionamento"
        title="Dias e horários"
        description="Os clientes só conseguem agendar dentro deste horário e da escala de cada profissional."
      />
      <div className="card stagger flex flex-col divide-y divide-borda">
        {WEEK_ORDER.map((wd) => {
          const h = hours.find((x) => x.weekday === wd)!
          return (
            <div key={wd} className="flex flex-wrap items-center justify-between gap-4 px-6 py-4">
              <label className="flex w-40 items-center gap-3 font-semibold">
                <input type="checkbox" className="h-5 w-5 accent-floresta" checked={h.isOpen} onChange={(e) => set(wd, { isOpen: e.target.checked })} />
                {WEEKDAYS[wd]}
              </label>
              {h.isOpen ? (
                <div className="flex items-center gap-2 text-sm text-ardosia">
                  <input aria-label={`Abre ${WEEKDAYS[wd]}`} type="time" step={1800} className="field w-[130px]" value={h.open} onChange={(e) => set(wd, { open: e.target.value })} />
                  até
                  <input aria-label={`Fecha ${WEEKDAYS[wd]}`} type="time" step={1800} className="field w-[130px]" value={h.close} onChange={(e) => set(wd, { close: e.target.value })} />
                </div>
              ) : (
                <span className="rounded-full bg-ardosia/[.07] px-3 py-1 text-sm text-ardosia">Fechado</span>
              )}
            </div>
          )
        })}
      </div>
      {msg && <Alert tone={msg.tone}>{msg.text}</Alert>}
      <button type="submit" disabled={busy} className="btn-primary self-start">
        {busy ? 'Salvando…' : 'Salvar horários'}
        <span className="btn-dot">{busy ? <Loader2 size={16} className="animate-spin" /> : <Check size={16} />}</span>
      </button>
    </form>
  )
}
