import { detectFileType, kindAccepts, MAX_UPLOAD_BYTES } from './file-type';

const withMagic = (magic: number[] | string, size = 32) => {
  const head = typeof magic === 'string' ? Buffer.from(magic) : Buffer.from(magic);
  const buf = Buffer.alloc(Math.max(size, head.length));
  head.copy(buf);
  return buf;
};

describe('file type detection', () => {
  it('detects pdf, png, jpeg and webp from their first bytes', () => {
    expect(detectFileType(withMagic('%PDF-1.7'))).toEqual({ mime: 'application/pdf', ext: 'pdf' });
    expect(detectFileType(withMagic([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]))).toEqual({ mime: 'image/png', ext: 'png' });
    expect(detectFileType(withMagic([0xff, 0xd8, 0xff, 0xe0]))).toEqual({ mime: 'image/jpeg', ext: 'jpg' });
    expect(detectFileType(withMagic('RIFF\0\0\0\0WEBPVP8 '))).toEqual({ mime: 'image/webp', ext: 'webp' });
  });

  it('rejects svg, html, gif, other RIFF files, empty and truncated files', () => {
    const rejected = [
      Buffer.from('<svg xmlns="http://www.w3.org/2000/svg"></svg>'),
      Buffer.from('<?xml version="1.0"?><svg/>'),
      Buffer.from('<!doctype html><script>alert(1)</script>'),
      Buffer.from('GIF89a'),
      Buffer.from('RIFF\0\0\0\0WAVEfmt '),
      Buffer.alloc(0),
      Buffer.from([0x89, 0x50]),
    ];
    for (const buf of rejected) expect(detectFileType(buf)).toBeNull();
  });

  it('pdf slots take only pdfs; image and logo slots take only images', () => {
    const pdf = { mime: 'application/pdf', ext: 'pdf' } as const;
    const png = { mime: 'image/png', ext: 'png' } as const;
    expect(kindAccepts('pdf', pdf)).toBe(true);
    expect(kindAccepts('pdf', png)).toBe(false);
    expect(kindAccepts('image', png)).toBe(true);
    expect(kindAccepts('logo', png)).toBe(true);
    expect(kindAccepts('image', pdf)).toBe(false);
  });

  it('limits pdfs to 10 MB and images to 3 MB', () => {
    expect(MAX_UPLOAD_BYTES).toEqual({ pdf: 10 * 1024 * 1024, image: 3 * 1024 * 1024, logo: 3 * 1024 * 1024 });
  });
});
