import { useEffect, useState, type FormEvent } from 'react'
import { Check, Copy, Download, ExternalLink, Loader2, Mail, MapPin, MessageCircle, Phone } from 'lucide-react'
import { api } from '../../lib/api'
import { useAuth } from '../../lib/auth'
import type { Establishment } from '../../lib/types'
import { maskPhone } from '../../lib/format'
import { useI18n } from '../../lib/i18n'
import { Alert, Avatar, PageHeader, ReadOnlyNote } from '../../components/ui'

/**
 * Estabelecimento: dados da conta + link de agendamento e QR code numa tela só.
 * O profissional vê tudo, mas só consegue copiar/compartilhar o link e baixar o cartaz.
 */
export default function Settings() {
  const { establishment, setEstablishment, isAdmin } = useAuth()
  const est = establishment!
  const { t } = useI18n()
  const [name, setName] = useState(est.name)
  const [slug, setSlug] = useState(est.slug)
  const [phone, setPhone] = useState(est.phone ?? '')
  const [address, setAddress] = useState(est.address ?? '')
  const [msg, setMsg] = useState<{ tone: 'error' | 'success'; text: string } | null>(null)
  const [busy, setBusy] = useState(false)

  async function submit(e: FormEvent) {
    e.preventDefault()
    setBusy(true)
    setMsg(null)
    try {
      const updated = await api<Establishment>('/establishment', {
        method: 'PATCH',
        json: { name: name.trim(), slug, phone: phone.trim(), address: address.trim() },
      })
      setEstablishment(updated)
      setMsg({ tone: 'success', text: t('Dados salvos.') })
    } catch (err) {
      setMsg({ tone: 'error', text: err instanceof Error ? err.message : t('Não foi possível salvar.') })
    } finally {
      setBusy(false)
    }
  }

  const saveButton = (
    <button type="submit" form="establishment-form" disabled={busy} className="btn-primary">
      {busy ? t('Salvando…') : t('Salvar alterações')}
      <span className="btn-dot">{busy ? <Loader2 size={16} className="animate-spin" /> : <Check size={16} />}</span>
    </button>
  )
  const openDays = est.hours.filter((h) => h.isOpen).length

  return (
    <div className="flex flex-col gap-7">
      <PageHeader
        eyebrow={t('Conta')}
        title={t('Estabelecimento')}
        description={t('Divulgue o seu link de agendamento e mantenha em dia os dados que o cliente vê.')}
        actions={isAdmin ? saveButton : undefined}
      />
      {!isAdmin && <ReadOnlyNote />}

      <div className="grid gap-5 xl:grid-cols-[1.6fr_1fr]">
        <div className="stagger flex min-w-0 flex-col gap-5">
          {/* Fora do formulário: o profissional também copia e compartilha */}
          <ShareCard est={est} />

          <form id="establishment-form" onSubmit={submit} className="flex flex-col gap-5">
            {/* Profissional: dados desativados, só para ver */}
            <fieldset disabled={!isAdmin} className="contents">
              <section className="card grid gap-5 p-5 sm:grid-cols-2 sm:p-7">
                <h2 className="text-lg font-semibold sm:col-span-2">{t('Identidade')}</h2>
                <label className="field-label sm:col-span-2">
                  {t('Nome do estabelecimento')}
                  <input className="field" value={name} onChange={(e) => setName(e.target.value)} required minLength={2} maxLength={80} />
                </label>
                <label className="field-label sm:col-span-2">
                  {t('Final do link de agendamento')}
                  <div className="flex items-center overflow-hidden rounded-xl border border-borda-forte bg-white focus-within:border-floresta focus-within:ring-2 focus-within:ring-lima/40">
                    <span className="whitespace-nowrap bg-broto px-3 py-3 text-sm text-ardosia">{window.location.host}/b/</span>
                    <input
                      className="min-h-[46px] w-full min-w-0 px-3 text-base text-noite outline-none"
                      value={slug}
                      onChange={(e) => setSlug(e.target.value.toLowerCase().replace(/[^a-z0-9-]/g, '-').replace(/-+/g, '-'))}
                      required
                      maxLength={60}
                    />
                  </div>
                  <span className="text-xs font-normal text-salvia">{t('Se mudar o link, o QR code e os cartazes já impressos deixam de funcionar.')}</span>
                </label>
              </section>

              <section className="card grid gap-5 p-5 sm:grid-cols-2 sm:p-7">
                <h2 className="text-lg font-semibold sm:col-span-2">{t('Contato e endereço')}</h2>
                <label className="field-label">
                  {t('Telefone / WhatsApp')}
                  <input className="field" type="tel" value={phone} onChange={(e) => setPhone(maskPhone(e.target.value))} placeholder="(11) 90000-0000" />
                </label>
                <label className="field-label">
                  {t('E-mail da conta')}
                  <input className="field bg-broto text-ardosia" value={est.email} disabled />
                </label>
                <label className="field-label sm:col-span-2">
                  {t('Endereço')}
                  <input className="field" value={address} onChange={(e) => setAddress(e.target.value)} maxLength={160} placeholder={t('Rua, número — bairro, cidade')} />
                </label>
              </section>
            </fieldset>
            {msg && <Alert tone={msg.tone}>{msg.text}</Alert>}
            {isAdmin && <div className="sm:hidden">{saveButton}</div>}
          </form>
        </div>

        <aside className="enter-right flex min-w-0 flex-col gap-5">
          <QrCard est={est} />

          {/* Prévia de como o cliente vê */}
          <section className="card overflow-hidden">
            <p className="px-6 pt-5 text-xs font-semibold uppercase tracking-[0.14em] text-floresta">{t('Como o seu cliente vê')}</p>
            <div className="m-4 rounded-2xl bg-kliq p-5 text-noite">
              <div className="flex items-center gap-3">
                <Avatar name={name || t('Estabelecimento')} size={48} />
                <div className="flex min-w-0 flex-col">
                  <span className="truncate font-display text-lg font-semibold">{name || t('Nome do estabelecimento')}</span>
                  <span className="truncate text-sm text-ardosia">{t('{n} dias por semana', { n: openDays })}</span>
                </div>
              </div>
              <ul className="mt-4 flex flex-col gap-2 text-sm text-ardosia">
                <li className="flex items-start gap-2"><MapPin size={15} className="mt-0.5 shrink-0 text-floresta" /> {address || t('Endereço não informado')}</li>
                <li className="flex items-center gap-2"><Phone size={15} className="shrink-0 text-floresta" /> {phone || t('Telefone não informado')}</li>
                <li className="flex items-center gap-2"><Mail size={15} className="shrink-0 text-floresta" /> {t('Comprovante em PDF após agendar')}</li>
              </ul>
              <span className="mt-4 flex min-h-[44px] items-center justify-center rounded-full bg-floresta text-sm font-semibold text-white">{t('Reserve o seu horário')}</span>
            </div>
          </section>
        </aside>
      </div>
    </div>
  )
}

