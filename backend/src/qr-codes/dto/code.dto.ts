import { Allow, IsBoolean, IsIn, IsOptional, IsString, MaxLength, MinLength } from 'class-validator';
import { Trim } from '../../auth/dto/transforms';
import { QR_TYPES } from '../qr-types';
import type { QrType } from '../qr-types';

export const DOWNLOAD_FORMATS = ['png', 'svg', 'pdf'] as const;
export type DownloadFormat = (typeof DOWNLOAD_FORMATS)[number];

// content, style and page are checked by the per-type rules in the service (they return dotted field paths).
export class CreateCodeDto {
  @IsIn(QR_TYPES, { message: 'Unknown QR code type' })
  type!: QrType;

  @Trim()
  @IsString({ message: 'Name is required' })
  @MinLength(1, { message: 'Name is required' })
  @MaxLength(120)
  name!: string;

  @Allow()
  content?: unknown;

  @Allow()
  style?: unknown;

  @Allow()
  page?: unknown;

  @IsOptional()
  @IsBoolean()
  hideFooter?: boolean;
}

export class UpdateCodeDto {
  @IsOptional()
  @Trim()
  @IsString()
  @MinLength(1, { message: 'Name is required' })
  @MaxLength(120)
  name?: string;

  @Allow()
  content?: unknown;

  @Allow()
  style?: unknown;

  @Allow()
  page?: unknown;

  @IsOptional()
  @IsBoolean()
  hideFooter?: boolean;
}

export class ToggleCodeDto {
  @IsBoolean({ message: 'active must be true or false' })
  active!: boolean;
}

export class DownloadedDto {
  @IsOptional()
  @IsIn(DOWNLOAD_FORMATS)
  format?: DownloadFormat;
}

export class ListCodesDto {
  @IsOptional()
  @IsIn(QR_TYPES)
  type?: QrType;
}
