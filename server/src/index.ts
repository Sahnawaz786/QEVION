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

app.get('/health', async () => ({ ok: true, service: 'qevion-api' }));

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
