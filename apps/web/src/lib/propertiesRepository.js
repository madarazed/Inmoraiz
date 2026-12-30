import pb, { escapeFilterValue } from '@/lib/pocketbaseClient.js';
import { MIGRATED_PROPERTIES } from '@/data/propertiesData.js';
import { DEMO_PROPERTIES, normText } from '@/lib/geoUtils.js';

const SHOW_DEMO_FALLBACK =
  String(import.meta.env.VITE_SHOW_DEMO_FALLBACK || 'false').toLowerCase() === 'true';

/**
 * Fetches published properties from PocketBase and merges them with any non-seeded
 * entries from MIGRATED_PROPERTIES (avoiding duplicates by id, external_id, or slug).
 */
export async function fetchPublishedProperties() {
  let pbItems = [];
  let pbReachable = false;
  try {
    const records = await pb.collection('properties').getList(1, 250, {
      filter: 'published = true',
      sort: '-featured,-created',
      $autoCancel: false,
    });
    pbReachable = true;
    pbItems = Array.isArray(records?.items) ? records.items : [];
  } catch (error) {
    console.warn('PocketBase properties unavailable, using integrated catalog:', error?.message || error);
  }

  // If PocketBase is reachable and already seeded, still include any catalog items
  // that have not yet been imported (matched by id, external_id, or slug).
  const seenIds = new Set(
    pbItems.flatMap((p) => [String(p.id), p.external_id ? String(p.external_id) : '']).filter(Boolean)
  );
  const seenSlugs = new Set(pbItems.map((p) => p.slug).filter(Boolean));

  // If PocketBase was seeded cleanly and some catalog items were intentionally unpublished by admin,
  // check whether PocketBase already tracks those external_ids before falling back to static data.
  let hiddenSeededIds = new Set();
  if (pbReachable && pbItems.length > 0) {
    try {
      const allMeta = await pb.collection('properties').getList(1, 250, {
        fields: 'id,external_id,slug',
        $autoCancel: false,
      });
      if (Array.isArray(allMeta?.items)) {
        hiddenSeededIds = new Set(
          allMeta.items
            .flatMap((p) => [String(p.id), p.external_id ? String(p.external_id) : '', p.slug || ''])
            .filter(Boolean)
        );
      }
    } catch {
      // Public user may only have read access to published records, ignore quietly.
    }
  }

  const migrated = MIGRATED_PROPERTIES.filter(
    (p) =>
      !seenIds.has(String(p.id)) &&
      !hiddenSeededIds.has(String(p.id)) &&
      (!p.slug || (!seenSlugs.has(p.slug) && !hiddenSeededIds.has(p.slug)))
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
 * Fetches a single property from PocketBase first (by PocketBase id, external_id, or slug),
 * falling back to the integrated static catalog when PocketBase is unreachable or unseeded.
 */
export async function fetchPropertyById(id) {
  const safeId = escapeFilterValue(id);

  try {
    return await pb.collection('properties').getOne(id, { $autoCancel: false });
  } catch {
    // Try matching by external_id or slug in PocketBase (for migrated URLs like /property/22120 or slug)
    try {
      return await pb
        .collection('properties')
        .getFirstListItem(`external_id = "${safeId}" || slug = "${safeId}"`, { $autoCancel: false });
    } catch {
      // Fall back to integrated static catalog
    }
  }

  const localMatch = MIGRATED_PROPERTIES.find(
    (p) => String(p.id) === String(id) || (p.slug && p.slug === id)
  );
  if (localMatch) {
    return localMatch;
  }

  throw new Error('Property not found');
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
