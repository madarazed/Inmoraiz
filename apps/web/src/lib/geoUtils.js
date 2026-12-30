import {
  BARRIOS_IBAGUE,
  COLOMBIA_CITY_COORDS,
  US_STATE_COORDS,
  IBAGUE_CENTER,
} from '@/data/geoData.js';

export const D2R = Math.PI / 180;
export const R2D = 180 / Math.PI;
export const TAU = Math.PI * 2;

export const clamp = (v, a, b) => Math.min(b, Math.max(a, v));
export const lerp = (a, b, t) => a + (b - a) * t;
export const smooth = (a, b, v) => {
  const t = clamp((v - a) / (b - a), 0, 1);
  return t * t * (3 - 2 * t);
};
export const easeInOut = (t) => (t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2);
export const easeOut = (t) => 1 - Math.pow(1 - t, 3);
export const reducedMotion = () =>
  typeof window !== 'undefined' && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
export const isDesktop = () =>
  typeof window !== 'undefined' && window.matchMedia('(min-width: 980px)').matches;

export const normText = (s) =>
  String(s || '')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase();

export const lonToX = (lon) => (lon + 180) / 360;
export const latToY = (lat) => {
  const s = Math.sin(clamp(lat, -85.05, 85.05) * D2R);
  return 0.5 - Math.log((1 + s) / (1 - s)) / (4 * Math.PI);
};
export const xToLon = (x) => x * 360 - 180;
export const yToLat = (y) => R2D * (2 * Math.atan(Math.exp((0.5 - y) * TAU)) - Math.PI / 2);

export function formatShortPrice(price, country = 'CO', listingType = 'venta') {
  const n = Number(price) || 0;
  if (country === 'US') {
    if (n >= 1e6) return `$${(n / 1e6).toFixed(n % 1e6 ? 1 : 0)}M`;
    if (n >= 1e3) return `$${Math.round(n / 1e3)}k`;
    return `$${Math.round(n)}`;
  }
  if (listingType === 'arriendo') {
    if (n >= 1e6) return `$${(n / 1e6).toFixed(1).replace('.', ',')}M`;
    return `$${Math.round(n / 1e3)}k`;
  }
  if (n >= 1e9) return `$${(n / 1e9).toFixed(2).replace('.', ',')}B`;
  return `$${Math.round(n / 1e6)}M`;
}

export function formatFullPrice(price, country = 'CO') {
  const isUS = country === 'US';
  return new Intl.NumberFormat(isUS ? 'en-US' : 'es-CO', {
    style: 'currency',
    currency: isUS ? 'USD' : 'COP',
    minimumFractionDigits: 0,
  }).format(Number(price) || 0);
}

export function prepRing(lon, lat) {
  const n = lon.length;
  const lam = new Float64Array(n);
  const sinp = new Float64Array(n);
  const cosp = new Float64Array(n);
  const mx = new Float64Array(n);
  const my = new Float64Array(n);
  const b = [180, 90, -180, -90];
  for (let i = 0; i < n; i++) {
    const p = lat[i] * D2R;
    lam[i] = lon[i] * D2R;
    sinp[i] = Math.sin(p);
    cosp[i] = Math.cos(p);
    mx[i] = lonToX(lon[i]);
    my[i] = latToY(lat[i]);
    if (lon[i] < b[0]) b[0] = lon[i];
    if (lat[i] < b[1]) b[1] = lat[i];
    if (lon[i] > b[2]) b[2] = lon[i];
    if (lat[i] > b[3]) b[3] = lat[i];
  }
  return { n, lon, lat, lam, sinp, cosp, mx, my, bbox: b };
}

export function decodeLayer(str, q) {
  if (!str) return [];
  return str.split('|').map((ring) => {
    const parts = ring.split(' ');
    const n = parts.length;
    const lon = new Float64Array(n);
    const lat = new Float64Array(n);
    let x = 0;
    let y = 0;
    for (let i = 0; i < n; i++) {
      const c = parts[i].indexOf(',');
      x += +parts[i].slice(0, c);
      y += +parts[i].slice(c + 1);
      lon[i] = x / q;
      lat[i] = y / q;
    }
    return prepRing(lon, lat);
  });
}

