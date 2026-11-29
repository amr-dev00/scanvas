# Scanvas Phase 1 · Plan 1 of 5 — Foundation, Accounts and Deployment

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** A deployable Scanvas backend with accounts (email+password, email verification, refresh-token sessions, password reset), plan rules, activity log, trial expiry, first-admin bootstrap, consistent errors, rate limits, a placeholder frontend, and the Docker + EC2 deploy pipeline.

**Architecture:** NestJS 11 monolith with Sequelize 6 (sequelize-typescript) on Postgres 16, schema managed by sequelize-cli migrations; React/Vite frontend built into `backend/public` and served by `@nestjs/serve-static`; one Docker image; GitHub Actions deploys to EC2 on push to `production`. Copies Salary-management's layout and conventions.

**Tech Stack:** Node 22, NestJS 11, sequelize-typescript 2, Postgres 16, argon2, @nestjs/jwt, @nestjs/throttler 6, @nestjs/schedule 6, nodemailer 7, cookie-parser, Jest 29 + supertest; React 19, Vite 8, Tailwind 4.

**Spec:** `docs/superpowers/specs/2026-11-29-scanvas-phase1-design.md`

## Plan series (phase 1)

| # | Plan | Delivers |
|---|---|---|
| **1** | **Foundation, accounts, deployment (this plan)** | API skeleton, auth, plans, activity, trial expiry, admin bootstrap, Docker/deploy |
| 2 | Codes, pages, uploads, hosted pages | `qr_codes`, `pages`, `uploads`, `scans`, `saved_styles`; CRUD + ownership + plan enforcement; `/s/:slug` server-rendered pages for all hosted types, `.vcf`, scan recording, abuse reports |
| 3 | Frontend: generator, designer, auth screens, i18n | Public generator for static types, `qr-code-styling` designer, downloads, contrast warning, login/signup/verify/reset, ar/en + RTL |
| 4 | Frontend: dashboard and page builders | My codes, per-type editors with live phone preview, saved styles, plan banners |
| 5 | Admin, Google sign-in, end-to-end test | Admin API + UI (overview, users, user timeline, actions, reports), Google OAuth, Playwright E2E |

Each later plan is written after the previous one is implemented, against the code as it then exists.

## Global Constraints

- Node 22 LTS; NestJS 11; Sequelize 6 with sequelize-typescript; Postgres 16; React 19; Vite 8; Tailwind 4.
- All API routes are under `/api`. Error body is always `{ "error": { "code": string, "message": string, "fields"?: Record<string,string> } }`.
- Table and column names are snake_case; primary keys are UUID v4.
- Passwords: argon2id, length 8–128.
- Access token: JWT, 15 minutes, cookie `sv_at` (`httpOnly; SameSite=Lax; Path=/`; `Secure` when `NODE_ENV=production`).
- Refresh token: opaque random 32 bytes (base64url), stored as SHA-256 hash, 30 days, rotated on every use, cookie `sv_rt` (`Path=/api/auth`). Reuse of a revoked token revokes all the user's tokens.
- Email tokens: verify = 24 h, reset = 1 h, single use, stored hashed.
- Trial: `TRIAL_DAYS` (default 14) starting at email verification; `TRIAL_HOSTED_QUOTA` default 10.
- Rate limits: login 10/min/IP, signup 5/h/IP, forgot-password 5/h/email; disabled entirely when `THROTTLE_DISABLED=true`.
- Never store IP addresses.
- Every git commit message ends with `Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>`.
- Deviation from spec §13 (deliberate): `JWT_REFRESH_SECRET` is not used because refresh tokens are opaque database-backed tokens, not JWTs.

## Review Focus

1. **Email with different case or surrounding spaces** (`" Ana@X.com "` at signup, `ana@x.com` at login) must refer to the same account, and a second signup in a different case must return `EMAIL_TAKEN`. → test in Task 7.
2. **A disabled account with a still-valid access cookie** must be refused on authenticated routes (`403 ACCOUNT_DISABLED`) and must not be able to refresh. → test in Task 7.
3. **A verification link clicked twice** must not error on the account (user stays verified) and must not move `trial_ends_at`; the second click returns `INVALID_TOKEN`. → test in Task 8.
4. **Forgot-password for an unknown email** must respond exactly like a known email (204, no hint), so accounts can't be discovered. → test in Task 8.
5. **Oversized or malformed input** (password > 128 chars, missing fields, non-email) must return `400 VALIDATION_FAILED` with `fields`, never a 500. → test in Task 7.

---

## File structure (end state of this plan)

```
scanvas/
  .gitignore
  .env.example
  README.md
  Dockerfile
  docker-compose.yml
  .github/workflows/deploy.yml
  frontend/                       placeholder Vite app (replaced in Plan 3)
    package.json  vite.config.ts  tsconfig.json  tsconfig.app.json  tsconfig.node.json  index.html
    src/main.tsx  src/App.tsx  src/index.css  src/vite-env.d.ts
  backend/
    package.json  tsconfig.json  tsconfig.build.json  nest-cli.json  .sequelizerc  entrypoint.sh  .env.test
    test/
      jest-int.json  global-setup.ts  load-env.ts
      utils/test-app.ts  utils/fake-mail.ts
      health.int-spec.ts  users-activity.int-spec.ts  tokens.int-spec.ts
      auth-session.int-spec.ts  auth-email.int-spec.ts  throttle.int-spec.ts  trial-admin.int-spec.ts
    src/
      main.ts                     boots the app
      bootstrap.ts                configureApp(): prefix, cookies, pipes, filter, CORS, trust proxy
      app.module.ts
      shared/errors/app-error.ts          AppError
      shared/errors/http-exception.filter.ts
      shared/errors/validation.ts         validationPipe()
      shared/errors/*.spec.ts
      shared/database/database.module.ts  global Sequelize module
      shared/database/models.registry.ts
      shared/database/config/database.js  sequelize-cli config
      shared/database/migrations/20261129000001-foundation.js
      health/health.controller.ts  health/health.module.ts
      users/user.entity.ts  users/user.types.ts  users/users.service.ts  users/me.controller.ts
      users/users.module.ts  users/dto/update-me.dto.ts  users/public-user.ts
      activity/activity-event.entity.ts  activity/activity.service.ts  activity/activity.module.ts
      plans/plan-rules.ts  plans/plan-rules.spec.ts  plans/plans.service.ts  plans/plans.module.ts
      mail/mail.service.ts  mail/mail.service.spec.ts  mail/templates.ts  mail/mail.module.ts
      auth/
        auth.module.ts  auth.controller.ts  auth.service.ts
        password.ts  crypto.ts  cookies.ts
        tokens.service.ts  email-tokens.service.ts
        entities/refresh-token.entity.ts  entities/email-token.entity.ts
        guards/auth.guard.ts  guards/app-throttler.guard.ts
        decorators/public.decorator.ts  decorators/current-user.decorator.ts  decorators/roles.decorator.ts
        dto/signup.dto.ts  dto/login.dto.ts  dto/token.dto.ts  dto/forgot-password.dto.ts  dto/reset-password.dto.ts
        dto/transforms.ts
      scheduler/trial-expiry.service.ts  scheduler/scheduler.module.ts
      admin/admin-bootstrap.service.ts  admin/admin.module.ts
```

## Test database

Integration tests (`*.int-spec.ts`) run against a real Postgres on `localhost:5433`. On this machine Docker runs inside WSL:

```bash
wsl -e docker run -d --name scanvas-test-pg -p 5433:5432 \
  -e POSTGRES_PASSWORD=postgres -e POSTGRES_DB=scanvas_test postgres:16-alpine
```

Start it again later with `wsl -e docker start scanvas-test-pg`. `npm run test:int` migrates it before running.

---

### Task 1: Backend skeleton, health endpoint, test harness

**Files:**
- Create: `.gitignore`, `backend/package.json`, `backend/tsconfig.json`, `backend/tsconfig.build.json`, `backend/nest-cli.json`, `backend/.sequelizerc`, `backend/.env.test`
- Create: `backend/src/main.ts`, `backend/src/bootstrap.ts`, `backend/src/app.module.ts`
- Create: `backend/src/shared/database/database.module.ts`, `backend/src/shared/database/models.registry.ts`, `backend/src/shared/database/config/database.js`, `backend/src/shared/database/migrations/20261129000001-foundation.js`
- Create: `backend/src/health/health.controller.ts`, `backend/src/health/health.module.ts`
- Create: `backend/src/auth/decorators/public.decorator.ts`
- Create: `backend/test/jest-int.json`, `backend/test/global-setup.ts`, `backend/test/load-env.ts`, `backend/test/utils/test-app.ts`, `backend/test/utils/fake-mail.ts`
- Test: `backend/test/health.int-spec.ts`

**Interfaces:**
- Produces: `configureApp(app: NestExpressApplication): void`; `createTestApp(): Promise<TestContext>` where `TestContext = { app: NestExpressApplication; mail: FakeMailService; sequelize: Sequelize; http: () => supertest.Agent; close(): Promise<void> }`; `resetDb(sequelize): Promise<void>`; decorator `Public()` and constant `IS_PUBLIC_KEY`.
- The migration creates all Plan 1 tables at once (users, refresh_tokens, email_tokens, activity_events) so later tasks only add models.

- [ ] **Step 1: Create root files and backend package**

`.gitignore`:
```
node_modules/
dist/
public/
.env
*.log
coverage/
frontend/node_modules/
frontend/dist/
backend/uploads/
```

`backend/package.json`:
```json
{
  "name": "scanvas-backend",
  "version": "0.1.0",
  "private": true,
  "license": "UNLICENSED",
  "scripts": {
    "build": "nest build",
    "start": "nest start",
    "start:dev": "nest start --watch",
    "start:prod": "node dist/main",
    "test": "jest",
    "test:int": "jest --config ./test/jest-int.json --runInBand",
    "db:migrate": "sequelize-cli db:migrate --env development",
    "db:migrate:undo": "sequelize-cli db:migrate:undo --env development"
  },
  "dependencies": {
    "@nestjs/common": "^11.0.1",
    "@nestjs/config": "^4.0.2",
    "@nestjs/core": "^11.0.1",
    "@nestjs/jwt": "^11.0.2",
    "@nestjs/platform-express": "^11.0.1",
    "@nestjs/schedule": "^6.0.0",
    "@nestjs/sequelize": "^11.0.0",
    "@nestjs/serve-static": "^5.0.5",
    "@nestjs/throttler": "^6.4.0",
    "argon2": "^0.41.1",
    "class-transformer": "^0.5.1",
    "class-validator": "^0.14.2",
    "cookie-parser": "^1.4.7",
    "dotenv": "^17.4.2",
    "nodemailer": "^7.0.3",
    "pg": "^8.16.0",
    "pg-hstore": "^2.3.4",
    "reflect-metadata": "^0.2.2",
    "rxjs": "^7.8.1",
    "sequelize": "^6.37.7",
    "sequelize-cli": "^6.6.5",
    "sequelize-typescript": "^2.1.6"
  },
  "devDependencies": {
    "@nestjs/cli": "^11.0.0",
    "@nestjs/schematics": "^11.0.0",
    "@nestjs/testing": "^11.0.1",
    "@types/cookie-parser": "^1.4.8",
    "@types/express": "^5.0.0",
    "@types/jest": "^29.5.14",
    "@types/node": "^22.10.7",
    "@types/nodemailer": "^6.4.17",
    "@types/supertest": "^6.0.2",
    "jest": "^29.7.0",
    "source-map-support": "^0.5.21",
    "supertest": "^7.0.0",
    "ts-jest": "^29.2.5",
    "ts-node": "^10.9.2",
    "tsconfig-paths": "^4.2.0",
    "typescript": "^5.7.3"
  },
  "jest": {
    "moduleFileExtensions": ["js", "json", "ts"],
    "rootDir": "src",
    "testRegex": ".*\\.spec\\.ts$",
    "transform": { "^.+\\.(t|j)s$": "ts-jest" },
    "testEnvironment": "node"
  }
}
```

`backend/tsconfig.json`:
```json
{
  "compilerOptions": {
    "module": "commonjs",
    "declaration": true,
    "removeComments": true,
    "emitDecoratorMetadata": true,
    "experimentalDecorators": true,
    "allowSyntheticDefaultImports": true,
    "esModuleInterop": true,
    "target": "ES2023",
    "sourceMap": true,
    "outDir": "./dist",
    "baseUrl": "./",
    "incremental": true,
    "skipLibCheck": true,
    "strictNullChecks": true,
    "forceConsistentCasingInFileNames": true,
    "noImplicitAny": false
  }
}
```

`backend/tsconfig.build.json`:
```json
{ "extends": "./tsconfig.json", "exclude": ["node_modules", "test", "dist", "**/*spec.ts"] }
```

`backend/nest-cli.json`:
```json
{ "$schema": "https://json.schemastore.org/nest-cli", "collection": "@nestjs/schematics", "sourceRoot": "src", "compilerOptions": { "deleteOutDir": true } }
```

`backend/.sequelizerc`:
```js
const path = require('path');

module.exports = {
  config: path.resolve('src/shared/database/config/database.js'),
  'migrations-path': path.resolve('src/shared/database/migrations'),
};
```

`backend/.env.test` (committed; contains no real secrets):
```
NODE_ENV=test
DB_HOST=localhost
DB_PORT=5433
DB_USER=postgres
DB_PASSWORD=postgres
DB_DATABASE=scanvas_test
DB_SCHEMA=public
JWT_ACCESS_SECRET=test-access-secret-0123456789abcdef0123456789
PUBLIC_BASE_URL=http://localhost:3000
THROTTLE_DISABLED=true
TRIAL_DAYS=14
TRIAL_HOSTED_QUOTA=10
UPGRADE_CONTACT=https://wa.me/200000000000
```

Run: `cd backend && npm install`
Expected: installs without errors (argon2 downloads a prebuilt binary).

- [ ] **Step 2: Database config, module and foundation migration**

`backend/src/shared/database/config/database.js`:
```js
// dotenv is only needed for local dev outside Docker; load it if available
try { require('dotenv').config(); } catch (_) {}

module.exports = {
  development: {
    username: process.env.DB_USER || 'postgres',
    password: process.env.DB_PASSWORD || '',
    database: process.env.DB_DATABASE || 'scanvas',
    host: process.env.DB_HOST || 'localhost',
    port: parseInt(process.env.DB_PORT || '5432', 10),
    dialect: 'postgres',
    schema: process.env.DB_SCHEMA || 'public',
    logging: false,
  },
};
```

`backend/src/shared/database/migrations/20261129000001-foundation.js`:
```js
'use strict';

/** @type {import('sequelize-cli').Migration} */
module.exports = {
  async up(queryInterface, Sequelize) {
    const { DataTypes } = Sequelize;
    const timestamps = {
      created_at: { type: DataTypes.DATE, allowNull: false },
      updated_at: { type: DataTypes.DATE, allowNull: false },
    };
    const userFk = (onDelete, allowNull) => ({
      type: DataTypes.UUID,
      allowNull,
      references: { model: 'users', key: 'id' },
      onUpdate: 'CASCADE',
      onDelete,
    });

    await queryInterface.createTable('users', {
      id: { type: DataTypes.UUID, primaryKey: true },
      email: { type: DataTypes.STRING(320), allowNull: false, unique: true },
      password_hash: { type: DataTypes.STRING, allowNull: true },
      google_id: { type: DataTypes.STRING, allowNull: true, unique: true },
      name: { type: DataTypes.STRING(120), allowNull: false },
      locale: { type: DataTypes.STRING(2), allowNull: false, defaultValue: 'en' },
      role: { type: DataTypes.STRING(10), allowNull: false, defaultValue: 'user' },
      plan: { type: DataTypes.STRING(10), allowNull: false, defaultValue: 'trial' },
      trial_ends_at: { type: DataTypes.DATE, allowNull: true },
      email_verified_at: { type: DataTypes.DATE, allowNull: true },
      disabled_at: { type: DataTypes.DATE, allowNull: true },
      last_active_at: { type: DataTypes.DATE, allowNull: true },
      ...timestamps,
    });
    await queryInterface.addIndex('users', ['plan', 'trial_ends_at']);

    await queryInterface.createTable('refresh_tokens', {
      id: { type: DataTypes.UUID, primaryKey: true },
      user_id: userFk('CASCADE', false),
      token_hash: { type: DataTypes.STRING(64), allowNull: false, unique: true },
      expires_at: { type: DataTypes.DATE, allowNull: false },
      revoked_at: { type: DataTypes.DATE, allowNull: true },
      ...timestamps,
    });
    await queryInterface.addIndex('refresh_tokens', ['user_id']);

    await queryInterface.createTable('email_tokens', {
      id: { type: DataTypes.UUID, primaryKey: true },
      user_id: userFk('CASCADE', false),
      purpose: { type: DataTypes.STRING(10), allowNull: false },
      token_hash: { type: DataTypes.STRING(64), allowNull: false, unique: true },
      expires_at: { type: DataTypes.DATE, allowNull: false },
      used_at: { type: DataTypes.DATE, allowNull: true },
      ...timestamps,
    });
    await queryInterface.addIndex('email_tokens', ['user_id', 'purpose']);

    await queryInterface.createTable('activity_events', {
      id: { type: DataTypes.UUID, primaryKey: true },
      user_id: userFk('SET NULL', true),
      actor_id: userFk('SET NULL', true),
      action: { type: DataTypes.STRING(40), allowNull: false },
      target_type: { type: DataTypes.STRING(30), allowNull: true },
      target_id: { type: DataTypes.STRING(64), allowNull: true },
      meta: { type: DataTypes.JSONB, allowNull: false, defaultValue: {} },
      created_at: { type: DataTypes.DATE, allowNull: false },
    });
    await queryInterface.addIndex('activity_events', ['user_id', 'created_at']);
  },

  async down(queryInterface) {
    await queryInterface.dropTable('activity_events');
    await queryInterface.dropTable('email_tokens');
    await queryInterface.dropTable('refresh_tokens');
    await queryInterface.dropTable('users');
  },
};
```

