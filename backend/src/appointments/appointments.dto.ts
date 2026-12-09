import { IsEmail, IsOptional, IsString, IsUUID, Matches, MaxLength, MinLength } from 'class-validator';
import { DATE_RE, TIME_RE } from '../common/time';

export class BookingDto {
  @IsUUID('4')
  serviceId: string;

  /** Omitido ou null = "qualquer um" */
  @IsOptional() @IsUUID('4')
  professionalId?: string | null;

  @Matches(DATE_RE, { message: 'Data inválida.' })
  date: string;

  @Matches(TIME_RE, { message: 'Horário inválido.' })
  time: string;

  @IsString() @MinLength(2, { message: 'Informe o nome completo.' }) @MaxLength(80)
  customerName: string;

  @Matches(/^\D*(\d\D*){10,11}$/, { message: 'Informe um telefone válido com DDD.' })
  customerPhone: string;

  @IsEmail({}, { message: 'Informe um e-mail válido.' }) @MaxLength(120)
  customerEmail: string;
}

export class SlotsQueryDto {
  @IsUUID('4')
  serviceId: string;

  @Matches(DATE_RE, { message: 'Data inválida.' })
  date: string;

  @IsOptional() @IsUUID('4')
  professionalId?: string;
}

/** Código do comprovante (ex.: KQ-7H2PX), usado como senha no link de cancelamento */
export class AppointmentCodeDto {
  @IsString() @MaxLength(20)
  code: string;
}

export class ListQueryDto {
  @Matches(DATE_RE, { message: 'Data inválida.' })
  from: string;

  @Matches(DATE_RE, { message: 'Data inválida.' })
  to: string;
}
