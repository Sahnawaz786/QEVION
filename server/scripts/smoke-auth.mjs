import { PrismaClient } from '@prisma/client';
import bcrypt from 'bcryptjs';

const prisma = new PrismaClient();
const email = 'smoke@qevion.local';
const password = 'smoketest1';

try {
  const passwordHash = await bcrypt.hash(password, 10);
  await prisma.user.upsert({
    where: { email },
    update: { passwordHash },
    create: { email, passwordHash, shopName: 'Smoke Shop' },
  });

  const login = await fetch('http://127.0.0.1:3001/auth/login', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
    body: JSON.stringify({ email, password }),
  });
  const loginBody = await login.json();
  console.log('login', login.status, loginBody.error || 'ok');

  const token = loginBody.token;
  const products = await fetch('http://127.0.0.1:3001/products', {
    headers: { Authorization: `Bearer ${token}`, Accept: 'application/json' },
  });
  const productsBody = await products.json();
  console.log('products', products.status, productsBody.error || `count=${productsBody.products?.length}`);

  const db = await fetch('http://127.0.0.1:3001/health/db');
  console.log('health/db', db.status, await db.json());
} finally {
  await prisma.$disconnect();
}
