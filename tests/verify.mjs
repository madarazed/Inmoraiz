/**
 * Smoke / static verification suite for Fase 7.
 * Runs without PocketBase or Stripe network access by using a local mock PocketBase
 * and signed webhook payloads. Usage: npm run verify
 */
import assert from 'node:assert/strict';
import crypto from 'node:crypto';
import { spawn } from 'node:child_process';
import { readFileSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import http from 'node:http';

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const API_PORT = 3499;
const PB_PORT = 8099;
const API_BASE = `http://127.0.0.1:${API_PORT}`;
const PB_BASE = `http://127.0.0.1:${PB_PORT}`;

const toDataUrl = (code) => `data:text/javascript;base64,${Buffer.from(code).toString('base64')}`;
const read = (p) => readFileSync(resolve(ROOT, p), 'utf8');

async function loadWebPocketbaseClient() {
  const code = read('apps/web/src/lib/pocketbaseClient.js')
    .replace("import Pocketbase from 'pocketbase';", 'class Pocketbase { constructor() { this.files = {}; } }')
    .replace(/import\.meta\.env/g, "({ VITE_PB_URL: '/hcgi/platform' })");
  return import(toDataUrl(code));
}

async function loadApiPocketbaseUtils() {
  const code = read('apps/api/src/utils/pocketbaseClient.js')
    .replace(
      "import Pocketbase from 'pocketbase';",
      'class Pocketbase { constructor() { this.authStore = { isValid: false }; } autoCancellation() {} }'
    )
    .replace("import logger from './logger.js';", 'const logger = { info() {}, warn() {}, error() {} };');
  return import(toDataUrl(code));
}

async function loadGeoUtils() {
  const geoDataUrl = pathToFileURL(resolve(ROOT, 'apps/web/src/data/geoData.js')).href;
  const code = read('apps/web/src/lib/geoUtils.js').replace("'@/data/geoData.js'", JSON.stringify(geoDataUrl));
  return import(toDataUrl(code));
}

function testEscapeHelpers(webMod, apiMod) {
  const nasty = 'Casa "El\\Roble"\nPiedra Pintada\r\n';
  const expected = 'Casa \\"El\\\\Roble\\" Piedra Pintada ';
  assert.equal(webMod.escapeFilterValue(nasty), expected, 'web escapeFilterValue');
  assert.equal(apiMod.escapeFilterValue(nasty), expected, 'api escapeFilterValue');
  assert.equal(webMod.escapeFilterValue(null), '', 'null escaping');
  assert.equal(apiMod.escapeFilterValue(undefined), '', 'undefined escaping');
  assert.equal(webMod.getPbFileUrl(null, 'photo.jpg'), '', 'getPbFileUrl guard');
  console.log('✓ escapeFilterValue (web + api) and getPbFileUrl');
}

function testGeoUtils(geo, geoData) {
  assert.match(geo.formatFullPrice(250000000, 'CO'), /250\.000\.000/);
  assert.match(geo.formatFullPrice(350000, 'US'), /350,000/);
  assert.equal(geo.formatShortPrice(690000000, 'CO'), '$690M');
  assert.equal(geo.formatShortPrice(2500000, 'US'), '$2.5M');

  const exact = geo.resolvePropertyCoords({ latitude: 4.4389, longitude: -75.2322 });
  assert.equal(exact.lat, 4.4389);
  assert.equal(exact.lon, -75.2322);
  assert.equal(exact.approximate, false);

  const barrio = geo.resolvePropertyCoords({
    id: 'prop-1',
    location_country: 'CO',
    location_city: 'Ibagué',
    location_neighborhood: 'El Vergel',
  });
  assert.equal(barrio.approximate, true);
  assert.ok(Math.abs(barrio.lat - geoData.BARRIOS_IBAGUE['El Vergel'].lat) < 0.01);
  assert.ok(Math.abs(barrio.lon - geoData.BARRIOS_IBAGUE['El Vergel'].lon) < 0.01);

  const us = geo.resolvePropertyCoords({ id: 'prop-2', location_country: 'US', location_state: 'CA' });
  assert.equal(us.approximate, true);
  assert.ok(Math.abs(us.lat - geoData.US_STATE_COORDS.CA.lat) < 0.1);

  const fallback = geo.resolvePropertyCoords({ id: 'prop-3' });
  assert.equal(fallback.approximate, true);
  assert.ok(Math.abs(fallback.lat - geoData.IBAGUE_CENTER.lat) < 0.01);

  const repeated = geo.resolvePropertyCoords({ id: 'prop-3' });
  assert.deepEqual(repeated, fallback, 'deterministic hash offset');
  console.log('✓ price formatting and coordinate fallbacks');
}

function startMockPocketBase() {
  const server = http.createServer((req, res) => {
    res.setHeader('Content-Type', 'application/json');
    if (req.method === 'HEAD' && req.url === '/api/health') {
      res.writeHead(200).end();
      return;
    }
    if (req.method === 'POST' && req.url === '/api/collections/users/auth-refresh') {
      res.writeHead(200).end(JSON.stringify({ record: { id: 'user_verify_1', role: 'user' } }));
      return;
    }
    if (req.method === 'POST' && req.url === '/api/collections/_superusers/auth-with-password') {
      res.writeHead(200).end(JSON.stringify({ token: 'superuser_verify_token', record: { id: 'su_1' } }));
      return;
    }
    if (req.method === 'GET' && req.url.startsWith('/api/collections/payments/records')) {
      res.writeHead(200).end(JSON.stringify({ page: 1, perPage: 30, totalItems: 0, totalPages: 1, items: [] }));
      return;
    }
    res.writeHead(404).end(JSON.stringify({ code: 404, message: 'Not found', data: {} }));
  });
  return new Promise((resolvePromise) => {
    server.listen(PB_PORT, '127.0.0.1', () => resolvePromise(server));
  });
}

const wait = (ms) => new Promise((r) => setTimeout(r, ms));

async function startApi(envOverrides) {
  const child = spawn(process.execPath, ['src/main.js'], {
    cwd: resolve(ROOT, 'apps/api'),
    env: {
      ...process.env,
      PORT: String(API_PORT),
      CORS_ORIGIN: 'http://localhost:3000',
      FRONTEND_URL: 'http://localhost:3000',
      PB_URL: PB_BASE,
      PB_SUPERUSER_EMAIL: 'admin@example.com',
      PB_SUPERUSER_PASSWORD: 'verify-password',
      ...envOverrides,
    },
    stdio: ['ignore', 'pipe', 'pipe'],
  });
  child.stdout.on('data', () => {});
  child.stderr.on('data', () => {});

  for (let i = 0; i < 40; i++) {
    try {
      const r = await fetch(`${API_BASE}/health`);
      if (r.ok) return child;
    } catch {
      // server starting
    }
    await wait(100);
  }
  child.kill();
  throw new Error('API server did not become healthy');
}

async function stopApi(child) {
  if (!child || child.exitCode !== null) return;
  child.kill();
  await new Promise((r) => child.once('exit', r));
}

function signStripePayload(payload, secret) {
  const t = Math.floor(Date.now() / 1000);
  const sig = crypto.createHmac('sha256', secret).update(`${t}.${payload}`).digest('hex');
  return `t=${t},v1=${sig}`;
}

async function testApiEndpoints() {
  const pbServer = await startMockPocketBase();
  let api;
  try {
    // Phase A: payments disabled (default production-safe mode)
    api = await startApi({
      PAYMENTS_ENABLED: 'false',
      STRIPE_SECRET_KEY: 'sk_test_verifykey123456',
      STRIPE_WEBHOOK_SECRET: 'whsec_verifysecret123',
    });

    const health = await (await fetch(`${API_BASE}/health`)).json();
    assert.equal(health.status, 'ok', '/health');

    const cfgA = await (await fetch(`${API_BASE}/stripe/config`)).json();
    assert.equal(cfgA.enabled, false, '/stripe/config disabled');

    const noAuth = await fetch(`${API_BASE}/stripe/create-checkout`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ propertyId: 'prop-1', amount: 999999 }),
    });
    assert.equal(noAuth.status, 401, 'create-checkout requires auth');

    const disabled = await fetch(`${API_BASE}/stripe/create-checkout`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Authorization: 'Bearer user_verify_token' },
      body: JSON.stringify({ propertyId: 'prop-1', amount: 999999 }),
    });
    assert.equal(disabled.status, 403, 'create-checkout disabled');
    assert.equal((await disabled.json()).error, 'PAYMENTS_DISABLED');

    const noSig = await fetch(`${API_BASE}/stripe/webhook`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: '{}',
    });
    assert.equal(noSig.status, 400, 'webhook rejects missing signature');
    console.log('✓ /health, /stripe/config, /stripe/create-checkout (false), /stripe/webhook (no sig)');
    await stopApi(api);

    // Phase B: flag enabled, but placeholder Stripe key -> 503 not 500
    api = await startApi({
      PAYMENTS_ENABLED: 'true',
      STRIPE_SECRET_KEY: 'sk_test_placeholder',
      STRIPE_WEBHOOK_SECRET: 'whsec_test_placeholder',
    });
    const cfgB = await (await fetch(`${API_BASE}/stripe/config`)).json();
    assert.equal(cfgB.enabled, false, 'placeholder key must not enable Stripe');

    const notConfigured = await fetch(`${API_BASE}/stripe/create-checkout`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Authorization: 'Bearer user_verify_token' },
      body: JSON.stringify({ propertyId: 'prop-1' }),
    });
    assert.equal(notConfigured.status, 503, 'create-checkout returns 503 when unconfigured');
    assert.equal((await notConfigured.json()).error, 'INTEGRATION_NOT_CONFIGURED');
    console.log('✓ /stripe/create-checkout (true + placeholder key -> 503)');
    await stopApi(api);

    // Phase C: real-looking keys -> signed webhook raw-body verification
    const secret = 'whsec_verifysecret123';
    api = await startApi({
      PAYMENTS_ENABLED: 'true',
      STRIPE_SECRET_KEY: 'sk_test_verifykey123456',
      STRIPE_WEBHOOK_SECRET: secret,
    });
    const cfgC = await (await fetch(`${API_BASE}/stripe/config`)).json();
    assert.equal(cfgC.enabled, true, '/stripe/config enabled with real-looking key');

    const event = JSON.stringify({
      id: 'evt_verify_1',
      type: 'checkout.session.completed',
      data: {
        object: {
          id: 'cs_test_verify_1',
          payment_intent: 'pi_verify_1',
          metadata: { propertyId: 'prop-1', userId: 'user_verify_1' },
        },
      },
    });

    const badSig = await fetch(`${API_BASE}/stripe/webhook`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'stripe-signature': 't=1,v1=deadbeef' },
      body: event,
    });
    assert.equal(badSig.status, 400, 'webhook rejects invalid signature');

    const goodSig = await fetch(`${API_BASE}/stripe/webhook`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'stripe-signature': signStripePayload(event, secret) },
      body: event,
    });
    assert.equal(goodSig.status, 200, 'webhook accepts valid signed raw body');
    assert.deepEqual(await goodSig.json(), { received: true, ignored: 'payment_not_found' });
    console.log('✓ /stripe/config (true), webhook raw body + signature verification');
  } finally {
    await stopApi(api);
    pbServer.close();
  }
}

const [webMod, apiMod, geoUtils, geoData] = await Promise.all([
  loadWebPocketbaseClient(),
  loadApiPocketbaseUtils(),
  loadGeoUtils(),
  import(pathToFileURL(resolve(ROOT, 'apps/web/src/data/geoData.js')).href),
]);

testEscapeHelpers(webMod, apiMod);
testGeoUtils(geoUtils, geoData);
await testApiEndpoints();
console.log('\nAll verification checks passed.');
