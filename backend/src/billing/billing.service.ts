import {
  BadGatewayException,
  BadRequestException,
  Inject,
  Injectable,
  Logger,
  NotFoundException,
  ServiceUnavailableException,
} from '@nestjs/common';
import type { BillingPayment, Prisma } from '@prisma/client';
import type Stripe from 'stripe';
import { PrismaService } from '../prisma/prisma.service';
import type { CheckoutDto, SeatsCheckoutDto } from './billing.dto';
import { addMonths, chargeCents, graceDays, monthsOf, planName, seatChargeCents, type BillingPeriod, type PaymentMethod, type PlanId } from './plans';
import { seatInfo } from './seats';
import { STRIPE } from './stripe.provider';

const DAY_MS = 86_400_000;
/** Cobranças avulsas (PaymentIntent): o plano pago de uma vez e as vagas extras */
const ONE_OFF = new Set(['payment', 'seats']);
const DECLINED = 'O pagamento foi recusado. Confira os dados ou use outro cartão.';
const FAILED = 'Não foi possível processar o pagamento. Tente novamente.';

export type CheckoutResult =
  | { id: string; status: 'paid' | 'pending' }
  | { id: string; status: 'requires_action'; clientSecret: string }
  | { id: string; status: 'pending'; pix: { copyPaste: string; imageUrl: string | null; expiresAt: string; testUrl: string | null } };

/**
 * Assinatura do Kliq com o Stripe.
 *
 * - Mensal no cartão/carteira: Subscription do Stripe (renova sozinha; invoice.paid estende o acesso).
 * - Anual (qualquer forma) e Pix: cobrança avulsa que libera 1 ou 12 meses. O Pix mensal é pago a cada mês.
 * - O acesso vale até planExpiresAt + BILLING_GRACE_DAYS (tolerância para o pagamento atrasado).
 * - O webhook é a fonte oficial; o /sync consulta o Stripe na hora e serve de reforço (e dispensa
 *   o webhook no ambiente local). As duas rotas são idempotentes.
 */
@Injectable()
export class BillingService {
  private readonly log = new Logger('Billing');
  private readonly prices = new Map<PlanId, string>();

  constructor(
    private readonly prisma: PrismaService,
    @Inject(STRIPE) private readonly stripe: Stripe | null,
  ) {}

  private requireStripe(): Stripe {
    if (!this.stripe) throw new ServiceUnavailableException('Pagamentos indisponíveis no momento.');
    return this.stripe;
  }

  private returnUrl() {
    const app = process.env.APP_URL ?? (process.env.CORS_ORIGIN ?? 'http://localhost:5173').split(',')[0];
    return `${app.replace(/\/$/, '')}/admin/assinatura`;
  }

  async status(establishmentId: string) {
    const est = await this.prisma.establishment.findUniqueOrThrow({
      where: { id: establishmentId },
      select: { plan: true, billingPeriod: true, planExpiresAt: true, autoRenew: true, stripeSubscriptionId: true },
    });
    const now = Date.now();
    const expires = est.planExpiresAt?.getTime();
    const active = !!est.plan && expires !== undefined && now < expires + graceDays() * DAY_MS;
    return {
      enabled: !!this.stripe,
      plan: est.plan as PlanId | null,
      period: est.billingPeriod as BillingPeriod | null,
      expiresAt: est.planExpiresAt?.toISOString() ?? null,
      active,
      /** Venceu, mas ainda está na tolerância */
      inGrace: active && now >= expires!,
      autoRenew: est.autoRenew,
      /** Tem assinatura recorrente no cartão (dá para religar a renovação) */
      subscription: !!est.stripeSubscriptionId,
      /** Vagas da equipe: incluídas + extras válidas, e os pacotes comprados */
      seats: await seatInfo(this.prisma, establishmentId),
    };
  }

  async checkout(establishmentId: string, dto: CheckoutDto): Promise<CheckoutResult> {
    const stripe = this.requireStripe();
    const customer = await this.ensureCustomer(establishmentId);
    const amount = chargeCents(dto.plan, dto.period);
    const metadata = { establishmentId, plan: dto.plan, period: dto.period, method: dto.method };
    const description = `Kliq ${planName(dto.plan)} (${dto.period === 'monthly' ? 'mensal' : 'anual'})`;

    if (dto.method !== 'pix' && dto.period === 'monthly') {
      return this.subscribe(stripe, establishmentId, customer, dto.paymentMethodId!, dto, amount, description);
    }
    return this.chargeOnce(stripe, {
      customer, amount, description, metadata, method: dto.method, paymentMethodId: dto.paymentMethodId,
      record: (stripeId) => this.record(establishmentId, stripeId, 'payment', dto, amount),
    });
  }

