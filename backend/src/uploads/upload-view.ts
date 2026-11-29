import { Upload } from './upload.entity';
import type { UploadKind } from './upload.types';

export interface UploadView {
  id: string;
  kind: UploadKind;
  mime: string;
  sizeBytes: number;
  url: string;
  createdAt: string;
}

export const uploadUrl = (id: string): string => `/s-assets/u/${id}`;

export function toUploadView(upload: Upload): UploadView {
  return {
    id: upload.id,
    kind: upload.kind,
    mime: upload.mime,
    sizeBytes: upload.sizeBytes,
    url: uploadUrl(upload.id),
    createdAt: upload.createdAt.toISOString(),
  };
}
