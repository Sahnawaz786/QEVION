import type { FastifyInstance } from 'fastify';
import { z } from 'zod';
import { barcodeVariants, normalizeBarcode } from '../lib/barcodeNormalize.js';
import { lookupPublicBarcode } from '../lib/barcodeLookup.js';
import { prisma } from '../lib/prisma.js';
import { requireAuth } from '../lib/requireAuth.js';

const barcodeParam = z
  .string()
  .trim()
  .min(4)
  .max(64);

function publicProduct(product: {
  id: string;
  name: string;
  barcode: string;
  pricePaise: number;
  stockQty: number;
  brand: string | null;
  category: string | null;
  sku: string | null;
  color: string | null;
  notes: string | null;
  imageUrl: string | null;
  createdAt: Date;
  updatedAt: Date;
}) {
  return {
    id: product.id,
    name: product.name,
    barcode: product.barcode,
    pricePaise: product.pricePaise,
    priceRupees: product.pricePaise / 100,
    stockQty: product.stockQty,
    brand: product.brand,
    category: product.category,
    sku: product.sku,
    color: product.color,
    notes: product.notes,
    imageUrl: product.imageUrl,
    createdAt: product.createdAt,
    updatedAt: product.updatedAt,
  };
}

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
      where: { userId: auth.sub, barcode: { in: variants } },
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
