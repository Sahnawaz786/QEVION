import 'dotenv/config';
import cors from '@fastify/cors';
import formbody from '@fastify/formbody';
import Fastify from 'fastify';
import { authRoutes } from './routes/auth.js';
import { lookupRoutes } from './routes/lookup.js';
import { productRoutes } from './routes/products.js';
import { resetUiRoutes } from './routes/resetUi.js';

const port = Number(process.env.PORT ?? 3001);
const app = Fastify({
  logger: true,
  // product photos may arrive as data URLs until object storage exists
  bodyLimit: 3 * 1024 * 1024,
});

await app.register(cors, {
  origin: true,
});
await app.register(formbody);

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
  // Missing Product table (or other schema drift) shows up as Prisma P2021
  if (prismaCode === 'P2021' || /does not exist/i.test(message)) {
    message =
      'Database is missing tables. Run `npx prisma migrate deploy` on the API server.';
  }
  return reply.code(statusCode).send({ error: message });
});

app.get('/health', async () => ({ ok: true, service: 'qevion-api' }));

app.get('/health/db', async (_request, reply) => {
  try {
    const { prisma } = await import('./lib/prisma.js');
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
await app.register(productRoutes);
await app.register(lookupRoutes);
await app.register(resetUiRoutes);

try {
  await app.listen({ port, host: '0.0.0.0' });
  console.log(`QEVION API listening on http://0.0.0.0:${port}`);
} catch (error) {
  app.log.error(error);
  process.exit(1);
}
