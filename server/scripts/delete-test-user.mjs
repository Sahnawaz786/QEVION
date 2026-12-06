import 'dotenv/config';
import { PrismaClient } from '@prisma/client';

const prisma = new PrismaClient();
const email = process.argv[2]?.trim().toLowerCase();

if (!email) {
  console.error('Usage: node scripts/delete-test-user.mjs email@example.com');
  process.exit(1);
}

const user = await prisma.user.findUnique({ where: { email } });
if (!user) {
  console.log('NO_USER', email);
} else {
  const otps = await prisma.emailOtp.deleteMany({ where: { email } });
  const resets = await prisma.passwordReset.deleteMany({ where: { userId: user.id } });
  await prisma.user.delete({ where: { id: user.id } });
  console.log('DELETED', email, { otps: otps.count, resets: resets.count });
}

await prisma.$disconnect();
