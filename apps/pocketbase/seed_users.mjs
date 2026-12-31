/**
 * Idempotent seed script that creates one base account for each of the 4 Inmoraiz roles:
 *   1. superadmin (Dueño / Super Admin)  -> /admin
 *   2. admin      (Administrador)        -> /admin
 *   3. seller     (Vendedor / Asesor)    -> /seller
 *   4. user       (Cliente final)        -> /dashboard
 *
 * Passwords can be customized via environment variables (SEED_SUPERADMIN_PASSWORD, etc.).
 * IMPORTANT: Rotate these default passwords immediately after first login in production.
 *
 * Usage: npm run seed:users
 */
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import dotenv from 'dotenv';
import Pocketbase from 'pocketbase';

const dir = dirname(fileURLToPath(import.meta.url));
dotenv.config({ path: resolve(dir, '.env') });
dotenv.config({ path: resolve(dir, '../../.env') });

const PB_URL = process.env.PB_URL || 'http://127.0.0.1:8090';
const SUPERUSER_EMAIL = process.env.PB_SUPERUSER_EMAIL;
const SUPERUSER_PASSWORD = process.env.PB_SUPERUSER_PASSWORD;

if (!SUPERUSER_EMAIL || !SUPERUSER_PASSWORD) {
  console.error('Missing PB_SUPERUSER_EMAIL or PB_SUPERUSER_PASSWORD in .env');
  process.exit(1);
}

const BASE_USERS = [
  {
    role: 'superadmin',
    email: process.env.SEED_SUPERADMIN_EMAIL || 'dueno@inmoraiz.com',
    password: process.env.SEED_SUPERADMIN_PASSWORD || 'Inmoraiz.Super2026!',
    name: 'Dueño Inmoraiz',
    phone: '+57 316 049 4262',
    bio: 'Cuenta principal de dirección y control total de Inmoraiz.',
  },
  {
    role: 'admin',
    email: process.env.SEED_ADMIN_EMAIL || 'admin@inmoraiz.com',
    password: process.env.SEED_ADMIN_PASSWORD || 'Inmoraiz.Admin2026!',
    name: 'Administrador Inmoraiz',
    phone: '+57 316 049 4262',
    bio: 'Gestión operativa de inmuebles, asesores y visitas.',
  },
  {
    role: 'seller',
    email: process.env.SEED_SELLER_EMAIL || 'vendedor@inmoraiz.com',
    password: process.env.SEED_SELLER_PASSWORD || 'Inmoraiz.Seller2026!',
    name: 'Asesor Comercial Inmoraiz',
    phone: '+57 316 049 4262',
    bio: 'Asesor inmobiliario asignado para ventas, arriendos y visitas en Ibagué.',
  },
  {
    role: 'user',
    email: process.env.SEED_CLIENT_EMAIL || 'cliente@inmoraiz.com',
    password: process.env.SEED_CLIENT_PASSWORD || 'Inmoraiz.Cliente2026!',
    name: 'Cliente Demo Inmoraiz',
    phone: '+57 300 000 0000',
    bio: 'Cuenta base de usuario final / cliente.',
  },
];

const pb = new Pocketbase(PB_URL);
pb.autoCancellation(false);

async function run() {
  await pb.collection('_superusers').authWithPassword(SUPERUSER_EMAIL, SUPERUSER_PASSWORD);

  let created = 0;
  let skipped = 0;

  for (const account of BASE_USERS) {
    const safeEmail = account.email.replace(/\\/g, '\\\\').replace(/"/g, '\\"');
    let existing = null;
    try {
      existing = await pb.collection('users').getFirstListItem(`email = "${safeEmail}"`);
    } catch {
      existing = null;
    }

    if (existing) {
      if (existing.role !== account.role) {
        await pb.collection('users').update(existing.id, { role: account.role });
      }
      skipped += 1;
      console.log(`[SKIP]    ${account.role.padEnd(10)} -> ${account.email} (ya existe)`);
      continue;
    }

    await pb.collection('users').create({
      email: account.email,
      emailVisibility: true,
      verified: true,
      password: account.password,
      passwordConfirm: account.password,
      name: account.name,
      phone: account.phone,
      bio: account.bio,
      role: account.role,
      suspended: false,
    });
    created += 1;
    console.log(`[CREATED] ${account.role.padEnd(10)} -> ${account.email}`);
  }

  console.log(`\nSeed users complete -> created: ${created}, skipped: ${skipped}`);
  console.log('Recuerda cambiar las contraseñas por defecto tras el primer inicio de sesión en producción.');
}

run().catch((err) => {
  console.error('Seed users failed:', err?.response || err);
  process.exit(1);
});