`backend/src/shared/database/models.registry.ts` (models are added by later tasks):
```ts
export const sequelizeModels: any[] = [];
```

`backend/src/shared/database/database.module.ts`:
```ts
import { Global, Module } from '@nestjs/common';
import { ConfigModule, ConfigService } from '@nestjs/config';
import { SequelizeModule } from '@nestjs/sequelize';
import { sequelizeModels } from './models.registry';

@Global()
@Module({
  imports: [
    SequelizeModule.forRootAsync({
      imports: [ConfigModule],
      inject: [ConfigService],
      useFactory: (config: ConfigService) => ({
        dialect: 'postgres',
        host: config.get('DB_HOST', 'localhost'),
        port: parseInt(config.get('DB_PORT', '5432'), 10),
        username: config.get('DB_USER', 'postgres'),
        password: config.get('DB_PASSWORD', ''),
        database: config.get('DB_DATABASE', 'scanvas'),
        schema: config.get('DB_SCHEMA', 'public'),
        models: sequelizeModels,
        autoLoadModels: true,
        synchronize: false,
        logging: false,
      }),
    }),
    SequelizeModule.forFeature(sequelizeModels),
  ],
  exports: [SequelizeModule],
})
export class DatabaseModule {}
```

- [ ] **Step 3: Public decorator, health module, app module, bootstrap**

`backend/src/auth/decorators/public.decorator.ts`:
```ts
import { SetMetadata } from '@nestjs/common';

export const IS_PUBLIC_KEY = 'isPublic';
export const Public = () => SetMetadata(IS_PUBLIC_KEY, true);
```

`backend/src/health/health.controller.ts`:
```ts
import { Controller, Get, ServiceUnavailableException } from '@nestjs/common';
import { Sequelize } from 'sequelize-typescript';
import { Public } from '../auth/decorators/public.decorator';

@Controller('health')
export class HealthController {
  constructor(private readonly sequelize: Sequelize) {}

  @Public()
  @Get()
  async check() {
    try {
      await this.sequelize.authenticate();
    } catch {
      throw new ServiceUnavailableException('Database unavailable');
    }
    return { status: 'ok' };
  }
}
```

`backend/src/health/health.module.ts`:
```ts
import { Module } from '@nestjs/common';
import { HealthController } from './health.controller';

@Module({ controllers: [HealthController] })
export class HealthModule {}
```

`backend/src/app.module.ts`:
```ts
import { Module } from '@nestjs/common';
import { ConfigModule } from '@nestjs/config';
import { ServeStaticModule } from '@nestjs/serve-static';
import { join } from 'path';
import { DatabaseModule } from './shared/database/database.module';
import { HealthModule } from './health/health.module';

@Module({
  imports: [
    ConfigModule.forRoot({ isGlobal: true }),
    ServeStaticModule.forRoot({
      rootPath: join(__dirname, '..', 'public'),
      exclude: ['/api/{*path}', '/s/{*path}', '/s-assets/{*path}'],
      serveStaticOptions: { fallthrough: true },
    }),
    DatabaseModule,
    HealthModule,
  ],
})
export class AppModule {}
```

`backend/src/bootstrap.ts`:
```ts
import { NestExpressApplication } from '@nestjs/platform-express';
import cookieParser from 'cookie-parser';

export function configureApp(app: NestExpressApplication): void {
  app.set('trust proxy', 1);
  app.use(cookieParser());
  app.setGlobalPrefix('api');

  const corsOrigin = process.env.CORS_ORIGIN;
  app.enableCors({
    origin: (origin, callback) => {
      if (!origin || /^https?:\/\/(localhost|127\.0\.0\.1)(:\d+)?$/.test(origin)) return callback(null, true);
      callback(null, Boolean(corsOrigin) && origin === corsOrigin);
    },
    credentials: true,
  });
}
```

`backend/src/main.ts`:
```ts
import { NestFactory } from '@nestjs/core';
import { NestExpressApplication } from '@nestjs/platform-express';
import { AppModule } from './app.module';
import { configureApp } from './bootstrap';

async function bootstrap() {
  const app = await NestFactory.create<NestExpressApplication>(AppModule);
  configureApp(app);
  const port = process.env.PORT ?? 3000;
  await app.listen(port);
  console.log(`Scanvas API running on http://localhost:${port}`);
}
bootstrap();
```

- [ ] **Step 4: Integration test harness**

`backend/test/jest-int.json`:
```json
{
  "moduleFileExtensions": ["js", "json", "ts"],
  "rootDir": "..",
  "testRegex": "test/.*\\.int-spec\\.ts$",
  "transform": { "^.+\\.(t|j)s$": "ts-jest" },
  "testEnvironment": "node",
  "globalSetup": "<rootDir>/test/global-setup.ts",
  "setupFiles": ["<rootDir>/test/load-env.ts"]
}
```

`backend/test/load-env.ts`:
```ts
import * as dotenv from 'dotenv';
import { join } from 'path';

dotenv.config({ path: join(__dirname, '..', '.env.test'), override: true, quiet: true });
```

`backend/test/global-setup.ts`:
```ts
import { execSync } from 'child_process';
import * as dotenv from 'dotenv';
import { join } from 'path';

export default async function globalSetup() {
  dotenv.config({ path: join(__dirname, '..', '.env.test'), override: true, quiet: true });
  execSync('npx sequelize-cli db:migrate --env development', {
    cwd: join(__dirname, '..'),
    env: process.env,
    stdio: 'inherit',
  });
}
```

`backend/test/utils/fake-mail.ts`:
```ts
export interface SentMail {
  to: string;
  subject: string;
  text: string;
  html: string;
}

export class FakeMailService {
  sent: SentMail[] = [];

  async send(message: SentMail): Promise<boolean> {
    this.sent.push(message);
    return true;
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
```

`backend/test/utils/test-app.ts` (the `MailService` override is added in Task 5; until then the harness has nothing to override):
```ts
import { Test } from '@nestjs/testing';
import { NestExpressApplication } from '@nestjs/platform-express';
import { Sequelize } from 'sequelize-typescript';
import request from 'supertest';
import { AppModule } from '../../src/app.module';
import { configureApp } from '../../src/bootstrap';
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
  const builder = Test.createTestingModule({ imports: [AppModule] });
  const moduleRef = await builder.compile();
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
    'TRUNCATE users, refresh_tokens, email_tokens, activity_events RESTART IDENTITY CASCADE',
  );
}
```

- [ ] **Step 5: Write the health test**

`backend/test/health.int-spec.ts`:
```ts
import { createTestApp, TestContext } from './utils/test-app';

describe('GET /api/health', () => {
  let ctx: TestContext;
  beforeAll(async () => { ctx = await createTestApp(); });
  afterAll(async () => { await ctx.close(); });

  it('reports ok when the database is reachable', async () => {
    const res = await ctx.http().get('/api/health');
    expect(res.status).toBe(200);
    expect(res.body).toEqual({ status: 'ok' });
  });
});
```

- [ ] **Step 6: Start the test database and run the test**

Run: `wsl -e docker run -d --name scanvas-test-pg -p 5433:5432 -e POSTGRES_PASSWORD=postgres -e POSTGRES_DB=scanvas_test postgres:16-alpine` (skip if it exists; then `wsl -e docker start scanvas-test-pg`)
Run: `cd backend && npm run test:int -- health`
Expected: migration runs ("20261129000001-foundation: migrated"), 1 test PASS.

- [ ] **Step 7: Build check and commit**

Run: `cd backend && npm run build`
Expected: exits 0, `dist/main.js` exists.

```bash
git add .gitignore backend
git commit -m "feat: backend skeleton with health endpoint and integration test harness"
```

---

### Task 2: Consistent error format and validation

**Files:**
- Create: `backend/src/shared/errors/app-error.ts`, `backend/src/shared/errors/http-exception.filter.ts`, `backend/src/shared/errors/validation.ts`
- Modify: `backend/src/bootstrap.ts`
- Test: `backend/src/shared/errors/http-exception.filter.spec.ts`, `backend/src/shared/errors/validation.spec.ts`

**Interfaces:**
- Produces: `class AppError extends HttpException { constructor(code: string, status: number, message?: string, fields?: Record<string,string>) ; readonly code: string; readonly fields?: Record<string,string> }`; `HttpExceptionFilter`; `validationPipe(): ValidationPipe`. Every later task throws `AppError` for expected failures.

- [ ] **Step 1: Write failing tests**

`backend/src/shared/errors/http-exception.filter.spec.ts`:
```ts
import { ArgumentsHost, HttpException, NotFoundException } from '@nestjs/common';
import { ThrottlerException } from '@nestjs/throttler';
import { AppError } from './app-error';
import { HttpExceptionFilter } from './http-exception.filter';

function run(exception: unknown) {
  const res: any = { headersSent: false, status: jest.fn().mockReturnThis(), json: jest.fn() };
  const host = { switchToHttp: () => ({ getResponse: () => res, getRequest: () => ({ url: '/api/x' }) }) } as unknown as ArgumentsHost;
  new HttpExceptionFilter().catch(exception, host);
  return { status: res.status.mock.calls[0][0], body: res.json.mock.calls[0][0] };
}

describe('HttpExceptionFilter', () => {
  it('renders AppError with code, message and fields', () => {
    const out = run(new AppError('EMAIL_TAKEN', 409, 'Email already registered', { email: 'taken' }));
    expect(out).toEqual({ status: 409, body: { error: { code: 'EMAIL_TAKEN', message: 'Email already registered', fields: { email: 'taken' } } } });
  });

  it('maps framework exceptions to stable codes', () => {
    expect(run(new NotFoundException()).body.error.code).toBe('NOT_FOUND');
    expect(run(new ThrottlerException()).status).toBe(429);
    expect(run(new ThrottlerException()).body.error.code).toBe('TOO_MANY_REQUESTS');
    expect(run(new HttpException('x', 418)).body.error.code).toBe('HTTP_418');
  });

  it('hides unknown errors behind INTERNAL', () => {
    const out = run(new Error('db password is hunter2'));
    expect(out.status).toBe(500);
    expect(out.body).toEqual({ error: { code: 'INTERNAL', message: 'Something went wrong' } });
  });
});
```

`backend/src/shared/errors/validation.spec.ts`:
```ts
import { IsEmail, MaxLength } from 'class-validator';
import { AppError } from './app-error';
import { validationPipe } from './validation';

class Dto {
  @IsEmail() email!: string;
  @MaxLength(3) name!: string;
}

describe('validationPipe', () => {
  it('throws VALIDATION_FAILED with a message per field', async () => {
    const pipe = validationPipe();
    await expect(
      pipe.transform({ email: 'nope', name: 'toolong' }, { type: 'body', metatype: Dto }),
    ).rejects.toMatchObject({ code: 'VALIDATION_FAILED' });
    try {
      await pipe.transform({ email: 'nope', name: 'toolong' }, { type: 'body', metatype: Dto });
    } catch (e) {
      expect(e).toBeInstanceOf(AppError);
      expect(Object.keys((e as AppError).fields!)).toEqual(['email', 'name']);
    }
  });
});
```

- [ ] **Step 2: Run to verify failure**

Run: `cd backend && npx jest src/shared/errors`
Expected: FAIL — cannot find module `./app-error`.

- [ ] **Step 3: Implement**

`backend/src/shared/errors/app-error.ts`:
```ts
import { HttpException } from '@nestjs/common';

export class AppError extends HttpException {
  constructor(
    public readonly code: string,
    status: number,
    message?: string,
    public readonly fields?: Record<string, string>,
  ) {
    super({ code, message: message ?? code, fields }, status);
  }
}
```

`backend/src/shared/errors/http-exception.filter.ts`:
```ts
import { ArgumentsHost, Catch, ExceptionFilter, HttpException, Logger } from '@nestjs/common';
import { AppError } from './app-error';

const CODES: Record<number, string> = {
  400: 'BAD_REQUEST',
  401: 'UNAUTHENTICATED',
  403: 'FORBIDDEN',
  404: 'NOT_FOUND',
  409: 'CONFLICT',
  413: 'PAYLOAD_TOO_LARGE',
  429: 'TOO_MANY_REQUESTS',
  503: 'SERVICE_UNAVAILABLE',
};

@Catch()
export class HttpExceptionFilter implements ExceptionFilter {
  private readonly logger = new Logger('Errors');

  catch(exception: unknown, host: ArgumentsHost) {
    const res = host.switchToHttp().getResponse();
    if (res.headersSent) return;

    if (exception instanceof AppError) {
      const error: Record<string, unknown> = { code: exception.code, message: exception.message };
      if (exception.fields) error.fields = exception.fields;
      return res.status(exception.getStatus()).json({ error });
    }

    if (exception instanceof HttpException) {
      const status = exception.getStatus();
      const body = exception.getResponse();
      const message = typeof body === 'string' ? body : ((body as any).message ?? exception.message);
      return res.status(status).json({
        error: { code: CODES[status] ?? `HTTP_${status}`, message: Array.isArray(message) ? message.join(', ') : String(message) },
      });
    }

    const req = host.switchToHttp().getRequest();
    this.logger.error(`Unhandled error on ${req?.url}`, (exception as Error)?.stack ?? String(exception));
    return res.status(500).json({ error: { code: 'INTERNAL', message: 'Something went wrong' } });
  }
}
```

`backend/src/shared/errors/validation.ts`:
```ts
import { ValidationError, ValidationPipe } from '@nestjs/common';
import { AppError } from './app-error';

export function validationPipe(): ValidationPipe {
  return new ValidationPipe({
    whitelist: true,
    transform: true,
    transformOptions: { enableImplicitConversion: true },
    exceptionFactory: (errors: ValidationError[]) => {
      const fields: Record<string, string> = {};
      for (const e of errors) {
        fields[e.property] = Object.values(e.constraints ?? {})[0] ?? 'invalid';
      }
      return new AppError('VALIDATION_FAILED', 400, 'Invalid input', fields);
    },
  });
}
```

Modify `backend/src/bootstrap.ts` — add imports and two lines after `setGlobalPrefix`:
```ts
import { HttpExceptionFilter } from './shared/errors/http-exception.filter';
import { validationPipe } from './shared/errors/validation';
// ...inside configureApp, after app.setGlobalPrefix('api'):
  app.useGlobalPipes(validationPipe());
  app.useGlobalFilters(new HttpExceptionFilter());