const publicUrl = (est: Establishment) => `${window.location.origin}/b/${est.slug}`

function ShareCard({ est }: { est: Establishment }) {
  const url = publicUrl(est)
  const [copied, setCopied] = useState(false)
  const { t } = useI18n()

  async function copy() {
    try {
      await navigator.clipboard.writeText(url)
      setCopied(true)
      setTimeout(() => setCopied(false), 2000)
    } catch {
      prompt(t('Copie o link:'), url)
    }
  }

  const whatsapp = `https://wa.me/?text=${encodeURIComponent(t('Agende seu horário em {name}: {url}', { name: est.name, url }))}`

  return (
    <section className="card flex flex-col gap-5 p-5 sm:p-7">
      <div className="flex flex-col gap-1">
        <h2 className="text-lg font-semibold">{t('Seu link de agendamento')}</h2>
        <p className="text-sm text-ardosia">{t('Envie para os seus clientes: eles escolhem serviço, profissional e horário sozinhos.')}</p>
      </div>
      <div className="flex flex-wrap items-center gap-2 rounded-2xl border border-borda bg-broto p-2 pl-4">
        <span className="min-w-0 flex-1 break-all font-medium text-floresta">{url}</span>
        <button type="button" className="btn-secondary" onClick={copy}>
          {copied ? <Check size={16} className="text-floresta" /> : <Copy size={16} />} {copied ? t('Copiado') : t('Copiar')}
        </button>
      </div>
      <div className="flex flex-wrap gap-2">
        <a href={whatsapp} target="_blank" rel="noreferrer" className="btn-secondary">
          <MessageCircle size={16} /> {t('Enviar pelo WhatsApp')}
        </a>
        <a href={url} target="_blank" rel="noreferrer" className="btn-secondary">
          <ExternalLink size={16} /> {t('Abrir página')}
        </a>
      </div>
    </section>
  )
}

function QrCard({ est }: { est: Establishment }) {
  const url = publicUrl(est)
  const [qr, setQr] = useState('')
  const [busy, setBusy] = useState(false)
  const { t } = useI18n()

  useEffect(() => {
    import('qrcode').then((QR) => QR.toDataURL(url, { margin: 1, width: 480, color: { dark: '#031C04', light: '#FFFFFF' } }).then(setQr))
  }, [url])

  async function downloadPdf() {
    setBusy(true)
    try {
      const { downloadQrPoster } = await import('../../lib/pdf')
      await downloadQrPoster(est.name, url)
    } finally {
      setBusy(false)
    }
  }

  return (
    <section className="flex flex-col items-center gap-5 rounded-[20px] bg-noite p-7 text-center text-white shadow-[0_24px_48px_-24px_rgba(25,86,9,.55)]">
      <div className="flex flex-col gap-1">
        <h2 className="text-xl font-semibold">{t('QR code')}</h2>
        <p className="text-sm text-salvia-clara">{t('O cliente aponta a câmera e cai direto na sua página de agendamento.')}</p>
      </div>
      <div className="rounded-2xl bg-white p-4">
        {qr ? <img src={qr} alt={t('QR code para {url}', { url })} className="h-48 w-48 sm:h-56 sm:w-56" /> : <div className="h-48 w-48 sm:h-56 sm:w-56" />}
      </div>
      <button type="button" onClick={downloadPdf} disabled={busy} className="inline-flex min-h-[48px] w-full items-center justify-between gap-3 rounded-full bg-lima py-1.5 pl-5 pr-1.5 text-sm font-semibold text-noite transition hover:shadow-[0_0_0_1px_rgba(178,227,42,.35),0_12px_40px_-12px_rgba(178,227,42,.45)]">
        {busy ? t('Gerando PDF…') : t('Baixar cartaz em PDF')}
        <span className="inline-flex h-[34px] w-[34px] items-center justify-center rounded-full bg-noite text-lima">
          {busy ? <Loader2 size={16} className="animate-spin" /> : <Download size={16} />}
        </span>
      </button>
    </section>
  )
}
