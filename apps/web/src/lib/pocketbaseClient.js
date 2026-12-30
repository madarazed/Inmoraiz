import Pocketbase from 'pocketbase';

const POCKETBASE_API_URL = import.meta.env.VITE_PB_URL || '/hcgi/platform';

const pocketbaseClient = new Pocketbase(POCKETBASE_API_URL);

/**
 * Escapes a string value for safe inclusion inside a double-quoted PocketBase filter literal.
 */
export function escapeFilterValue(value) {
  return String(value ?? '')
    .replace(/\\/g, '\\\\')
    .replace(/"/g, '\\"')
    .replace(/[\r\n]+/g, ' ');
}

/**
 * Returns a file URL compatible across PocketBase JS SDK versions.
 */
export function getPbFileUrl(record, filename, queryParams) {
  if (!filename) return '';
  if (/^(https?:)?\//.test(filename)) return filename;
  if (!record) return '';
  if (typeof pocketbaseClient.files.getURL === 'function') {
    return pocketbaseClient.files.getURL(record, filename, queryParams);
  }
  return pocketbaseClient.files.getUrl(record, filename, queryParams);
}

export default pocketbaseClient;

export { pocketbaseClient };