```

- [ ] **Step 4: Run tests**

Run: `cd backend && npx jest src/shared/errors`
Expected: 4 tests PASS.

- [ ] **Step 5: Commit**

```bash
git add backend/src/shared/errors backend/src/bootstrap.ts
git commit -m "feat: consistent API error format and validation errors"
```

---

### Task 3: Users and activity log

**Files:**
- Create: `backend/src/users/user.types.ts`, `backend/src/users/user.entity.ts`, `backend/src/users/users.service.ts`, `backend/src/users/public-user.ts`, `backend/src/users/users.module.ts`
- Create: `backend/src/activity/activity-event.entity.ts`, `backend/src/activity/activity.service.ts`, `backend/src/activity/activity.module.ts`
- Modify: `backend/src/shared/database/models.registry.ts`, `backend/src/app.module.ts`
- Test: `backend/test/users-activity.int-spec.ts`

**Interfaces:**
- Produces:
  - `type Plan = 'trial'|'paid'|'expired'`, `type Role = 'user'|'admin'`, `type Locale = 'ar'|'en'`
  - `class User` (fields: `id, email, passwordHash, googleId, name, locale, role, plan, trialEndsAt, emailVerifiedAt, disabledAt, lastActiveAt, createdAt, updatedAt`)
  - `UsersService`: `findById(id): Promise<User|null>`, `findByEmail(email): Promise<User|null>` (normalises), `create(attrs: CreateUserAttrs): Promise<User>`, `updateProfile(user: User, changes: {name?: string; locale?: Locale}): Promise<User>`, `touchActive(user: User): Promise<void>`
  - `normalizeEmail(email: string): string`
  - `toPublicUser(user: User): PublicUser` with `PublicUser = { id, email, name, locale, role, plan, trialEndsAt: string|null, emailVerified: boolean }`
  - `ActivityService.record(input: { userId?: string|null; actorId?: string|null; action: ActivityAction; targetType?: string; targetId?: string; meta?: Record<string, unknown> }): Promise<void>` — never throws.
  - `type ActivityAction` — the union of actions listed in spec §5.

- [ ] **Step 1: Write the failing test**

`backend/test/users-activity.int-spec.ts`:
```ts
import { ActivityEvent } from '../src/activity/activity-event.entity';
import { ActivityService } from '../src/activity/activity.service';
import { toPublicUser } from '../src/users/public-user';
import { UsersService } from '../src/users/users.service';
import { createTestApp, resetDb, TestContext } from './utils/test-app';

describe('UsersService and ActivityService', () => {
  let ctx: TestContext;
  let users: UsersService;
  let activity: ActivityService;

  beforeAll(async () => {
    ctx = await createTestApp();
    users = ctx.app.get(UsersService);
    activity = ctx.app.get(ActivityService);
  });
  beforeEach(() => resetDb(ctx.sequelize));
  afterAll(() => ctx.close());

  it('creates a user with trial defaults and finds it by email in any case', async () => {
    const user = await users.create({ email: ' Ana@Example.COM ', name: 'Ana', passwordHash: 'h' });
    expect(user.email).toBe('ana@example.com');
    expect(user.plan).toBe('trial');
    expect(user.role).toBe('user');
    expect(user.locale).toBe('en');
    expect(user.trialEndsAt).toBeNull();
    expect((await users.findByEmail('ANA@example.com'))?.id).toBe(user.id);
  });

  it('exposes only safe fields publicly', async () => {
    const user = await users.create({ email: 'b@x.com', name: 'B', passwordHash: 'secret-hash' });
    const pub = toPublicUser(user);
    expect(pub).toEqual({
      id: user.id, email: 'b@x.com', name: 'B', locale: 'en', role: 'user', plan: 'trial',
      trialEndsAt: null, emailVerified: false,
    });
    expect(JSON.stringify(pub)).not.toContain('secret-hash');
  });

  it('records activity events and swallows recording errors', async () => {
    const user = await users.create({ email: 'c@x.com', name: 'C', passwordHash: 'h' });
    await activity.record({ userId: user.id, action: 'signup', meta: { via: 'email' } });
    const rows = await ActivityEvent.findAll({ where: { userId: user.id } });
    expect(rows).toHaveLength(1);
    expect(rows[0].action).toBe('signup');
    expect(rows[0].meta).toEqual({ via: 'email' });

    await expect(activity.record({ userId: 'not-a-uuid', action: 'login' })).resolves.toBeUndefined();
  });
});
```

- [ ] **Step 2: Run to verify failure**

Run: `cd backend && npm run test:int -- users-activity`
Expected: FAIL — cannot find module `../src/activity/activity-event.entity`.

- [ ] **Step 3: Implement users**

`backend/src/users/user.types.ts`:
```ts
export type Plan = 'trial' | 'paid' | 'expired';
export type Role = 'user' | 'admin';
export type Locale = 'ar' | 'en';
export const LOCALES: Locale[] = ['ar', 'en'];
```

`backend/src/users/user.entity.ts`:
```ts
import { Column, DataType, Default, Model, PrimaryKey, Table } from 'sequelize-typescript';
import type { Locale, Plan, Role } from './user.types';

@Table({ tableName: 'users', underscored: true })
export class User extends Model {
  @PrimaryKey
  @Default(DataType.UUIDV4)
  @Column(DataType.UUID)
  declare id: string;

  @Column({ type: DataType.STRING(320), allowNull: false, unique: true })
  declare email: string;

  @Column({ type: DataType.STRING, allowNull: true })
  declare passwordHash: string | null;

  @Column({ type: DataType.STRING, allowNull: true })
  declare googleId: string | null;

  @Column({ type: DataType.STRING(120), allowNull: false })
  declare name: string;

  @Default('en')
  @Column({ type: DataType.STRING(2), allowNull: false })
  declare locale: Locale;

  @Default('user')
  @Column({ type: DataType.STRING(10), allowNull: false })
  declare role: Role;

  @Default('trial')
  @Column({ type: DataType.STRING(10), allowNull: false })
  declare plan: Plan;

  @Column({ type: DataType.DATE, allowNull: true })
  declare trialEndsAt: Date | null;

  @Column({ type: DataType.DATE, allowNull: true })
  declare emailVerifiedAt: Date | null;

  @Column({ type: DataType.DATE, allowNull: true })
  declare disabledAt: Date | null;

  @Column({ type: DataType.DATE, allowNull: true })
  declare lastActiveAt: Date | null;

  declare createdAt: Date;
  declare updatedAt: Date;
}
```

`backend/src/users/users.service.ts`:
```ts
import { Injectable } from '@nestjs/common';
import { InjectModel } from '@nestjs/sequelize';
import { User } from './user.entity';
import type { Locale, Plan, Role } from './user.types';

export interface CreateUserAttrs {
  email: string;
  name: string;
  passwordHash?: string | null;
  googleId?: string | null;
  locale?: Locale;
  role?: Role;
  plan?: Plan;
  emailVerifiedAt?: Date | null;
  trialEndsAt?: Date | null;
}

export function normalizeEmail(email: string): string {
  return email.trim().toLowerCase();
}

@Injectable()
export class UsersService {
  constructor(@InjectModel(User) private readonly users: typeof User) {}

  findById(id: string): Promise<User | null> {
    return this.users.findByPk(id);
  }

  findByEmail(email: string): Promise<User | null> {
    return this.users.findOne({ where: { email: normalizeEmail(email) } });
  }

  create(attrs: CreateUserAttrs): Promise<User> {
    return this.users.create({ ...attrs, email: normalizeEmail(attrs.email), name: attrs.name.trim() } as any);
  }

  async updateProfile(user: User, changes: { name?: string; locale?: Locale }): Promise<User> {
    if (changes.name !== undefined) user.name = changes.name.trim();
    if (changes.locale !== undefined) user.locale = changes.locale;
    return user.save();
  }

  async touchActive(user: User): Promise<void> {
    user.lastActiveAt = new Date();
    await user.save();
  }
}
```

`backend/src/users/public-user.ts`:
```ts
import { User } from './user.entity';
import type { Locale, Plan, Role } from './user.types';

export interface PublicUser {
  id: string;
  email: string;
  name: string;
  locale: Locale;
  role: Role;
  plan: Plan;
  trialEndsAt: string | null;
  emailVerified: boolean;
}

export function toPublicUser(user: User): PublicUser {
  return {
    id: user.id,
    email: user.email,
    name: user.name,
    locale: user.locale,
    role: user.role,
    plan: user.plan,
    trialEndsAt: user.trialEndsAt ? user.trialEndsAt.toISOString() : null,
    emailVerified: Boolean(user.emailVerifiedAt),
  };
}
```

`backend/src/users/users.module.ts`:
```ts
import { Module } from '@nestjs/common';
import { UsersService } from './users.service';

@Module({ providers: [UsersService], exports: [UsersService] })
export class UsersModule {}
```

- [ ] **Step 4: Implement activity**

`backend/src/activity/activity-event.entity.ts`:
```ts
import { Column, DataType, Default, Model, PrimaryKey, Table } from 'sequelize-typescript';

export type ActivityAction =
  | 'signup' | 'email.verify' | 'login' | 'logout' | 'password.reset'
  | 'qr.create' | 'qr.update' | 'qr.delete' | 'qr.download' | 'qr.toggle'
  | 'page.update' | 'upload.create' | 'style.save'
  | 'plan.trial_expired'
  | 'admin.plan_change' | 'admin.trial_extend' | 'admin.qr_disable' | 'admin.user_disable' | 'admin.report_resolve';

@Table({ tableName: 'activity_events', underscored: true, updatedAt: false })
export class ActivityEvent extends Model {
  @PrimaryKey
  @Default(DataType.UUIDV4)
  @Column(DataType.UUID)
  declare id: string;

  @Column({ type: DataType.UUID, allowNull: true })
  declare userId: string | null;

  @Column({ type: DataType.UUID, allowNull: true })
  declare actorId: string | null;

  @Column({ type: DataType.STRING(40), allowNull: false })
  declare action: ActivityAction;

  @Column({ type: DataType.STRING(30), allowNull: true })
  declare targetType: string | null;

  @Column({ type: DataType.STRING(64), allowNull: true })
  declare targetId: string | null;

  @Default({})
  @Column({ type: DataType.JSONB, allowNull: false })
  declare meta: Record<string, unknown>;

  declare createdAt: Date;
}
```

`backend/src/activity/activity.service.ts`:
```ts
import { Injectable, Logger } from '@nestjs/common';
import { InjectModel } from '@nestjs/sequelize';
import { ActivityAction, ActivityEvent } from './activity-event.entity';

export interface RecordActivityInput {
  userId?: string | null;
  actorId?: string | null;
  action: ActivityAction;
  targetType?: string;
  targetId?: string;
  meta?: Record<string, unknown>;
}

@Injectable()
export class ActivityService {
  private readonly logger = new Logger(ActivityService.name);

  constructor(@InjectModel(ActivityEvent) private readonly events: typeof ActivityEvent) {}

  async record(input: RecordActivityInput): Promise<void> {
    try {
      await this.events.create({
        userId: input.userId ?? null,
        actorId: input.actorId ?? null,
        action: input.action,
        targetType: input.targetType ?? null,
        targetId: input.targetId ?? null,
        meta: input.meta ?? {},
      } as any);
    } catch (err) {
      this.logger.error(`Failed to record activity ${input.action}`, (err as Error).stack);
    }
  }
}
```

`backend/src/activity/activity.module.ts`:
```ts
import { Module } from '@nestjs/common';
import { ActivityService } from './activity.service';

@Module({ providers: [ActivityService], exports: [ActivityService] })
export class ActivityModule {}
```

Replace `backend/src/shared/database/models.registry.ts`:
```ts
import { ActivityEvent } from '../../activity/activity-event.entity';
import { User } from '../../users/user.entity';

export const sequelizeModels = [User, ActivityEvent];
```

Modify `backend/src/app.module.ts` — add `UsersModule` and `ActivityModule` to `imports` (after `DatabaseModule`):
```ts
import { ActivityModule } from './activity/activity.module';
import { UsersModule } from './users/users.module';
// imports: [..., DatabaseModule, HealthModule, UsersModule, ActivityModule]
```

- [ ] **Step 5: Run tests**

Run: `cd backend && npm run test:int -- users-activity`
Expected: 3 tests PASS.

- [ ] **Step 6: Commit**

```bash
git add backend/src/users backend/src/activity backend/src/shared/database/models.registry.ts backend/src/app.module.ts backend/test/users-activity.int-spec.ts
git commit -m "feat: users and activity log"
```

---

### Task 4: Plan rules

**Files:**
- Create: `backend/src/plans/plan-rules.ts`, `backend/src/plans/plans.service.ts`, `backend/src/plans/plans.module.ts`
- Modify: `backend/src/app.module.ts`
- Test: `backend/src/plans/plan-rules.spec.ts`, `backend/src/plans/plans.service.spec.ts`

**Interfaces:**
- Consumes: `Plan`, `Role` from Task 3; `AppError` from Task 2.
- Produces:
  - `interface PlanSubject { plan: Plan; emailVerifiedAt: Date|null; disabledAt: Date|null }`
  - `type Decision = { ok: true } | { ok: false; code: 'EMAIL_NOT_VERIFIED'|'PLAN_LOCKED'|'QUOTA_REACHED'|'ACCOUNT_DISABLED' }`
  - `hostedQuota(subject, trialQuota): number | null` (null = unlimited)
  - `canCreateHosted(subject, hostedCount, trialQuota): Decision`
  - `canEdit(subject): Decision`
  - `canHideFooter(subject): boolean`
  - `PlansService`: `assertCanCreateHosted(user, hostedCount): void`, `assertCanEdit(user): void`, `canHideFooter(user): boolean`, `trialEndFrom(start: Date): Date`, `readonly trialHostedQuota: number`, `readonly trialDays: number`. Assertions throw `AppError(code, 403)`.

- [ ] **Step 1: Write failing tests**

`backend/src/plans/plan-rules.spec.ts`:
```ts
import { canCreateHosted, canEdit, canHideFooter, hostedQuota, PlanSubject } from './plan-rules';

const verified = new Date('2026-01-01');
const s = (plan: PlanSubject['plan'], extra: Partial<PlanSubject> = {}): PlanSubject => ({
  plan, emailVerifiedAt: verified, disabledAt: null, ...extra,
});

describe('plan rules (spec §2 table)', () => {
  it('quota: trial = configured, paid = unlimited, expired = 0', () => {
    expect(hostedQuota(s('trial'), 10)).toBe(10);
    expect(hostedQuota(s('paid'), 10)).toBeNull();
    expect(hostedQuota(s('expired'), 10)).toBe(0);
  });

  it('create hosted: trial under quota ok, at quota QUOTA_REACHED', () => {
    expect(canCreateHosted(s('trial'), 9, 10)).toEqual({ ok: true });
    expect(canCreateHosted(s('trial'), 10, 10)).toEqual({ ok: false, code: 'QUOTA_REACHED' });
  });

  it('create hosted: paid unlimited, expired locked', () => {
    expect(canCreateHosted(s('paid'), 5000, 10)).toEqual({ ok: true });
    expect(canCreateHosted(s('expired'), 0, 10)).toEqual({ ok: false, code: 'PLAN_LOCKED' });
  });

  it('create hosted: unverified email blocked, disabled blocked first', () => {
    expect(canCreateHosted(s('trial', { emailVerifiedAt: null }), 0, 10)).toEqual({ ok: false, code: 'EMAIL_NOT_VERIFIED' });
    expect(canCreateHosted(s('paid', { disabledAt: new Date() }), 0, 10)).toEqual({ ok: false, code: 'ACCOUNT_DISABLED' });
  });

  it('edit: trial and paid ok, expired locked, disabled refused', () => {
    expect(canEdit(s('trial'))).toEqual({ ok: true });
    expect(canEdit(s('paid'))).toEqual({ ok: true });
    expect(canEdit(s('expired'))).toEqual({ ok: false, code: 'PLAN_LOCKED' });
    expect(canEdit(s('paid', { disabledAt: new Date() }))).toEqual({ ok: false, code: 'ACCOUNT_DISABLED' });
  });

  it('footer can be hidden on paid only', () => {
    expect(canHideFooter(s('paid'))).toBe(true);
    expect(canHideFooter(s('trial'))).toBe(false);
    expect(canHideFooter(s('expired'))).toBe(false);
  });
});
```

`backend/src/plans/plans.service.spec.ts`:
```ts
import { ConfigService } from '@nestjs/config';
import { AppError } from '../shared/errors/app-error';
import { PlansService } from './plans.service';

const config = (values: Record<string, string>) => ({ get: (k: string, d?: string) => values[k] ?? d }) as unknown as ConfigService;

describe('PlansService', () => {
  const service = new PlansService(config({ TRIAL_DAYS: '14', TRIAL_HOSTED_QUOTA: '3' }));
  const user = { plan: 'trial', emailVerifiedAt: new Date(), disabledAt: null } as any;

  it('reads limits from config with defaults', () => {
    expect(service.trialHostedQuota).toBe(3);
    expect(new PlansService(config({})).trialHostedQuota).toBe(10);
    expect(new PlansService(config({})).trialDays).toBe(14);
  });

  it('computes trial end', () => {
    expect(service.trialEndFrom(new Date('2026-01-01T00:00:00Z')).toISOString()).toBe('2026-01-15T00:00:00.000Z');
  });

  it('throws a 403 AppError carrying the decision code', () => {
    expect(() => service.assertCanCreateHosted(user, 3)).toThrow(AppError);
    try {
      service.assertCanCreateHosted(user, 3);
    } catch (e) {
      expect((e as AppError).code).toBe('QUOTA_REACHED');
      expect((e as AppError).getStatus()).toBe(403);
    }
    expect(() => service.assertCanEdit({ ...user, plan: 'expired' })).toThrow('Your trial ended');
  });
});
```

- [ ] **Step 2: Run to verify failure**

Run: `cd backend && npx jest src/plans`
Expected: FAIL — cannot find module `./plan-rules`.

- [ ] **Step 3: Implement**

`backend/src/plans/plan-rules.ts`:
```ts
import type { Plan } from '../users/user.types';

