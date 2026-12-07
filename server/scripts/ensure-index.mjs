import { PrismaClient } from '@prisma/client';

const prisma = new PrismaClient();
await prisma.$executeRawUnsafe(
  'CREATE INDEX IF NOT EXISTS "Product_userId_createdAt_idx" ON "Product"("userId", "createdAt")',
);
console.log('index ok');
await prisma.$disconnect();
