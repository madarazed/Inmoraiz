import Pocketbase from 'pocketbase';
import logger from './logger.js';

export const POCKETBASE_HOST = process.env.PB_URL || 'http://localhost:8090';

export function escapeFilterValue(value) {
  return String(value ?? '')
    .replace(/\\/g, '\\\\')
    .replace(/"/g, '\\"')
    .replace(/[\r\n]+/g, ' ');
}

async function waitForHealth({ retries = 10, delayMs = 1000 } = {}) {
  for (let i = 1; i <= retries; i++) {
    try {
      const response = await fetch(`${POCKETBASE_HOST}/api/health`, { method: 'HEAD' });
      if (response.ok) return;
    } catch {
      // PocketBase not reachable yet; retry below
    }
    logger.warn(`PocketBase not ready, retrying (${i}/${retries})...`);
    await new Promise((r) => setTimeout(r, delayMs));
  }
  throw new Error(`PocketBase health check failed after ${retries} retries`);
}

const pocketbaseClient = new Pocketbase(POCKETBASE_HOST);
pocketbaseClient.autoCancellation(false);

let authPromise = null;

async function ensureSuperuserAuth() {
  if (pocketbaseClient.authStore.isValid) return;
  if (!process.env.PB_SUPERUSER_EMAIL || !process.env.PB_SUPERUSER_PASSWORD) {
    throw new Error('Missing PB_SUPERUSER_EMAIL or PB_SUPERUSER_PASSWORD environment variables');
  }
  if (!authPromise) {
    authPromise = pocketbaseClient
      .collection('_superusers')
      .authWithPassword(process.env.PB_SUPERUSER_EMAIL, process.env.PB_SUPERUSER_PASSWORD)
      .finally(() => {
        authPromise = null;
      });
  }
  await authPromise;
}

pocketbaseClient.beforeSend = async function (url, options) {
  if (url.includes('/api/collections/_superusers/auth-with-password')) {
    return { url, options };
  }
  await ensureSuperuserAuth();
  if (pocketbaseClient.authStore.isValid && pocketbaseClient.authStore.token) {
    options.headers = options.headers || {};
    options.headers['Authorization'] = pocketbaseClient.authStore.token;
  }
  return { url, options };
};

export async function initPocketBase() {
  try {
    await waitForHealth();
    await ensureSuperuserAuth();
    logger.info('PocketBase client initialized successfully');
  } catch (err) {
    logger.warn(`PocketBase initialization deferred: ${err.message}`);
  }
}

export default pocketbaseClient;
export { pocketbaseClient };