  /**
   * Vagas extras na equipe: cobrança avulsa (Pix ou cartão) de 1 ou 12 meses.
   * Sem packId, cria um pacote novo com `quantity` vagas; com packId, renova o pacote (mesma quantidade).
   */
  async checkoutSeats(establishmentId: string, dto: SeatsCheckoutDto): Promise<CheckoutResult> {
    const stripe = this.requireStripe();
    let quantity = dto.quantity!;
    if (dto.packId) {
      const pack = await this.prisma.seatPack.findFirst({ where: { id: dto.packId, establishmentId } });
      if (!pack) throw new NotFoundException('Pacote não encontrado.');
      quantity = pack.quantity;
    }
    const customer = await this.ensureCustomer(establishmentId);
    const amount = seatChargeCents(quantity, dto.period);
    const months = monthsOf(dto.period);
    const description = `Kliq: ${quantity} ${quantity === 1 ? 'profissional extra' : 'profissionais extras'} (${months === 1 ? '1 mês' : '12 meses'})`;
    const metadata = { establishmentId, kind: 'seats', seats: String(quantity), period: dto.period, method: dto.method, ...(dto.packId ? { packId: dto.packId } : {}) };
    return this.chargeOnce(stripe, {
      customer, amount, description, metadata, method: dto.method, paymentMethodId: dto.paymentMethodId,
      record: (stripeId) => this.prisma.billingPayment.create({
        data: {
          establishmentId, stripeId, kind: 'seats', plan: 'seats', period: dto.period, method: dto.method,
          amountCents: amount, seats: quantity, seatPackId: dto.packId ?? null,
        },
      }),
    });
  }

  /** Cobrança avulsa: Pix (devolve o QR) ou cartão (paga na hora, ou pede o 3D Secure) */
  private async chargeOnce(stripe: Stripe, c: {
    customer: string; amount: number; description: string; metadata: Record<string, string>;
    method: PaymentMethod; paymentMethodId?: string; record: (stripeId: string) => Promise<BillingPayment>;
  }): Promise<CheckoutResult> {
    const base = { amount: c.amount, currency: 'brl', customer: c.customer, description: c.description, metadata: c.metadata, confirm: true, return_url: this.returnUrl() };

    if (c.method === 'pix') {
      let pi: Stripe.PaymentIntent;
      try {
        pi = await stripe.paymentIntents.create({ ...base, payment_method_data: { type: 'pix' } });
      } catch (e) {
        throw this.declined(e);
      }
      const qr = pi.next_action?.pix_display_qr_code;
      if (!qr?.data) throw new BadGatewayException('Não foi possível gerar o Pix. Tente novamente.');
      const payment = await c.record(pi.id);
      return {
        id: payment.id,
        status: 'pending',
        pix: {
          copyPaste: qr.data,
          imageUrl: qr.image_url_png ?? null,
          expiresAt: new Date((qr.expires_at ?? 0) * 1000).toISOString(),
          // Em modo teste, a página do Stripe permite simular o pagamento
          testUrl: pi.livemode ? null : qr.hosted_instructions_url ?? null,
        },
      };
    }

    let pi: Stripe.PaymentIntent;
    try {
      pi = await stripe.paymentIntents.create({ ...base, payment_method: c.paymentMethodId! });
    } catch (e) {
      throw this.declined(e);
    }
    const payment = await c.record(pi.id);
    if (pi.status === 'succeeded') {
      await this.markPaid(payment.id);
      return { id: payment.id, status: 'paid' };
    }
    if (pi.status === 'requires_action' && pi.client_secret) return { id: payment.id, status: 'requires_action', clientSecret: pi.client_secret };
    if (pi.status === 'processing') return { id: payment.id, status: 'pending' };
    await this.markFailed(payment.id);
    throw new BadRequestException(DECLINED);
  }

