import type { FastifyReply, FastifyRequest } from 'fastify';
import { verifyToken, type JwtPayload } from './auth.js';

export function requireAuth(
  request: FastifyRequest,
  reply: FastifyReply,
): JwtPayload | null {
  const header = request.headers.authorization;
  if (!header?.startsWith('Bearer ')) {
    void reply.code(401).send({ error: 'Unauthorized' });
    return null;
  }

  try {
    return verifyToken(header.slice(7));
  } catch {
    void reply.code(401).send({ error: 'Unauthorized' });
    return null;
  }
}
