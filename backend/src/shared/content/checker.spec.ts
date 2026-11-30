import { Checker, isSafeUrl, isUuid, WEB_SCHEMES } from './checker';

const UUID = '1b4e28ba-2fa1-11d2-883f-0016d3cca427';

describe('isSafeUrl', () => {
  it.each(['https://example.com', 'http://example.com/a?b=1#c', 'tel:+201000000000', 'mailto:a@b.co', 'https://example.com/مرحبا'])(
    'accepts %s',
    (url) => expect(isSafeUrl(url)).toBe(true),
  );

  it.each([
    'javascript:alert(1)',
    'JAVASCRIPT:alert(1)',
    'data:text/html,<b>x</b>',
    'vbscript:x',
    'file:///etc/passwd',
    '//evil.com',
    '/relative',
    'https://',
    ' https://example.com',
    'java\nscript:alert(1)',
    'https://user:pass@example.com',
    'https://exa mple.com',
    // Without the slashes a browser resolves these against our own domain, so the redirect is dead.
    'https:menu.example.com/a',
    'http:/menu',
    '',
  ])('rejects %j', (url) => expect(isSafeUrl(url)).toBe(false));

  it('rejects non-strings and very long urls', () => {
    expect(isSafeUrl(42)).toBe(false);
    expect(isSafeUrl(null)).toBe(false);
    expect(isSafeUrl(`https://example.com/${'a'.repeat(2048)}`)).toBe(false);
  });

  it('narrows schemes when asked', () => {
    expect(isSafeUrl('tel:+20100', WEB_SCHEMES)).toBe(false);
    expect(isSafeUrl('https://a.com', WEB_SCHEMES)).toBe(true);
  });
});

describe('isUuid', () => {
  it('accepts only canonical uuids', () => {
    expect(isUuid(UUID)).toBe(true);
    expect(isUuid('../../etc/passwd')).toBe(false);
    expect(isUuid(`${UUID}x`)).toBe(false);
  });
});

describe('Checker', () => {
  it('reads strings: trims, requires and caps the length', () => {
    const c = new Checker();
    const s = c.scope({ a: '  hi ', b: '   ', c: 'x'.repeat(6), d: 5 }, 'root')!;
    expect(s.str('a', { max: 5, required: true })).toBe('hi');
    expect(s.str('b', { max: 5, required: true })).toBeUndefined();
    expect(s.str('c', { max: 5 })).toBeUndefined();
    expect(s.str('d', { max: 5 })).toBeUndefined();
    expect(s.str('missing', { max: 5 })).toBeUndefined();
    expect(c.errors).toEqual({ 'root.b': 'required', 'root.c': 'too_long', 'root.d': 'invalid' });
  });

  it('checks urls with a prefix, lists, list items and uploads', () => {
    const c = new Checker();
    const s = c.scope(
      {
        u: 'javascript:alert(1)',
        e: ' https://www.google.com/maps/embed?pb=1 ',
        f: 'https://evil.com/maps/embed',
        list: [1, 2, 3],
        items: [{ x: 'ok' }, 'nope'],
        up: 'not-a-uuid',
        ok: UUID.toUpperCase(),
      },
      'r',
    )!;
    s.url('u');
    expect(s.url('e', { prefix: 'https://www.google.com/maps/embed' })).toBe('https://www.google.com/maps/embed?pb=1');
    s.url('f', { prefix: 'https://www.google.com/maps/embed' });
    expect(s.list('list', { max: 2 })).toEqual([]);
    expect(s.each('items', { max: 5 }, (it) => it.str('x', { max: 5, required: true }))).toEqual(['ok']);
    s.upload('up', 'image');
    expect(s.upload('ok', 'pdf')).toBe(UUID);
    expect(c.errors).toEqual({
      'r.u': 'invalid_url',
      'r.f': 'invalid_url',
      'r.list': 'too_many',
      'r.items.1': 'invalid',
      'r.up': 'invalid',
    });
    expect(c.uploads).toEqual([{ path: 'r.ok', id: UUID, expect: 'pdf' }]);
  });

  it('reads numbers, booleans, choices and string lists', () => {
    const c = new Checker();
    const s = c.scope({ n: 91, b: 'yes', o: 'WPA2', l: ['a', 7], e: [] }, 'r')!;
    expect(s.num('n', { min: -90, max: 90 })).toBeUndefined();
    expect(s.num('m', { min: 0, max: 1, required: true })).toBeUndefined();
    expect(s.bool('b')).toBeUndefined();
    expect(s.oneOf('o', ['WPA', 'WEP'] as const)).toBeUndefined();
    expect(s.strList('l', { max: 5, item: { max: 3 } })).toEqual(['a']);
    expect(s.list('e', { max: 3, required: true })).toEqual([]);
    expect(c.errors).toEqual({
      'r.n': 'invalid',
      'r.m': 'required',
      'r.b': 'invalid',
      'r.o': 'invalid',
      'r.l.1': 'invalid',
      'r.e': 'required',
    });
  });

  it('reports a root that is missing or not an object', () => {
    const c = new Checker();
    expect(c.scope('x', 'content')).toBeNull();
    expect(c.scope(undefined, 'page.data')).toBeNull();
    expect(c.scope([], 'page.theme')).toBeNull();
    expect(c.errors).toEqual({ content: 'invalid', 'page.data': 'required', 'page.theme': 'invalid' });
  });
});
