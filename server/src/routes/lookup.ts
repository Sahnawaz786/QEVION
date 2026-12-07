import type { FastifyInstance } from 'fastify';
import { z } from 'zod';
import { barcodeVariants, normalizeBarcode } from '../lib/barcodeNormalize.js';
import { lookupPublicBarcode } from '../lib/barcodeLookup.js';
import { publicProduct } from '../lib/productPublic.js';
import { prisma } from '../lib/prisma.js';
import { requireAuth } from '../lib/requireAuth.js';

const barcodeParam = z
  .string()
  .trim()
  .min(4)
  .max(64);

export async function lookupRoutes(app: FastifyInstance) {
  app.get('/lookup/barcode/:barcode', async (request, reply) => {
    const auth = requireAuth(request, reply);
    if (!auth) return;

    const raw = (request.params as { barcode: string }).barcode;
    const parsed = barcodeParam.safeParse(decodeURIComponent(raw));
    if (!parsed.success) {
      return reply.code(400).send({ error: 'Enter a valid barcode' });
    }

    const barcode = normalizeBarcode(parsed.data);
    if (!barcode) {
      return reply.code(400).send({ error: 'Enter a valid product barcode (8–14 digits)' });
    }

    const variants = barcodeVariants(barcode);
    const existing = await prisma.product.findFirst({
      where: { userId: auth.sub, barcode: { in: variants }, deletedAt: null },
    });
    if (existing) {
      return {
        match: 'catalog' as const,
        product: publicProduct(existing),
      };
    }

    const suggestion = await lookupPublicBarcode(barcode);
    if (suggestion) {
      return {
        match: 'public' as const,
        suggestion,
      };
    }

    return {
      match: 'none' as const,
      barcode,
    };
  });
}
