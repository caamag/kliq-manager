import { Type } from 'class-transformer';
import { ArrayMaxSize, ArrayMinSize, IsArray, IsBoolean, IsInt, IsOptional, IsString, Matches, Max, MaxLength, Min, MinLength, ValidateNested } from 'class-validator';
import { TIME_RE } from '../common/time';

export class UpdateEstablishmentDto {
  @IsOptional() @IsString() @MinLength(2) @MaxLength(80)
  name?: string;

  @IsOptional()
  @Matches(/^[a-z0-9]+(?:-[a-z0-9]+)*$/, { message: 'Use só letras minúsculas, números e hífens no link.' })
  @MaxLength(60)
  slug?: string;

  @IsOptional() @IsString() @MaxLength(30)
  phone?: string;

  @IsOptional() @IsString() @MaxLength(160)
  address?: string;
}

export class HourDto {
  @IsInt() @Min(0) @Max(6)
  weekday: number;

  @IsBoolean()
  isOpen: boolean;

  @Matches(TIME_RE, { message: 'Horário inválido (use HH:MM).' })
  open: string;

  @Matches(TIME_RE, { message: 'Horário inválido (use HH:MM).' })
  close: string;
}

export class UpdateHoursDto {
  @IsArray() @ArrayMinSize(7) @ArrayMaxSize(7)
  @ValidateNested({ each: true })
  @Type(() => HourDto)
  hours: HourDto[];
}
