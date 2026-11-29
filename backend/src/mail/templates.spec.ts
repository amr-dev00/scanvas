import { resetPasswordMessage, verifyEmailMessage } from './templates';

describe('mail templates', () => {
  const link = 'https://scanvas.io/verify?token=abc_DEF-123';

  it('includes the link in text and html, in English', () => {
    const m = verifyEmailMessage('en', 'Ana', link);
    expect(m.subject).toBe('Confirm your Scanvas email');
    expect(m.text).toContain(link);
    expect(m.html).toContain(`href="${link}"`);
  });

  it('writes Arabic right-to-left', () => {
    const m = resetPasswordMessage('ar', 'Ana', link);
    expect(m.html).toContain('dir="rtl"');
    expect(m.text).toContain(link);
  });

  it('escapes the name in html', () => {
    const m = verifyEmailMessage('en', '<b>x</b>', link);
    expect(m.html).not.toContain('<b>x</b>');
    expect(m.html).toContain('&lt;b&gt;x&lt;/b&gt;');
  });
});
