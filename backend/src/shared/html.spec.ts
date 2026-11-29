import { escapeHtml, html, raw } from './html';

describe('html', () => {
  it('escapes every interpolated value', () => {
    const name = '<script>alert("x")</script>';
    const title = 'a" onmouseover="x';
    expect(html`<p title="${title}">${name}</p>`.value).toBe(
      '<p title="a&quot; onmouseover=&quot;x">&lt;script&gt;alert(&quot;x&quot;)&lt;/script&gt;</p>',
    );
  });

  it('keeps nested html, joins arrays and drops empty values', () => {
    const items = ['a', '<b>'].map((i) => html`<li>${i}</li>`);
    expect(html`<ul>${items}</ul>${null}${undefined}${false}${0}`.value).toBe('<ul><li>a</li><li>&lt;b&gt;</li></ul>0');
  });

  it('passes trusted markup through raw()', () => {
    expect(html`${raw('<br>')}`.value).toBe('<br>');
  });

  it('escapes the five special characters', () => {
    expect(escapeHtml(`&<>"'`)).toBe('&amp;&lt;&gt;&quot;&#39;');
  });
});
