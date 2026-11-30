import { Allow, IsBoolean, IsIn, IsOptional } from 'class-validator';
import { HOSTED_TYPES } from '../../qr-codes/qr-types';
import type { HostedType } from '../../qr-codes/qr-types';
import { LOCALES } from '../../users/user.types';
import type { Locale } from '../../users/user.types';

export class PreviewDto {
  @IsIn(HOSTED_TYPES)
  type!: HostedType;

  @Allow()
  data?: unknown;

  @Allow()
  theme?: unknown;

  @IsIn(LOCALES)
  locale!: Locale;

  @IsOptional()
  @IsBoolean()
  hideFooter?: boolean;
}
