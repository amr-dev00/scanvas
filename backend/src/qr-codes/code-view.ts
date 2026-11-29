import type { Theme } from '../pages/page.types';
import { QrCode } from './qr-code.entity';
import type { QrKind, QrType } from './qr-types';

export interface CodeView {
  id: string;
  kind: QrKind;
  type: QrType;
  name: string;
  slug: string | null;
  url: string | null;
  content: Record<string, unknown>;
  style: Record<string, unknown>;
  isActive: boolean;
  hideFooter: boolean;
  page: { data: Record<string, unknown>; theme: Theme } | null;
  scanCount: number;
  createdAt: string;
  updatedAt: string;
}

export function toCodeView(code: QrCode, baseUrl: string, scanCount: number): CodeView {
  return {
    id: code.id,
    kind: code.kind,
    type: code.type,
    name: code.name,
    slug: code.slug,
    url: code.slug ? `${baseUrl}/s/${code.slug}` : null,
    content: code.content,
    style: code.style,
    isActive: code.isActive,
    hideFooter: code.hideFooter,
    page: code.page ? { data: code.page.data, theme: code.page.theme } : null,
    scanCount,
    createdAt: code.createdAt.toISOString(),
    updatedAt: code.updatedAt.toISOString(),
  };
}
