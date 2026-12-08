/** Geração de PDFs no navegador (jsPDF é carregado só quando o usuário pede). */
import type { jsPDF } from 'jspdf'
import type { Appointment } from './types'
import { brl, duration, longDateYear } from './format'

const NOITE = '#031C04'
const FLORESTA = '#195609'
const LIMA = '#B2E32A'
const ARDOSIA = '#435559'
const BROTO = '#F1F6EC'

/** Desenha o símbolo da Kliq (versão para fundo escuro) em (x, y) com o tamanho `size` em mm */
function drawSymbol(doc: jsPDF, x: number, y: number, size: number, dark = true) {
  const k = size / 100
  const pieces: [string, number, number, number, number][] = [
    ['#B2E32A', 18, 18, 50, 18],
    ['#87C53A', 82, 18, 82, 50],
    [dark ? '#4E9A3A' : '#195609', 82, 82, 50, 82],
    [dark ? '#8FA5A5' : '#435559', 18, 82, 18, 50],
  ]
  doc.setLineCap('round')
  for (const [c, x1, y1, x2, y2] of pieces) {
    doc.setDrawColor(c)
    doc.setFillColor(c)
    doc.setLineWidth(15 * k)
    doc.line(x + x1 * k, y + y1 * k, x + x2 * k, y + y2 * k)
    doc.circle(x + x1 * k, y + y1 * k, 12 * k, 'F')
    doc.circle(x + x2 * k, y + y2 * k, 12 * k, 'F')
  }
  doc.setFillColor(dark ? '#FFFFFF' : NOITE)
  doc.circle(x + 50 * k, y + 50 * k, 12 * k, 'F')
}

function header(doc: jsPDF, w: number) {
  doc.setFillColor(NOITE)
  doc.rect(0, 0, w, 34, 'F')
  drawSymbol(doc, 18, 9, 16)
  doc.setTextColor('#FFFFFF')
  doc.setFont('helvetica', 'bold')
  doc.setFontSize(20)
  doc.text('kliq', 39, 21)
  doc.setFont('helvetica', 'normal')
  doc.setTextColor('#8FA5A5')
  doc.text('manager', 55, 21)
}

export async function downloadReceipt(a: Appointment) {
  const { jsPDF } = await import('jspdf')
  const doc = new jsPDF({ unit: 'mm', format: 'a5' })
  const w = doc.internal.pageSize.getWidth()
  header(doc, w)

  let y = 50
  doc.setTextColor(FLORESTA)
  doc.setFont('helvetica', 'bold')
  doc.setFontSize(9)
  doc.text('COMPROVANTE DE AGENDAMENTO', 14, y)
  y += 9
  doc.setTextColor(NOITE)
  doc.setFontSize(18)
  doc.text(a.establishment.name, 14, y)
  y += 6
  doc.setFont('helvetica', 'normal')
  doc.setFontSize(10)
  doc.setTextColor(ARDOSIA)
  const sub = [a.establishment.address, a.establishment.phone].filter(Boolean).join(' · ')
  if (sub) { doc.text(sub, 14, y); y += 4 }

  y += 6
  doc.setFillColor(BROTO)
  doc.roundedRect(10, y, w - 20, 82, 4, 4, 'F')
  const rows: [string, string][] = [
    ['Cliente', a.customerName],
    ['Serviço', `${a.service.name} (${duration(a.service.durationMin)})`],
    ['Profissional', a.professional.name],
    ['Data', longDateYear(a.date)],
    ['Horário', `${a.start} – ${a.end}`],
    ['Valor', `${brl(a.priceCents)} · pagamento no local`],
  ]
  let ry = y + 11
  for (const [label, value] of rows) {
    doc.setFont('helvetica', 'bold')
    doc.setFontSize(8)
    doc.setTextColor(ARDOSIA)
    doc.text(label.toUpperCase(), 16, ry)
    doc.setFont('helvetica', 'normal')
    doc.setFontSize(11)
    doc.setTextColor(NOITE)
    doc.text(value, 16, ry + 5)
    ry += 12.5
  }

  y += 92
  doc.setFillColor(LIMA)
  doc.roundedRect(10, y, w - 20, 16, 8, 8, 'F')
  doc.setTextColor(NOITE)
  doc.setFont('helvetica', 'bold')
  doc.setFontSize(12)
  doc.text(`Código: ${a.code}`, w / 2, y + 10, { align: 'center' })

  doc.setFont('helvetica', 'normal')
  doc.setFontSize(8)
  doc.setTextColor(ARDOSIA)
  doc.text('Precisa remarcar ou cancelar? Fale direto com o estabelecimento.', w / 2, y + 26, { align: 'center' })
  doc.text('Agendamento feito pelo kliq manager.', w / 2, y + 31, { align: 'center' })

  doc.save(`agendamento-${a.code}.pdf`)
}

/** Cartaz A4 com QR code para o cliente escanear e agendar */
export async function downloadQrPoster(name: string, url: string) {
  const [{ jsPDF }, QR] = await Promise.all([import('jspdf'), import('qrcode')])
  const qr = await QR.toDataURL(url, { margin: 1, width: 800, color: { dark: NOITE, light: '#FFFFFF' } })
  const doc = new jsPDF({ unit: 'mm', format: 'a4' })
  const w = doc.internal.pageSize.getWidth()
  const h = doc.internal.pageSize.getHeight()

  doc.setFillColor('#F6F8F4')
  doc.rect(0, 0, w, h, 'F')
  header(doc, w)

  doc.setTextColor(FLORESTA)
  doc.setFont('helvetica', 'bold')
  doc.setFontSize(11)
  doc.text('AGENDAMENTO ONLINE', w / 2, 60, { align: 'center' })
  doc.setTextColor(NOITE)
  doc.setFontSize(30)
  doc.text(name, w / 2, 75, { align: 'center', maxWidth: w - 30 })
  doc.setFont('helvetica', 'normal')
  doc.setFontSize(14)
  doc.setTextColor(ARDOSIA)
  doc.text('Aponte a câmera do celular e reserve o seu horário.', w / 2, 88, { align: 'center' })

  const size = 110
  const qx = (w - size) / 2
  doc.setFillColor('#FFFFFF')
  doc.setDrawColor('#E3EAE0')
  doc.setLineWidth(0.4)
  doc.roundedRect(qx - 10, 100, size + 20, size + 20, 8, 8, 'FD')
  doc.addImage(qr, 'PNG', qx, 110, size, size)

  doc.setFont('helvetica', 'bold')
  doc.setFontSize(12)
  doc.setTextColor(FLORESTA)
  doc.text(url, w / 2, 245, { align: 'center' })

  doc.setFont('helvetica', 'normal')
  doc.setFontSize(9)
  doc.setTextColor(ARDOSIA)
  doc.text('Agendamentos por kliq manager', w / 2, h - 14, { align: 'center' })

  doc.save(`qrcode-agendamento.pdf`)
}
