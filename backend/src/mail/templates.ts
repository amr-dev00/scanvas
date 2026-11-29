import { escapeHtml } from '../shared/html';
import type { Locale } from '../users/user.types';
import type { MailMessage } from './mail.service';

type Content = Omit<MailMessage, 'to'>;

const COPY = {
  verify: {
    en: { subject: 'Confirm your Scanvas email', hello: 'Hi', body: 'Confirm your email to start your 14-day trial.', cta: 'Confirm email', note: 'This link expires in 24 hours.' },
    ar: { subject: 'أكّد بريدك على Scanvas', hello: 'أهلاً', body: 'أكّد بريدك الإلكتروني لتبدأ تجربتك المجانية لمدة 14 يوم.', cta: 'تأكيد البريد', note: 'الرابط صالح لمدة 24 ساعة.' },
  },
  reset: {
    en: { subject: 'Reset your Scanvas password', hello: 'Hi', body: 'Someone asked to reset your password. If it was you, use the link below.', cta: 'Reset password', note: 'This link expires in 1 hour. If you did not ask for this, ignore this email.' },
    ar: { subject: 'إعادة تعيين كلمة المرور على Scanvas', hello: 'أهلاً', body: 'وصلنا طلب لإعادة تعيين كلمة المرور. لو الطلب منك استخدم الرابط ده.', cta: 'إعادة تعيين كلمة المرور', note: 'الرابط صالح لمدة ساعة. لو مطلبتش ده تجاهل الرسالة.' },
  },
} as const;

function render(kind: keyof typeof COPY, locale: Locale, name: string, link: string): Content {
  const c = COPY[kind][locale] ?? COPY[kind].en;
  const dir = locale === 'ar' ? 'rtl' : 'ltr';
  const text = `${c.hello} ${name},\n\n${c.body}\n\n${link}\n\n${c.note}\n\nScanvas`;
  const html = `<!doctype html><html lang="${locale}" dir="${dir}"><body style="font-family:Arial,sans-serif;color:#111;line-height:1.6">
<p>${c.hello} ${escapeHtml(name)},</p>
<p>${c.body}</p>
<p><a href="${link}" style="display:inline-block;background:#111;color:#fff;padding:10px 18px;border-radius:8px;text-decoration:none">${c.cta}</a></p>
<p style="color:#555;font-size:13px">${c.note}</p>
<p style="color:#555;font-size:13px">Scanvas</p>
</body></html>`;
  return { subject: c.subject, text, html };
}

export const verifyEmailMessage = (locale: Locale, name: string, link: string) => render('verify', locale, name, link);
export const resetPasswordMessage = (locale: Locale, name: string, link: string) => render('reset', locale, name, link);