  /** Mensal no cartão: Subscription que o Stripe cobra todo mês */
  private async subscribe(
    stripe: Stripe, establishmentId: string, customer: string, paymentMethod: string,
    dto: CheckoutDto, amount: number, description: string,
  ): Promise<CheckoutResult> {
    let sub: Stripe.Subscription;
    try {
      // Salva o cartão no cliente para as próximas cobranças (o id devolvido é o que fica salvo)
      const saved = await stripe.paymentMethods.attach(paymentMethod, { customer });
      sub = await stripe.subscriptions.create({
        customer,
        items: [{ price: await this.ensurePrice(dto.plan) }],
        default_payment_method: saved.id,
        payment_behavior: 'allow_incomplete',
        description,
        metadata: { establishmentId, plan: dto.plan, period: dto.period, method: dto.method },
        expand: ['latest_invoice.confirmation_secret', 'latest_invoice.payments'],
      });
    } catch (e) {
      throw this.declined(e);
    }
    const payment = await this.record(establishmentId, sub.id, 'subscription', dto, amount);
    const invoice = sub.latest_invoice as Stripe.Invoice;
    if (sub.status === 'active' || sub.status === 'trialing') {
      await this.markPaid(payment.id, this.periodEnd(invoice));
      return { id: payment.id, status: 'paid' };
    }
    // Incompleta: ou o banco pediu confirmação (3D Secure), ou o cartão foi recusado
    const ref = invoice.payments?.data[0]?.payment.payment_intent;
    const pi = ref ? (typeof ref === 'string' ? await stripe.paymentIntents.retrieve(ref) : ref) : null;
    const secret = invoice.confirmation_secret?.client_secret;
    if (pi?.status === 'requires_action' && secret) return { id: payment.id, status: 'requires_action', clientSecret: secret };
    await stripe.subscriptions.cancel(sub.id).catch((e) => this.log.warn(`Falha ao cancelar ${sub.id}: ${e.message}`));
    await this.markFailed(payment.id);
    throw new BadRequestException(DECLINED);
  }

  /** Confere no Stripe um pagamento pendente (depois do 3D Secure ou enquanto o Pix não cai) */
  async sync(establishmentId: string, paymentId: string) {
    const payment = await this.prisma.billingPayment.findFirst({ where: { id: paymentId, establishmentId } });
    if (!payment) throw new NotFoundException('Pagamento não encontrado.');

    if (payment.status === 'pending') {
      const stripe = this.requireStripe();
      if (payment.kind === 'subscription') {
        const sub = await stripe.subscriptions.retrieve(payment.stripeId, { expand: ['latest_invoice'] });
        if (sub.status === 'active' || sub.status === 'trialing') await this.markPaid(payment.id, this.periodEnd(sub.latest_invoice as Stripe.Invoice));
        else if (sub.status === 'incomplete_expired' || sub.status === 'canceled') await this.markFailed(payment.id);
      } else {
        const pi = await stripe.paymentIntents.retrieve(payment.stripeId);
        if (pi.status === 'succeeded') await this.markPaid(payment.id);
        else if (pi.status === 'canceled' || (pi.status === 'requires_payment_method' && (payment.method !== 'pix' || pi.last_payment_error))) {
          await this.markFailed(payment.id);
        }
      }
    }

    const fresh = await this.prisma.billingPayment.findUniqueOrThrow({ where: { id: payment.id }, select: { status: true } });
    return { id: payment.id, status: fresh.status, billing: await this.status(establishmentId) };
  }

  /** Liga/desliga a renovação automática da mensal no cartão (o acesso segue até o fim do período pago) */
  async setAutoRenew(establishmentId: string, on: boolean) {
    const stripe = this.requireStripe();
    const est = await this.prisma.establishment.findUniqueOrThrow({ where: { id: establishmentId }, select: { stripeSubscriptionId: true } });
    if (!est.stripeSubscriptionId) throw new BadRequestException('Não há renovação automática para alterar.');
    await stripe.subscriptions.update(est.stripeSubscriptionId, { cancel_at_period_end: !on });
    await this.prisma.establishment.update({ where: { id: establishmentId }, data: { autoRenew: on } });
    return this.status(establishmentId);
  }

