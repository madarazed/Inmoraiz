import pb from '@/lib/pocketbaseClient.js';
import { MIGRATED_PROPERTIES } from '@/data/propertiesData.js';
import { DEMO_PROPERTIES, normText } from '@/lib/geoUtils.js';

const SHOW_DEMO_FALLBACK =
  String(import.meta.env.VITE_SHOW_DEMO_FALLBACK || 'false').toLowerCase() === 'true';

/**
 * Fetches published properties from PocketBase and merges them with the integrated
 * catalog in MIGRATED_PROPERTIES (avoiding duplicates by id or slug).
 */
export async function fetchPublishedProperties() {
  let pbItems = [];
  try {
    const records = await pb.collection('properties').getList(1, 200, {
      filter: 'published = true',
      sort: '-featured,-created',
      $autoCancel: false,
    });
    pbItems = Array.isArray(records?.items) ? records.items : [];
  } catch (error) {
    console.warn('PocketBase properties unavailable, using integrated catalog:', error?.message || error);
  }

  const seenIds = new Set(pbItems.map((p) => String(p.id)));
  const seenSlugs = new Set(pbItems.map((p) => p.slug).filter(Boolean));

  const migrated = MIGRATED_PROPERTIES.filter(
    (p) => !seenIds.has(String(p.id)) && (!p.slug || !seenSlugs.has(p.slug))
  );

  const combined = [...pbItems, ...migrated];
  if (combined.length > 0) {
    return { items: combined, hasDemoData: false };
  }

  if (SHOW_DEMO_FALLBACK) {
    return { items: DEMO_PROPERTIES, hasDemoData: true };
  }

  return { items: [], hasDemoData: false };
}

/**
 * Fetches a single property by PocketBase ID or integrated catalog ID/slug.
 */
export async function fetchPropertyById(id) {
  const localMatch = MIGRATED_PROPERTIES.find(
    (p) => String(p.id) === String(id) || (p.slug && p.slug === id)
  );
  if (localMatch) {
    return localMatch;
  }

  return await pb.collection('properties').getOne(id, { $autoCancel: false });
}

/**
 * Shared client-side filter for both HomePage and PropertyCatalogPage.
 */
export function filterProperties(properties, filters = {}) {
  const q = normText(filters.q ?? filters.search ?? '');
  const op = filters.op ?? filters.listing ?? 'all';
  const country = filters.country ?? 'all';
  const type = filters.type ?? filters.propertyType ?? 'all';
  const zone = filters.zone ?? '';
  const city = filters.city ?? '';
  const municipality = filters.municipality ?? '';
  const neighborhood = filters.neighborhood ?? '';
  const state = filters.state ?? '';
  const postalCode = filters.postalCode ?? '';
  const min = Number(filters.minPrice) || 0;
  const max = Number(filters.maxPrice) || Infinity;
  const beds = Number(filters.beds ?? filters.bedrooms) || 0;

  return (properties || []).filter((p) => {
    if (op && op !== 'all' && p.listing_type !== op) return false;
    if (country && country !== 'all' && p.location_country !== country) return false;
    if (type && type !== 'all' && p.property_type !== type) return false;

    if (zone && zone !== 'all' && normText(p.location_neighborhood) !== normText(zone)) return false;
    if (city && !normText(p.location_city).includes(normText(city))) return false;
    if (municipality && !normText(p.location_municipality).includes(normText(municipality))) return false;
    if (neighborhood && !normText(p.location_neighborhood).includes(normText(neighborhood))) return false;
    if (state && !normText(p.location_state).includes(normText(state))) return false;
    if (postalCode && !normText(p.location_postal_code).includes(normText(postalCode))) return false;

    if (beds > 0 && (Number(p.bedrooms) || 0) < beds) return false;
    const price = Number(p.price) || 0;
    if (min > 0 && price < min) return false;
    if (max < Infinity && price > max) return false;

    if (q) {
      const hay = normText(
        `${p.title || ''} ${p.description || ''} ${p.location_neighborhood || ''} ${p.location_city || ''} ${p.location_municipality || ''} ${p.location_address || ''} ${p.property_type || ''}`
      );
      if (!hay.includes(q)) return false;
    }

    return true;
  });
}