export interface PlanSubject {
  plan: Plan;
  emailVerifiedAt: Date | null;
  disabledAt: Date | null;
}

export type DenyCode = 'EMAIL_NOT_VERIFIED' | 'PLAN_LOCKED' | 'QUOTA_REACHED' | 'ACCOUNT_DISABLED';
export type Decision = { ok: true } | { ok: false; code: DenyCode };

const OK: Decision = { ok: true };
const deny = (code: DenyCode): Decision => ({ ok: false, code });

export function hostedQuota(subject: PlanSubject, trialQuota: number): number | null {
  if (subject.plan === 'paid') return null;
  if (subject.plan === 'trial') return trialQuota;
  return 0;
}

export function canEdit(subject: PlanSubject): Decision {
  if (subject.disabledAt) return deny('ACCOUNT_DISABLED');
  if (subject.plan === 'expired') return deny('PLAN_LOCKED');
  return OK;
}

export function canCreateHosted(subject: PlanSubject, hostedCount: number, trialQuota: number): Decision {
  const edit = canEdit(subject);
  if (!edit.ok) return edit;
  if (!subject.emailVerifiedAt) return deny('EMAIL_NOT_VERIFIED');
  const quota = hostedQuota(subject, trialQuota);
  if (quota !== null && hostedCount >= quota) return deny('QUOTA_REACHED');
  return OK;
}

export function canHideFooter(subject: PlanSubject): boolean {
  return subject.plan === 'paid' && !subject.disabledAt;
}
```

`backend/src/plans/plans.service.ts`:
```ts
import { Injectable } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { AppError } from '../shared/errors/app-error';
import { canCreateHosted, canEdit, canHideFooter, Decision, DenyCode, PlanSubject } from './plan-rules';

const MESSAGES: Record<DenyCode, string> = {
  EMAIL_NOT_VERIFIED: 'Please verify your email first',
  PLAN_LOCKED: 'Your trial ended. Contact us to upgrade',
  QUOTA_REACHED: 'You reached the number of hosted codes on your plan',
  ACCOUNT_DISABLED: 'This account is disabled',
};

const DAY_MS = 24 * 60 * 60 * 1000;

@Injectable()
export class PlansService {
  readonly trialHostedQuota: number;
  readonly trialDays: number;

  constructor(config: ConfigService) {
    this.trialHostedQuota = parseInt(config.get('TRIAL_HOSTED_QUOTA', '10'), 10);
    this.trialDays = parseInt(config.get('TRIAL_DAYS', '14'), 10);
  }

  trialEndFrom(start: Date): Date {
    return new Date(start.getTime() + this.trialDays * DAY_MS);
  }

  assertCanCreateHosted(user: PlanSubject, hostedCount: number): void {
    this.assert(canCreateHosted(user, hostedCount, this.trialHostedQuota));
  }

  assertCanEdit(user: PlanSubject): void {
    this.assert(canEdit(user));
  }

  canHideFooter(user: PlanSubject): boolean {
    return canHideFooter(user);
  }

  private assert(decision: Decision): void {
    if (!decision.ok) throw new AppError(decision.code, 403, MESSAGES[decision.code]);
  }
}
```

`backend/src/plans/plans.module.ts`:
```ts
import { Module } from '@nestjs/common';
import { PlansService } from './plans.service';

@Module({ providers: [PlansService], exports: [PlansService] })
export class PlansModule {}
```

Modify `backend/src/app.module.ts`: add `PlansModule` to `imports`.

- [ ] **Step 4: Run tests**

Run: `cd backend && npx jest src/plans`
Expected: 9 tests PASS.

- [ ] **Step 5: Commit**

```bash
git add backend/src/plans backend/src/app.module.ts
git commit -m "feat: plan rules for trial, paid and expired accounts"
```

---

### Task 5: Mail service and bilingual templates

**Files:**
- Create: `backend/src/mail/mail.service.ts`, `backend/src/mail/templates.ts`, `backend/src/mail/mail.module.ts`
- Modify: `backend/src/app.module.ts`, `backend/test/utils/test-app.ts`
- Test: `backend/src/mail/mail.service.spec.ts`, `backend/src/mail/templates.spec.ts`

**Interfaces:**
- Produces:
  - `MAIL_TRANSPORT` injection token; provider value `{ sendMail(opts): Promise<unknown> } | null` (null = log-only dev mode when `SMTP_HOST` is empty)
  - `interface MailMessage { to: string; subject: string; text: string; html: string }`
  - `MailService.send(message: MailMessage): Promise<boolean>` — retries 3 times, never throws, returns false on final failure; `retryDelayMs` public field (default 500)
  - `verifyEmailMessage(locale: Locale, name: string, link: string): Omit<MailMessage,'to'>`
  - `resetPasswordMessage(locale: Locale, name: string, link: string): Omit<MailMessage,'to'>`
  - `MailModule` is `@Global()`.

- [ ] **Step 1: Write failing tests**

`backend/src/mail/mail.service.spec.ts`:
```ts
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
```

`backend/src/mail/templates.spec.ts`:
```ts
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
```

- [ ] **Step 2: Run to verify failure**

Run: `cd backend && npx jest src/mail`
Expected: FAIL — cannot find module `./mail.service`.

- [ ] **Step 3: Implement**

`backend/src/mail/templates.ts`:
```ts
import type { Locale } from '../users/user.types';
import type { MailMessage } from './mail.service';

type Content = Omit<MailMessage, 'to'>;

