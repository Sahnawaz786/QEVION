import type { FastifyInstance } from 'fastify';
import { Prisma } from '@prisma/client';
import { z } from 'zod';
import { normalizeBarcode } from '../lib/barcodeNormalize.js';
import { publicProduct } from '../lib/productPublic.js';
import { prisma } from '../lib/prisma.js';
import { requireAuth } from '../lib/requireAuth.js';

const pullQuerySchema = z.object({
  cursor: z.coerce.bigint().min(0n).default(0n),
  limit: z.coerce.number().int().min(1).max(500).default(500),
});

const mutationSchema = z.object({
  mutationId: z.string().uuid(),
  resource: z.literal('product'),
  op: z.enum(['create', 'update', 'delete', 'stock_adjust']),
  recordId: z.string().min(1).max(64),
  fields: z.record(z.string(), z.unknown()).optional(),
  delta: z.number().int().optional(),
});

const pushSchema = z.object({
  deviceId: z.string().trim().min(1).max(128),
  mutations: z.array(mutationSchema).min(1).max(100),
});

type MutationResult = {
  mutationId: string;
  status: 'applied' | 'conflict' | 'rejected' | 'gone';
  code?: string;
  error?: string;
  record?: ReturnType<typeof publicProduct> | null;
};

function patchFields(fields: Record<string, unknown> | undefined) {
  if (!fields) return {};
  const data: Prisma.ProductUpdateInput = {};

  if (typeof fields.name === 'string') data.name = fields.name.trim().slice(0, 200);
  if (typeof fields.barcode === 'string') {
    const normalized = normalizeBarcode(fields.barcode);
    if (normalized) data.barcode = normalized;
  }
  if (typeof fields.priceRupees === 'number' && Number.isFinite(fields.priceRupees)) {
    data.pricePaise = Math.round(fields.priceRupees * 100);
  }
  if (typeof fields.pricePaise === 'number' && Number.isFinite(fields.pricePaise)) {
    data.pricePaise = Math.round(fields.pricePaise);
  }
  if (typeof fields.brand === 'string' || fields.brand === null) {
    data.brand = typeof fields.brand === 'string' ? fields.brand.trim() || null : null;
  }
  if (typeof fields.category === 'string' || fields.category === null) {
    data.category =
      typeof fields.category === 'string' ? fields.category.trim() || null : null;
  }
  if (typeof fields.sku === 'string' || fields.sku === null) {
    data.sku = typeof fields.sku === 'string' ? fields.sku.trim() || null : null;
  }
  if (typeof fields.color === 'string' || fields.color === null) {
    data.color = typeof fields.color === 'string' ? fields.color.trim() || null : null;
  }
  if (typeof fields.notes === 'string' || fields.notes === null) {
    data.notes = typeof fields.notes === 'string' ? fields.notes.trim() || null : null;
  }
  if (typeof fields.imageUrl === 'string' || fields.imageUrl === null) {
    const url = typeof fields.imageUrl === 'string' ? fields.imageUrl.trim() : null;
    if (url?.toLowerCase().startsWith('data:')) {
      throw Object.assign(new Error('data: image URLs are not allowed'), { statusCode: 400 });
    }
    data.imageUrl = url || null;
  }
  return data;
}

function isUniqueViolation(error: unknown) {
  return (
    error instanceof Prisma.PrismaClientKnownRequestError && error.code === 'P2002'
  );
}

async function storeAndReturn(
  userId: string,
  mutationId: string,
  result: MutationResult,
): Promise<MutationResult> {
  await prisma.processedMutation.create({
    data: {
      mutationId,
      userId,
      result: result as unknown as Prisma.InputJsonValue,
    },
  });
  return result;
}

