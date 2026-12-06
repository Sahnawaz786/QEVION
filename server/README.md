# QEVION API

Node + Fastify + Prisma + PostgreSQL (Contabo or local).

## Setup

1. Create a Postgres database named `qevion`.
2. Copy `.env.example` to `.env` and set `DATABASE_URL` + `JWT_SECRET`.
3. Install and migrate:

```bash
npm install
npx prisma migrate deploy
npm run dev
```

API listens on `http://0.0.0.0:3001`.

### Auth routes

- `POST /auth/register` `{ email, password, shopName? }`
- `POST /auth/login` `{ email, password }`
- `POST /auth/forgot-password` `{ email }`
- `POST /auth/reset-password` `{ token, password }`
- `GET /auth/me` (Bearer token)

Until SMTP is configured, set `AUTH_DEV_RETURN_RESET_TOKEN=true` so forgot-password returns `resetToken` for the mobile reset flow.
