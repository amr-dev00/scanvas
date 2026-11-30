import { DEFAULT_THEME } from '../../pages/page.types';
import { PAGE_JS } from '../assets/page-js';
import { renderHostedPage } from './hosted-pages';
import { onAccent } from './layout';
import { renderReportForm, renderReportThanks, renderStatusPage } from './status-pages';

const IMG = '1b4e28ba-2fa1-11d2-883f-0016d3cca427';
const PDF = '6ec0bd7f-11c0-43da-975e-2a8ad9ebae0b';
const base = { slug: 'abc2345', theme: DEFAULT_THEME, locale: 'en' as const, brand: true, baseUrl: 'https://scanvas.test' };

describe('hosted page templates', () => {
  // Review Focus 1
  it('escapes user text everywhere', () => {
    const evil = `<script>alert(1)</script>"'><img src=x onerror=alert(1)>`;
    const out = renderHostedPage({ ...base, type: 'vcard', data: { name: evil, jobTitle: evil, note: evil, phones: [evil], address: evil } });
    expect(out).not.toContain('<script>alert');
    expect(out).not.toContain('<img src=x');
    expect(out).toContain('&lt;script&gt;alert(1)&lt;/script&gt;');
  });

  it('never renders unsafe links, even if they reached the database', () => {
    const out = renderHostedPage({
      ...base, type: 'portfolio',
      data: { name: 'A', links: [{ label: 'bad', url: 'javascript:alert(1)' }], social: [{ network: 'x', url: 'javascript:alert(2)' }], gallery: ['../../etc/passwd'] },
    });
    expect(out).not.toContain('javascript:');
    expect(out).not.toContain('etc/passwd');
  });

  it('drops a bad accent colour instead of writing it into the CSS', () => {
    const out = renderHostedPage({ ...base, type: 'pdf', theme: { accent: 'red}</style><script>alert(1)</script>', mode: 'light' }, data: { title: 'x' } });
    expect(out).toContain('--accent:#2563eb');
    expect(out).not.toContain('<script>alert');
  });

  it('writes Arabic pages right-to-left with Arabic labels', () => {
    const out = renderHostedPage({ ...base, locale: 'ar', type: 'vcard', data: { name: 'أحمد' } });
    expect(out).toContain('<html lang="ar" dir="rtl"');
    expect(out).toContain('حفظ جهة الاتصال');
    expect(out).toContain('href="/s/abc2345/report?lang=ar"');
  });

  it('shows Made with Scanvas unless the brand is hidden, and always the report link', () => {
    const shown = renderHostedPage({ ...base, type: 'pdf', data: { title: 'x' } });
    expect(shown).toContain('Made with Scanvas');
    expect(shown).toContain('href="https://scanvas.test/"');
    expect(shown).toContain('href="/s/abc2345/report?lang=en"');
    const hidden = renderHostedPage({ ...base, brand: false, type: 'pdf', data: { title: 'x' } });
    expect(hidden).not.toContain('Made with Scanvas');
    expect(hidden).toContain('Report this page');
  });

  it('applies the theme and loads only the copy script', () => {
    const out = renderHostedPage({ ...base, theme: { accent: '#FACC15', mode: 'dark' }, type: 'pdf', data: { title: 'x' } });
    expect(out).toContain('data-mode="dark"');
    expect(out).toContain('--accent:#facc15;--on-accent:#111111');
    expect(out.match(/<script/g)).toHaveLength(1);
    expect(out).toContain('<script src="/s-assets/page.js" defer></script>');
  });

  it('renders the pdf page', () => {
    const out = renderHostedPage({ ...base, type: 'pdf', data: { fileId: PDF, title: 'Dinner menu', description: 'Served 6 to 11', coverId: IMG } });
    expect(out).toContain(`href="/s-assets/u/${PDF}"`);
    expect(out).toContain('Open PDF');
    expect(out).toContain(`src="/s-assets/u/${IMG}"`);
    expect(out).toContain('<title>Dinner menu</title>');
  });

  it('renders the app store page with both store buttons', () => {
    const out = renderHostedPage({
      ...base, type: 'app_store',
      data: { appName: 'Scanvas', iosUrl: 'https://apps.apple.com/app/id1', androidUrl: 'https://play.google.com/store/apps/details?id=io.scanvas' },
    });
    expect(out).toContain('href="https://apps.apple.com/app/id1"');
    expect(out).toContain('Download on the App Store');
    expect(out).toContain('href="https://play.google.com/store/apps/details?id=io.scanvas"');
    expect(out).toContain('Get it on Google Play');
  });

  it('renders the business card with call, copy and save-contact actions', () => {
    const out = renderHostedPage({
      ...base, type: 'vcard',
      data: { name: 'Ana Ali', jobTitle: 'Designer', company: 'Studio', phones: ['+20 100 000 0000'], emails: ['ana@x.com'], website: 'https://ana.dev' },
    });
    expect(out).toContain('href="/s/abc2345/contact.vcf"');
    expect(out).toContain('href="tel:+201000000000"');
    expect(out).toContain('data-copy="+20 100 000 0000"');
    expect(out).toContain('href="mailto:ana@x.com"');
    expect(out).toContain('Designer · Studio');
  });

  it('renders the portfolio with links and a gallery', () => {
    const out = renderHostedPage({
      ...base, type: 'portfolio',
      data: { name: 'Ana', headline: 'Designer', bio: 'Hello', links: [{ label: 'Dribbble', url: 'https://dribbble.com/ana' }], gallery: [IMG, IMG, IMG] },
    });
    expect(out).toContain('href="https://dribbble.com/ana"');
    expect(out.match(/src="\/s-assets\/u\//g)).toHaveLength(3);
  });

  it('renders the payment page like the Taweena page', () => {
    const out = renderHostedPage({
      ...base, type: 'payment',
      data: {
        businessName: 'Taweena', logoId: IMG,
        methods: [
          { kind: 'instapay', address: 'taweena@instapay', link: 'https://ipn.eg/S/taweena' },
          { kind: 'wallet', provider: 'vodafone', number: '01000000000' },
          { kind: 'bank', bankName: 'CIB', accountName: 'Taweena LLC', accountNumber: 'EG380019000500000000263180002' },
          { kind: 'cash', note: 'Pay at the counter' },
        ],
        branches: [{ name: 'Zamalek', mapsUrl: 'https://maps.app.goo.gl/x', embedUrl: 'https://www.google.com/maps/embed?pb=!1m18', reviewUrl: 'https://g.page/r/x/review' }],
        social: [{ network: 'instagram', url: 'https://instagram.com/taweena' }],
        footerNote: 'Thank you for visiting',
      },
    });
    expect(out).toContain(`src="/s-assets/u/${IMG}"`);
    expect(out).toContain('data-copy="taweena@instapay"');
    expect(out).toContain('href="https://ipn.eg/S/taweena"');
    expect(out).toContain('Vodafone Cash');
    expect(out).toContain('data-copy="01000000000"');
    expect(out).toContain('data-copy="EG380019000500000000263180002"');
    expect(out).toContain('Pay at the counter');
    expect(out).toContain('<iframe class="map" src="https://www.google.com/maps/embed?pb=!1m18"');
    expect(out).toContain('href="https://maps.app.goo.gl/x"');
    expect(out).toContain('Directions');
    expect(out).toContain('href="https://g.page/r/x/review"');
    expect(out).toContain('Instagram');
    expect(out).toContain('Thank you for visiting');
  });

  it('leaves out a map embed that is not a Google Maps embed', () => {
    const out = renderHostedPage({
      ...base, type: 'payment',
      data: { businessName: 'T', methods: [{ kind: 'cash' }], branches: [{ name: 'A', mapsUrl: 'https://maps.google.com', embedUrl: 'https://evil.example/maps/embed' }] },
    });
    expect(out).not.toContain('<iframe');
  });

  it('picks readable text for the accent colour', () => {
    expect(onAccent('#2563eb')).toBe('#ffffff');
    expect(onAccent('#facc15')).toBe('#111111');
    expect(onAccent('#000000')).toBe('#ffffff');
  });
});

describe('status and report pages', () => {
  it('renders not found, inactive and error pages in both languages', () => {
    expect(renderStatusPage('notFound', 'en', '')).toContain('Page not found');
    expect(renderStatusPage('notFound', 'ar', '')).toContain('dir="rtl"');
    expect(renderStatusPage('notFound', 'ar', '')).toContain('الصفحة غير موجودة');
    expect(renderStatusPage('inactive', 'en', '')).toContain('This code is inactive');
    expect(renderStatusPage('inactive', 'ar', '')).toContain('هذا الرمز غير مفعّل');
    expect(renderStatusPage('error', 'en', '')).toContain('Something went wrong');
    expect(renderStatusPage('error', 'ar', '')).toContain('حدث خطأ ما');
  });

  it('report form posts back to the slug and escapes what was typed', () => {
    const out = renderReportForm({ slug: 'abc2345', locale: 'en', baseUrl: '', error: true, details: '</textarea><script>x</script>' });
    expect(out).toContain('action="/s/abc2345/report?lang=en"');
    expect(out).toContain('value="scam"');
    expect(out).toContain('Please choose a reason.');
    expect(out).not.toContain('</textarea><script>');
    expect(renderReportThanks({ slug: 'abc2345', locale: 'ar', baseUrl: '' })).toContain('شكراً لك');
  });
});

describe('page.js', () => {
  it('only wires copy buttons', () => {
    expect(PAGE_JS).toContain('data-copy');
    expect(PAGE_JS).not.toMatch(/eval|innerHTML|fetch\(|XMLHttpRequest/);
  });
});