async function applyMutation(
  userId: string,
  mutation: z.infer<typeof mutationSchema>,
): Promise<MutationResult> {
  const existingProcessed = await prisma.processedMutation.findUnique({
    where: { mutationId: mutation.mutationId },
  });
  if (existingProcessed) {
    return existingProcessed.result as MutationResult;
  }

  try {
    if (mutation.op === 'create') {
      const fields = mutation.fields ?? {};
      const name = typeof fields.name === 'string' ? fields.name.trim() : '';
      const barcodeRaw = typeof fields.barcode === 'string' ? fields.barcode : '';
      const barcode = normalizeBarcode(barcodeRaw);
      if (!name || !barcode) {
        return storeAndReturn(userId, mutation.mutationId, {
          mutationId: mutation.mutationId,
          status: 'rejected',
          code: 'VALIDATION',
          error: 'name and barcode are required for create',
        });
      }

      let pricePaise = 0;
      if (typeof fields.pricePaise === 'number') pricePaise = Math.round(fields.pricePaise);
      else if (typeof fields.priceRupees === 'number') {
        pricePaise = Math.round(fields.priceRupees * 100);
      }

      const stockQty =
        typeof fields.stockQty === 'number' && Number.isFinite(fields.stockQty)
          ? Math.max(0, Math.round(fields.stockQty))
          : 0;

      try {
        const product = await prisma.product.create({
          data: {
            id: mutation.recordId,
            userId,
            name: name.slice(0, 200),
            barcode,
            pricePaise,
            stockQty,
            brand: typeof fields.brand === 'string' ? fields.brand.trim() || null : null,
            category:
              typeof fields.category === 'string' ? fields.category.trim() || null : null,
            sku: typeof fields.sku === 'string' ? fields.sku.trim() || null : null,
            color: typeof fields.color === 'string' ? fields.color.trim() || null : null,
            notes: typeof fields.notes === 'string' ? fields.notes.trim() || null : null,
            imageUrl:
              typeof fields.imageUrl === 'string' && !fields.imageUrl.startsWith('data:')
                ? fields.imageUrl.trim() || null
                : null,
          },
        });
        return storeAndReturn(userId, mutation.mutationId, {
          mutationId: mutation.mutationId,
          status: 'applied',
          record: publicProduct(product),
        });
      } catch (error) {
        if (isUniqueViolation(error)) {
          return storeAndReturn(userId, mutation.mutationId, {
            mutationId: mutation.mutationId,
            status: 'rejected',
            code: 'DUPLICATE_BARCODE',
            error: 'A product with this barcode already exists',
          });
        }
        throw error;
      }
    }

    if (mutation.op === 'update') {
      const existing = await prisma.product.findFirst({
        where: { id: mutation.recordId, userId },
      });
      if (!existing) {
        return storeAndReturn(userId, mutation.mutationId, {
          mutationId: mutation.mutationId,
          status: 'gone',
          code: 'NOT_FOUND',
          error: 'Product not found',
          record: null,
        });
      }
      if (existing.deletedAt) {
        return storeAndReturn(userId, mutation.mutationId, {
          mutationId: mutation.mutationId,
          status: 'gone',
          code: 'DELETED',
          error: 'Product was deleted',
          record: publicProduct(existing),
        });
      }

      try {
        const product = await prisma.product.update({
          where: { id: existing.id },
          data: patchFields(mutation.fields),
        });
        return storeAndReturn(userId, mutation.mutationId, {
          mutationId: mutation.mutationId,
          status: 'applied',
          record: publicProduct(product),
        });
      } catch (error) {
        if (isUniqueViolation(error)) {
          return storeAndReturn(userId, mutation.mutationId, {
            mutationId: mutation.mutationId,
            status: 'rejected',
            code: 'DUPLICATE_BARCODE',
            error: 'A product with this barcode already exists',
          });
        }
        throw error;
      }
    }

    if (mutation.op === 'delete') {
      const existing = await prisma.product.findFirst({
        where: { id: mutation.recordId, userId },
      });
      if (!existing) {
        return storeAndReturn(userId, mutation.mutationId, {
          mutationId: mutation.mutationId,
          status: 'gone',
          code: 'NOT_FOUND',
          error: 'Product not found',
          record: null,
        });
      }
      if (existing.deletedAt) {
        return storeAndReturn(userId, mutation.mutationId, {
          mutationId: mutation.mutationId,
          status: 'applied',
          record: publicProduct(existing),
        });
      }
      const product = await prisma.product.update({
        where: { id: existing.id },
        data: { deletedAt: new Date() },
      });
      return storeAndReturn(userId, mutation.mutationId, {
        mutationId: mutation.mutationId,
        status: 'applied',
        record: publicProduct(product),
      });
    }

    // stock_adjust
    if (mutation.delta == null || !Number.isInteger(mutation.delta)) {
      return storeAndReturn(userId, mutation.mutationId, {
        mutationId: mutation.mutationId,
        status: 'rejected',
        code: 'VALIDATION',
        error: 'stock_adjust requires integer delta',
      });
    }

    const existing = await prisma.product.findFirst({
      where: { id: mutation.recordId, userId },
    });
    if (!existing) {
      return storeAndReturn(userId, mutation.mutationId, {
        mutationId: mutation.mutationId,
        status: 'gone',
        code: 'NOT_FOUND',
        error: 'Product not found',
        record: null,
      });
    }
    if (existing.deletedAt) {
      return storeAndReturn(userId, mutation.mutationId, {
        mutationId: mutation.mutationId,
        status: 'gone',
        code: 'DELETED',
        error: 'Product was deleted',
        record: publicProduct(existing),
      });
    }

    const nextQty = existing.stockQty + mutation.delta;
    if (nextQty < 0) {
      return storeAndReturn(userId, mutation.mutationId, {
        mutationId: mutation.mutationId,
        status: 'rejected',
        code: 'NEGATIVE_STOCK',
        error: 'Stock cannot go below 0',
        record: publicProduct(existing),
      });
    }

    // Atomic increment — never sync absolute stock from a device
    const product = await prisma.product.update({
      where: { id: existing.id },
      data: { stockQty: { increment: mutation.delta } },
    });
    return storeAndReturn(userId, mutation.mutationId, {
      mutationId: mutation.mutationId,
      status: 'applied',
      record: publicProduct(product),
    });
  } catch (error) {
    if (error instanceof Error && 'statusCode' in error) {
      return storeAndReturn(userId, mutation.mutationId, {
        mutationId: mutation.mutationId,
        status: 'rejected',
        code: 'VALIDATION',
        error: error.message,
      });
    }
    throw error;
  }
}

