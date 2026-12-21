import { IsIn, IsOptional, IsString, MaxLength, MinLength } from 'class-validator';

export class RegisterDeviceDto {
  @IsString()
  @MinLength(20)
  @MaxLength(4096)
  token!: string;

  @IsOptional()
  @IsIn(['android'])
  platform?: string;

  @IsOptional()
  @IsIn(['pt', 'en', 'es'])
  lang?: string;
}