export function escapeHtml(value: string): string {
  return value
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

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
```

`backend/src/mail/mail.service.ts`:
```ts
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
```

`backend/src/mail/mail.module.ts`:
```ts
import { Global, Module } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import * as nodemailer from 'nodemailer';
import { MAIL_TRANSPORT, MailService } from './mail.service';

@Global()
@Module({
  providers: [
    {
      provide: MAIL_TRANSPORT,
      inject: [ConfigService],
      useFactory: (config: ConfigService) => {
        const host = config.get<string>('SMTP_HOST');
        if (!host) return null;
        const port = parseInt(config.get('SMTP_PORT', '587'), 10);
        const user = config.get<string>('SMTP_USER');
        return nodemailer.createTransport({
          host,
          port,
          secure: port === 465,
          auth: user ? { user, pass: config.get<string>('SMTP_PASS') } : undefined,
        });
      },
    },
    MailService,
  ],
  exports: [MailService],
})
export class MailModule {}
```

Modify `backend/src/app.module.ts`: add `MailModule` to `imports`.

Modify `backend/test/utils/test-app.ts` — import `MailService` and override it with the fake:
```ts
import { MailService } from '../../src/mail/mail.service';
// replace the two builder lines with:
  const moduleRef = await Test.createTestingModule({ imports: [AppModule] })
    .overrideProvider(MailService)
    .useValue(mail)
    .compile();
```

- [ ] **Step 4: Run tests**

Run: `cd backend && npx jest src/mail && npm run test:int`
Expected: 7 unit tests PASS; all integration tests still PASS.

- [ ] **Step 5: Commit**

```bash
git add backend/src/mail backend/src/app.module.ts backend/test/utils/test-app.ts
git commit -m "feat: mail service with retries and bilingual templates"
```

---

### Task 6: Passwords, refresh tokens and email tokens

**Files:**
- Create: `backend/src/auth/password.ts`, `backend/src/auth/crypto.ts`
- Create: `backend/src/auth/entities/refresh-token.entity.ts`, `backend/src/auth/entities/email-token.entity.ts`
- Create: `backend/src/auth/tokens.service.ts`, `backend/src/auth/email-tokens.service.ts`, `backend/src/auth/auth.module.ts`
- Modify: `backend/src/shared/database/models.registry.ts`, `backend/src/app.module.ts`
- Test: `backend/src/auth/password.spec.ts`, `backend/test/tokens.int-spec.ts`

**Interfaces:**
- Produces:
  - `hashPassword(plain: string): Promise<string>`, `verifyPassword(hash: string, plain: string): Promise<boolean>` (never throws; false on malformed hash)
  - `randomToken(): string` (32 bytes base64url), `sha256(value: string): string` (hex)
  - `TokensService`: `signAccess(user: {id: string}): string`, `verifyAccess(token: string): Promise<{ sub: string }>`, `createRefresh(userId: string): Promise<string>`, `rotate(raw: string): Promise<{ userId: string; refresh: string }>` (throws `UNAUTHENTICATED` 401 or `REFRESH_REUSED` 401), `revoke(raw: string): Promise<string|null>` (returns userId), `revokeAll(userId: string): Promise<void>`
  - `EmailTokensService`: `create(userId: string, purpose: 'verify'|'reset'): Promise<string>`, `consume(raw: string, purpose): Promise<string>` (returns userId; throws `INVALID_TOKEN` 400)
  - `AuthModule` registers `JwtModule.register({})`.

- [ ] **Step 1: Write failing tests**

`backend/src/auth/password.spec.ts`:
```ts
import { hashPassword, verifyPassword } from './password';
import { randomToken, sha256 } from './crypto';

describe('password hashing', () => {
  it('hashes with argon2id and verifies', async () => {
    const hash = await hashPassword('correct horse');
    expect(hash.startsWith('$argon2id$')).toBe(true);
    await expect(verifyPassword(hash, 'correct horse')).resolves.toBe(true);
    await expect(verifyPassword(hash, 'wrong')).resolves.toBe(false);
  });

  it('returns false for a malformed hash instead of throwing', async () => {
    await expect(verifyPassword('not-a-hash', 'x')).resolves.toBe(false);
  });
});

describe('token helpers', () => {
  it('makes url-safe random tokens and stable hex hashes', () => {
    const t = randomToken();
    expect(t).toMatch(/^[A-Za-z0-9_-]{43}$/);
    expect(randomToken()).not.toBe(t);
    expect(sha256('abc')).toBe('ba7816bf8f01cfea414140de5dae2223b00361a396177a9cb410ff61f20015ad');
  });
});
```

`backend/test/tokens.int-spec.ts`:
```ts
import { RefreshToken } from '../src/auth/entities/refresh-token.entity';
import { EmailTokensService } from '../src/auth/email-tokens.service';
import { TokensService } from '../src/auth/tokens.service';
import { UsersService } from '../src/users/users.service';
import { createTestApp, resetDb, TestContext } from './utils/test-app';

describe('TokensService and EmailTokensService', () => {
  let ctx: TestContext;
  let tokens: TokensService;
  let emailTokens: EmailTokensService;
  let userId: string;

  beforeAll(async () => {
    ctx = await createTestApp();
    tokens = ctx.app.get(TokensService);
    emailTokens = ctx.app.get(EmailTokensService);
  });
  beforeEach(async () => {
    await resetDb(ctx.sequelize);
    userId = (await ctx.app.get(UsersService).create({ email: 't@x.com', name: 'T', passwordHash: 'h' })).id;
  });
  afterAll(() => ctx.close());

  it('signs and verifies access tokens', async () => {
    const jwt = tokens.signAccess({ id: userId });
    await expect(tokens.verifyAccess(jwt)).resolves.toMatchObject({ sub: userId });
    await expect(tokens.verifyAccess(jwt + 'x')).rejects.toBeTruthy();
  });

  it('stores only the hash of refresh tokens and rotates them', async () => {
    const raw = await tokens.createRefresh(userId);
    const stored = await RefreshToken.findAll();
    expect(stored).toHaveLength(1);
    expect(stored[0].tokenHash).not.toBe(raw);

    const rotated = await tokens.rotate(raw);
    expect(rotated.userId).toBe(userId);
    expect(rotated.refresh).not.toBe(raw);
    await expect(tokens.rotate(rotated.refresh)).resolves.toMatchObject({ userId });
  });

  it('reusing a rotated refresh token revokes every session of the user', async () => {
    const first = await tokens.createRefresh(userId);
    const other = await tokens.createRefresh(userId);
    await tokens.rotate(first);
    await expect(tokens.rotate(first)).rejects.toMatchObject({ code: 'REFRESH_REUSED' });
    await expect(tokens.rotate(other)).rejects.toMatchObject({ code: 'REFRESH_REUSED' });
  });

  it('rejects unknown and expired refresh tokens', async () => {
    await expect(tokens.rotate('nope')).rejects.toMatchObject({ code: 'UNAUTHENTICATED' });
    const raw = await tokens.createRefresh(userId);
    await RefreshToken.update({ expiresAt: new Date(Date.now() - 1000) }, { where: { userId } });
    await expect(tokens.rotate(raw)).rejects.toMatchObject({ code: 'UNAUTHENTICATED' });
  });

  it('revoke returns the owner and makes the token unusable', async () => {
    const raw = await tokens.createRefresh(userId);
    await expect(tokens.revoke(raw)).resolves.toBe(userId);
    await expect(tokens.revoke('unknown')).resolves.toBeNull();
  });

  it('email tokens are single use, purpose bound, and replaced by newer ones', async () => {
    const old = await emailTokens.create(userId, 'verify');
    const fresh = await emailTokens.create(userId, 'verify');
    await expect(emailTokens.consume(old, 'verify')).rejects.toMatchObject({ code: 'INVALID_TOKEN' });
    await expect(emailTokens.consume(fresh, 'reset')).rejects.toMatchObject({ code: 'INVALID_TOKEN' });
    await expect(emailTokens.consume(fresh, 'verify')).resolves.toBe(userId);
    await expect(emailTokens.consume(fresh, 'verify')).rejects.toMatchObject({ code: 'INVALID_TOKEN' });
  });
});
```

- [ ] **Step 2: Run to verify failure**

Run: `cd backend && npx jest src/auth/password`
Expected: FAIL — cannot find module `./password`.

- [ ] **Step 3: Implement helpers and entities**

`backend/src/auth/crypto.ts`:
```ts
import { createHash, randomBytes } from 'crypto';

export const randomToken = (): string => randomBytes(32).toString('base64url');
export const sha256 = (value: string): string => createHash('sha256').update(value).digest('hex');
```

`backend/src/auth/password.ts`:
```ts
import * as argon2 from 'argon2';

export function hashPassword(plain: string): Promise<string> {
  return argon2.hash(plain, { type: argon2.argon2id });
}

export async function verifyPassword(hash: string, plain: string): Promise<boolean> {
  try {
    return await argon2.verify(hash, plain);
  } catch {
    return false;
  }
}
```

`backend/src/auth/entities/refresh-token.entity.ts`:
```ts
import { Column, DataType, Default, Model, PrimaryKey, Table } from 'sequelize-typescript';

@Table({ tableName: 'refresh_tokens', underscored: true })
export class RefreshToken extends Model {
  @PrimaryKey
  @Default(DataType.UUIDV4)
  @Column(DataType.UUID)
  declare id: string;

  @Column({ type: DataType.UUID, allowNull: false })
  declare userId: string;

  @Column({ type: DataType.STRING(64), allowNull: false, unique: true })
  declare tokenHash: string;

  @Column({ type: DataType.DATE, allowNull: false })
  declare expiresAt: Date;

  @Column({ type: DataType.DATE, allowNull: true })
  declare revokedAt: Date | null;
}
```

`backend/src/auth/entities/email-token.entity.ts`:
```ts
import { Column, DataType, Default, Model, PrimaryKey, Table } from 'sequelize-typescript';

export type EmailTokenPurpose = 'verify' | 'reset';

@Table({ tableName: 'email_tokens', underscored: true })
export class EmailToken extends Model {
  @PrimaryKey
  @Default(DataType.UUIDV4)
  @Column(DataType.UUID)
  declare id: string;

  @Column({ type: DataType.UUID, allowNull: false })
  declare userId: string;

  @Column({ type: DataType.STRING(10), allowNull: false })
  declare purpose: EmailTokenPurpose;

  @Column({ type: DataType.STRING(64), allowNull: false, unique: true })
  declare tokenHash: string;

  @Column({ type: DataType.DATE, allowNull: false })
  declare expiresAt: Date;

  @Column({ type: DataType.DATE, allowNull: true })
  declare usedAt: Date | null;
}
```

Replace `backend/src/shared/database/models.registry.ts`:
```ts
import { ActivityEvent } from '../../activity/activity-event.entity';
import { EmailToken } from '../../auth/entities/email-token.entity';
import { RefreshToken } from '../../auth/entities/refresh-token.entity';
import { User } from '../../users/user.entity';

export const sequelizeModels = [User, ActivityEvent, RefreshToken, EmailToken];
```

- [ ] **Step 4: Implement services and module**

`backend/src/auth/tokens.service.ts`:
```ts
import { Injectable } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { JwtService } from '@nestjs/jwt';
import { InjectModel } from '@nestjs/sequelize';
import { AppError } from '../shared/errors/app-error';
import { randomToken, sha256 } from './crypto';
import { RefreshToken } from './entities/refresh-token.entity';

const REFRESH_TTL_MS = 30 * 24 * 60 * 60 * 1000;

@Injectable()
export class TokensService {
  constructor(
    private readonly jwt: JwtService,
    private readonly config: ConfigService,
    @InjectModel(RefreshToken) private readonly refreshTokens: typeof RefreshToken,
  ) {}

  private get secret(): string {
    const secret = this.config.get<string>('JWT_ACCESS_SECRET');
    if (!secret) throw new Error('JWT_ACCESS_SECRET is not set');
    return secret;
  }

  signAccess(user: { id: string }): string {
    return this.jwt.sign({ sub: user.id }, { secret: this.secret, expiresIn: '15m' });
  }

  verifyAccess(token: string): Promise<{ sub: string }> {
    return this.jwt.verifyAsync<{ sub: string }>(token, { secret: this.secret });
  }

  async createRefresh(userId: string): Promise<string> {
    const raw = randomToken();
    await this.refreshTokens.create({
      userId,
      tokenHash: sha256(raw),
      expiresAt: new Date(Date.now() + REFRESH_TTL_MS),
    } as any);
    return raw;
  }

  async rotate(raw: string): Promise<{ userId: string; refresh: string }> {
    const row = await this.refreshTokens.findOne({ where: { tokenHash: sha256(raw) } });
    if (!row) throw new AppError('UNAUTHENTICATED', 401, 'Please sign in again');
    if (row.revokedAt) return this.reused(row.userId);
    if (row.expiresAt.getTime() <= Date.now()) throw new AppError('UNAUTHENTICATED', 401, 'Please sign in again');

    const [count] = await this.refreshTokens.update(
      { revokedAt: new Date() },
      { where: { id: row.id, revokedAt: null } },
    );
    if (count === 0) return this.reused(row.userId);

    return { userId: row.userId, refresh: await this.createRefresh(row.userId) };
  }

  async revoke(raw: string): Promise<string | null> {
    const row = await this.refreshTokens.findOne({ where: { tokenHash: sha256(raw) } });
    if (!row) return null;
    if (!row.revokedAt) await row.update({ revokedAt: new Date() });
    return row.userId;
  }

  async revokeAll(userId: string): Promise<void> {
    await this.refreshTokens.update({ revokedAt: new Date() }, { where: { userId, revokedAt: null } });
  }

  private async reused(userId: string): Promise<never> {
    await this.revokeAll(userId);
    throw new AppError('REFRESH_REUSED', 401, 'Your session ended for security. Please sign in again');
  }
}
```

`backend/src/auth/email-tokens.service.ts`:
```ts
import { Injectable } from '@nestjs/common';
import { InjectModel } from '@nestjs/sequelize';
import { Op } from 'sequelize';
import { AppError } from '../shared/errors/app-error';
import { randomToken, sha256 } from './crypto';
import { EmailToken, EmailTokenPurpose } from './entities/email-token.entity';

const TTL_MS: Record<EmailTokenPurpose, number> = {
  verify: 24 * 60 * 60 * 1000,
  reset: 60 * 60 * 1000,
};

@Injectable()
export class EmailTokensService {
  constructor(@InjectModel(EmailToken) private readonly emailTokens: typeof EmailToken) {}

  async create(userId: string, purpose: EmailTokenPurpose): Promise<string> {
    await this.emailTokens.update({ usedAt: new Date() }, { where: { userId, purpose, usedAt: null } });
    const raw = randomToken();
    await this.emailTokens.create({
      userId,
      purpose,
      tokenHash: sha256(raw),
      expiresAt: new Date(Date.now() + TTL_MS[purpose]),
    } as any);
    return raw;
  }

  async consume(raw: string, purpose: EmailTokenPurpose): Promise<string> {
    const [count, rows] = await this.emailTokens.update(
      { usedAt: new Date() },
      {
        where: { tokenHash: sha256(raw), purpose, usedAt: null, expiresAt: { [Op.gt]: new Date() } },
        returning: true,
      },
    );
    if (count === 0) throw new AppError('INVALID_TOKEN', 400, 'This link is invalid or has expired');
    return rows[0].userId;
  }
}
```

`backend/src/auth/auth.module.ts`:
```ts
import { Module } from '@nestjs/common';
import { JwtModule } from '@nestjs/jwt';
import { EmailTokensService } from './email-tokens.service';
import { TokensService } from './tokens.service';

@Module({
  imports: [JwtModule.register({})],
  providers: [TokensService, EmailTokensService],
  exports: [TokensService, EmailTokensService],
})
export class AuthModule {}
```

Modify `backend/src/app.module.ts`: add `AuthModule` to `imports`.

- [ ] **Step 5: Run tests**

Run: `cd backend && npx jest src/auth && npm run test:int -- tokens`
Expected: 3 unit tests PASS; 6 integration tests PASS.

- [ ] **Step 6: Commit**

```bash
git add backend/src/auth backend/src/shared/database/models.registry.ts backend/src/app.module.ts backend/test/tokens.int-spec.ts
git commit -m "feat: password hashing, rotating refresh tokens and single-use email tokens"
```

---

### Task 7: Sessions — signup, login, refresh, logout, auth guard, /api/me

**Files:**
- Create: `backend/src/auth/cookies.ts`, `backend/src/auth/auth.service.ts`, `backend/src/auth/auth.controller.ts`
- Create: `backend/src/auth/guards/auth.guard.ts`, `backend/src/auth/decorators/current-user.decorator.ts`, `backend/src/auth/decorators/roles.decorator.ts`
- Create: `backend/src/auth/dto/transforms.ts`, `backend/src/auth/dto/signup.dto.ts`, `backend/src/auth/dto/login.dto.ts`
- Create: `backend/src/users/me.controller.ts`, `backend/src/users/dto/update-me.dto.ts`
- Modify: `backend/src/auth/auth.module.ts`, `backend/src/users/users.module.ts`
- Test: `backend/test/auth-session.int-spec.ts`

**Interfaces:**
- Consumes: `UsersService`, `toPublicUser`, `ActivityService`, `PlansService`, `MailService`, `verifyEmailMessage`, `TokensService`, `EmailTokensService`, `hashPassword`, `verifyPassword`, `AppError`.
- Produces:
  - Cookies: `ACCESS_COOKIE = 'sv_at'`, `REFRESH_COOKIE = 'sv_rt'`, `setAuthCookies(res, access, refresh, secure)`, `clearAuthCookies(res, secure)`
  - `AuthService`: `signup(dto: SignupDto): Promise<User>`, `login(email, password): Promise<User>`, `startSession(user): Promise<{ access: string; refresh: string }>`, `refresh(raw): Promise<{ user: User; access: string; refresh: string }>`, `logout(raw?: string): Promise<void>`, `sendVerification(user): Promise<void>` (Task 8 adds `verifyEmail`, `forgotPassword`, `resetPassword`)
  - Global `AuthGuard` (APP_GUARD): attaches `req.user: User`; routes are private unless `@Public()`; `@Roles('admin')` restricts by role; disabled users → `403 ACCOUNT_DISABLED`.
  - `@CurrentUser()` param decorator returning `User`.
  - Endpoints: `POST /api/auth/signup` (201 `{user}`), `POST /api/auth/login` (200 `{user}`), `POST /api/auth/refresh` (200 `{user}`), `POST /api/auth/logout` (204), `GET /api/me` (200 `{user}`), `PATCH /api/me` (200 `{user}`).

- [ ] **Step 1: Write the failing test**

`backend/test/auth-session.int-spec.ts`:
```ts
import { User } from '../src/users/user.entity';
import { createTestApp, resetDb, TestContext } from './utils/test-app';

const signup = { email: 'ana@example.com', password: 'longenough1', name: 'Ana' };

function cookieNames(res: { headers: Record<string, any> }): string[] {
  return ((res.headers['set-cookie'] as string[]) ?? []).map((c) => c.split('=')[0]);
}

describe('auth sessions', () => {
  let ctx: TestContext;
  beforeAll(async () => { ctx = await createTestApp(); });
  beforeEach(async () => { await resetDb(ctx.sequelize); ctx.mail.sent = []; });
  afterAll(() => ctx.close());

  it('signup creates a trial user, sets both cookies, sends a verification mail', async () => {
    const agent = ctx.http();
    const res = await agent.post('/api/auth/signup').send(signup);
    expect(res.status).toBe(201);
    expect(res.body.user).toMatchObject({ email: 'ana@example.com', plan: 'trial', emailVerified: false, trialEndsAt: null });
    expect(cookieNames(res)).toEqual(expect.arrayContaining(['sv_at', 'sv_rt']));
    expect(ctx.mail.lastTo('ana@example.com')?.subject).toBe('Confirm your Scanvas email');
    const me = await agent.get('/api/me');
    expect(me.status).toBe(200);
    expect(me.body.user.email).toBe('ana@example.com');
  });

  it('cookies are httpOnly and the refresh cookie is scoped to /api/auth', async () => {
    const res = await ctx.http().post('/api/auth/signup').send(signup);
    const cookies = res.headers['set-cookie'] as unknown as string[];
    const rt = cookies.find((c) => c.startsWith('sv_rt='))!;
    expect(rt).toMatch(/HttpOnly/i);
    expect(rt).toMatch(/Path=\/api\/auth/);
    expect(rt).toMatch(/SameSite=Lax/i);
  });

  // Review Focus 1
  it('treats email case and spaces as the same account', async () => {
    await ctx.http().post('/api/auth/signup').send({ ...signup, email: ' Ana@Example.COM ' });
    const dup = await ctx.http().post('/api/auth/signup').send({ ...signup, email: 'ANA@example.com' });
    expect(dup.status).toBe(409);
    expect(dup.body.error.code).toBe('EMAIL_TAKEN');
    const login = await ctx.http().post('/api/auth/login').send({ email: 'ana@EXAMPLE.com ', password: signup.password });
    expect(login.status).toBe(200);
  });

  it('login rejects a wrong password with a generic error', async () => {
    await ctx.http().post('/api/auth/signup').send(signup);
    const bad = await ctx.http().post('/api/auth/login').send({ email: signup.email, password: 'wrong-password' });
    expect(bad.status).toBe(401);
    expect(bad.body.error.code).toBe('INVALID_CREDENTIALS');
    const unknown = await ctx.http().post('/api/auth/login').send({ email: 'nobody@x.com', password: 'whatever12' });
    expect(unknown.body.error.code).toBe('INVALID_CREDENTIALS');
  });

  it('private routes need a session', async () => {
    const res = await ctx.http().get('/api/me');
    expect(res.status).toBe(401);
    expect(res.body.error.code).toBe('UNAUTHENTICATED');
  });

  it('refresh rotates the session and logout ends it', async () => {
    const agent = ctx.http();
    await agent.post('/api/auth/signup').send(signup);
    const refreshed = await agent.post('/api/auth/refresh');
    expect(refreshed.status).toBe(200);
    expect(cookieNames(refreshed)).toEqual(expect.arrayContaining(['sv_at', 'sv_rt']));
    const out = await agent.post('/api/auth/logout');
    expect(out.status).toBe(204);
    expect((await agent.post('/api/auth/refresh')).status).toBe(401);
    expect((await agent.get('/api/me')).status).toBe(401);
  });

  // Review Focus 2
  it('a disabled account is refused even with a valid access cookie and cannot refresh', async () => {
    const agent = ctx.http();
    await agent.post('/api/auth/signup').send(signup);
    await User.update({ disabledAt: new Date() }, { where: { email: signup.email } });
    const me = await agent.get('/api/me');
    expect(me.status).toBe(403);
    expect(me.body.error.code).toBe('ACCOUNT_DISABLED');
    expect((await agent.post('/api/auth/refresh')).status).toBe(401);
    const login = await ctx.http().post('/api/auth/login').send({ email: signup.email, password: signup.password });
    expect(login.body.error.code).toBe('ACCOUNT_DISABLED');
  });

  // Review Focus 5
  it('rejects malformed or oversized input with VALIDATION_FAILED', async () => {
    const res = await ctx.http().post('/api/auth/signup').send({ email: 'not-an-email', password: 'x'.repeat(129) });
    expect(res.status).toBe(400);
    expect(res.body.error.code).toBe('VALIDATION_FAILED');
    expect(Object.keys(res.body.error.fields).sort()).toEqual(['email', 'name', 'password']);
    const login = await ctx.http().post('/api/auth/login').send({ email: 'a@x.com', password: 'x'.repeat(5000) });
    expect(login.status).toBe(400);
  });

  it('PATCH /api/me updates name and locale only', async () => {
    const agent = ctx.http();
    await agent.post('/api/auth/signup').send(signup);
    const res = await agent.patch('/api/me').send({ name: '  Ana M ', locale: 'ar', plan: 'paid', role: 'admin' });
    expect(res.status).toBe(200);
    expect(res.body.user).toMatchObject({ name: 'Ana M', locale: 'ar', plan: 'trial', role: 'user' });
    const bad = await agent.patch('/api/me').send({ locale: 'fr' });
    expect(bad.body.error.code).toBe('VALIDATION_FAILED');
  });

  it('records signup and login activity', async () => {
    await ctx.http().post('/api/auth/signup').send(signup);
    await ctx.http().post('/api/auth/login').send({ email: signup.email, password: signup.password });
    const [rows] = await ctx.sequelize.query('SELECT action FROM activity_events ORDER BY created_at');
    expect((rows as { action: string }[]).map((r) => r.action)).toEqual(['signup', 'login']);
  });
});
```

- [ ] **Step 2: Run to verify failure**

Run: `cd backend && npm run test:int -- auth-session`
Expected: FAIL — `POST /api/auth/signup` returns 404.

- [ ] **Step 3: Implement decorators, cookies, DTOs**

`backend/src/auth/decorators/current-user.decorator.ts`:
```ts
import { createParamDecorator, ExecutionContext } from '@nestjs/common';
import { User } from '../../users/user.entity';

export const CurrentUser = createParamDecorator(
  (_data: unknown, ctx: ExecutionContext): User => ctx.switchToHttp().getRequest().user,
);
```

`backend/src/auth/decorators/roles.decorator.ts`:
```ts
import { SetMetadata } from '@nestjs/common';
import type { Role } from '../../users/user.types';

export const ROLES_KEY = 'roles';
export const Roles = (...roles: Role[]) => SetMetadata(ROLES_KEY, roles);
```

`backend/src/auth/cookies.ts`:
```ts
import type { CookieOptions, Response } from 'express';

export const ACCESS_COOKIE = 'sv_at';
export const REFRESH_COOKIE = 'sv_rt';
const ACCESS_MAX_AGE = 15 * 60 * 1000;
const REFRESH_MAX_AGE = 30 * 24 * 60 * 60 * 1000;

const base = (secure: boolean): CookieOptions => ({ httpOnly: true, secure, sameSite: 'lax' });

export function setAuthCookies(res: Response, access: string, refresh: string, secure: boolean): void {
  res.cookie(ACCESS_COOKIE, access, { ...base(secure), path: '/', maxAge: ACCESS_MAX_AGE });
  res.cookie(REFRESH_COOKIE, refresh, { ...base(secure), path: '/api/auth', maxAge: REFRESH_MAX_AGE });
}

export function clearAuthCookies(res: Response, secure: boolean): void {
  res.clearCookie(ACCESS_COOKIE, { ...base(secure), path: '/' });
  res.clearCookie(REFRESH_COOKIE, { ...base(secure), path: '/api/auth' });
}
```

`backend/src/auth/dto/transforms.ts`:
```ts
import { Transform } from 'class-transformer';

export const NormalizeEmail = () =>
  Transform(({ value }) => (typeof value === 'string' ? value.trim().toLowerCase() : value));

export const Trim = () => Transform(({ value }) => (typeof value === 'string' ? value.trim() : value));
```

`backend/src/auth/dto/signup.dto.ts`:
```ts
import { IsEmail, IsIn, IsOptional, IsString, MaxLength, MinLength } from 'class-validator';
import { LOCALES } from '../../users/user.types';
import type { Locale } from '../../users/user.types';
import { NormalizeEmail, Trim } from './transforms';

export class SignupDto {
  @NormalizeEmail()
  @IsEmail({}, { message: 'Enter a valid email address' })
  @MaxLength(320)
  email!: string;

  @IsString()
  @MinLength(8, { message: 'Password must be at least 8 characters' })
  @MaxLength(128, { message: 'Password must be at most 128 characters' })
  password!: string;

  @Trim()
  @IsString({ message: 'Name is required' })
  @MinLength(1, { message: 'Name is required' })
  @MaxLength(120)
  name!: string;

  @IsOptional()
  @IsIn(LOCALES)
  locale?: Locale;
}
```

`backend/src/auth/dto/login.dto.ts`:
```ts
import { IsEmail, IsString, MaxLength, MinLength } from 'class-validator';
import { NormalizeEmail } from './transforms';

export class LoginDto {
  @NormalizeEmail()
  @IsEmail({}, { message: 'Enter a valid email address' })
  @MaxLength(320)
  email!: string;

  @IsString()
  @MinLength(1)
  @MaxLength(128)
  password!: string;
}
```

`backend/src/users/dto/update-me.dto.ts`:
```ts
import { IsIn, IsOptional, IsString, MaxLength, MinLength } from 'class-validator';
import { Trim } from '../../auth/dto/transforms';
import { LOCALES } from '../user.types';
import type { Locale } from '../user.types';

export class UpdateMeDto {
  @IsOptional()
  @Trim()
  @IsString()
  @MinLength(1)
  @MaxLength(120)
  name?: string;

  @IsOptional()
  @IsIn(LOCALES)
  locale?: Locale;
}
```

- [ ] **Step 4: Implement the guard**

`backend/src/auth/guards/auth.guard.ts`:
```ts
import { CanActivate, ExecutionContext, Injectable } from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { AppError } from '../../shared/errors/app-error';
import { User } from '../../users/user.entity';
import type { Role } from '../../users/user.types';
import { UsersService } from '../../users/users.service';
import { ACCESS_COOKIE } from '../cookies';
import { IS_PUBLIC_KEY } from '../decorators/public.decorator';
import { ROLES_KEY } from '../decorators/roles.decorator';
import { TokensService } from '../tokens.service';

@Injectable()
export class AuthGuard implements CanActivate {
  constructor(
    private readonly reflector: Reflector,
    private readonly tokens: TokensService,
    private readonly users: UsersService,
  ) {}

  async canActivate(context: ExecutionContext): Promise<boolean> {
    const targets = [context.getHandler(), context.getClass()];
    const isPublic = this.reflector.getAllAndOverride<boolean>(IS_PUBLIC_KEY, targets) ?? false;
    const req = context.switchToHttp().getRequest();

    const user = await this.userFromCookie(req.cookies?.[ACCESS_COOKIE]);
    if (user && !user.disabledAt) req.user = user;

    if (isPublic) return true;
    if (user?.disabledAt) throw new AppError('ACCOUNT_DISABLED', 403, 'This account is disabled');
    if (!req.user) throw new AppError('UNAUTHENTICATED', 401, 'Please sign in');

    const roles = this.reflector.getAllAndOverride<Role[]>(ROLES_KEY, targets);
    if (roles?.length && !roles.includes(req.user.role)) throw new AppError('FORBIDDEN', 403, 'Not allowed');
    return true;
  }

  private async userFromCookie(token: string | undefined): Promise<User | null> {
    if (!token) return null;
    try {
      const { sub } = await this.tokens.verifyAccess(token);
      return await this.users.findById(sub);
    } catch {
      return null;
    }
  }
}
```

- [ ] **Step 5: Implement AuthService (session part)**

`backend/src/auth/auth.service.ts`:
```ts
import { Injectable } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { UniqueConstraintError } from 'sequelize';
import { ActivityService } from '../activity/activity.service';
import { MailService } from '../mail/mail.service';
import { verifyEmailMessage } from '../mail/templates';
import { PlansService } from '../plans/plans.service';
import { AppError } from '../shared/errors/app-error';
import { User } from '../users/user.entity';
import { UsersService } from '../users/users.service';
import { SignupDto } from './dto/signup.dto';
import { EmailTokensService } from './email-tokens.service';
import { hashPassword, verifyPassword } from './password';
import { TokensService } from './tokens.service';

const invalidCredentials = () => new AppError('INVALID_CREDENTIALS', 401, 'Email or password is incorrect');

@Injectable()
export class AuthService {
  constructor(
    private readonly users: UsersService,
    private readonly tokens: TokensService,
    private readonly emailTokens: EmailTokensService,
    private readonly mail: MailService,
    private readonly activity: ActivityService,
    private readonly plans: PlansService,
    private readonly config: ConfigService,
  ) {}

  private link(path: string, token: string): string {
    const base = this.config.get<string>('PUBLIC_BASE_URL', 'http://localhost:3000').replace(/\/$/, '');
    return `${base}${path}?token=${token}`;
  }

  async signup(dto: SignupDto): Promise<User> {
    if (await this.users.findByEmail(dto.email)) throw new AppError('EMAIL_TAKEN', 409, 'This email is already registered');
    let user: User;
    try {
      user = await this.users.create({
        email: dto.email,
        name: dto.name,
        locale: dto.locale ?? 'en',
        passwordHash: await hashPassword(dto.password),
      });
    } catch (err) {
      if (err instanceof UniqueConstraintError) throw new AppError('EMAIL_TAKEN', 409, 'This email is already registered');
      throw err;
    }
    await this.activity.record({ userId: user.id, action: 'signup', meta: { via: 'email' } });
    await this.sendVerification(user);
    return user;
  }

  async sendVerification(user: User): Promise<void> {
    const raw = await this.emailTokens.create(user.id, 'verify');
    const content = verifyEmailMessage(user.locale, user.name, this.link('/verify', raw));
    await this.mail.send({ to: user.email, ...content });
  }

  async login(email: string, password: string): Promise<User> {
    const user = await this.users.findByEmail(email);
    const ok = user?.passwordHash ? await verifyPassword(user.passwordHash, password) : false;
    if (!user || !ok) throw invalidCredentials();
    if (user.disabledAt) throw new AppError('ACCOUNT_DISABLED', 403, 'This account is disabled');
    await this.users.touchActive(user);
    await this.activity.record({ userId: user.id, action: 'login' });
    return user;
  }

  async startSession(user: User): Promise<{ access: string; refresh: string }> {
    return { access: this.tokens.signAccess(user), refresh: await this.tokens.createRefresh(user.id) };
  }

  async refresh(raw: string): Promise<{ user: User; access: string; refresh: string }> {
    const { userId, refresh } = await this.tokens.rotate(raw);
    const user = await this.users.findById(userId);
    if (!user || user.disabledAt) {
      await this.tokens.revokeAll(userId);
      throw new AppError('UNAUTHENTICATED', 401, 'Please sign in again');
    }
    await this.users.touchActive(user);
    return { user, access: this.tokens.signAccess(user), refresh };
  }

  async logout(raw?: string): Promise<void> {
    if (!raw) return;
    const userId = await this.tokens.revoke(raw);
    if (userId) await this.activity.record({ userId, action: 'logout' });
  }
}
```

`PlansService` is injected now because Task 8 uses it for the trial start.

- [ ] **Step 6: Implement the controllers and wire the modules**

`backend/src/auth/auth.controller.ts`:
```ts
import { Body, Controller, HttpCode, Post, Req, Res } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import type { Request, Response } from 'express';
import { AppError } from '../shared/errors/app-error';
import { toPublicUser } from '../users/public-user';
import { User } from '../users/user.entity';
import { AuthService } from './auth.service';
import { clearAuthCookies, REFRESH_COOKIE, setAuthCookies } from './cookies';
import { Public } from './decorators/public.decorator';
import { LoginDto } from './dto/login.dto';
import { SignupDto } from './dto/signup.dto';

@Controller('auth')
export class AuthController {
  constructor(private readonly auth: AuthService, private readonly config: ConfigService) {}

  private get secure(): boolean {
    return this.config.get('NODE_ENV') === 'production';
  }

  private async open(user: User, res: Response) {
    const { access, refresh } = await this.auth.startSession(user);
    setAuthCookies(res, access, refresh, this.secure);
    return { user: toPublicUser(user) };
  }

  @Public()
  @Post('signup')
  async signup(@Body() dto: SignupDto, @Res({ passthrough: true }) res: Response) {
    return this.open(await this.auth.signup(dto), res);
  }

  @Public()
  @HttpCode(200)
  @Post('login')
  async login(@Body() dto: LoginDto, @Res({ passthrough: true }) res: Response) {
    return this.open(await this.auth.login(dto.email, dto.password), res);
  }

  @Public()
  @HttpCode(200)
  @Post('refresh')
  async refresh(@Req() req: Request, @Res({ passthrough: true }) res: Response) {
    const raw = req.cookies?.[REFRESH_COOKIE];
    if (!raw) throw new AppError('UNAUTHENTICATED', 401, 'Please sign in');
    try {
      const { user, access, refresh } = await this.auth.refresh(raw);
      setAuthCookies(res, access, refresh, this.secure);
      return { user: toPublicUser(user) };
    } catch (err) {
      clearAuthCookies(res, this.secure);
      throw err;
    }
  }

  @Public()
  @HttpCode(204)
  @Post('logout')
  async logout(@Req() req: Request, @Res({ passthrough: true }) res: Response) {
    await this.auth.logout(req.cookies?.[REFRESH_COOKIE]);
    clearAuthCookies(res, this.secure);
  }
}
```

`backend/src/users/me.controller.ts`:
```ts
import { Body, Controller, Get, Patch } from '@nestjs/common';
import { CurrentUser } from '../auth/decorators/current-user.decorator';
import { UpdateMeDto } from './dto/update-me.dto';
import { toPublicUser } from './public-user';
import { User } from './user.entity';
import { UsersService } from './users.service';

@Controller('me')
export class MeController {
  constructor(private readonly users: UsersService) {}

  @Get()
  me(@CurrentUser() user: User) {
    return { user: toPublicUser(user) };
  }

  @Patch()
  async update(@CurrentUser() user: User, @Body() dto: UpdateMeDto) {
    return { user: toPublicUser(await this.users.updateProfile(user, dto)) };
  }
}
```

Replace `backend/src/users/users.module.ts`:
```ts
import { Module } from '@nestjs/common';
import { MeController } from './me.controller';
import { UsersService } from './users.service';

@Module({ controllers: [MeController], providers: [UsersService], exports: [UsersService] })
export class UsersModule {}
```

Replace `backend/src/auth/auth.module.ts`:
```ts
import { Module } from '@nestjs/common';
import { APP_GUARD } from '@nestjs/core';
import { JwtModule } from '@nestjs/jwt';
import { ActivityModule } from '../activity/activity.module';
import { PlansModule } from '../plans/plans.module';
import { UsersModule } from '../users/users.module';
import { AuthController } from './auth.controller';
import { AuthService } from './auth.service';
import { EmailTokensService } from './email-tokens.service';
import { AuthGuard } from './guards/auth.guard';
import { TokensService } from './tokens.service';

@Module({
  imports: [JwtModule.register({}), UsersModule, ActivityModule, PlansModule],
  controllers: [AuthController],
  providers: [TokensService, EmailTokensService, AuthService, { provide: APP_GUARD, useClass: AuthGuard }],
  exports: [TokensService, EmailTokensService, AuthService],
})
export class AuthModule {}
```

- [ ] **Step 7: Run tests**

Run: `cd backend && npm run test:int`
Expected: all integration tests PASS (health, users-activity, tokens, auth-session: 10 new).

- [ ] **Step 8: Commit**

```bash
git add backend/src/auth backend/src/users backend/test/auth-session.int-spec.ts
git commit -m "feat: signup, login, refresh, logout, auth guard and /api/me"
```

---

### Task 8: Email verification and password reset

**Files:**
- Create: `backend/src/auth/dto/token.dto.ts`, `backend/src/auth/dto/forgot-password.dto.ts`, `backend/src/auth/dto/reset-password.dto.ts`
- Modify: `backend/src/auth/auth.service.ts`, `backend/src/auth/auth.controller.ts`
- Test: `backend/test/auth-email.int-spec.ts`

**Interfaces:**
- Produces: `AuthService.verifyEmail(raw): Promise<User>`, `AuthService.forgotPassword(email): Promise<void>`, `AuthService.resetPassword(raw, password): Promise<void>`; endpoints `POST /api/auth/verify-email {token}` (200 `{user}`, public), `POST /api/auth/resend-verification` (204, signed in), `POST /api/auth/forgot-password {email}` (204, public), `POST /api/auth/reset-password {token, password}` (204, public).

- [ ] **Step 1: Write the failing test**

`backend/test/auth-email.int-spec.ts`:
```ts
import { User } from '../src/users/user.entity';
import { createTestApp, resetDb, TestContext } from './utils/test-app';

const signup = { email: 'ana@example.com', password: 'longenough1', name: 'Ana' };
const DAY = 24 * 60 * 60 * 1000;

describe('email verification and password reset', () => {
  let ctx: TestContext;
  beforeAll(async () => { ctx = await createTestApp(); });
  beforeEach(async () => { await resetDb(ctx.sequelize); ctx.mail.sent = []; });
  afterAll(() => ctx.close());

  it('verifying starts the 14-day trial', async () => {
    await ctx.http().post('/api/auth/signup').send(signup);
    const token = ctx.mail.tokenFrom(ctx.mail.lastTo(signup.email));
    const before = Date.now();
    const res = await ctx.http().post('/api/auth/verify-email').send({ token });
    expect(res.status).toBe(200);
    expect(res.body.user.emailVerified).toBe(true);
    const ends = new Date(res.body.user.trialEndsAt).getTime();
    expect(ends).toBeGreaterThanOrEqual(before + 14 * DAY - 1000);
    expect(ends).toBeLessThanOrEqual(Date.now() + 14 * DAY + 1000);
  });

  // Review Focus 3
  it('a second click on the same link fails cleanly and does not move the trial', async () => {
    await ctx.http().post('/api/auth/signup').send(signup);
    const token = ctx.mail.tokenFrom(ctx.mail.lastTo(signup.email));
    const first = await ctx.http().post('/api/auth/verify-email').send({ token });
    const second = await ctx.http().post('/api/auth/verify-email').send({ token });
    expect(second.status).toBe(400);
    expect(second.body.error.code).toBe('INVALID_TOKEN');
    const user = await User.findOne({ where: { email: signup.email } });
    expect(user!.emailVerifiedAt).not.toBeNull();
    expect(user!.trialEndsAt!.toISOString()).toBe(first.body.user.trialEndsAt);
  });

  it('resend sends a new link that replaces the old one', async () => {
    const agent = ctx.http();
    await agent.post('/api/auth/signup').send(signup);
    const old = ctx.mail.tokenFrom(ctx.mail.lastTo(signup.email));
    expect((await agent.post('/api/auth/resend-verification')).status).toBe(204);
    const fresh = ctx.mail.tokenFrom(ctx.mail.lastTo(signup.email));
    expect(fresh).not.toBe(old);
    expect((await ctx.http().post('/api/auth/verify-email').send({ token: old })).status).toBe(400);
    expect((await ctx.http().post('/api/auth/verify-email').send({ token: fresh })).status).toBe(200);
  });

  it('password reset changes the password and ends existing sessions', async () => {
    const agent = ctx.http();
    await agent.post('/api/auth/signup').send(signup);
    expect((await ctx.http().post('/api/auth/forgot-password').send({ email: 'ANA@example.com' })).status).toBe(204);
    const mail = ctx.mail.lastTo(signup.email)!;
    expect(mail.subject).toBe('Reset your Scanvas password');
    const token = ctx.mail.tokenFrom(mail);

    const reset = await ctx.http().post('/api/auth/reset-password').send({ token, password: 'brand-new-pass' });
    expect(reset.status).toBe(204);
    expect((await agent.post('/api/auth/refresh')).status).toBe(401);
    expect((await ctx.http().post('/api/auth/login').send({ email: signup.email, password: signup.password })).status).toBe(401);
    expect((await ctx.http().post('/api/auth/login').send({ email: signup.email, password: 'brand-new-pass' })).status).toBe(200);
    expect((await ctx.http().post('/api/auth/reset-password').send({ token, password: 'another-pass1' })).body.error.code).toBe('INVALID_TOKEN');
  });

  // Review Focus 4
  it('forgot-password answers the same for unknown emails and sends nothing', async () => {
    const res = await ctx.http().post('/api/auth/forgot-password').send({ email: 'ghost@example.com' });
    expect(res.status).toBe(204);
    expect(res.body).toEqual({});
    expect(ctx.mail.sent).toHaveLength(0);
  });

  it('reset-password validates the new password', async () => {
    const res = await ctx.http().post('/api/auth/reset-password').send({ token: 'x'.repeat(43), password: 'short' });
    expect(res.status).toBe(400);
    expect(res.body.error.fields.password).toBeDefined();
  });
});
```

- [ ] **Step 2: Run to verify failure**

Run: `cd backend && npm run test:int -- auth-email`
Expected: FAIL — `POST /api/auth/verify-email` returns 404.

- [ ] **Step 3: DTOs**

`backend/src/auth/dto/token.dto.ts`:
```ts
import { IsString, Length } from 'class-validator';

export class TokenDto {
  @IsString()
  @Length(10, 200)
  token!: string;
}
```

`backend/src/auth/dto/forgot-password.dto.ts`:
```ts
import { IsEmail, MaxLength } from 'class-validator';
import { NormalizeEmail } from './transforms';

export class ForgotPasswordDto {
  @NormalizeEmail()
  @IsEmail({}, { message: 'Enter a valid email address' })
  @MaxLength(320)
  email!: string;
}
```

`backend/src/auth/dto/reset-password.dto.ts`:
```ts
import { IsString, Length, MaxLength, MinLength } from 'class-validator';

export class ResetPasswordDto {
  @IsString()
  @Length(10, 200)
  token!: string;

  @IsString()
  @MinLength(8, { message: 'Password must be at least 8 characters' })
  @MaxLength(128, { message: 'Password must be at most 128 characters' })
  password!: string;
}
```

- [ ] **Step 4: Service methods** — add to `AuthService` (and import `resetPasswordMessage` from `../mail/templates` alongside `verifyEmailMessage`):

```ts
  async verifyEmail(raw: string): Promise<User> {
    const userId = await this.emailTokens.consume(raw, 'verify');
    const user = await this.users.findById(userId);
    if (!user) throw new AppError('INVALID_TOKEN', 400, 'This link is invalid or has expired');
    if (!user.emailVerifiedAt) {
      const now = new Date();
      user.emailVerifiedAt = now;
      if (user.plan === 'trial' && !user.trialEndsAt) user.trialEndsAt = this.plans.trialEndFrom(now);
      await user.save();
      await this.activity.record({ userId: user.id, action: 'email.verify' });
    }
    return user;
  }

  async forgotPassword(email: string): Promise<void> {
    const user = await this.users.findByEmail(email);
    if (!user || user.disabledAt) return;
    const raw = await this.emailTokens.create(user.id, 'reset');
    const content = resetPasswordMessage(user.locale, user.name, this.link('/reset', raw));
    await this.mail.send({ to: user.email, ...content });
  }

  async resetPassword(raw: string, password: string): Promise<void> {
    const userId = await this.emailTokens.consume(raw, 'reset');
    const user = await this.users.findById(userId);
    if (!user) throw new AppError('INVALID_TOKEN', 400, 'This link is invalid or has expired');
    user.passwordHash = await hashPassword(password);
    await user.save();
    await this.tokens.revokeAll(user.id);
    await this.activity.record({ userId: user.id, action: 'password.reset' });
  }
```

- [ ] **Step 5: Controller endpoints** — add to `AuthController` (imports: `CurrentUser`, `TokenDto`, `ForgotPasswordDto`, `ResetPasswordDto`):

```ts
  @Public()
  @HttpCode(200)
  @Post('verify-email')
  async verifyEmail(@Body() dto: TokenDto) {
    return { user: toPublicUser(await this.auth.verifyEmail(dto.token)) };
  }

  @HttpCode(204)
  @Post('resend-verification')
  async resendVerification(@CurrentUser() user: User) {
    if (!user.emailVerifiedAt) await this.auth.sendVerification(user);
  }

  @Public()
  @HttpCode(204)
  @Post('forgot-password')
  async forgotPassword(@Body() dto: ForgotPasswordDto) {
    await this.auth.forgotPassword(dto.email);
  }

  @Public()
  @HttpCode(204)
  @Post('reset-password')
  async resetPassword(@Body() dto: ResetPasswordDto) {
    await this.auth.resetPassword(dto.token, dto.password);
  }
```

- [ ] **Step 6: Run tests**

Run: `cd backend && npm run test:int`
Expected: all PASS (6 new in auth-email).

- [ ] **Step 7: Commit**

```bash
git add backend/src/auth backend/test/auth-email.int-spec.ts
git commit -m "feat: email verification starts the trial; password reset"
```

---

### Task 9: Rate limits

**Files:**
- Create: `backend/src/auth/guards/app-throttler.guard.ts`
- Modify: `backend/src/app.module.ts`, `backend/src/auth/auth.controller.ts`
- Test: `backend/test/throttle.int-spec.ts`

**Interfaces:**
- Produces: global `AppThrottlerGuard` (APP_GUARD in `AppModule`); default 120 requests/min/IP; per-route limits via `@Throttle`. Skipped when `process.env.THROTTLE_DISABLED === 'true'` (read on each request).

- [ ] **Step 1: Write the failing test**

`backend/test/throttle.int-spec.ts`:
```ts
import { createTestApp, resetDb, TestContext } from './utils/test-app';

describe('rate limits', () => {
  let ctx: TestContext;
  beforeAll(async () => {
    process.env.THROTTLE_DISABLED = 'false';
    ctx = await createTestApp();
  });
  beforeEach(() => resetDb(ctx.sequelize));
  afterAll(async () => {
    await ctx.close();
    process.env.THROTTLE_DISABLED = 'true';
  });

  it('allows 10 logins per minute per IP, then 429', async () => {
    const statuses: number[] = [];
    for (let i = 0; i < 11; i++) {
      const res = await ctx.http().post('/api/auth/login').send({ email: 'a@x.com', password: 'whatever12' });
      statuses.push(res.status);
    }
    expect(statuses.slice(0, 10).every((s) => s === 401)).toBe(true);
    expect(statuses[10]).toBe(429);
  });

  it('limits forgot-password per email, not per IP', async () => {
    for (let i = 0; i < 5; i++) {
      expect((await ctx.http().post('/api/auth/forgot-password').send({ email: 'one@x.com' })).status).toBe(204);
    }
    const blocked = await ctx.http().post('/api/auth/forgot-password').send({ email: 'ONE@x.com' });
    expect(blocked.status).toBe(429);
    expect(blocked.body.error.code).toBe('TOO_MANY_REQUESTS');
    expect((await ctx.http().post('/api/auth/forgot-password').send({ email: 'two@x.com' })).status).toBe(204);
  });
});
```

- [ ] **Step 2: Run to verify failure**

Run: `cd backend && npm run test:int -- throttle`
Expected: FAIL — 11th login returns 401, not 429.

- [ ] **Step 3: Implement**

`backend/src/auth/guards/app-throttler.guard.ts`:
```ts
import { Injectable } from '@nestjs/common';
import { ThrottlerGuard } from '@nestjs/throttler';

@Injectable()
export class AppThrottlerGuard extends ThrottlerGuard {
  protected async getTracker(req: Record<string, any>): Promise<string> {
    const email = req.body?.email;
    if (typeof req.path === 'string' && req.path.endsWith('/auth/forgot-password') && typeof email === 'string') {
      return `email:${email.trim().toLowerCase()}`;
    }
    return req.ip;
  }
}
```

Modify `backend/src/app.module.ts` — add imports and providers:
```ts
import { APP_GUARD } from '@nestjs/core';
import { ThrottlerModule } from '@nestjs/throttler';
import { AppThrottlerGuard } from './auth/guards/app-throttler.guard';
// in imports, before AuthModule:
    ThrottlerModule.forRoot({
      throttlers: [{ name: 'default', ttl: 60_000, limit: 120 }],
      skipIf: () => process.env.THROTTLE_DISABLED === 'true',
    }),
// module-level providers (guard order does not matter: every rate-limited route is @Public):
  providers: [{ provide: APP_GUARD, useClass: AppThrottlerGuard }],
```

Modify `backend/src/auth/auth.controller.ts` — import `Throttle` from `@nestjs/throttler` and decorate:
```ts
  // on signup:
  @Throttle({ default: { limit: 5, ttl: 3_600_000 } })
  // on login:
  @Throttle({ default: { limit: 10, ttl: 60_000 } })
  // on forgot-password:
  @Throttle({ default: { limit: 5, ttl: 3_600_000 } })
```

- [ ] **Step 4: Run tests**

Run: `cd backend && npm run test:int`
Expected: all PASS, including both throttle tests.

- [ ] **Step 5: Commit**

```bash
git add backend/src/auth backend/src/app.module.ts backend/test/throttle.int-spec.ts
git commit -m "feat: rate limits on login, signup and password reset"
```

---

### Task 10: Trial expiry job and first-admin bootstrap

**Files:**
- Create: `backend/src/scheduler/trial-expiry.service.ts`, `backend/src/scheduler/scheduler.module.ts`
- Create: `backend/src/admin/admin-bootstrap.service.ts`, `backend/src/admin/admin.module.ts`
- Modify: `backend/src/app.module.ts`
- Test: `backend/test/trial-admin.int-spec.ts`

**Interfaces:**
- Produces: `TrialExpiryService.expireTrials(now: Date): Promise<number>` (cron daily 02:00 calls it); `AdminBootstrapService.ensureAdmin(): Promise<void>` (runs on application bootstrap; idempotent; never resets an existing password).

- [ ] **Step 1: Write the failing test**

`backend/test/trial-admin.int-spec.ts`:
```ts
import { ActivityEvent } from '../src/activity/activity-event.entity';
import { AdminBootstrapService } from '../src/admin/admin-bootstrap.service';
import { verifyPassword } from '../src/auth/password';
import { TrialExpiryService } from '../src/scheduler/trial-expiry.service';
import { User } from '../src/users/user.entity';
import { UsersService } from '../src/users/users.service';
import { createTestApp, resetDb, TestContext } from './utils/test-app';

describe('trial expiry and admin bootstrap', () => {
  let ctx: TestContext;
  beforeAll(async () => { ctx = await createTestApp(); });
  beforeEach(() => resetDb(ctx.sequelize));
  afterAll(() => ctx.close());

  it('expires only trials whose end date has passed and records it', async () => {
    const users = ctx.app.get(UsersService);
    const now = new Date('2026-12-01T00:00:00Z');
    const due = await users.create({ email: 'due@x.com', name: 'D', trialEndsAt: new Date('2026-11-30T00:00:00Z') });
    await users.create({ email: 'future@x.com', name: 'F', trialEndsAt: new Date('2026-12-05T00:00:00Z') });
    await users.create({ email: 'unverified@x.com', name: 'U' });
    await users.create({ email: 'paid@x.com', name: 'P', plan: 'paid', trialEndsAt: new Date('2026-01-01T00:00:00Z') });

    const count = await ctx.app.get(TrialExpiryService).expireTrials(now);
    expect(count).toBe(1);
    const plans = Object.fromEntries((await User.findAll()).map((u) => [u.email, u.plan]));
    expect(plans).toEqual({ 'due@x.com': 'expired', 'future@x.com': 'trial', 'unverified@x.com': 'trial', 'paid@x.com': 'paid' });
    const events = await ActivityEvent.findAll({ where: { action: 'plan.trial_expired' } });
    expect(events.map((e) => e.userId)).toEqual([due.id]);
    expect(await ctx.app.get(TrialExpiryService).expireTrials(now)).toBe(0);
  });

  it('creates the first admin once and never resets its password', async () => {
    process.env.ADMIN_EMAIL = 'Boss@Scanvas.io';
    process.env.ADMIN_INITIAL_PASSWORD = 'initial-pass-1';
    const bootstrap = ctx.app.get(AdminBootstrapService);
    await bootstrap.ensureAdmin();
    const admin = await User.findOne({ where: { email: 'boss@scanvas.io' } });
    expect(admin).toMatchObject({ role: 'admin', plan: 'paid' });
    expect(admin!.emailVerifiedAt).not.toBeNull();

    admin!.passwordHash = null;
    await admin!.save();
    process.env.ADMIN_INITIAL_PASSWORD = 'different-pass-2';
    await bootstrap.ensureAdmin();
    expect(await User.count({ where: { email: 'boss@scanvas.io' } })).toBe(1);
    expect((await User.findOne({ where: { email: 'boss@scanvas.io' } }))!.passwordHash).toBeNull();
    delete process.env.ADMIN_EMAIL;
    delete process.env.ADMIN_INITIAL_PASSWORD;
  });

  it('promotes an existing user with the admin email', async () => {
    await ctx.app.get(UsersService).create({ email: 'boss@scanvas.io', name: 'Boss', passwordHash: 'h' });
    process.env.ADMIN_EMAIL = 'boss@scanvas.io';
    await ctx.app.get(AdminBootstrapService).ensureAdmin();
    expect((await User.findOne({ where: { email: 'boss@scanvas.io' } }))!.role).toBe('admin');
    delete process.env.ADMIN_EMAIL;
  });

  it('new admin password is usable', async () => {
    process.env.ADMIN_EMAIL = 'root@scanvas.io';
    process.env.ADMIN_INITIAL_PASSWORD = 'initial-pass-1';
    await ctx.app.get(AdminBootstrapService).ensureAdmin();
    const admin = await User.findOne({ where: { email: 'root@scanvas.io' } });
    await expect(verifyPassword(admin!.passwordHash!, 'initial-pass-1')).resolves.toBe(true);
    delete process.env.ADMIN_EMAIL;
    delete process.env.ADMIN_INITIAL_PASSWORD;
  });
});
```

- [ ] **Step 2: Run to verify failure**

Run: `cd backend && npm run test:int -- trial-admin`
Expected: FAIL — cannot find module `../src/admin/admin-bootstrap.service`.

- [ ] **Step 3: Implement**

`backend/src/scheduler/trial-expiry.service.ts`:
```ts
import { Injectable, Logger } from '@nestjs/common';
import { InjectModel } from '@nestjs/sequelize';
import { Cron, CronExpression } from '@nestjs/schedule';
import { Op } from 'sequelize';
import { ActivityService } from '../activity/activity.service';
import { User } from '../users/user.entity';

@Injectable()
export class TrialExpiryService {
  private readonly logger = new Logger(TrialExpiryService.name);

  constructor(
    @InjectModel(User) private readonly users: typeof User,
    private readonly activity: ActivityService,
  ) {}

  @Cron(CronExpression.EVERY_DAY_AT_2AM)
  async run(): Promise<void> {
    const count = await this.expireTrials(new Date());
    if (count) this.logger.log(`Expired ${count} trial(s)`);
  }

  async expireTrials(now: Date): Promise<number> {
    const due = await this.users.findAll({ where: { plan: 'trial', trialEndsAt: { [Op.lt]: now } } });
    for (const user of due) {
      await user.update({ plan: 'expired' });
      await this.activity.record({ userId: user.id, action: 'plan.trial_expired' });
    }
    return due.length;
  }
}
```

`backend/src/scheduler/scheduler.module.ts`:
```ts
import { Module } from '@nestjs/common';
import { ActivityModule } from '../activity/activity.module';
import { TrialExpiryService } from './trial-expiry.service';

@Module({ imports: [ActivityModule], providers: [TrialExpiryService] })
export class SchedulerModule {}
```

`backend/src/admin/admin-bootstrap.service.ts`:
```ts
import { Injectable, Logger, OnApplicationBootstrap } from '@nestjs/common';
import { hashPassword } from '../auth/password';
import { UsersService } from '../users/users.service';

@Injectable()
export class AdminBootstrapService implements OnApplicationBootstrap {
  private readonly logger = new Logger(AdminBootstrapService.name);

  constructor(private readonly users: UsersService) {}

  async onApplicationBootstrap(): Promise<void> {
    await this.ensureAdmin();
  }

  async ensureAdmin(): Promise<void> {
    const email = process.env.ADMIN_EMAIL?.trim();
    if (!email) return;

    const existing = await this.users.findByEmail(email);
    if (existing) {
      if (existing.role !== 'admin') {
        await existing.update({ role: 'admin' });
        this.logger.log(`Promoted ${existing.email} to admin`);
      }
      return;
    }

    const password = process.env.ADMIN_INITIAL_PASSWORD;
    if (!password || password.length < 8) {
      this.logger.warn('ADMIN_EMAIL is set but ADMIN_INITIAL_PASSWORD is missing or shorter than 8 characters; admin not created');
      return;
    }
    await this.users.create({
      email,
      name: 'Admin',
      role: 'admin',
      plan: 'paid',
      emailVerifiedAt: new Date(),
      passwordHash: await hashPassword(password),
    });
    this.logger.log(`Created admin ${email.toLowerCase()}`);
  }
}
```

`backend/src/admin/admin.module.ts`:
```ts
import { Module } from '@nestjs/common';
import { UsersModule } from '../users/users.module';
import { AdminBootstrapService } from './admin-bootstrap.service';

@Module({ imports: [UsersModule], providers: [AdminBootstrapService] })
export class AdminModule {}
```

Modify `backend/src/app.module.ts` — add to `imports`:
```ts
import { ScheduleModule } from '@nestjs/schedule';
import { AdminModule } from './admin/admin.module';
import { SchedulerModule } from './scheduler/scheduler.module';
// imports: [..., ScheduleModule.forRoot(), SchedulerModule, AdminModule]
```

- [ ] **Step 4: Run tests**

Run: `cd backend && npm test && npm run test:int`
Expected: all unit and integration tests PASS.

- [ ] **Step 5: Commit**

```bash
git add backend/src/scheduler backend/src/admin backend/src/app.module.ts backend/test/trial-admin.int-spec.ts
git commit -m "feat: daily trial expiry and first-admin bootstrap"
```

---

### Task 11: Placeholder frontend, Docker image, compose, deploy workflow

**Files:**
- Create: `frontend/package.json`, `frontend/vite.config.ts`, `frontend/tsconfig.json`, `frontend/tsconfig.app.json`, `frontend/tsconfig.node.json`, `frontend/index.html`, `frontend/src/main.tsx`, `frontend/src/App.tsx`, `frontend/src/index.css`, `frontend/src/vite-env.d.ts`
- Create: `Dockerfile`, `docker-compose.yml`, `backend/entrypoint.sh`, `.env.example`, `.github/workflows/deploy.yml`, `README.md`

**Interfaces:**
- Produces: production image serving the SPA at `/` and the API at `/api`; container listens on 3000; `GET /api/health` used by the Docker health check.

- [ ] **Step 1: Placeholder frontend**

`frontend/package.json`:
```json
{
  "name": "scanvas-frontend",
  "private": true,
  "version": "0.1.0",
  "type": "module",
  "scripts": {
    "dev": "vite",
    "build": "tsc -b && vite build",
    "preview": "vite preview"
  },
  "dependencies": {
    "react": "^19.2.6",
    "react-dom": "^19.2.6"
  },
  "devDependencies": {
    "@tailwindcss/vite": "^4.1.10",
    "@types/node": "^24.12.3",
    "@types/react": "^19.2.14",
    "@types/react-dom": "^19.2.3",
    "@vitejs/plugin-react": "^6.0.1",
    "tailwindcss": "^4.1.10",
    "typescript": "~6.0.2",
    "vite": "^8.0.12"
  }
}
```

`frontend/vite.config.ts`:
```ts
import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'
import tailwindcss from '@tailwindcss/vite'
import path from 'path'

export default defineConfig({
  plugins: [react(), tailwindcss()],
  resolve: { alias: { '@': path.resolve(__dirname, './src') } },
  server: {
    proxy: {
      '/api': { target: 'http://localhost:3000', changeOrigin: true },
      '/s': { target: 'http://localhost:3000', changeOrigin: true },
    },
  },
})
```

`frontend/tsconfig.json`:
```json
{ "files": [], "references": [{ "path": "./tsconfig.app.json" }, { "path": "./tsconfig.node.json" }] }
```

`frontend/tsconfig.app.json`:
```json
{
  "compilerOptions": {
    "tsBuildInfoFile": "./node_modules/.tmp/tsconfig.app.tsbuildinfo",
    "target": "ES2022",
    "useDefineForClassFields": true,
    "lib": ["ES2022", "DOM", "DOM.Iterable"],
    "module": "ESNext",
    "skipLibCheck": true,
    "moduleResolution": "bundler",
    "allowImportingTsExtensions": true,
    "verbatimModuleSyntax": true,
    "moduleDetection": "force",
    "noEmit": true,
    "jsx": "react-jsx",
    "strict": true,
    "noUnusedLocals": true,
    "noUnusedParameters": true,
    "noFallthroughCasesInSwitch": true,
    "ignoreDeprecations": "6.0",
    "baseUrl": ".",
    "paths": { "@/*": ["./src/*"] }
  },
  "include": ["src"]
}
```

`frontend/tsconfig.node.json`:
```json
{
  "compilerOptions": {
    "tsBuildInfoFile": "./node_modules/.tmp/tsconfig.node.tsbuildinfo",
    "target": "ES2023",
    "lib": ["ES2023"],
    "module": "ESNext",
    "skipLibCheck": true,
    "moduleResolution": "bundler",
    "allowImportingTsExtensions": true,
    "verbatimModuleSyntax": true,
    "moduleDetection": "force",
    "noEmit": true,
    "strict": true
  },
  "include": ["vite.config.ts"]
}
```

`frontend/index.html`:
```html
<!doctype html>
<html lang="en">
  <head>
    <meta charset="UTF-8" />
    <meta name="viewport" content="width=device-width, initial-scale=1.0" />
    <title>Scanvas</title>
  </head>
  <body>
    <div id="root"></div>
    <script type="module" src="/src/main.tsx"></script>
  </body>
</html>
```

`frontend/src/index.css`:
```css
@import "tailwindcss";
```

`frontend/src/vite-env.d.ts`:
```ts
/// <reference types="vite/client" />
```

`frontend/src/main.tsx`:
```tsx
import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import './index.css'
import App from './App'

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <App />
  </StrictMode>,
)
```

`frontend/src/App.tsx`:
```tsx
export default function App() {
  return (
    <main className="min-h-screen grid place-items-center p-8">
      <div className="text-center">
        <h1 className="text-3xl font-semibold">Scanvas</h1>
        <p className="mt-2 text-neutral-600">QR codes and the pages behind them. Coming soon.</p>
      </div>
    </main>
  )
}
```

Run: `cd frontend && npm install && npm run build`
Expected: `frontend/dist/index.html` produced.

- [ ] **Step 2: Docker image and entrypoint**

`backend/entrypoint.sh`:
```sh
#!/bin/sh
set -e

