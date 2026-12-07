import type { FastifyInstance } from 'fastify';
import { z } from 'zod';
import { barcodeVariants, normalizeBarcode } from '../lib/barcodeNormalize.js';
import { resolveProductImageUrl } from '../lib/productImage.js';
import { notDeleted, publicProduct } from '../lib/productPublic.js';
import { prisma } from '../lib/prisma.js';
import { requireAuth } from '../lib/requireAuth.js';

const optionalText = z.string().trim().max(200).optional().nullable();

const imageUrlField = z
  .string()
  .max(2048)
  .optional()
  .nullable()
  .or(z.literal(''));

const createSchema = z.object({
  name: z.string().trim().min(1, 'Name is required').max(200),
  barcode: z
    .string()
    .trim()
    .min(4, 'Barcode is required')
    .max(32)
    .regex(/^[0-9A-Za-z-]+$/, 'Barcode must be letters, numbers, or dashes')
    .transform((value, ctx) => {
      const normalized = normalizeBarcode(value);
      if (!normalized) {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          message: 'Barcode must be 8–14 digits',
        });
        return z.NEVER;
      }
      return normalized;
    }),
  priceRupees: z
    .number()
    .finite()
    .min(0, 'Price cannot be negative')
    .max(10_000_000, 'Price must be ₹1 crore or less'),
  stockQty: z.number().int().min(0).max(1_000_000, 'Stock is too large').default(0),
  brand: optionalText,
  category: optionalText,
  sku: optionalText,
  color: optionalText,
  notes: z.string().trim().max(2000).optional().nullable(),
  imageUrl: imageUrlField,
  imageKey: z.string().trim().max(512).optional().nullable().or(z.literal('')),
});

const updateSchema = createSchema.partial();

const stockSchema = z.object({
  delta: z.number().int(),
});

const listQuerySchema = z.object({
  limit: z.coerce.number().int().min(1).max(100).default(30),
  cursor: z.string().trim().min(1).optional(),
});

function listItem(product: {
  id: string;
  name: string;
  barcode: string;
  pricePaise: number;
  stockQty: number;
  brand: string | null;
  category: string | null;
  imageUrl: string | null;
  createdAt: Date;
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
    imageUrl: product.imageUrl,
    createdAt: product.createdAt,
  };
}

function rupeesToPaise(rupees: number) {
  const paise = Math.round(rupees * 100);
  if (!Number.isSafeInteger(paise) || paise > 2_147_483_647) {
    throw new Error('PRICE_TOO_LARGE');
  }
  return paise;
}

function emptyToNull(value: string | null | undefined) {
  if (value == null) return null;
  const trimmed = value.trim();
  return trimmed.length ? trimmed : null;
}

function encodeCursor(createdAt: Date, id: string) {
  return Buffer.from(`${createdAt.toISOString()}|${id}`, 'utf8').toString('base64url');
}

function decodeCursor(cursor: string): { createdAt: Date; id: string } | null {
  try {
    const raw = Buffer.from(cursor, 'base64url').toString('utf8');
    const [iso, id] = raw.split('|');
    if (!iso || !id) return null;
    const createdAt = new Date(iso);
    if (Number.isNaN(createdAt.getTime())) return null;
    return { createdAt, id };
  } catch {
    return null;
  }
}

function asHttpError(error: unknown, fallback: string) {
  if (error instanceof Error) {
    const statusCode =
      'statusCode' in error && typeof (error as { statusCode?: unknown }).statusCode === 'number'
        ? (error as { statusCode: number }).statusCode
        : 400;
    return { statusCode, message: error.message };
  }
  return { statusCode: 500, message: fallback };
}

