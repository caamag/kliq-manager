import { Type } from 'class-transformer';
import { ArrayMaxSize, IsArray, IsBoolean, IsEmail, IsInt, IsOptional, IsString, IsUUID, Matches, Max, MaxLength, Min, MinLength, ValidateIf, ValidateNested } from 'class-validator';
import { DATE_RE, TIME_RE } from '../common/time';

export class ShiftDto {
  @IsInt() @Min(0) @Max(6)
  weekday: number;

  @Matches(TIME_RE, { message: 'Horário inválido (use HH:MM).' })
  start: string;

  @Matches(TIME_RE, { message: 'Horário inválido (use HH:MM).' })
  end: string;
}

export class ProfessionalDto {
  @IsString() @MinLength(2) @MaxLength(80)
  name: string;

  @IsString() @MinLength(8, { message: 'Informe o telefone.' }) @MaxLength(30)
  phone: string;

  @IsEmail({}, { message: 'Informe um e-mail válido.' }) @MaxLength(120)
  email: string;

  /** Senha de acesso: obrigatória ao criar; ao editar, vazio mantém a atual */
  @IsOptional()
  @ValidateIf((o) => o.password !== '')
  @IsString() @MinLength(8, { message: 'A senha precisa ter pelo menos 8 caracteres.' }) @MaxLength(100)
  password?: string;

  @IsOptional() @IsBoolean()
  active?: boolean;

  @IsArray() @IsUUID('4', { each: true })
  serviceIds: string[];

  @IsArray() @ArrayMaxSize(7)
  @ValidateNested({ each: true })
  @Type(() => ShiftDto)
  shifts: ShiftDto[];
}

export class TimeOffDto {
  @IsUUID('4')
  professionalId: string;

  @Matches(DATE_RE, { message: 'Data inválida.' })
  date: string;

  @IsOptional() @IsString() @MaxLength(80)
  reason?: string;
}

/** O que o próprio profissional pode mudar no perfil */
export class MyProfileDto {
  @IsString() @MinLength(2) @MaxLength(80)
  name: string;

  @IsString() @MinLength(8, { message: 'Informe o telefone.' }) @MaxLength(30)
  phone: string;

  @IsEmail({}, { message: 'Informe um e-mail válido.' }) @MaxLength(120)
  email: string;

  @IsArray() @IsUUID('4', { each: true })
  serviceIds: string[];
}

export class ChangePasswordDto {
  @IsString() @MaxLength(100)
  currentPassword: string;

  @IsString() @MinLength(8, { message: 'A nova senha precisa ter pelo menos 8 caracteres.' }) @MaxLength(100)
  newPassword: string;
}