export function makeGraticule() {
  const rings = [];
  for (let lo = -180; lo < 180; lo += 20) {
    const lon = [];
    const lat = [];
    for (let la = -80; la <= 80; la += 4) {
      lon.push(lo);
      lat.push(la);
    }
    rings.push(prepRing(Float64Array.from(lon), Float64Array.from(lat)));
  }
  for (let la = -60; la <= 60; la += 20) {
    const lon = [];
    const lat = [];
    for (let lo = -180; lo <= 180; lo += 4) {
      lon.push(lo);
      lat.push(la);
    }
    rings.push(prepRing(Float64Array.from(lon), Float64Array.from(lat)));
  }
  return rings;
}

export function layerBBox(layer) {
  const b = [180, 90, -180, -90];
  layer.forEach((r) => {
    b[0] = Math.min(b[0], r.bbox[0]);
    b[1] = Math.min(b[1], r.bbox[1]);
    b[2] = Math.max(b[2], r.bbox[2]);
    b[3] = Math.max(b[3], r.bbox[3]);
  });
  return b;
}

export function pointInLayer(layer, lon, lat) {
  let inside = false;
  for (const r of layer) {
    if (lon < r.bbox[0] || lon > r.bbox[2] || lat < r.bbox[1] || lat > r.bbox[3]) continue;
    for (let i = 0, j = r.n - 1; i < r.n; j = i++) {
      if (
        (r.lat[i] > lat) !== (r.lat[j] > lat) &&
        lon < ((r.lon[j] - r.lon[i]) * (lat - r.lat[i])) / (r.lat[j] - r.lat[i]) + r.lon[i]
      ) {
        inside = !inside;
      }
    }
  }
  return inside;
}

/** Smooth van Wijk & Nuij zoom-pan flight interpolation */
export function flightPath(p0, p1) {
  const rho = 1.42;
  const rho2 = rho * rho;
  const rho4 = rho2 * rho2;
  const [ux0, uy0, w0] = p0;
  const [ux1, uy1, w1] = p1;
  const dx = ux1 - ux0;
  const dy = uy1 - uy0;
  const d2 = dx * dx + dy * dy;
  let S;
  let f;
  if (d2 < 1e-14) {
    S = Math.log(w1 / w0) / rho;
    f = (t) => [ux0 + t * dx, uy0 + t * dy, w0 * Math.exp(rho * t * S)];
  } else {
    const d1 = Math.sqrt(d2);
    const b0 = (w1 * w1 - w0 * w0 + rho4 * d2) / (2 * w0 * rho2 * d1);
    const b1 = (w1 * w1 - w0 * w0 - rho4 * d2) / (2 * w1 * rho2 * d1);
    const r0 = Math.log(Math.sqrt(b0 * b0 + 1) - b0);
    const r1 = Math.log(Math.sqrt(b1 * b1 + 1) - b1);
    S = (r1 - r0) / rho;
    f = (t) => {
      const s = t * S;
      const c0 = Math.cosh(r0);
      const u = (w0 / (rho2 * d1)) * (c0 * Math.tanh(rho * s + r0) - Math.sinh(r0));
      return [ux0 + u * dx, uy0 + u * dy, (w0 * c0) / Math.cosh(rho * s + r0)];
    };
  }
  f.duration = (Math.abs(S) * 1000 * rho) / Math.SQRT2;
  return f;
}

