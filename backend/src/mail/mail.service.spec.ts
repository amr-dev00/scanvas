import { ConfigService } from '@nestjs/config';
import { MailService } from './mail.service';

const config = { get: (k: string, d?: string) => ({ SMTP_FROM: 'Scanvas <no-reply@scanvas.io>' } as any)[k] ?? d } as ConfigService;
const msg = { to: 'a@x.com', subject: 'Hi', text: 'token=abc', html: '<p>hi</p>' };

describe('MailService', () => {
  it('sends through the transport with the configured sender', async () => {
    const transport = { sendMail: jest.fn().mockResolvedValue({}) };
    const service = new MailService(transport, config);
    await expect(service.send(msg)).resolves.toBe(true);
    expect(transport.sendMail).toHaveBeenCalledWith({ from: 'Scanvas <no-reply@scanvas.io>', ...msg });
  });

  it('retries up to 3 times then gives up without throwing', async () => {
    const transport = { sendMail: jest.fn().mockRejectedValue(new Error('smtp down')) };
    const service = new MailService(transport, config);
    service.retryDelayMs = 0;
    await expect(service.send(msg)).resolves.toBe(false);
    expect(transport.sendMail).toHaveBeenCalledTimes(3);
  });

  it('succeeds on a later attempt', async () => {
    const transport = { sendMail: jest.fn().mockRejectedValueOnce(new Error('blip')).mockResolvedValue({}) };
    const service = new MailService(transport, config);
    service.retryDelayMs = 0;
    await expect(service.send(msg)).resolves.toBe(true);
    expect(transport.sendMail).toHaveBeenCalledTimes(2);
  });

  it('logs instead of sending when no transport is configured', async () => {
    const service = new MailService(null, config);
    await expect(service.send(msg)).resolves.toBe(true);
  });
});
