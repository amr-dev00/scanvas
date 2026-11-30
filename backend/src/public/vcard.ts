import { isSafeUrl, WEB_SCHEMES } from '../shared/content/checker';

export interface VcardInput {
  name: string;
  jobTitle?: string;
  company?: string;
  phones?: string[];
  emails?: string[];
  website?: string;
  address?: string;
  note?: string;
}

/** RFC 2426 text escaping. */
export function escapeVcardText(value: string): string {
  return value.replace(/\\/g, '\\\\').replace(/\r\n|\r|\n/g, '\\n').replace(/,/g, '\\,').replace(/;/g, '\\;');
}

/** Folds a content line at 75 octets; continuation lines start with one space. Never splits a code point. */
export function foldLine(line: string): string {
  const out: string[] = [];
  let current = '';
  let bytes = 0;
  let limit = 75;
  for (const ch of line) {
    const size = Buffer.byteLength(ch, 'utf8');
    if (bytes + size > limit) {
      out.push(current);
      current = '';
      bytes = 0;
      limit = 74;
    }
    current += ch;
    bytes += size;
  }
  out.push(current);
  return out.join('\r\n ');
}

export function buildVcard(input: VcardInput): string {
  const e = escapeVcardText;
  const lines = ['BEGIN:VCARD', 'VERSION:3.0', `N:;${e(input.name)};;;`, `FN:${e(input.name)}`];
  if (input.company) lines.push(`ORG:${e(input.company)}`);
  if (input.jobTitle) lines.push(`TITLE:${e(input.jobTitle)}`);
  for (const phone of input.phones ?? []) lines.push(`TEL;TYPE=CELL:${e(phone)}`);
  for (const email of input.emails ?? []) lines.push(`EMAIL;TYPE=INTERNET:${e(email)}`);
  // URL is a URI value, not text, so it is not escaped; validated URLs contain no line breaks.
  if (input.website) lines.push(`URL:${input.website}`);
  if (input.address) lines.push(`ADR;TYPE=WORK:;;${e(input.address)};;;;`);
  if (input.note) lines.push(`NOTE:${e(input.note)}`);
  lines.push('END:VCARD');
  return lines.map(foldLine).join('\r\n') + '\r\n';
}

const str = (v: unknown): string | undefined => (typeof v === 'string' && v.trim() ? v.trim() : undefined);
const strs = (v: unknown): string[] =>
  Array.isArray(v) ? v.filter((x): x is string => typeof x === 'string' && x.trim() !== '').map((x) => x.trim()) : [];

export function vcardFromPage(data: Record<string, unknown>): VcardInput {
  return {
    name: str(data.name) ?? '',
    jobTitle: str(data.jobTitle),
    company: str(data.company),
    phones: strs(data.phones),
    emails: strs(data.emails),
    website: isSafeUrl(data.website, WEB_SCHEMES) ? data.website : undefined,
    address: str(data.address),
    note: str(data.note),
  };
}
