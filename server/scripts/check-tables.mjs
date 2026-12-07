import { PrismaClient } from '@prisma/client';

const prisma = new PrismaClient();
try {
  const tables = await prisma.$queryRawUnsafe(
    `SELECT tablename FROM pg_tables WHERE schemaname='public' ORDER BY tablename`,
  );
  console.log('tables', tables);
  try {
    const count = await prisma.product.count();
    console.log('productCount', count);
  } catch (e) {
    console.log('productError', e.message);
  }
} finally {
  await prisma.$disconnect();
}
