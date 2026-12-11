import { IsIn, IsString, Matches, ValidateIf } from 'class-validator';
import { METHODS, PERIODS, PLAN_IDS, type BillingPeriod, type PaymentMethod, type PlanId } from './plans';

export class CheckoutDto {
  @IsIn(PLAN_IDS, { message: 'Plano inválido.' })
  plan: PlanId;

  @IsIn(PERIODS, { message: 'Período inválido.' })
  period: BillingPeriod;

  @IsIn(METHODS, { message: 'Forma de pagamento inválida.' })
  method: PaymentMethod;

  /** Cartão ou carteira: o PaymentMethod criado pelo Stripe Elements no navegador (pm_...) */
  @ValidateIf((o: CheckoutDto) => o.method !== 'pix')
  @IsString({ message: 'Informe o cartão.' })
  @Matches(/^pm_[A-Za-z0-9_]+$/, { message: 'Informe o cartão.' })
  paymentMethodId?: string;
}