  async webhook(raw: Buffer | undefined, signature: string | undefined) {
    const stripe = this.requireStripe();
    const secret = process.env.STRIPE_WEBHOOK_SECRET?.trim();
    if (!secret) throw new ServiceUnavailableException('Webhook do Stripe não configurado.');
    let event: Stripe.Event;
    try {
      event = stripe.webhooks.constructEvent(raw ?? '', signature ?? '', secret);
    } catch {
      throw new BadRequestException('Assinatura do webhook inválida.');
    }

    switch (event.type) {
      case 'payment_intent.succeeded': {
        const payment = await this.findPayment(event.data.object.id);
        if (payment && ONE_OFF.has(payment.kind)) await this.markPaid(payment.id);
        break;
      }
      case 'payment_intent.payment_failed':
      case 'payment_intent.canceled': {
        const payment = await this.findPayment(event.data.object.id);
        if (payment && ONE_OFF.has(payment.kind)) await this.markFailed(payment.id);
        break;
      }
      case 'invoice.paid':
        await this.onInvoicePaid(event.data.object);
        break;
      case 'customer.subscription.updated': {
        const sub = event.data.object;
        const renews = !sub.cancel_at_period_end && ['active', 'trialing', 'past_due'].includes(sub.status);
        await this.prisma.establishment.updateMany({ where: { stripeSubscriptionId: sub.id }, data: { autoRenew: renews } });
        break;
      }
      case 'customer.subscription.deleted': {
        const sub = event.data.object;
        await this.prisma.establishment.updateMany({ where: { stripeSubscriptionId: sub.id }, data: { stripeSubscriptionId: null, autoRenew: false } });
        const payment = await this.findPayment(sub.id);
        if (payment) await this.markFailed(payment.id);
        break;
      }
    }
    return { received: true };
  }

  private async onInvoicePaid(invoice: Stripe.Invoice) {
    const ref = invoice.parent?.subscription_details?.subscription;
    const subId = typeof ref === 'string' ? ref : ref?.id;
    if (!subId) return;
    const end = this.periodEnd(invoice);

    if (invoice.billing_reason === 'subscription_create') {
      const payment = await this.findPayment(subId);
      if (payment) await this.markPaid(payment.id, end);
      return;
    }

    // Renovação mensal
    const est = await this.prisma.establishment.findFirst({ where: { stripeSubscriptionId: subId }, select: { id: true, plan: true, billingPeriod: true } });
    if (!est?.plan) return;
    let payment = await this.findPayment(invoice.id!);
    if (!payment) {
      try {
        payment = await this.prisma.billingPayment.create({
          data: {
            establishmentId: est.id, stripeId: invoice.id!, kind: 'renewal', plan: est.plan,
            period: est.billingPeriod ?? 'monthly', method: 'card', amountCents: invoice.amount_paid,
          },
        });
      } catch {
        // Outro evento igual chegou junto e já criou
        payment = await this.findPayment(invoice.id!);
      }
    }
    if (payment) await this.markPaid(payment.id, end);
  }

  /**
   * Marca como pago e estende o acesso, uma vez só (webhook e /sync podem chegar juntos).
   * periodEnd vem do Stripe na assinatura; no avulso, soma 1 ou 12 meses (a partir do vencimento
   * atual se for o mesmo plano ainda ativo, para não perder dias pagos).
   */
  private async markPaid(paymentId: string, periodEnd?: Date) {
    const replaced = await this.prisma.$transaction(async (tx) => {
      const claimed = await tx.billingPayment.updateMany({ where: { id: paymentId, status: { not: 'paid' } }, data: { status: 'paid', paidAt: new Date() } });
      if (!claimed.count) return null;
      const payment = await tx.billingPayment.findUniqueOrThrow({ where: { id: paymentId } });
      if (payment.kind === 'seats') {
        await this.grantSeats(tx, payment);
        return null;
      }
      const est = await tx.establishment.findUniqueOrThrow({
        where: { id: payment.establishmentId },
        select: { plan: true, planExpiresAt: true, stripeSubscriptionId: true },
      });

      let end = periodEnd;
      if (!end) {
        const now = new Date();
        const base = est.plan === payment.plan && est.planExpiresAt && est.planExpiresAt > now ? est.planExpiresAt : now;
        end = addMonths(base, monthsOf(payment.period as BillingPeriod));
      }
      const subId = payment.kind === 'subscription' ? payment.stripeId : payment.kind === 'renewal' ? est.stripeSubscriptionId : null;

      await tx.billingPayment.update({ where: { id: paymentId }, data: { periodEnd: end } });
      await tx.establishment.update({
        where: { id: payment.establishmentId },
        data: { plan: payment.plan, billingPeriod: payment.period, planExpiresAt: end, stripeSubscriptionId: subId, autoRenew: !!subId },
      });
      // Trocou de forma de cobrança/plano: a assinatura antiga do cartão não pode cobrar de novo
      return est.stripeSubscriptionId && est.stripeSubscriptionId !== subId ? est.stripeSubscriptionId : null;
    });
    if (replaced && this.stripe) {
      await this.stripe.subscriptions.cancel(replaced).catch((e) => this.log.warn(`Falha ao cancelar ${replaced}: ${e.message}`));
    }
  }