echo "Running database migrations..."
npx sequelize-cli db:migrate --env development

echo "Starting server..."
exec node dist/main
```

`Dockerfile`:
```dockerfile
# -- Stage 1: build the React/Vite frontend ──────────────────────────────────
FROM node:22-alpine AS frontend-builder
WORKDIR /build/frontend
COPY frontend/package*.json ./
RUN npm ci
COPY frontend/ ./
RUN npm run build

# -- Stage 2: build the NestJS backend ───────────────────────────────────────
FROM node:22-alpine AS backend-builder
WORKDIR /build/backend
COPY backend/package*.json ./
RUN npm ci
COPY backend/ ./
RUN npm run build

# -- Stage 3: production image ───────────────────────────────────────────────
FROM node:22-alpine AS production
WORKDIR /app

COPY backend/package*.json ./
RUN npm ci --omit=dev && npm cache clean --force

COPY --from=backend-builder /build/backend/dist ./dist
COPY --from=frontend-builder /build/frontend/dist ./public

COPY backend/.sequelizerc ./
COPY backend/src/shared/database/config ./src/shared/database/config
COPY backend/src/shared/database/migrations ./src/shared/database/migrations

COPY backend/entrypoint.sh ./
RUN sed -i 's/\r$//' entrypoint.sh && chmod +x entrypoint.sh

