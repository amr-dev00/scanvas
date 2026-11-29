import { Test } from '@nestjs/testing';
import { NestExpressApplication } from '@nestjs/platform-express';
import { Sequelize } from 'sequelize-typescript';
import request from 'supertest';
import { AppModule } from '../../src/app.module';
import { configureApp } from '../../src/bootstrap';
import { MailService } from '../../src/mail/mail.service';
import { FakeMailService } from './fake-mail';

export interface TestContext {
  app: NestExpressApplication;
  mail: FakeMailService;
  sequelize: Sequelize;
  http: () => ReturnType<typeof request.agent>;
  close(): Promise<void>;
}

export async function createTestApp(): Promise<TestContext> {
  const mail = new FakeMailService();
  const moduleRef = await Test.createTestingModule({ imports: [AppModule] })
    .overrideProvider(MailService)
    .useValue(mail)
    .compile();
  const app = moduleRef.createNestApplication<NestExpressApplication>({ logger: false });
  configureApp(app);
  await app.init();
  const sequelize = app.get(Sequelize);
  return {
    app,
    mail,
    sequelize,
    http: () => request.agent(app.getHttpServer()),
    close: () => app.close(),
  };
}

export async function resetDb(sequelize: Sequelize): Promise<void> {
  await sequelize.query(
    'TRUNCATE users, refresh_tokens, email_tokens, activity_events, qr_codes, pages, uploads, saved_styles, scans, abuse_reports RESTART IDENTITY CASCADE',
  );
}