  /** Vagas pagas: renovação soma ao vencimento atual (se ainda não passou); compra nova cria o pacote */
  private async grantSeats(tx: Prisma.TransactionClient, payment: BillingPayment) {
    const now = new Date();
    const months = monthsOf(payment.period as BillingPeriod);
    const pack = payment.seatPackId ? await tx.seatPack.findUnique({ where: { id: payment.seatPackId } }) : null;
    let end: Date;
    if (pack) {
      end = addMonths(pack.expiresAt > now ? pack.expiresAt : now, months);
      await tx.seatPack.update({ where: { id: pack.id }, data: { expiresAt: end } });
    } else {
      end = addMonths(now, months);
      const created = await tx.seatPack.create({ data: { establishmentId: payment.establishmentId, quantity: payment.seats ?? 1, expiresAt: end } });
      await tx.billingPayment.update({ where: { id: payment.id }, data: { seatPackId: created.id } });
    }
    await tx.billingPayment.update({ where: { id: payment.id }, data: { periodEnd: end } });
  }

  private markFailed(paymentId: string) {
    return this.prisma.billingPayment.updateMany({ where: { id: paymentId, status: 'pending' }, data: { status: 'failed' } });
  }

  private findPayment(stripeId: string) {
    return this.prisma.billingPayment.findUnique({ where: { stripeId } });
  }

  private record(establishmentId: string, stripeId: string, kind: BillingPayment['kind'], dto: CheckoutDto, amountCents: number) {
    return this.prisma.billingPayment.create({
      data: { establishmentId, stripeId, kind, plan: dto.plan, period: dto.period, method: dto.method, amountCents },
    });
  }

  private periodEnd(invoice: Stripe.Invoice) {
    const end = invoice.lines?.data[0]?.period?.end;
    return end ? new Date(end * 1000) : addMonths(new Date(), 1);
  }

  private async ensureCustomer(establishmentId: string) {
    const est = await this.prisma.establishment.findUniqueOrThrow({
      where: { id: establishmentId },
      select: { name: true, email: true, stripeCustomerId: true },
    });
    if (est.stripeCustomerId) return est.stripeCustomerId;
    const customer = await this.requireStripe().customers.create(
      { name: est.name, email: est.email, metadata: { establishmentId } },
      { idempotencyKey: `kliq-customer-${establishmentId}` },
    );
    await this.prisma.establishment.update({ where: { id: establishmentId }, data: { stripeCustomerId: customer.id } });
    return customer.id;
  }

  /** Price mensal do plano no Stripe (lookup_key kliq_<plano>_monthly). Criado na 1ª vez; recriado se o valor mudar. */
  private async ensurePrice(plan: PlanId) {
    const cached = this.prices.get(plan);
    if (cached) return cached;
    const stripe = this.requireStripe();
    const lookupKey = `kliq_${plan}_monthly`;
    const amount = chargeCents(plan, 'monthly');
    const found = (await stripe.prices.list({ lookup_keys: [lookupKey], active: true, limit: 1 })).data[0];
    let id = found && found.unit_amount === amount && found.currency === 'brl' ? found.id : undefined;
    if (!id) {
      const product = found
        ? (typeof found.product === 'string' ? found.product : found.product.id)
        : (await stripe.products.create({ name: `Kliq ${planName(plan)}`, metadata: { plan } })).id;
      id = (await stripe.prices.create({
        product, currency: 'brl', unit_amount: amount, recurring: { interval: 'month' },
        lookup_key: lookupKey, transfer_lookup_key: true, metadata: { plan },
      })).id;
    }
    this.prices.set(plan, id);
    return id;
  }

  private declined(e: unknown) {
    const err = e as { type?: string; message?: string };
    if (err?.type === 'StripeCardError') return new BadRequestException(DECLINED);
    this.log.error(`Stripe: ${err?.type ?? 'erro'} ${err?.message ?? ''}`);
    return new BadGatewayException(FAILED);
  }
}