RUN mkdir -p /data/uploads && chown -R node:node /data /app
USER node

EXPOSE 3000
ENV NODE_ENV=production

HEALTHCHECK --interval=15s --timeout=5s --start-period=30s --retries=3 \
  CMD wget -qO- http://localhost:3000/api/health || exit 1

CMD ["./entrypoint.sh"]
```

- [ ] **Step 3: Compose, env example, deploy workflow, README**

`docker-compose.yml`:
```yaml
services:
  postgres:
    image: postgres:16-alpine
    restart: unless-stopped
    environment:
      POSTGRES_USER: ${DB_USER:-scanvas}
      POSTGRES_PASSWORD: ${DB_PASSWORD:?set DB_PASSWORD}
      POSTGRES_DB: ${DB_DATABASE:-scanvas}
    volumes:
      - postgres-data:/var/lib/postgresql/data
    healthcheck:
      test: ["CMD-SHELL", "pg_isready -U ${DB_USER:-scanvas} -d ${DB_DATABASE:-scanvas}"]
      interval: 10s
      timeout: 5s
      retries: 5
      start_period: 20s

  api:
    build:
      context: .
      dockerfile: Dockerfile
    restart: unless-stopped
    ports:
      - "${PORT:-3000}:3000"
    environment:
      NODE_ENV: production
      PORT: 3000
      PUBLIC_BASE_URL: ${PUBLIC_BASE_URL:?set PUBLIC_BASE_URL}
      DB_HOST: postgres
      DB_PORT: 5432
      DB_USER: ${DB_USER:-scanvas}
      DB_PASSWORD: ${DB_PASSWORD}
      DB_DATABASE: ${DB_DATABASE:-scanvas}
      DB_SCHEMA: ${DB_SCHEMA:-public}
      JWT_ACCESS_SECRET: ${JWT_ACCESS_SECRET:?set JWT_ACCESS_SECRET}
      GOOGLE_CLIENT_ID: ${GOOGLE_CLIENT_ID:-}
      GOOGLE_CLIENT_SECRET: ${GOOGLE_CLIENT_SECRET:-}
      SMTP_HOST: ${SMTP_HOST:-}
      SMTP_PORT: ${SMTP_PORT:-587}
      SMTP_USER: ${SMTP_USER:-}
      SMTP_PASS: ${SMTP_PASS:-}
      SMTP_FROM: ${SMTP_FROM:-Scanvas <no-reply@scanvas.io>}
      ADMIN_EMAIL: ${ADMIN_EMAIL:-}
      ADMIN_INITIAL_PASSWORD: ${ADMIN_INITIAL_PASSWORD:-}
      UPGRADE_CONTACT: ${UPGRADE_CONTACT:-}
      UPLOADS_DIR: /data/uploads
      TRIAL_DAYS: ${TRIAL_DAYS:-14}
      TRIAL_HOSTED_QUOTA: ${TRIAL_HOSTED_QUOTA:-10}
    volumes:
      - uploads-data:/data/uploads
    depends_on:
      postgres:
        condition: service_healthy

