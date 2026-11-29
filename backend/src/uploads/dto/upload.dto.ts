import { IsIn, IsOptional } from 'class-validator';
import { UPLOAD_KINDS } from '../upload.types';
import type { UploadKind } from '../upload.types';

export class CreateUploadDto {
  @IsIn(UPLOAD_KINDS, { message: 'kind must be pdf, image or logo' })
  kind!: UploadKind;
}

export class ListUploadsDto {
  @IsOptional()
  @IsIn(UPLOAD_KINDS)
  kind?: UploadKind;
}
