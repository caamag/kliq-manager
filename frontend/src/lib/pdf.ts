/** Geração de PDFs no navegador (jsPDF é carregado só quando o usuário pede). */
import type { jsPDF } from 'jspdf'
import type { Appointment } from './types'
import { brl, duration, longDateYear } from './format'
import { t } from './i18n'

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

/** Link do comprovante para o cliente cancelar (o código do agendamento é pedido na página) */
export function cancelUrl(origin: string, a: Pick<Appointment, 'id' | 'establishment'>) {
  return `${origin}/b/${a.establishment.slug}/cancelar/${a.id}`
}

/** Primeira linha que cabe na largura; se cortar, termina com reticências */
function fit(doc: jsPDF, text: string, width: number) {
  const lines: string[] = doc.splitTextToSize(text, width)
  return lines.length > 1 ? `${lines[0]}…` : text
}

export async function downloadReceipt(a: Appointment, origin: string) {
  const [{ jsPDF }, QR] = await Promise.all([import('jspdf'), import('qrcode')])
  const doc = new jsPDF({ unit: 'mm', format: 'a5' })
  const w = doc.internal.pageSize.getWidth()
  header(doc, w)

  let y = 48
  doc.setTextColor(FLORESTA)
  doc.setFont('helvetica', 'bold')
  doc.setFontSize(9)
  doc.text(t('COMPROVANTE DE AGENDAMENTO'), 14, y)
  y += 8
  doc.setTextColor(NOITE)
  doc.setFontSize(17)
  doc.text(fit(doc, a.establishment.name, w - 28), 14, y)
  y += 6
  doc.setFont('helvetica', 'normal')
  doc.setFontSize(9)
  doc.setTextColor(ARDOSIA)
  const sub = [a.establishment.address, a.establishment.phone].filter(Boolean).join(' · ')
  if (sub) doc.text(fit(doc, sub, w - 28), 14, y)

  // Dados do agendamento em duas colunas
  y = 68
  doc.setFillColor(BROTO)
  doc.roundedRect(10, y, w - 20, 44, 4, 4, 'F')
  const colW = (w - 32) / 2
  const cols: [string, string][][] = [
    [
      [t('Cliente'), a.customerName],
      [t('Serviço'), `${a.service.name} (${duration(a.service.durationMin)})`],
      [t('Profissional'), a.professional.name],
    ],
    [
      [t('Data'), longDateYear(a.date)],
      [t('Horário'), `${a.start} – ${a.end}`],
      [t('Valor'), `${brl(a.priceCents)} · ${t('no local')}`],
    ],
  ]
  cols.forEach((rows, c) => {
    const x = 16 + c * (colW + 4)
    rows.forEach(([label, value], r) => {
      const ry = y + 9 + r * 12
      doc.setFont('helvetica', 'bold')
      doc.setFontSize(7.5)
      doc.setTextColor(ARDOSIA)
      doc.text(label.toUpperCase(), x, ry)
      doc.setFont('helvetica', 'normal')
      doc.setFontSize(10)
      doc.setTextColor(NOITE)
      doc.text(fit(doc, value, colW), x, ry + 4.5)
    })
  })

  // Código do agendamento (é a "senha" do link de cancelamento)
  y = 118
  doc.setFillColor(LIMA)
  doc.roundedRect(10, y, w - 20, 15, 7.5, 7.5, 'F')
  doc.setTextColor(NOITE)
  doc.setFont('helvetica', 'bold')
  doc.setFontSize(12)
  doc.text(`${t('Código do agendamento')}: ${a.code}`, w / 2, y + 9.5, { align: 'center' })

  // Como cancelar: link clicável + QR code com o mesmo link
  const url = cancelUrl(origin, a)
  y = 139
  const boxH = 38
  doc.setDrawColor('#D9E2D5')
  doc.setLineWidth(0.3)
  doc.roundedRect(10, y, w - 20, boxH, 4, 4, 'S')
  const qrSize = 28
  const qr = await QR.toDataURL(url, { margin: 0, width: 300, color: { dark: NOITE, light: '#FFFFFF' } })
  doc.addImage(qr, 'PNG', w - 15 - qrSize, y + 5, qrSize, qrSize)

  const textW = w - 20 - qrSize - 16
  doc.setFont('helvetica', 'bold')
  doc.setFontSize(10)
  doc.setTextColor(NOITE)
  doc.text(t('Precisa cancelar?'), 15, y + 8)
  doc.setFont('helvetica', 'normal')
  doc.setFontSize(8)
  doc.setTextColor(ARDOSIA)
  const howTo: string[] = doc.splitTextToSize(t('Abra o link (ou leia o QR code) e informe o código acima. Dá para cancelar até o horário marcado.'), textW)
  doc.text(howTo, 15, y + 13.5)
  const linkY = y + 14.5 + howTo.length * 3.4
  doc.setFontSize(7.5)
  doc.setTextColor(FLORESTA)
  const linkLines: string[] = doc.splitTextToSize(url, textW)
  doc.text(linkLines, 15, linkY)
  doc.link(15, linkY - 3, textW, linkLines.length * 3.3 + 1, { url })

  doc.setFont('helvetica', 'normal')
  doc.setFontSize(7.5)
  doc.setTextColor(ARDOSIA)
  doc.text(t('Guarde este comprovante e não o compartilhe: com ele é possível cancelar o seu horário.'), w / 2, 186, { align: 'center' })
  doc.text(t('Agendamento feito pelo kliq manager.'), w / 2, 191, { align: 'center' })

  doc.save(`${t('agendamento')}-${a.code}.pdf`)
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
  doc.text(t('AGENDAMENTO ONLINE'), w / 2, 60, { align: 'center' })
  doc.setTextColor(NOITE)
  doc.setFontSize(30)
  doc.text(name, w / 2, 75, { align: 'center', maxWidth: w - 30 })
  doc.setFont('helvetica', 'normal')
  doc.setFontSize(14)
  doc.setTextColor(ARDOSIA)
  doc.text(t('Aponte a câmera do celular e reserve o seu horário.'), w / 2, 88, { align: 'center' })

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
  doc.text(t('Agendamentos por kliq manager'), w / 2, h - 14, { align: 'center' })

  doc.save(`${t('qrcode-agendamento')}.pdf`)
}
