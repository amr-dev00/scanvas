import { validatePageData } from './page-data';

const IMG = '1b4e28ba-2fa1-11d2-883f-0016d3cca427';
const PDF = '6ec0bd7f-11c0-43da-975e-2a8ad9ebae0b';
const check = validatePageData;

describe('page data', () => {
  it('website_dynamic needs an http(s) url', () => {
    expect(check('website_dynamic', { url: 'https://example.com/menu' }).value).toEqual({ url: 'https://example.com/menu' });
    expect(check('website_dynamic', { url: 'tel:+20100' }).errors).toEqual({ 'page.data.url': 'invalid_url' });
  });

  it('pdf needs a file and a title, and lists the uploads it refers to', () => {
    const result = check('pdf', { fileId: PDF, title: ' Menu ', coverId: IMG, extra: 1 });
    expect(result.errors).toEqual({});
    expect(result.value).toEqual({ fileId: PDF, title: 'Menu', coverId: IMG });
    expect(result.uploads).toEqual([
      { path: 'page.data.fileId', id: PDF, expect: 'pdf' },
      { path: 'page.data.coverId', id: IMG, expect: 'image' },
    ]);
    expect(check('pdf', { title: 'x' }).errors).toEqual({ 'page.data.fileId': 'required' });
    expect(check('pdf', { fileId: '../../etc/passwd', title: 'x' }).errors).toEqual({ 'page.data.fileId': 'invalid' });
  });

  it('app_store needs a name and at least one https store link', () => {
    expect(check('app_store', { appName: 'A' }).errors).toEqual({ 'page.data.iosUrl': 'required' });
    expect(check('app_store', { appName: 'A', androidUrl: 'http://play.google.com/x' }).errors).toEqual({ 'page.data.androidUrl': 'invalid_url' });
    expect(check('app_store', { appName: 'A', iosUrl: 'https://apps.apple.com/app/id1' }).errors).toEqual({});
  });

  it('vcard checks phones and emails and caps the lists', () => {
    expect(check('vcard', { name: 'Ana', phones: ['+20 100 000 0000'], emails: ['ana@x.com'], website: 'https://ana.dev' }).errors).toEqual({});
    expect(check('vcard', { name: 'Ana', phones: ['call me'], emails: ['nope'] }).errors).toEqual({
      'page.data.phones.0': 'invalid', 'page.data.emails.0': 'invalid',
    });
    expect(check('vcard', { name: 'Ana', phones: Array(6).fill('+201000000000') }).errors).toEqual({ 'page.data.phones': 'too_many' });
    expect(check('vcard', {}).errors).toEqual({ 'page.data.name': 'required' });
  });

  it('portfolio caps the gallery at 12 images and links at 20, and checks link urls', () => {
    expect(check('portfolio', { name: 'A', gallery: Array(12).fill(IMG) }).errors).toEqual({});
    expect(check('portfolio', { name: 'A', gallery: Array(12).fill(IMG) }).uploads).toHaveLength(12);
    expect(check('portfolio', { name: 'A', gallery: Array(13).fill(IMG) }).errors).toEqual({ 'page.data.gallery': 'too_many' });
    expect(check('portfolio', { name: 'A', links: Array(21).fill({ label: 'x', url: 'https://x.com' }) }).errors).toEqual({ 'page.data.links': 'too_many' });
    expect(check('portfolio', { name: 'A', links: [{ label: 'x', url: 'javascript:alert(1)' }] }).errors).toEqual({ 'page.data.links.0.url': 'invalid_url' });
  });

  it('payment accepts every method kind', () => {
    const result = check('payment', {
      businessName: 'Taweena',
      methods: [
        { kind: 'instapay', address: 'taweena@instapay', link: 'https://ipn.eg/S/taweena' },
        { kind: 'wallet', provider: 'vodafone', number: '01000000000' },
        { kind: 'bank', bankName: 'CIB', accountName: 'Taweena LLC', accountNumber: 'EG380019000500000000263180002' },
        { kind: 'cash', note: 'Pay at the counter' },
      ],
      branches: [{ name: 'Zamalek', mapsUrl: 'https://maps.app.goo.gl/x', embedUrl: 'https://www.google.com/maps/embed?pb=!1m18', reviewUrl: 'https://g.page/r/x/review' }],
      social: [{ network: 'instagram', url: 'https://instagram.com/taweena' }],
      footerNote: 'Thank you',
    });
    expect(result.errors).toEqual({});
    expect(result.value.methods).toHaveLength(4);
    expect(result.value.branches).toEqual([{ name: 'Zamalek', mapsUrl: 'https://maps.app.goo.gl/x', embedUrl: 'https://www.google.com/maps/embed?pb=!1m18', reviewUrl: 'https://g.page/r/x/review' }]);
  });

  it('payment needs at least one valid method', () => {
    expect(check('payment', { businessName: 'T', methods: [] }).errors).toEqual({ 'page.data.methods': 'required' });
    expect(check('payment', { businessName: 'T', methods: [{ kind: 'crypto' }, { kind: 'wallet', provider: 'paypal', number: 'x' }] }).errors).toEqual({
      'page.data.methods.0.kind': 'invalid',
      'page.data.methods.1.provider': 'invalid',
      'page.data.methods.1.number': 'invalid',
    });
  });

  it('payment map embeds must be https Google Maps embed links', () => {
    const base = { businessName: 'T', methods: [{ kind: 'cash' }] };
    expect(check('payment', { ...base, branches: [{ name: 'A', mapsUrl: 'https://maps.google.com', embedUrl: 'https://evil.example/maps/embed' }] }).errors).toEqual({ 'page.data.branches.0.embedUrl': 'invalid_url' });
    expect(check('payment', { ...base, branches: [{ name: 'A', mapsUrl: 'https://maps.google.com', embedUrl: 'http://www.google.com/maps/embed?pb=1' }] }).errors).toEqual({ 'page.data.branches.0.embedUrl': 'invalid_url' });
  });

  it('social links need a known network', () => {
    expect(check('portfolio', { name: 'A', social: [{ network: 'myspace', url: 'https://x.com' }] }).errors).toEqual({ 'page.data.social.0.network': 'invalid' });
  });

  it('rejects page data that is missing or not an object', () => {
    expect(check('pdf', []).errors).toEqual({ 'page.data': 'invalid' });
    expect(check('pdf', undefined).errors).toEqual({ 'page.data': 'required' });
  });
});
