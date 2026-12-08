import { Injectable } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { nowLocal, weekdayOf } from '../common/time';

export const MAX_REPORT_MONTHS = 6;

type Acc = { count: number; revenueCents: number };
const acc = (): Acc => ({ count: 0, revenueCents: 0 });

@Injectable()
export class ReportsService {
  constructor(private readonly prisma: PrismaService) {}

  async build(establishmentId: string, monthsParam: number) {
    const months = Math.min(Math.max(monthsParam || MAX_REPORT_MONTHS, 1), MAX_REPORT_MONTHS);
    const now = nowLocal();
    const [y, m] = now.date.split('-').map(Number);

    // Meses do período, do mais antigo ao atual: ["2026-07", …, "2026-12"]
    const keys: string[] = [];
    for (let i = months - 1; i >= 0; i--) {
      const d = new Date(Date.UTC(y, m - 1 - i, 1));
      keys.push(d.toISOString().slice(0, 7));
    }
    const from = `${keys[0]}-01`;
    const to = now.date; // só o que já aconteceu

    const [appointments, sales, services, professionals, products] = await Promise.all([
      this.prisma.appointment.findMany({
        where: { establishmentId, date: { gte: from, lte: to } },
        select: { serviceId: true, professionalId: true, priceCents: true, status: true, date: true, startMin: true, customerPhone: true },
      }),
      this.prisma.productSale.findMany({
        where: { establishmentId, date: { gte: from, lte: to } },
        select: { productId: true, quantity: true, totalCents: true, date: true },
      }),
      this.prisma.service.findMany({ where: { establishmentId }, select: { id: true, name: true } }),
      this.prisma.professional.findMany({ where: { establishmentId }, select: { id: true, name: true }, orderBy: { createdAt: 'asc' } }),
      this.prisma.product.findMany({ where: { establishmentId }, select: { id: true, name: true, stock: true, priceCents: true } }),
    ]);

    // Hoje: só conta como realizado o que já começou
    const done = appointments.filter((a) => a.status === 'CONFIRMED' && (a.date < to || a.startMin <= now.min));
    const cancelled = appointments.filter((a) => a.status === 'CANCELLED');

    const monthly = new Map(keys.map((k) => [k, { services: acc(), products: acc(), cancelled: 0 }]));
    const byService = new Map<string, Acc>();
    const byProfessional = new Map<string, Acc>();
    const matrix = new Map<string, Acc>();
    const byProduct = new Map<string, Acc>();
    const weekdays = Array.from({ length: 7 }, () => 0);
    const customers = new Set<string>();

    for (const a of done) {
      const mo = monthly.get(a.date.slice(0, 7))!;
      mo.services.count++;
      mo.services.revenueCents += a.priceCents;
      for (const [map, key] of [
        [byService, a.serviceId],
        [byProfessional, a.professionalId],
        [matrix, `${a.serviceId}|${a.professionalId}`],
      ] as const) {
        const e = map.get(key) ?? acc();
        e.count++;
        e.revenueCents += a.priceCents;
        map.set(key, e);
      }
      weekdays[weekdayOf(a.date)]++;
      customers.add(a.customerPhone);
    }
    for (const c of cancelled) monthly.get(c.date.slice(0, 7))!.cancelled++;
    for (const s of sales) {
      const mo = monthly.get(s.date.slice(0, 7))!;
      mo.products.count += s.quantity;
      mo.products.revenueCents += s.totalCents;
      const e = byProduct.get(s.productId) ?? acc();
      e.count += s.quantity;
      e.revenueCents += s.totalCents;
      byProduct.set(s.productId, e);
    }

    const name = <T extends { id: string; name: string }>(list: T[], id: string) => list.find((x) => x.id === id)?.name ?? 'Removido';
    const sortDesc = <T extends { revenueCents: number }>(l: T[]) => l.sort((a, b) => b.revenueCents - a.revenueCents);

    const servicesCents = done.reduce((s, a) => s + a.priceCents, 0);
    const productsCents = sales.reduce((s, x) => s + x.totalCents, 0);
    const finished = done.length + cancelled.length;

    return {
      from,
      to,
      months: keys.map((k) => {
        const mo = monthly.get(k)!;
        return {
          month: k,
          servicesCount: mo.services.count,
          servicesCents: mo.services.revenueCents,
          productsUnits: mo.products.count,
          productsCents: mo.products.revenueCents,
          cancelled: mo.cancelled,
        };
      }),
      totals: {
        revenueCents: servicesCents + productsCents,
        servicesCents,
        productsCents,
        servicesCount: done.length,
        productsUnits: sales.reduce((s, x) => s + x.quantity, 0),
        avgTicketCents: done.length ? Math.round(servicesCents / done.length) : 0,
        cancelRate: finished ? cancelled.length / finished : 0,
        uniqueCustomers: customers.size,
        stockValueCents: products.reduce((s, p) => s + p.stock * p.priceCents, 0),
      },
      byService: sortDesc([...byService].map(([id, v]) => ({ id, name: name(services, id), ...v }))),
      byProfessional: sortDesc([...byProfessional].map(([id, v]) => ({ id, name: name(professionals, id), ...v }))),
      byProduct: sortDesc([...byProduct].map(([id, v]) => ({ id, name: name(products, id), units: v.count, revenueCents: v.revenueCents }))),
      matrix: {
        services: services.filter((s) => byService.has(s.id)).map((s) => ({ id: s.id, name: s.name })),
        professionals: professionals.filter((p) => byProfessional.has(p.id)).map((p) => ({ id: p.id, name: p.name })),
        cells: [...matrix].map(([key, v]) => {
          const [serviceId, professionalId] = key.split('|');
          return { serviceId, professionalId, ...v };
        }),
      },
      weekdays,
    };
  }
}
