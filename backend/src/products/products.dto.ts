import { IsInt, IsOptional, IsString, Matches, Max, MaxLength, Min, MinLength } from 'class-validator';
import { DATE_RE } from '../common/time';

export class ProductDto {
  @IsString() @MinLength(2) @MaxLength(80)
  name: string;

  @IsOptional() @IsString() @MaxLength(240)
  description?: string;

  @IsInt() @Min(0) @Max(10_000_000)
  priceCents: number;

  @IsInt() @Min(0) @Max(1_000_000)
  stock: number;
}

export class SaleDto {
  @IsInt() @Min(1, { message: 'A quantidade mínima é 1.' }) @Max(10_000)
  quantity: number;

  /** Opcional: data da venda (padrão: hoje) */
  @IsOptional() @Matches(DATE_RE, { message: 'Data inválida.' })
  date?: string;
}

export class RestockDto {
  @IsInt() @Min(1, { message: 'A quantidade mínima é 1.' }) @Max(100_000)
  quantity: number;
}

export class SalesQueryDto {
  @Matches(DATE_RE, { message: 'Data inválida.' })
  from: string;

  @Matches(DATE_RE, { message: 'Data inválida.' })
  to: string;
}