volumes:
  postgres-data:
    name: scanvas_postgres_data
  uploads-data:
    name: scanvas_uploads_data
```

`.env.example`:
```
# -- Application ───────────────────────────────────────────────────────────────
PORT=3000
NODE_ENV=development
# Public address of this app; used in short links (/s/abc1234) and email links
PUBLIC_BASE_URL=http://localhost:3000

# -- PostgreSQL ────────────────────────────────────────────────────────────────
DB_HOST=localhost
DB_PORT=5432
DB_USER=scanvas
DB_PASSWORD=change-me
DB_DATABASE=scanvas
DB_SCHEMA=public

# -- Auth ──────────────────────────────────────────────────────────────────────
# Generate with: openssl rand -hex 32
JWT_ACCESS_SECRET=change-me-to-64-hex-chars
# Google sign-in (Plan 5)
GOOGLE_CLIENT_ID=
GOOGLE_CLIENT_SECRET=

# -- First admin (created once on start-up; password is never reset afterwards)
ADMIN_EMAIL=admin@example.com
ADMIN_INITIAL_PASSWORD=change-me-now

# -- SMTP (leave SMTP_HOST empty in development to print emails to the log) ──
SMTP_HOST=
SMTP_PORT=587
SMTP_USER=
SMTP_PASS=
SMTP_FROM=Scanvas <no-reply@scanvas.io>

# -- Plans ─────────────────────────────────────────────────────────────────────
TRIAL_DAYS=14
TRIAL_HOSTED_QUOTA=10
# Where expired users are sent to upgrade (WhatsApp link or mailto:)
UPGRADE_CONTACT=https://wa.me/200000000000

# -- Files ─────────────────────────────────────────────────────────────────────
UPLOADS_DIR=./uploads

# -- Development only ──────────────────────────────────────────────────────────
CORS_ORIGIN=http://localhost:5173
THROTTLE_DISABLED=false
```

`.github/workflows/deploy.yml`:
```yaml
name: Deploy

on:
  push:
    branches:
      - production

jobs:
  deploy:
    name: Deploy to EC2 on branch push
    runs-on: ubuntu-latest

    steps:
      - name: Checkout the files
        uses: actions/checkout@v4

      - name: Copy repository contents via scp
        uses: appleboy/scp-action@master
        with:
          host: ${{ secrets.EC2_HOST }}
          username: ${{ secrets.EC2_USER }}
          key: ${{ secrets.EC2_PRIVATE_KEY }}
          source: '.'
          target: ${{ secrets.TARGET_DIR }}

      - name: Rebuild and restart Docker Compose
        uses: appleboy/ssh-action@master
        with:
          host: ${{ secrets.EC2_HOST }}
          username: ${{ secrets.EC2_USER }}
          key: ${{ secrets.EC2_PRIVATE_KEY }}
          script: |
            cd ${{ secrets.TARGET_DIR }}
            docker compose build
            docker compose up -d
            docker compose ps
```

`README.md`:
````markdown
# Scanvas

QR codes and the pages behind them.

## Develop

```bash
cp .env.example backend/.env       # then edit values
cd backend && npm install && npm run db:migrate && npm run start:dev
cd frontend && npm install && npm run dev
```

## Test

```bash
wsl -e docker run -d --name scanvas-test-pg -p 5433:5432 \
  -e POSTGRES_PASSWORD=postgres -e POSTGRES_DB=scanvas_test postgres:16-alpine
cd backend && npm test && npm run test:int
```

## Deploy

Push to the `production` branch. The GitHub Action copies the repo to EC2 and runs `docker compose build && docker compose up -d`.
Required repository secrets: `EC2_HOST`, `EC2_USER`, `EC2_PRIVATE_KEY`, `TARGET_DIR`.
On the server, put a `.env` next to `docker-compose.yml` with at least `DB_PASSWORD`, `JWT_ACCESS_SECRET`, `PUBLIC_BASE_URL`, `ADMIN_EMAIL`, `ADMIN_INITIAL_PASSWORD`, and SMTP settings.
````

- [ ] **Step 4: Verify the image end to end**

Create a throwaway env for the check (not committed), then build and run in WSL:
```bash
printf 'DB_PASSWORD=localcheck\nJWT_ACCESS_SECRET=local-check-secret-0123456789abcdef0123\nPUBLIC_BASE_URL=http://localhost:3080\nPORT=3080\nADMIN_EMAIL=admin@example.com\nADMIN_INITIAL_PASSWORD=local-check-pass\n' > .env
wsl -e sh -c "cd /mnt/c/Users/GHOST/Desktop/projects/scanvas && docker compose -p scanvas-check up -d --build"
```
Then: `curl -s http://localhost:3080/api/health` → `{"status":"ok"}`; `curl -s http://localhost:3080/ | grep -o '<title>Scanvas</title>'` → match.
Clean up: `wsl -e sh -c "cd /mnt/c/Users/GHOST/Desktop/projects/scanvas && docker compose -p scanvas-check down -v"` and delete `.env`.

- [ ] **Step 5: Commit**

```bash
git add frontend Dockerfile docker-compose.yml backend/entrypoint.sh .env.example .github README.md
git commit -m "build: placeholder frontend, Docker image, compose and EC2 deploy workflow"
```

---

## Spec coverage for this plan

| Spec section | Covered here | Deferred to |
|---|---|---|
| §2 plans, trial, expiry, manual upgrade | rules (T4), trial start (T8), expiry job (T10) | admin "Mark as paid" → Plan 5 |
| §4 architecture, modules | auth, users, plans, activity, mail, scheduler, admin bootstrap, health | qr-codes, pages, uploads, public, scans → Plan 2 |
| §5 data model | users, refresh_tokens, email_tokens, activity_events | other tables → Plan 2 |
| §9 security | argon2id, cookies, rotation + reuse, unverified limits, rate limits, ownership pattern | uploads, CSP, URL schemes → Plan 2; Google → Plan 5 |
| §10 i18n | user locale, bilingual emails | UI and hosted pages → Plans 2–3 |
| §11 errors | error format, codes, mail retries | hosted page error templates → Plan 2 |
| §12 testing | unit + Postgres integration tests | Playwright → Plan 5 |
| §13 deployment | Dockerfile, compose with uploads volume, entrypoint, health, workflow, `.env.example` | — |