export async function productRoutes(app: FastifyInstance) {
  app.get('/products', async (request, reply) => {
    const auth = requireAuth(request, reply);
    if (!auth) return;

    const parsed = listQuerySchema.safeParse(request.query);
    if (!parsed.success) {
      return reply.code(400).send({ error: 'Invalid list query' });
    }

    const { limit } = parsed.data;
    const cursor =
      parsed.data.cursor != null ? decodeCursor(parsed.data.cursor) : null;
    if (parsed.data.cursor && !cursor) {
      return reply.code(400).send({ error: 'Invalid cursor' });
    }

    const rows = await prisma.product.findMany({
      where: {
        userId: auth.sub,
        ...notDeleted(),
        ...(cursor
          ? {
              OR: [
                { createdAt: { lt: cursor.createdAt } },
                { createdAt: cursor.createdAt, id: { lt: cursor.id } },
              ],
            }
          : {}),
      },
      orderBy: [{ createdAt: 'desc' }, { id: 'desc' }],
      take: limit + 1,
      select: {
        id: true,
        name: true,
        barcode: true,
        pricePaise: true,
        stockQty: true,
        brand: true,
        category: true,
        imageUrl: true,
        createdAt: true,
      },
    });

    const hasMore = rows.length > limit;
    const page = hasMore ? rows.slice(0, limit) : rows;
    const last = page[page.length - 1];
    const nextCursor = hasMore && last ? encodeCursor(last.createdAt, last.id) : null;

    reply.header('Cache-Control', 'private, max-age=30');
    return {
      items: page.map(listItem),
      nextCursor,
    };
  });

  app.post('/products', async (request, reply) => {
    const auth = requireAuth(request, reply);
    if (!auth) return;

    const parsed = createSchema.safeParse(request.body);
    if (!parsed.success) {
      return reply.code(400).send({
        error: parsed.error.issues[0]?.message ?? 'Validation failed',
        details: parsed.error.flatten(),
      });
    }

    const data = parsed.data;

    let pricePaise: number;
    try {
      pricePaise = rupeesToPaise(data.priceRupees);
    } catch {
      return reply.code(400).send({ error: 'Enter a valid sell price in ₹ (max 1 crore)' });
    }

    let imageUrl: string | null;
    try {
      imageUrl = await resolveProductImageUrl({
        userId: auth.sub,
        imageUrl: data.imageUrl,
        imageKey: data.imageKey,
      });
    } catch (error) {
      const err = asHttpError(error, 'Invalid image');
      return reply.code(err.statusCode).send({ error: err.message });
    }

    try {
      const product = await prisma.product.create({
        data: {
          userId: auth.sub,
          name: data.name,
          barcode: data.barcode,
          pricePaise,
          stockQty: data.stockQty,
          brand: emptyToNull(data.brand),
          category: emptyToNull(data.category),
          sku: emptyToNull(data.sku),
          color: emptyToNull(data.color),
          notes: emptyToNull(data.notes),
          imageUrl,
        },
      });
      return reply.code(201).send({ product: publicProduct(product) });
    } catch (error) {
      if (
        error &&
        typeof error === 'object' &&
        'code' in error &&
        error.code === 'P2002'
      ) {
        return reply.code(409).send({ error: 'A product with this barcode already exists' });
      }
      throw error;
    }
  });

  app.get('/products/by-barcode/:barcode', async (request, reply) => {
    const auth = requireAuth(request, reply);
    if (!auth) return;

    const { barcode } = request.params as { barcode: string };
    const variants = barcodeVariants(barcode);
    if (variants.length === 0) {
      return reply.code(400).send({ error: 'Enter a valid product barcode' });
    }
    const product = await prisma.product.findFirst({
      where: { userId: auth.sub, barcode: { in: variants }, ...notDeleted() },
    });
    if (!product) {
      return reply
        .code(404)
        .send({ error: 'Product not found', barcode: normalizeBarcode(barcode) ?? barcode.trim() });
    }
    return { product: publicProduct(product) };
  });

  app.get('/products/:id', async (request, reply) => {
    const auth = requireAuth(request, reply);
    if (!auth) return;

    const { id } = request.params as { id: string };
    const product = await prisma.product.findFirst({
      where: { id, userId: auth.sub, ...notDeleted() },
    });
    if (!product) {
      return reply.code(404).send({ error: 'Product not found' });
    }
    return { product: publicProduct(product) };
  });

  app.patch('/products/:id', async (request, reply) => {
    const auth = requireAuth(request, reply);
    if (!auth) return;

    const { id } = request.params as { id: string };
    const parsed = updateSchema.safeParse(request.body);
    if (!parsed.success) {
      return reply.code(400).send({
        error: parsed.error.issues[0]?.message ?? 'Validation failed',
        details: parsed.error.flatten(),
      });
    }

    const existing = await prisma.product.findFirst({
      where: { id, userId: auth.sub, ...notDeleted() },
    });
    if (!existing) {
      return reply.code(404).send({ error: 'Product not found' });
    }

    const data = parsed.data;
    let pricePaise: number | undefined;
    if (data.priceRupees !== undefined) {
      try {
        pricePaise = rupeesToPaise(data.priceRupees);
      } catch {
        return reply.code(400).send({ error: 'Enter a valid sell price in ₹ (max 1 crore)' });
      }
    }

    let imageUrl: string | null | undefined;
    if (data.imageUrl !== undefined || data.imageKey !== undefined) {
      try {
        imageUrl = await resolveProductImageUrl({
          userId: auth.sub,
          imageUrl: data.imageUrl,
          imageKey: data.imageKey,
        });
      } catch (error) {
        const err = asHttpError(error, 'Invalid image');
        return reply.code(err.statusCode).send({ error: err.message });
      }
    }

    try {
      const product = await prisma.product.update({
        where: { id },
        data: {
          ...(data.name !== undefined ? { name: data.name } : {}),
          ...(data.barcode !== undefined ? { barcode: data.barcode } : {}),
          ...(pricePaise !== undefined ? { pricePaise } : {}),
          ...(data.stockQty !== undefined ? { stockQty: data.stockQty } : {}),
          ...(data.brand !== undefined ? { brand: emptyToNull(data.brand) } : {}),
          ...(data.category !== undefined ? { category: emptyToNull(data.category) } : {}),
          ...(data.sku !== undefined ? { sku: emptyToNull(data.sku) } : {}),
          ...(data.color !== undefined ? { color: emptyToNull(data.color) } : {}),
          ...(data.notes !== undefined ? { notes: emptyToNull(data.notes) } : {}),
          ...(imageUrl !== undefined ? { imageUrl } : {}),
        },
      });
      return { product: publicProduct(product) };
    } catch (error) {
      if (
        error &&
        typeof error === 'object' &&
        'code' in error &&
        error.code === 'P2002'
      ) {
        return reply.code(409).send({ error: 'A product with this barcode already exists' });
      }
      throw error;
    }
  });

  app.delete('/products/:id', async (request, reply) => {
    const auth = requireAuth(request, reply);
    if (!auth) return;

    const { id } = request.params as { id: string };
    const existing = await prisma.product.findFirst({
      where: { id, userId: auth.sub, ...notDeleted() },
    });
    if (!existing) {
      return reply.code(404).send({ error: 'Product not found' });
    }

    // Soft delete so tombstones appear on sync pull
    await prisma.product.update({
      where: { id },
      data: { deletedAt: new Date() },
    });
    return { ok: true };
  });

  app.post('/products/:id/stock', async (request, reply) => {
    const auth = requireAuth(request, reply);
    if (!auth) return;

    const { id } = request.params as { id: string };
    const parsed = stockSchema.safeParse(request.body);
    if (!parsed.success) {
      return reply.code(400).send({ error: 'delta must be an integer' });
    }

    const existing = await prisma.product.findFirst({
      where: { id, userId: auth.sub, ...notDeleted() },
    });
    if (!existing) {
      return reply.code(404).send({ error: 'Product not found' });
    }

    const nextQty = existing.stockQty + parsed.data.delta;
    if (nextQty < 0) {
      return reply.code(400).send({ error: 'Stock cannot go below 0' });
    }

    // Atomic delta — same rule as sync stock_adjust
    const product = await prisma.product.update({
      where: { id },
      data: { stockQty: { increment: parsed.data.delta } },
    });
    return { product: publicProduct(product) };
  });
}
