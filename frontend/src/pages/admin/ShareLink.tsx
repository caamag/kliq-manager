import { useEffect, useState } from 'react'
import { Check, Copy, Download, ExternalLink, Loader2 } from 'lucide-react'
import { useAuth } from '../../lib/auth'
import { PageHeader } from '../../components/ui'

export default function ShareLink() {
  const { establishment, isAdmin } = useAuth()
  const url = `${window.location.origin}/b/${establishment!.slug}`
  const [qr, setQr] = useState('')
  const [copied, setCopied] = useState(false)
  const [busy, setBusy] = useState(false)

  useEffect(() => {
    import('qrcode').then((QR) => QR.toDataURL(url, { margin: 1, width: 480, color: { dark: '#031C04', light: '#FFFFFF' } }).then(setQr))
  }, [url])

  async function copy() {
    try {
      await navigator.clipboard.writeText(url)
      setCopied(true)
      setTimeout(() => setCopied(false), 2000)
    } catch {
      prompt('Copie o link:', url)
    }
  }

  async function downloadPdf() {
    setBusy(true)
    try {
      const { downloadQrPoster } = await import('../../lib/pdf')
      await downloadQrPoster(establishment!.name, url)
    } finally {
      setBusy(false)
    }
  }

  const whatsapp = `https://wa.me/?text=${encodeURIComponent(`Agende seu horário em ${establishment!.name}: ${url}`)}`

  return (
    <div className="flex flex-col gap-8">
      <PageHeader eyebrow="Divulgação" title="Link e QR code" description="Envie o link para os seus clientes ou imprima o QR code para deixar no balcão." />
      <div className="stagger flex flex-wrap items-start gap-6">
        <section className="card flex flex-[2_1_420px] flex-col gap-5 p-7">
          <h2 className="text-xl font-semibold">Seu link de agendamento</h2>
          <div className="flex flex-wrap items-center gap-2 rounded-2xl border border-borda bg-broto p-2 pl-4">
            <span className="min-w-0 flex-1 break-all font-medium text-floresta">{url}</span>
            <button type="button" className="btn-secondary" onClick={copy}>
              {copied ? <Check size={16} className="text-floresta" /> : <Copy size={16} />} {copied ? 'Copiado' : 'Copiar'}
            </button>
          </div>
          <div className="flex flex-wrap gap-2">
            <a href={whatsapp} target="_blank" rel="noreferrer" className="btn-secondary">Enviar pelo WhatsApp</a>
            <a href={url} target="_blank" rel="noreferrer" className="btn-secondary">
              <ExternalLink size={16} /> Abrir página
            </a>
          </div>
          {isAdmin && <p className="text-sm text-ardosia">Para mudar o final do link, acesse <strong>Estabelecimento</strong>.</p>}
        </section>

        <section className="flex flex-[1_1_300px] flex-col items-center gap-5 rounded-[20px] bg-noite p-7 text-center text-white shadow-[0_24px_48px_-24px_rgba(25,86,9,.55)]">
          <h2 className="text-xl font-semibold">QR code</h2>
          <div className="rounded-2xl bg-white p-4">
            {qr ? <img src={qr} alt={`QR code para ${url}`} className="h-56 w-56" /> : <div className="h-56 w-56" />}
          </div>
          <p className="text-sm text-salvia-clara">O cliente aponta a câmera e cai direto na sua página de agendamento.</p>
          <button type="button" onClick={downloadPdf} disabled={busy} className="inline-flex min-h-[48px] w-full items-center justify-between gap-3 rounded-full bg-lima py-1.5 pl-5 pr-1.5 text-sm font-semibold text-noite transition hover:shadow-[0_0_0_1px_rgba(178,227,42,.35),0_12px_40px_-12px_rgba(178,227,42,.45)]">
            {busy ? 'Gerando PDF…' : 'Baixar cartaz em PDF'}
            <span className="inline-flex h-[34px] w-[34px] items-center justify-center rounded-full bg-noite text-lima">
              {busy ? <Loader2 size={16} className="animate-spin" /> : <Download size={16} />}
            </span>
          </button>
        </section>
      </div>
    </div>
  )
}
