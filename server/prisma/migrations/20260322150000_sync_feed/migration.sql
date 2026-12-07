-- Soft delete + sync change feed for Product
ALTER TABLE "Product" ADD COLUMN IF NOT EXISTS "deletedAt" TIMESTAMP(3);
ALTER TABLE "Product" ADD COLUMN IF NOT EXISTS "syncSeq" BIGINT NOT NULL DEFAULT 0;

-- Global sequence for sync cursors (shared across synced tables later)
CREATE SEQUENCE IF NOT EXISTS "qevion_sync_seq";

-- Backfill existing rows so first pull works
UPDATE "Product"
SET "syncSeq" = nextval('qevion_sync_seq')
WHERE "syncSeq" = 0;

-- Trigger: every INSERT/UPDATE gets a new syncSeq (covers all write paths)
CREATE OR REPLACE FUNCTION qevion_product_set_sync_seq()
RETURNS TRIGGER AS $$
BEGIN
  NEW."syncSeq" := nextval('qevion_sync_seq');
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

DROP TRIGGER IF EXISTS product_sync_seq_trg ON "Product";
CREATE TRIGGER product_sync_seq_trg
  BEFORE INSERT OR UPDATE ON "Product"
  FOR EACH ROW
  EXECUTE PROCEDURE qevion_product_set_sync_seq();

-- Replace hard unique with partial unique (active barcodes only)
ALTER TABLE "Product" DROP CONSTRAINT IF EXISTS "Product_userId_barcode_key";
DROP INDEX IF EXISTS "Product_userId_barcode_key";

CREATE UNIQUE INDEX IF NOT EXISTS "Product_userId_barcode_active_key"
  ON "Product" ("userId", "barcode")
  WHERE "deletedAt" IS NULL;

CREATE INDEX IF NOT EXISTS "Product_userId_syncSeq_idx"
  ON "Product" ("userId", "syncSeq");

-- Idempotency for sync push
CREATE TABLE IF NOT EXISTS "ProcessedMutation" (
  "mutationId" TEXT NOT NULL,
  "userId" TEXT NOT NULL,
  "result" JSONB NOT NULL,
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "ProcessedMutation_pkey" PRIMARY KEY ("mutationId")
);

CREATE INDEX IF NOT EXISTS "ProcessedMutation_userId_idx"
  ON "ProcessedMutation" ("userId");
