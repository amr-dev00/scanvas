import { execSync } from 'child_process';
import * as dotenv from 'dotenv';
import { rmSync } from 'fs';
import { join } from 'path';

export default async function globalSetup() {
  dotenv.config({ path: join(__dirname, '..', '.env.test'), override: true, quiet: true });
  // Files written by earlier runs (UPLOADS_DIR=test-uploads in .env.test).
  rmSync(join(__dirname, '..', 'test-uploads'), { recursive: true, force: true });
  execSync('npx sequelize-cli db:migrate --env development', {
    cwd: join(__dirname, '..'),
    env: process.env,
    stdio: 'inherit',
  });
}
