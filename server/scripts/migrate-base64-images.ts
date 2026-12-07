/**
 * Migrate Product.imageUrl data: URIs to Cloudflare R2.
 *
 * Usage:
 *   npx tsx scripts/migrate-base64-images.ts
 *   npx tsx scripts/migrate-base64-images.ts --dry-run
 */
import 'dotenv/config';
import { randomUUID } from 'node:crypto';
import { PrismaClient } from '@prisma/client';
import { getR2Config, publicUrlForKey, putObjectBuffer } from '../src/lib/r2.js';

const dryRun = process.argv.includes('--dry-run');
const prisma = new PrismaClient();

function parseDataUri(dataUri: string): { contentType: string; buffer: Buffer } | null {
  const match = /^data:(image\/(?:jpeg|png|webp));base64,(.+)$/i.exec(dataUri);
  if (!match) return null;
  const contentType = match[1].toLowerCase();
  try {
    const buffer = Buffer.from(match[2], 'base64');
    if (!buffer.length) return null;
    return { contentType, buffer };
  } catch {
    return null;
  }
}

function extFor(contentType: string) {
  if (contentType === 'image/png') return 'png';
  if (contentType === 'image/webp') return 'webp';
  return 'jpg';
}

async function main() {
  getR2Config();

  const products = await prisma.product.findMany({
    where: { imageUrl: { startsWith: 'data:' } },
    select: { id: true, userId: true, imageUrl: true },
  });

  let migrated = 0;
  let skipped = 0;
  let failed = 0;

  console.log(`Found ${products.length} data: image rows${dryRun ? ' (dry-run)' : ''}`);

  for (const product of products) {
    const imageUrl = product.imageUrl ?? '';
    if (!imageUrl.startsWith('data:')) {
      skipped += 1;
      continue;
    }

    const parsed = parseDataUri(imageUrl);
    if (!parsed) {
      console.warn(`skip invalid data uri product=${product.id}`);
      failed += 1;
      continue;
    }

    if (parsed.buffer.length > getR2Config().maxUploadBytes) {
      console.warn(
        `skip oversized product=${product.id} bytes=${parsed.buffer.length} max=${getR2Config().maxUploadBytes}`,
      );
      failed += 1;
      continue;
    }

    const key = `products/${product.userId}/${randomUUID()}.${extFor(parsed.contentType)}`;
    const publicUrl = publicUrlForKey(key);

    if (dryRun) {
      console.log(`dry-run product=${product.id} -> ${key} bytes=${parsed.buffer.length}`);
      migrated += 1;
      continue;
    }

    try {
      await putObjectBuffer({
        key,
        body: parsed.buffer,
        contentType: parsed.contentType,
      });
      await prisma.product.update({
        where: { id: product.id },
        data: { imageUrl: publicUrl },
      });
      console.log(`migrated product=${product.id}`);
      migrated += 1;
    } catch (error) {
      failed += 1;
      console.error(
        `failed product=${product.id}`,
        error instanceof Error ? error.message : error,
      );
    }
  }

  console.log(
    JSON.stringify(
      {
        dryRun,
        found: products.length,
        migrated,
        skipped,
        failed,
      },
      null,
      2,
    ),
  );
}

main()
  .catch((error) => {
    console.error(error instanceof Error ? error.message : error);
    process.exitCode = 1;
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
