/**
 * Idempotent seed script that imports the 75 integrated properties from
 * apps/web/src/data/propertiesData.js into PocketBase so SuperAdmin/Admin
 * and Sellers can edit, assign, feature, and manage all listings live.
 *
 * Usage: npm run seed:properties
 */
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import dotenv from 'dotenv';
import Pocketbase from 'pocketbase';
import { MIGRATED_PROPERTIES } from '../web/src/data/propertiesData.js';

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

const pb = new Pocketbase(PB_URL);
pb.autoCancellation(false);

async function run() {
  await pb.collection('_superusers').authWithPassword(SUPERUSER_EMAIL, SUPERUSER_PASSWORD);

  let ownerUserId = '';
  try {
    const owner = await pb.collection('users').getFirstListItem('role = "superadmin" || role = "admin"');
    ownerUserId = owner.id;
  } catch {
    ownerUserId = 'system';
  }

  const existing = await pb.collection('properties').getFullList({
    fields: 'id,external_id,slug',
  });
  const byExternalId = new Set(existing.map((r) => String(r.external_id || '')).filter(Boolean));
  const bySlug = new Set(existing.map((r) => String(r.slug || '')).filter(Boolean));

  let created = 0;
  let skipped = 0;

  for (const prop of MIGRATED_PROPERTIES) {
    const extId = String(prop.id || '');
    const slug = String(prop.slug || '');
    if ((extId && byExternalId.has(extId)) || (slug && bySlug.has(slug))) {
      skipped += 1;
      continue;
    }

    await pb.collection('properties').create({
      title: prop.title,
      description: prop.description || '',
      price: Number(prop.price) || 0,
      location_country: prop.location_country || 'CO',
      location_city: prop.location_city || 'Ibagué',
      location_municipality: prop.location_municipality || '',
      location_neighborhood: prop.location_neighborhood || '',
      location_address: prop.location_address || '',
      location_state: prop.location_state || '',
      location_postal_code: prop.location_postal_code || '',
      latitude: prop.latitude ?? null,
      longitude: prop.longitude ?? null,
      bedrooms: Number(prop.bedrooms) || 0,
      bathrooms: Number(prop.bathrooms) || 0,
      parking: Number(prop.parking) || 0,
      area: Number(prop.area) || 0,
      amenities: Array.isArray(prop.amenities) ? prop.amenities : [],
      property_type: prop.property_type || 'Casa',
      listing_type: prop.listing_type || 'venta',
      availability: prop.availability !== false,
      featured: Boolean(prop.featured),
      published: prop.published !== false,
      approval_status: 'approved',
      deal_status: 'available',
      userId: ownerUserId,
      assigned_seller: '',
      slug,
      external_id: extId,
      external_images: Array.isArray(prop.images) ? prop.images : [],
      contact_whatsapp: prop.contact_whatsapp || '573160494262',
    });
    created += 1;
  }

  console.log(`Seed complete -> created: ${created}, skipped: ${skipped}, total catalog: ${MIGRATED_PROPERTIES.length}`);
}

run().catch((err) => {
  console.error('Seed failed:', err?.response || err);
  process.exit(1);
});
