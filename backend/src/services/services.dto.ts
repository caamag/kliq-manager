import { IsBoolean, IsInt, IsOptional, IsString, Max, MaxLength, Min, MinLength } from 'class-validator';

export class ServiceDto {
  @IsString() @MinLength(2) @MaxLength(80)
  name: string;

  @IsOptional() @IsString() @MaxLength(240)
  description?: string;

  @IsInt() @Min(5) @Max(600)
  durationMin: number;

  @IsInt() @Min(0) @Max(10_000_000)
  priceCents: number;

  @IsOptional() @IsBoolean()
  active?: boolean;
}
