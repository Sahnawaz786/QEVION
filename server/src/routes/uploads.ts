import type { FastifyInstance } from 'fastify';
import { z } from 'zod';
import { createPresignedUpload, isAllowedContentType } from '../lib/r2.js';
import { requireAuth } from '../lib/requireAuth.js';

const presignSchema = z.object({
  contentType: z.string().trim().min(1),
});

export async function uploadRoutes(app: FastifyInstance) {
  app.post('/uploads/presign', async (request, reply) => {
    const auth = requireAuth(request, reply);
    if (!auth) return;

    const parsed = presignSchema.safeParse(request.body);
    if (!parsed.success) {
      return reply.code(400).send({ error: 'contentType is required' });
    }

    const contentType = parsed.data.contentType.toLowerCase();
    if (!isAllowedContentType(contentType)) {
      return reply.code(400).send({
        error: 'contentType must be image/jpeg, image/png, or image/webp',
      });
    }

    try {
      const result = await createPresignedUpload({
        userId: auth.sub,
        contentType,
      });
      return result;
    } catch (error) {
      const message = error instanceof Error ? error.message : 'Could not create upload URL';
      return reply.code(500).send({ error: message });
    }
  });
}
