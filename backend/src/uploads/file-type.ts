import type { UploadKind } from './upload.types';

export type UploadMime = 'application/pdf' | 'image/png' | 'image/jpeg' | 'image/webp';

export interface FileType {
  mime: UploadMime;
  ext: 'pdf' | 'png' | 'jpg' | 'webp';
}

const MB = 1024 * 1024;
export const MAX_UPLOAD_BYTES: Record<UploadKind, number> = { pdf: 10 * MB, image: 3 * MB, logo: 3 * MB };
/** Hard stop in multer; the per-kind limit is checked after the type is known. */
export const MULTER_FILE_LIMIT = 10 * MB;

function startsWith(buf: Buffer, bytes: number[], offset = 0): boolean {
  return buf.length >= offset + bytes.length && bytes.every((b, i) => buf[offset + i] === b);
}

const ascii = (s: string) => [...s].map((c) => c.charCodeAt(0));

/** Decides the type from the file's first bytes only; names and declared types are ignored. */
export function detectFileType(buf: Buffer): FileType | null {
  if (startsWith(buf, ascii('%PDF-'))) return { mime: 'application/pdf', ext: 'pdf' };
  if (startsWith(buf, [0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a])) return { mime: 'image/png', ext: 'png' };
  if (startsWith(buf, [0xff, 0xd8, 0xff])) return { mime: 'image/jpeg', ext: 'jpg' };
  if (startsWith(buf, ascii('RIFF')) && startsWith(buf, ascii('WEBP'), 8)) return { mime: 'image/webp', ext: 'webp' };
  return null;
}

export function kindAccepts(kind: UploadKind, type: FileType): boolean {
  return kind === 'pdf' ? type.mime === 'application/pdf' : type.mime !== 'application/pdf';
}
