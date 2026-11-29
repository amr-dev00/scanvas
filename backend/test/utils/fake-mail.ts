export interface SentMail {
  to: string;
  subject: string;
  text: string;
  html: string;
}

export class FakeMailService {
  sent: SentMail[] = [];
  delayMs = 0;

  async send(message: SentMail): Promise<boolean> {
    if (this.delayMs) await new Promise((r) => setTimeout(r, this.delayMs));
    this.sent.push(message);
    return true;
  }

  /** Mail is sent in the background after the response; wait until one matching message arrives. */
  async waitFor(to: string, subject?: string, timeoutMs = 3000): Promise<SentMail> {
    const deadline = Date.now() + timeoutMs;
    for (;;) {
      const found = [...this.sent].reverse().find((m) => m.to === to && (!subject || m.subject === subject));
      if (found) return found;
      if (Date.now() > deadline) throw new Error(`No mail to ${to}${subject ? ` with subject "${subject}"` : ''}`);
      await new Promise((r) => setTimeout(r, 20));
    }
  }

  lastTo(to: string): SentMail | undefined {
    return [...this.sent].reverse().find((m) => m.to === to);
  }

  tokenFrom(message: SentMail | undefined): string {
    const match = message?.text.match(/token=([A-Za-z0-9_-]+)/);
    if (!match) throw new Error('No token link in mail');
    return match[1];
  }
}
