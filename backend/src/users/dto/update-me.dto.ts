import { IsIn, IsOptional, IsString, MaxLength, MinLength } from 'class-validator';
import { Trim } from '../../auth/dto/transforms';
import { LOCALES } from '../user.types';
import type { Locale } from '../user.types';

export class UpdateMeDto {
  @IsOptional()
  @Trim()
  @IsString()
  @MinLength(1)
  @MaxLength(120)
  name?: string;

  @IsOptional()
  @IsIn(LOCALES)
  locale?: Locale;
}
