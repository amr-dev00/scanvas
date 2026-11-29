import { Inject, Injectable, Logger } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';

export const MAIL_TRANSPORT = 'MAIL_TRANSPORT';

export interface MailTransport {
  sendMail(options: Record<string, unknown>): Promise<unknown>;
}

export interface MailMessage {
  to: string;
  subject: string;
  text: string;
  html: string;
}

const ATTEMPTS = 3;

@Injectable()
export class MailService {
  private readonly logger = new Logger(MailService.name);
  retryDelayMs = 500;

  constructor(
    @Inject(MAIL_TRANSPORT) private readonly transport: MailTransport | null,
    private readonly config: ConfigService,
  ) {}

  async send(message: MailMessage): Promise<boolean> {
    if (!this.transport) {
      this.logger.log(`[mail:dev] to=${message.to} subject="${message.subject}"\n${message.text}`);
      return true;
    }
    const from = this.config.get<string>('SMTP_FROM', 'Scanvas <no-reply@scanvas.io>');
    for (let attempt = 1; attempt <= ATTEMPTS; attempt++) {
      try {
        await this.transport.sendMail({ from, ...message });
        return true;
      } catch (err) {
        this.logger.warn(`Mail to ${message.to} failed (attempt ${attempt}/${ATTEMPTS}): ${(err as Error).message}`);
        if (attempt < ATTEMPTS) await new Promise((r) => setTimeout(r, this.retryDelayMs * attempt));
      }
    }
    this.logger.error(`Giving up on mail to ${message.to}: "${message.subject}"`);
    return false;
  }
}
