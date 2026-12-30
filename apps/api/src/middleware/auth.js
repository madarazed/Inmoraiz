import { POCKETBASE_HOST } from '../utils/pocketbaseClient.js';
import logger from '../utils/logger.js';

/**
 * Validates a PocketBase user Bearer token and attaches req.user.
 */
export async function requireAuth(req, res, next) {
  try {
    const authHeader = req.headers.authorization || '';
    const token = authHeader.startsWith('Bearer ') ? authHeader.slice(7).trim() : '';

    if (!token) {
      return res.status(401).json({ error: 'Authentication required' });
    }

    const response = await fetch(`${POCKETBASE_HOST}/api/collections/users/auth-refresh`, {
      method: 'POST',
      headers: {
        Authorization: token,
      },
    });

    if (!response.ok) {
      return res.status(401).json({ error: 'Invalid or expired session token' });
    }

    const data = await response.json();
    if (!data?.record?.id) {
      return res.status(401).json({ error: 'Invalid user session' });
    }

    req.user = data.record;
    return next();
  } catch (err) {
    logger.error('Auth verification error:', err.message);
    return res.status(503).json({ error: 'Authentication service unavailable' });
  }
}

export default requireAuth;
