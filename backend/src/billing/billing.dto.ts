import { IsIn, IsInt, IsOptional, IsString, IsUUID, Matches, Max, Min, ValidateIf } from 'class-validator';
import { MAX_SEATS_PER_PURCHASE, METHODS, PERIODS, PLAN_IDS, type BillingPeriod, type PaymentMethod, type PlanId } from './plans';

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

/** Vagas extras na equipe: compra nova (quantity) ou renovação de um pacote (packId) */
export class SeatsCheckoutDto {
  @ValidateIf((o: SeatsCheckoutDto) => !o.packId)
  @IsInt({ message: 'Escolha quantos profissionais quer adicionar.' })
  @Min(1, { message: 'Escolha quantos profissionais quer adicionar.' })
  @Max(MAX_SEATS_PER_PURCHASE, { message: `Dá para adicionar até ${MAX_SEATS_PER_PURCHASE} profissionais por compra.` })
  quantity?: number;

  @IsOptional()
  @IsUUID('4', { message: 'Pacote não encontrado.' })
  packId?: string;

  @IsIn(PERIODS, { message: 'Período inválido.' })
  period: BillingPeriod;

  @IsIn(METHODS, { message: 'Forma de pagamento inválida.' })
  method: PaymentMethod;

  @ValidateIf((o: SeatsCheckoutDto) => o.method !== 'pix')
  @IsString({ message: 'Informe o cartão.' })
  @Matches(/^pm_[A-Za-z0-9_]+$/, { message: 'Informe o cartão.' })
  paymentMethodId?: string;
}
