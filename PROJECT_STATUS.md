# QEVION — Project Status

Last updated: 2026-03-22 (auth working; password-reset email via SMTP — fill server/.env SMTP_*)

Use this file after a chat/context reset to know what was decided and what is already built.

---

## Product decisions (locked)

| Topic | Decision |
|-------|----------|
| App type | Shop / inventory tool (not personal notebook) |
| Scan data | Own catalog **and** public lookup (UPCitemdb primary + Open Food Facts fallback) |
| Stock | Yes in MVP (qty + ± on detail) |
| Currency | Indian Rupees (₹) |
| Data | **Cloud-only** — Prisma + **PostgreSQL** (not local SQLite, not MongoDB) |
| Auth | Email + password for shop owner, JWT |
| Hosting target | Contabo VPS; **HTTP OK for now** (no domain yet) |
| Design | Stitch UI first, then Expo implementation |
| Build order | **Auth first** → then barcode scan / catalog / products |

---

## Architecture

```
Phone (Expo)  --HTTP JSON-->  Node API (Fastify)  --Prisma-->  PostgreSQL
                                    |
                                    +--> (later) UPCitemdb / Open Food Facts
```

- Prisma runs **only on the server**, never inside React Native.
- JWT stored on device via `expo-secure-store`.
- Contabo is the long-term host; **dev currently uses local Postgres + local API**.

---

## Stitch UI

- Project title: **QEVION Shop Inventory**
- Project id: `projects/11639196977333100812`
- Design system: `assets/139222665704835387` (ink blue `#0B3A6E`, IBM Plex Sans, light gray `#F3F5F7`)

### Screens generated

**Auth**
- Login
- Register
- Forgot Password
- Check Your Email
- Reset New Password
- Password Updated

**Inventory (designed; not coded yet)**
- Scan
- Scan Result — In Catalog (+ variation)
- Scan Result — Public Match (+ variation)
- Scan Result — Not Found (+ variation)
- Catalog (+ grid variation)
- Add Product (+ variation)
- Product Detail
- UX flowchart image

Open in: https://stitch.withgoogle.com/

---

## What is already implemented in code

### Server — `server/`

- Fastify API on port **3001**
- Prisma schema: `User`, `PasswordReset`
- Routes:
  - `GET /health`
  - `POST /auth/register` `{ email, password, shopName? }`
  - `POST /auth/login` `{ email, password }`
  - `POST /auth/forgot-password` `{ email }`
  - `POST /auth/reset-password` `{ token, password }`
  - `GET /auth/me` (Bearer JWT)
- Password reset: real email via **Resend**; link opens `GET/POST /auth/reset-ui` on the API
- Registration requires email **OTP**: `POST /auth/send-registration-otp` then `POST /auth/register` with `otp`
- Configure `RESEND_API_KEY` + `PUBLIC_API_URL` in `server/.env` (free key at resend.com)
- Config: `server/.env` (gitignored) — local Postgres DB name **`qevion`**
- Example: `server/.env.example`

### Mobile — Expo Router (SDK 58)

**Auth screens (built, Stitch-aligned)**
- `app/(auth)/login.tsx`
- `app/(auth)/register.tsx`
- `app/(auth)/forgot-password.tsx`
- `app/(auth)/check-email.tsx`
- `app/(auth)/reset-password.tsx`
- `app/(auth)/password-updated.tsx`

**Supporting**
- `context/AuthContext.tsx` — session + SecureStore
- `lib/api.ts` — API client
- `components/auth/AuthForm.tsx` — shared form UI
- `constants/theme.ts` — QEVION colors
- `app.config.js` — injects `extra.apiUrl`
- `app/(tabs)/index.tsx` — signed-in placeholder + Sign out
- Tabs still placeholders (Home / Catalog) — Scan/Add not built yet

### API URL (dev)

Default / baked-in LAN URL:

```text
http://192.168.1.11:3001
```

Also set in `.env` as `EXPO_PUBLIC_API_URL`.  
If the PC’s Wi‑Fi IP changes, update **both** `lib/api.ts` (`DEV_API_URL`) and `.env`, then restart Expo with cache clear:

```bash
npx expo start -c
```

Android cleartext HTTP enabled in `app.json` (`usesCleartextTraffic: true`).

---

## How to run (dev)

Terminal 1 — API:

```bash
cd server
npm run dev
```

Terminal 2 — app:

```bash
cd c:\dev\QEVION
npm run android
```

Phone/emulator and PC must be on the **same Wi‑Fi**.

---

## Bugs already fixed (don’t reintroduce)

1. **`unstable_settings.anchor`** must be `"(auth)"`, not `"(auth)/login"`.
2. **API unreachable / `10.0.2.2`** — physical devices need LAN IP (`192.168.1.11`), not emulator-only `10.0.2.2`. Env alone wasn’t enough; URL is hardcoded as fallback in `lib/api.ts` + `app.config.js`.
3. **Maximum update depth exceeded** after logout — caused by auth `index` `<Redirect>` fighting root layout redirects. Fix: navigate with `router.replace` in `useEffect` / after actions; do **not** return competing `<Redirect>`s from layout + index.

---

## What is NOT done yet

- Edit product fields UI (name/price/barcode) — detail currently has stock ± + delete only
- Barcode generate/preview on Add Product
- Contabo deploy (Postgres + API + firewall + app pointing at Contabo IP)
- HTTPS / domain

---

## Suggested next implementation slice

1. ~~Product CRUD + Catalog/Add/Detail~~
2. ~~Scan + public lookup (UPCitemdb → Open Food Facts)~~
3. Contabo deploy

---

## Key paths cheat sheet

| Path | Purpose |
|------|---------|
| `PROJECT_STATUS.md` | This file |
| `AGENTS.md` | Expo agent rules for this repo |
| `server/` | Fastify + Prisma API |
| `server/prisma/schema.prisma` | DB schema |
| `app/(auth)/` | Auth screens |
| `app/(tabs)/` | Post-login tabs (placeholders) |
| `lib/api.ts` | Mobile → API client |
| `context/AuthContext.tsx` | Auth session |
| `.env` / `server/.env` | Local secrets (gitignored) |

---

## Cursor / Stitch notes

- Stitch MCP was configured in the user’s global `~/.cursor/mcp.json` with API key header `X-Goog-Api-Key` (do not commit keys).
- If the Stitch key was pasted in chat earlier, it should be rotated in Stitch settings.
