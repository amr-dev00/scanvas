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
