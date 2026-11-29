import type { Agent } from './accounts';

export const MB = 1024 * 1024;

function withHeader(header: Buffer, size: number, fill = 0): Buffer {
  const buf = Buffer.alloc(Math.max(size, header.length), fill);
  header.copy(buf);
  return buf;
}

/** Bytes with a real PNG signature; the rest is padding (only the signature is checked). */
export const pngBytes = (size = 128) => withHeader(Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]), size);
export const pdfBytes = (size = 256) => withHeader(Buffer.from('%PDF-1.4\n'), size, 0x20);
export const SVG_BYTES = Buffer.from('<svg xmlns="http://www.w3.org/2000/svg"><script>alert(1)</script></svg>');

const TYPES: Record<string, string> = {
  png: 'image/png', jpg: 'image/jpeg', webp: 'image/webp', pdf: 'application/pdf', svg: 'image/svg+xml',
};

export function uploadFile(agent: Agent, kind: string, bytes: Buffer, filename: string, contentType?: string) {
  const ext = filename.split('.').pop() ?? '';
  return agent
    .post('/api/uploads')
    .field('kind', kind)
    .attach('file', bytes, { filename, contentType: contentType ?? TYPES[ext] ?? 'application/octet-stream' });
}

/** supertest parser that keeps the raw response bytes. */
export function binary(res: any, done: (err: Error | null, body: Buffer) => void): void {
  const chunks: Buffer[] = [];
  res.on('data', (chunk: Buffer) => chunks.push(chunk));
  res.on('end', () => done(null, Buffer.concat(chunks)));
}
