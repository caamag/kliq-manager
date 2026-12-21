import { Inject, Injectable, Logger } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { toHHMM, weekdayOf } from '../common/time';
import { PUSH, PushMessage, PushSender } from './fcm.sender';

export type Lang = 'pt' | 'en' | 'es';
export const LANGS: Lang[] = ['pt', 'en', 'es'];

/** O mínimo de um agendamento para montar a notificação */
export type ApptInfo = {
  id: string;
  establishmentId: string;
  professionalId: string;
  customerName: string;
  date: string;
  startMin: number;
  service: { name: string };
  professional: { name: string };
};

const WEEKDAYS: Record<Lang, string[]> = {
  pt: ['dom', 'seg', 'ter', 'qua', 'qui', 'sex', 'sáb'],
  en: ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'],
  es: ['dom', 'lun', 'mar', 'mié', 'jue', 'vie', 'sáb'],
};

const TEXTS: Record<Lang, { booked: string; cancelled: string; at: string; with: string }> = {
  pt: { booked: 'Novo agendamento', cancelled: 'Agendamento cancelado pelo cliente', at: 'às', with: 'com' },
  en: { booked: 'New booking', cancelled: 'Booking cancelled by the customer', at: 'at', with: 'with' },
  es: { booked: 'Nueva reserva', cancelled: 'Reserva cancelada por el cliente', at: 'a las', with: 'con' },
};

/** "sex 19/12 às 14:00" no idioma do aparelho */
export function when(date: string, startMin: number, lang: Lang): string {
  const [, m, d] = date.split('-');
  const time = toHHMM(startMin);
  const day = `${WEEKDAYS[lang][weekdayOf(date)]} ${lang === 'en' ? `${m}/${d}` : `${d}/${m}`}`;
  return `${day} ${TEXTS[lang].at} ${time}`;
}

/** Texto da notificação. O nome do profissional só aparece para o admin (o profissional já sabe que é com ele). */
export function buildMessage(kind: 'booked' | 'cancelled', a: ApptInfo, lang: Lang, forAdmin: boolean): PushMessage {
  const t = TEXTS[lang];
  const parts = [a.customerName, a.service.name, when(a.date, a.startMin, lang)];
  if (forAdmin) parts.push(`${t.with} ${a.professional.name.split(' ')[0]}`);
  return {
    title: t[kind],
    body: parts.join(' · '),
    data: { type: kind, appointmentId: a.id, date: a.date },
  };
}

/** Quanto esperar o Firebase antes de responder ao cliente (a Vercel congela a função depois da resposta) */
const SEND_TIMEOUT_MS = 4000;

@Injectable()
export class NotificationsService {
  private readonly log = new Logger('Notifications');

  constructor(
    private readonly prisma: PrismaService,
    @Inject(PUSH) private readonly sender: PushSender | null,
  ) {}

  /** Avisa o admin e o profissional do agendamento. Nunca lança: o agendamento vale mesmo se o push falhar. */
  async notify(kind: 'booked' | 'cancelled', a: ApptInfo): Promise<void> {
    if (!this.sender) return;
    try {
      const devices = await this.prisma.deviceToken.findMany({
        where: { establishmentId: a.establishmentId, OR: [{ professionalId: null }, { professionalId: a.professionalId }] },
      });
      if (!devices.length) return;
      const sender = this.sender;
      const sending = Promise.all(
        devices.map(async (d) => {
          const lang = (LANGS as string[]).includes(d.lang) ? (d.lang as Lang) : 'pt';
          const result = await sender.send(d.token, buildMessage(kind, a, lang, d.professionalId === null));
          return result === 'invalid' ? d.token : null;
        }),
      );
      let timer: NodeJS.Timeout | undefined;
      const timeout = new Promise<null>((resolve) => { timer = setTimeout(() => resolve(null), SEND_TIMEOUT_MS); });
      const results = await Promise.race([sending, timeout]).finally(() => clearTimeout(timer));
      const invalid = (results ?? []).filter((t): t is string => t !== null);
      if (invalid.length) await this.prisma.deviceToken.deleteMany({ where: { token: { in: invalid } } });
    } catch (e) {
      this.log.warn(`Notificação não enviada: ${(e as Error).message}`);
    }
  }
}