/** Deterministic small offset so properties sharing the same neighborhood/city don't stack on top of each other */
function hashOffset(id, scale = 0.0045) {
  const s = String(id || '');
  let h = 2166136261;
  for (let i = 0; i < s.length; i++) {
    h ^= s.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  const a = ((h >>> 0) % 1000) / 1000 - 0.5;
  const b = (((h >>> 8) & 0xfff) % 1000) / 1000 - 0.5;
  return [a * scale, b * scale];
}

/**
 * Resolves map coordinates for any PocketBase property record.
 * Uses explicit latitude/longitude if present, otherwise falls back to known barrio / CO city / US state coords.
 */
export function resolvePropertyCoords(property) {
  const lat = Number(property?.latitude);
  const lon = Number(property?.longitude);
  if (
    Number.isFinite(lat) &&
    Number.isFinite(lon) &&
    (lat !== 0 || lon !== 0) &&
    lat >= -90 &&
    lat <= 90 &&
    lon >= -180 &&
    lon <= 180
  ) {
    return { lat, lon, approximate: false };
  }

  const neighborhood = normText(property?.location_neighborhood);
  const city = normText(property?.location_city);
  const [dLat, dLon] = hashOffset(property?.id, 0.004);

  if (neighborhood) {
    for (const [name, coords] of Object.entries(BARRIOS_IBAGUE)) {
      if (normText(name) === neighborhood || neighborhood.includes(normText(name))) {
        return { lat: coords.lat + dLat, lon: coords.lon + dLon, approximate: true };
      }
    }
  }

  if (property?.location_country === 'US') {
    const state = property?.location_state;
    const base = US_STATE_COORDS[state];
    if (base) {
      const [sLat, sLon] = hashOffset(property?.id, 0.04);
      return { lat: base.lat + sLat, lon: base.lon + sLon, approximate: true };
    }
  }

  if (city) {
    for (const [name, coords] of Object.entries(COLOMBIA_CITY_COORDS)) {
      if (normText(name) === city || city.includes(normText(name))) {
        const [cLat, cLon] = hashOffset(property?.id, 0.02);
        return { lat: coords.lat + cLat, lon: coords.lon + cLon, approximate: true };
      }
    }
  }

  return { lat: IBAGUE_CENTER.lat + dLat, lon: IBAGUE_CENTER.lon + dLon, approximate: true };
}

/** Optional demo dataset used ONLY when VITE_SHOW_DEMO_FALLBACK=true and PocketBase returns 0 records */
const U = (id) => `https://images.unsplash.com/photo-${id}?auto=format&fit=crop&w=900&q=70`;
export const DEMO_PROPERTIES = [
  {
    id: 'IR-101',
    _demo: true,
    title: 'Casa Mirador del Vergel',
    listing_type: 'venta',
    property_type: 'Casa',
    price: 690000000,
    bedrooms: 4,
    bathrooms: 4,
    area: 210,
    parking: 2,
    location_country: 'CO',
    location_city: 'Ibagué',
    location_municipality: 'Ibagué',
    location_neighborhood: 'El Vergel',
    featured: true,
    published: true,
    latitude: BARRIOS_IBAGUE['El Vergel'].lat + 0.0012,
    longitude: BARRIOS_IBAGUE['El Vergel'].lon + 0.0016,
    _photoUrl: U('1600596542815-ffad4c1539a9'),
    amenities: ['Conjunto cerrado', 'Piscina', 'Estudio', 'Patio con jardín'],
    description: 'Casa de dos niveles con doble altura en la sala, cocina abierta y patio con jardín.',
  },
  {
    id: 'IR-102',
    _demo: true,
    title: 'Apartamento Terrazas de Piedra Pintada',
    listing_type: 'venta',
    property_type: 'Apartamento',
    price: 365000000,
    bedrooms: 3,
    bathrooms: 2,
    area: 92,
    parking: 1,
    location_country: 'CO',
    location_city: 'Ibagué',
    location_municipality: 'Ibagué',
    location_neighborhood: 'Piedra Pintada',
    featured: true,
    published: true,
    latitude: BARRIOS_IBAGUE['Piedra Pintada'].lat + 0.001,
    longitude: BARRIOS_IBAGUE['Piedra Pintada'].lon - 0.0012,
    _photoUrl: U('1522708323590-d24dbb6b0267'),
    amenities: ['Balcón', 'Gimnasio', 'Ascensor', 'Portería 24 h'],
    description: 'Piso alto con balcón hacia la cordillera, sala comedor iluminada y zona de ropas independiente.',
  },
  {
    id: 'IR-103',
    _demo: true,
    title: 'Apartamento Mirolindo Parque',
    listing_type: 'arriendo',
    property_type: 'Apartamento',
    price: 1650000,
    bedrooms: 3,
    bathrooms: 2,
    area: 78,
    parking: 1,
    location_country: 'CO',
    location_city: 'Ibagué',
    location_municipality: 'Ibagué',
    location_neighborhood: 'Mirolindo',
    featured: false,
    published: true,
    latitude: BARRIOS_IBAGUE['Mirolindo'].lat + 0.0008,
    longitude: BARRIOS_IBAGUE['Mirolindo'].lon + 0.001,
    _photoUrl: U('1502672260266-1c1ef2d93688'),
    amenities: ['Parque infantil', 'Salón social', 'Parqueadero cubierto'],
    description: 'Apartamento listo para habitar, cerca de vías principales y comercio de barrio.',
  },
  {
    id: 'IR-104',
    _demo: true,
    title: 'Casa Jardín Mirolindo',
    listing_type: 'venta',
    property_type: 'Casa',
    price: 455000000,
    bedrooms: 3,
    bathrooms: 3,
    area: 145,
    parking: 2,
    location_country: 'CO',
    location_city: 'Ibagué',
    location_municipality: 'Ibagué',
    location_neighborhood: 'Mirolindo',
    featured: false,
    published: true,
    latitude: BARRIOS_IBAGUE['Mirolindo'].lat - 0.0011,
    longitude: BARRIOS_IBAGUE['Mirolindo'].lon - 0.0013,
    _photoUrl: U('1570129477492-45c003edd2be'),
    amenities: ['Antejardín', 'Terraza', 'Cocina integral'],
    description: 'Casa esquinera con antejardín, terraza en el segundo piso y espacio para dos carros.',
  },
  {
    id: 'IR-105',
    _demo: true,
    title: 'Loft Cádiz Central',
    listing_type: 'arriendo',
    property_type: 'Apartamento',
    price: 1200000,
    bedrooms: 1,
    bathrooms: 1,
    area: 48,
    parking: 0,
    location_country: 'CO',
    location_city: 'Ibagué',
    location_municipality: 'Ibagué',
    location_neighborhood: 'Cádiz',
    featured: false,
    published: true,
    latitude: BARRIOS_IBAGUE['Cádiz'].lat + 0.0006,
    longitude: BARRIOS_IBAGUE['Cádiz'].lon - 0.0004,
    _photoUrl: U('1493809842364-78817add7ffb'),
    amenities: ['Amoblado', 'Cerca de universidades', 'Cocina abierta'],
    description: 'Loft amoblado ideal para una persona o pareja, cerca de comercio y transporte.',
  },
  {
    id: 'IR-108',
    _demo: true,
    title: 'Casa Campestre Ambalá Alto',
    listing_type: 'venta',
    property_type: 'Finca',
    price: 980000000,
    bedrooms: 5,
    bathrooms: 4,
    area: 320,
    parking: 3,
    location_country: 'CO',
    location_city: 'Ibagué',
    location_municipality: 'Ibagué',
    location_neighborhood: 'Ambalá',
    featured: true,
    published: true,
    latitude: BARRIOS_IBAGUE['Ambalá'].lat + 0.0028,
    longitude: BARRIOS_IBAGUE['Ambalá'].lon - 0.001,
    _photoUrl: U('1613490493576-7fde63acd811'),
    amenities: ['Lote amplio', 'Piscina', 'Kiosko', 'Conjunto campestre'],
    description: 'Casa campestre dentro de conjunto, con piscina privada, kiosko y zonas verdes.',
  },
];
