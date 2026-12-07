# QEVION API

Node + Fastify + Prisma + PostgreSQL (Contabo or local).

## Setup

1. Create a Postgres database named `qevion`.
2. Copy `.env.example` to `.env` and set `DATABASE_URL` + `JWT_SECRET` + R2 vars (below).
3. Install and migrate:

```bash
npm install
npx prisma migrate deploy
npm run build
node --env-file=.env dist/index.js
# local dev:
npm run dev
```

API listens on `http://0.0.0.0:3001` (do not change host/port startup for PM2).

### Auth routes

- `POST /auth/register` `{ email, password, shopName?, otp }`
- `POST /auth/login` `{ email, password }`
- `POST /auth/forgot-password` `{ email }`
- `POST /auth/reset-password` `{ token, password }`
- `GET /auth/me` (Bearer token)

### Products + uploads

- `POST /uploads/presign` `{ contentType }` → `{ uploadUrl, key, publicUrl, expiresIn }`
- `GET /products?limit=30&cursor=` → `{ items, nextCursor }` (lean list fields)
- `GET /products/:id` → full product
- `POST /products` `{ name, barcode, priceRupees, ..., imageUrl|imageKey }` — `imageUrl` must be under `PUBLIC_PHOTO_BASE_URL` (no `data:` URIs)

### Cloudflare R2 (photos)

1. In Cloudflare dashboard → R2 → create a bucket (e.g. `qevion-photos`).
2. Enable **public access** for that bucket (or attach a custom domain). Set `PUBLIC_PHOTO_BASE_URL` to the public base **without** a trailing slash (example: `https://pub-xxxxx.r2.dev` or `https://photos.yourdomain.com`).
3. Create an R2 API token with Object Read & Write on that bucket. Fill:
   - `R2_ENDPOINT` (`https://<accountid>.r2.cloudflarestorage.com`)
   - `R2_ACCESS_KEY_ID`
   - `R2_SECRET_ACCESS_KEY`
   - `R2_PUBLIC_BUCKET` / `R2_PRIVATE_BUCKET`
   - `PUBLIC_PHOTO_BASE_URL`
4. Optional: `PRESIGN_TTL_SECONDS` (default 300), `MAX_UPLOAD_BYTES` (default 10485760).
5. **CORS:** native mobile apps do not need R2 CORS. For an Expo **web** build, allow your web origin on the bucket with methods `PUT`, `GET`, `HEAD` and headers `Content-Type`.

Migrate existing base64 `imageUrl` rows to R2:

```bash
npm run migrate:images -- --dry-run
npm run migrate:images
```

### Offline sync (Phase 1 — server)

- `GET /sync/pull?cursor=0&limit=500` (Bearer) → `{ changes: [{ resource, record }], nextCursor, hasMore }`
  - Includes soft-deleted products (tombstones with `deletedAt` set).
  - `cursor` is the last seen `syncSeq` (stringified bigint). Use `0` for a full download.
- `POST /sync/push` `{ deviceId, mutations: [...] }` (max 100)
  - Each mutation: `{ mutationId, resource: "product", op, recordId, fields?, delta? }`
  - `op`: `create` | `update` | `delete` | `stock_adjust`
  - Idempotent via `ProcessedMutation` (`mutationId` UUID). Retries return the stored result.
  - Response: `{ deviceId, results: [{ mutationId, status, code?, error?, record? }] }`

#### Conflict rules

1. **Field updates:** last write applied by the server wins per field. Clients must replace local rows with the canonical `record` from the response / pull.
2. **Stock:** never sync absolute `stockQty` from a device. Use `stock_adjust` with a signed integer `delta` (atomic SQL increment). Rejects with `NEGATIVE_STOCK` if result would be &lt; 0.
3. **Delete beats update:** updating a soft-deleted row returns `status: "gone"` (code `DELETED`). Client should remove/mark local row.
4. **Duplicate barcode:** active barcodes are unique per user (`WHERE deletedAt IS NULL`). Violations return `status: "rejected"`, `code: "DUPLICATE_BARCODE"`. Never silently drop — surface as needs-attention on the device (Phase 2).

`DELETE /products/:id` now **soft-deletes** (`deletedAt`). List/get/lookup ignore deleted rows; sync pull still returns tombstones.

#### Curl scenarios (replace TOKEN)

```bash
# Full pull
curl -s "https://inventory.quivom.com/sync/pull?cursor=0&limit=50" \
  -H "Authorization: Bearer $TOKEN"

# Create offline-style product (client UUID)
MID=$(uuidgen) RID=$(uuidgen)
curl -s -X POST https://inventory.quivom.com/sync/push \
  -H "Authorization: Bearer $TOKEN" -H "Content-Type: application/json" \
  -d "{\"deviceId\":\"test-device\",\"mutations\":[{\"mutationId\":\"$MID\",\"resource\":\"product\",\"op\":\"create\",\"recordId\":\"$RID\",\"fields\":{\"name\":\"Offline Milk\",\"barcode\":\"8901262999001\",\"priceRupees\":68,\"stockQty\":2}}]}"

# Retry same mutationId (must be identical result, not double-create)
curl -s -X POST https://inventory.quivom.com/sync/push \
  -H "Authorization: Bearer $TOKEN" -H "Content-Type: application/json" \
  -d "{\"deviceId\":\"test-device\",\"mutations\":[{\"mutationId\":\"$MID\",\"resource\":\"product\",\"op\":\"create\",\"recordId\":\"$RID\",\"fields\":{\"name\":\"Offline Milk\",\"barcode\":\"8901262999001\",\"priceRupees\":68,\"stockQty\":2}}]}"

# Stock adjust +2
MID2=$(uuidgen)
curl -s -X POST https://inventory.quivom.com/sync/push \
  -H "Authorization: Bearer $TOKEN" -H "Content-Type: application/json" \
  -d "{\"deviceId\":\"test-device\",\"mutations\":[{\"mutationId\":\"$MID2\",\"resource\":\"product\",\"op\":\"stock_adjust\",\"recordId\":\"$RID\",\"delta\":2}]}"

# Soft delete
MID3=$(uuidgen)
curl -s -X POST https://inventory.quivom.com/sync/push \
  -H "Authorization: Bearer $TOKEN" -H "Content-Type: application/json" \
  -d "{\"deviceId\":\"test-device\",\"mutations\":[{\"mutationId\":\"$MID3\",\"resource\":\"product\",\"op\":\"delete\",\"recordId\":\"$RID\"}]}"

# Pull again — expect tombstone with deletedAt set
curl -s "https://inventory.quivom.com/sync/pull?cursor=0&limit=50" \
  -H "Authorization: Bearer $TOKEN"
```
