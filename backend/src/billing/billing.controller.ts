import { Body, Controller, Get, Headers, HttpCode, Param, ParseUUIDPipe, Post, Req, UseGuards, type RawBodyRequest } from '@nestjs/common';
import type { Request } from 'express';
import { AllowProfessional, AuthGuard, EstablishmentId } from '../auth/auth.guard';
import { CheckoutDto, SeatsCheckoutDto } from './billing.dto';
import { BillingService } from './billing.service';

@Controller('billing')
export class BillingController {
  constructor(private readonly billing: BillingService) {}

  /** Plano da conta: o profissional também lê (as telas liberadas dependem dele) */
  @Get('status')
  @UseGuards(AuthGuard)
  @AllowProfessional()
  status(@EstablishmentId() id: string) {
    return this.billing.status(id);
  }

  @Post('checkout')
  @UseGuards(AuthGuard)
  checkout(@EstablishmentId() id: string, @Body() dto: CheckoutDto) {
    return this.billing.checkout(id, dto);
  }

  /** Vagas extras na equipe (avulso: 1 ou 12 meses) */
  @Post('seats/checkout')
  @UseGuards(AuthGuard)
  checkoutSeats(@EstablishmentId() id: string, @Body() dto: SeatsCheckoutDto) {
    return this.billing.checkoutSeats(id, dto);
  }

  @Post('payments/:paymentId/sync')
  @UseGuards(AuthGuard)
  @HttpCode(200)
  sync(@EstablishmentId() id: string, @Param('paymentId', new ParseUUIDPipe({ errorHttpStatusCode: 404 })) paymentId: string) {
    return this.billing.sync(id, paymentId);
  }

  @Post('auto-renew/cancel')
  @UseGuards(AuthGuard)
  @HttpCode(200)
  cancelAutoRenew(@EstablishmentId() id: string) {
    return this.billing.setAutoRenew(id, false);
  }

  @Post('auto-renew/resume')
  @UseGuards(AuthGuard)
  @HttpCode(200)
  resumeAutoRenew(@EstablishmentId() id: string) {
    return this.billing.setAutoRenew(id, true);
  }

  /** Chamado pelo Stripe (sem login): a autenticidade vem da assinatura stripe-signature sobre o corpo bruto */
  @Post('webhook')
  @HttpCode(200)
  webhook(@Req() req: RawBodyRequest<Request>, @Headers('stripe-signature') signature?: string) {
    return this.billing.webhook(req.rawBody, signature);
  }
}
