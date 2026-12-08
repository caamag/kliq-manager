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

  @IsOptional() @IsString() @MaxLength(30)
  phone?: string;

  @IsOptional()
  @ValidateIf((o) => o.email !== '')
  @IsEmail({}, { message: 'Informe um e-mail válido.' })
  email?: string;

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