export async function syncRoutes(app: FastifyInstance) {
  app.get('/sync/pull', async (request, reply) => {
    const auth = requireAuth(request, reply);
    if (!auth) return;

    const parsed = pullQuerySchema.safeParse(request.query);
    if (!parsed.success) {
      return reply.code(400).send({ error: 'Invalid pull query (cursor, limit)' });
    }

    const { cursor, limit } = parsed.data;
    const rows = await prisma.product.findMany({
      where: {
        userId: auth.sub,
        syncSeq: { gt: cursor },
      },
      orderBy: { syncSeq: 'asc' },
      take: limit + 1,
    });

    const hasMore = rows.length > limit;
    const page = hasMore ? rows.slice(0, limit) : rows;
    const last = page[page.length - 1];
    const nextCursor = last ? last.syncSeq.toString() : cursor.toString();

    reply.header('Cache-Control', 'no-store');
    return {
      changes: page.map((record) => ({
        resource: 'product' as const,
        record: publicProduct(record),
      })),
      nextCursor,
      hasMore,
    };
  });

  app.post('/sync/push', async (request, reply) => {
    const auth = requireAuth(request, reply);
    if (!auth) return;

    const parsed = pushSchema.safeParse(request.body);
    if (!parsed.success) {
      return reply.code(400).send({
        error: parsed.error.issues[0]?.message ?? 'Invalid sync push body',
        details: parsed.error.flatten(),
      });
    }

    // Process in order; each mutation is its own DB work + idempotency row
    const results: MutationResult[] = [];
    for (const mutation of parsed.data.mutations) {
      results.push(await applyMutation(auth.sub, mutation));
    }

    reply.header('Cache-Control', 'no-store');
    return {
      deviceId: parsed.data.deviceId,
      results,
    };
  });
}
