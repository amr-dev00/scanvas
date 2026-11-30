import { buildVcard, escapeVcardText, foldLine, vcardFromPage } from './vcard';

describe('vCard', () => {
  it('escapes backslashes, commas, semicolons and newlines', () => {
    expect(escapeVcardText('a\\b,c;d\ne\r\nf')).toBe('a\\\\b\\,c\\;d\\ne\\nf');
  });

  it('leaves short lines alone and folds ASCII at exactly 75 octets', () => {
    expect(foldLine('FN:Ana')).toBe('FN:Ana');
    const parts = foldLine('X'.repeat(160)).split('\r\n');
    expect(parts.map((p) => p.length)).toEqual([75, 75, 12]);
    expect(parts.slice(1).every((p) => p.startsWith(' '))).toBe(true);
  });

  it('folds Arabic text by octets without splitting a character', () => {
    const line = `NOTE:${'مرحبا بكم '.repeat(20)}`;
    const parts = foldLine(line).split('\r\n');
    expect(parts.length).toBeGreaterThan(1);
    for (const part of parts) {
      expect(Buffer.byteLength(part, 'utf8')).toBeLessThanOrEqual(75);
      expect(Buffer.from(part, 'utf8').toString('utf8')).toBe(part);
      expect(part).not.toContain('\uFFFD');
    }
    expect(parts.map((p, i) => (i === 0 ? p : p.slice(1))).join('')).toBe(line);
  });

  it('builds a vCard 3.0 with CRLF line endings', () => {
    const card = buildVcard({
      name: 'Ana Ali', jobTitle: 'Designer', company: 'Studio; Co', phones: ['+20 100 000 0000'], emails: ['ana@x.com'],
      website: 'https://ana.dev/a,b', address: '1 Nile St, Cairo', note: 'Line 1\nLine 2',
    });
    expect(card).toBe([
      'BEGIN:VCARD', 'VERSION:3.0', 'N:;Ana Ali;;;', 'FN:Ana Ali', 'ORG:Studio\\; Co', 'TITLE:Designer',
      'TEL;TYPE=CELL:+20 100 000 0000', 'EMAIL;TYPE=INTERNET:ana@x.com', 'URL:https://ana.dev/a,b',
      'ADR;TYPE=WORK:;;1 Nile St\\, Cairo;;;;', 'NOTE:Line 1\\nLine 2', 'END:VCARD', '',
    ].join('\r\n'));
  });

  it('omits empty fields and cannot be broken out of with newlines', () => {
    expect(buildVcard({ name: 'A' })).toBe('BEGIN:VCARD\r\nVERSION:3.0\r\nN:;A;;;\r\nFN:A\r\nEND:VCARD\r\n');
    const card = buildVcard({ name: 'A\r\nEND:VCARD\r\nBEGIN:VCARD' });
    expect(card.match(/^BEGIN:VCARD$/gm)).toHaveLength(1);
  });

  it('reads a page safely, dropping junk and unsafe links', () => {
    expect(vcardFromPage({ name: 'Ana', phones: ['+201', 7, ''], emails: 'x', website: 'javascript:alert(1)', note: 5 })).toEqual({
      name: 'Ana', jobTitle: undefined, company: undefined, phones: ['+201'], emails: [], website: undefined, address: undefined, note: undefined,
    });
  });
});
