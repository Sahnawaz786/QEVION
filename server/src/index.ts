import 'dotenv/config';
import compress from '@fastify/compress';
import cors from '@fastify/cors';
import formbody from '@fastify/formbody';
import Fastify from 'fastify';
import { prisma } from './lib/prisma.js';
import { getR2Config } from './lib/r2.js';
import { authRoutes } from './routes/auth.js';
import { lookupRoutes } from './routes/lookup.js';
import { productRoutes } from './routes/products.js';
import { resetUiRoutes } from './routes/resetUi.js';
import { syncRoutes } from './routes/sync.js';
import { uploadRoutes } from './routes/uploads.js';

// Fail fast if R2 is not configured (needed for photo uploads).
getR2Config();

const port = Number(process.env.PORT ?? 3001);
const app = Fastify({
  logger: true,
  // Photos go to R2 via presigned PUT. Sync push allows up to 100 small mutations.
  bodyLimit: 512 * 1024,
});

await app.register(cors, {
  origin: true,
});
await app.register(formbody);
await app.register(compress, { global: true });

app.setErrorHandler((error, request, reply) => {
  request.log.error(error);
  const code =
    error && typeof error === 'object' && 'statusCode' in error
      ? Number((error as { statusCode?: number }).statusCode)
      : 500;
  const statusCode = Number.isFinite(code) && code >= 400 ? code : 500;
  const prismaCode =
    error && typeof error === 'object' && 'code' in error
      ? String((error as { code?: string }).code)
      : null;
  let message =
    error instanceof Error ? error.message : 'Internal Server Error';
  if (prismaCode === 'P2021' || /does not exist/i.test(message)) {
    message =
      'Database is missing tables. Run `npx prisma migrate deploy` on the API server.';
  }
  return reply.code(statusCode).send({ error: message });
});

app.get('/health', async () => ({ ok: true, service: 'qevion-api' }));

app.get('/health/db', async (_request, reply) => {
  try {
    await prisma.$queryRawUnsafe('SELECT 1 FROM "Product" LIMIT 1');
    return { ok: true, productTable: true };
  } catch (error) {
    return reply.code(500).send({
      ok: false,
      productTable: false,
      error: error instanceof Error ? error.message : 'Database check failed',
    });
  }
});

await app.register(authRoutes);
await app.register(uploadRoutes);
await app.register(productRoutes);
await app.register(lookupRoutes);
await app.register(syncRoutes);
await app.register(resetUiRoutes);

try {
  await prisma.$connect();
  await app.listen({ port, host: '0.0.0.0' });
  console.log(`QEVION API listening on http://0.0.0.0:${port}`);
} catch (error) {
  app.log.error(error);
  process.exit(1);
}
