import express from 'express';
import Stripe from 'stripe';
import pb, { escapeFilterValue } from '../utils/pocketbaseClient.js';
import { requireAuth } from '../middleware/auth.js';
import { isIntegrationConfigured, respondNotConfigured } from '../utils/integrationConfig.js';
import logger from '../utils/logger.js';

const router = express.Router();

const PLACEHOLDER_VALUES = new Set([
  'sk_test_placeholder',
  'whsec_test_placeholder',
]);

function isPaymentsEnabled() {
  return String(process.env.PAYMENTS_ENABLED || 'false').toLowerCase() === 'true';
}

function getPublicationPriceUsd() {
  const raw = Number(process.env.PUBLICATION_PRICE_USD || 3);
  return Number.isFinite(raw) && raw > 0 ? raw : 3;
}

function hasRealStripeKey(envKey) {
  if (!isIntegrationConfigured(envKey)) return false;
  const val = String(process.env[envKey] || '').trim();
  return !PLACEHOLDER_VALUES.has(val);
}

function getStripeClient() {
  if (!hasRealStripeKey('STRIPE_SECRET_KEY')) return null;
  return new Stripe(process.env.STRIPE_SECRET_KEY);
}

function getFrontendBaseUrl() {
  const candidate = (process.env.FRONTEND_URL || process.env.CORS_ORIGIN || 'http://localhost:3000')
    .split(',')[0]
    .trim()
    .replace(/\/+$/, '');
  if (!candidate || candidate === '*') return 'http://localhost:3000';
  return candidate;
}

// GET /stripe/config (safe public flag check, no secrets exposed)
router.get('/config', (req, res) => {
  const enabled = isPaymentsEnabled() && hasRealStripeKey('STRIPE_SECRET_KEY');
  res.json({
    enabled,
    priceUsd: getPublicationPriceUsd(),
  });
});

// POST /stripe/create-checkout
router.post('/create-checkout', requireAuth, async (req, res) => {
  if (!isPaymentsEnabled()) {
    return res.status(403).json({
      error: 'PAYMENTS_DISABLED',
      message: 'Online payments are currently disabled.',
    });
  }

  const stripe = getStripeClient();
  if (!stripe) {
    return respondNotConfigured(res, {
      integration: 'Stripe',
      envKeys: ['STRIPE_SECRET_KEY'],
    });
  }

  const { propertyId } = req.body || {};
  if (!propertyId || typeof propertyId !== 'string') {
    return res.status(400).json({ error: 'Valid propertyId is required' });
  }

  const property = await pb.collection('properties').getOne(propertyId).catch(() => null);
  if (!property) {
    return res.status(404).json({ error: 'Property not found' });
  }

  const isAdmin = req.user.role === 'admin';
  if (property.userId !== req.user.id && !isAdmin) {
    return res.status(403).json({ error: 'Not authorized to pay for this property' });
  }

  if (property.published) {
    return res.status(409).json({ error: 'Property is already published' });
  }

  const priceUsd = getPublicationPriceUsd();
  const baseUrl = getFrontendBaseUrl();
  const productName = `Publicación Inmoraiz: ${String(property.title || property.id).slice(0, 120)}`;

  const session = await stripe.checkout.sessions.create({
    payment_method_types: ['card'],
    line_items: [
      {
        price_data: {
          currency: 'usd',
          product_data: { name: productName },
          unit_amount: Math.round(priceUsd * 100),
        },
        quantity: 1,
      },
    ],
    mode: 'payment',
    success_url: `${baseUrl}/success?session_id={CHECKOUT_SESSION_ID}`,
    cancel_url: `${baseUrl}/cancel`,
    metadata: {
      propertyId: property.id,
      userId: req.user.id,
    },
  });

  // Persist payment record with snake_case field matching PocketBase schema
  await pb.collection('payments').create({
    userId: req.user.id,
    propertyId: property.id,
    amount: priceUsd,
    currency: 'usd',
    stripe_session_id: session.id,
    status: 'pending',
    payment_type: 'property_publication',
  });

  return res.json({ url: session.url, sessionId: session.id });
});

// GET /stripe/session/:sessionId
router.get('/session/:sessionId', requireAuth, async (req, res) => {
  const stripe = getStripeClient();
  if (!stripe) {
    return respondNotConfigured(res, {
      integration: 'Stripe',
      envKeys: ['STRIPE_SECRET_KEY'],
    });
  }

  const { sessionId } = req.params;
  if (!sessionId || typeof sessionId !== 'string') {
    return res.status(400).json({ error: 'Session ID is required' });
  }

  let session;
  try {
    session = await stripe.checkout.sessions.retrieve(sessionId);
  } catch (err) {
    logger.warn(`Failed to retrieve Stripe session ${sessionId}: ${err.message}`);
    return res.status(404).json({ error: 'Checkout session not found' });
  }

  const isOwner = session.metadata?.userId === req.user.id;
  const isAdmin = req.user.role === 'admin';
  if (!isOwner && !isAdmin) {
    return res.status(403).json({ error: 'Not authorized to view this session' });
  }

  return res.json({
    id: session.id,
    status: session.payment_status,
    amountTotal: session.amount_total,
    currency: session.currency,
    propertyId: session.metadata?.propertyId,
  });
});

// Raw-body webhook handler — must be mounted BEFORE express.json() in main.js
export const stripeWebhookMiddleware = [
  express.raw({ type: 'application/json' }),
  async (req, res) => {
    if (!hasRealStripeKey('STRIPE_SECRET_KEY') || !hasRealStripeKey('STRIPE_WEBHOOK_SECRET')) {
      return respondNotConfigured(res, {
        integration: 'Stripe Webhook',
        envKeys: ['STRIPE_SECRET_KEY', 'STRIPE_WEBHOOK_SECRET'],
      });
    }

    const sig = req.headers['stripe-signature'];
    if (!sig) {
      return res.status(400).json({ error: 'Missing stripe-signature header' });
    }

    const stripe = new Stripe(process.env.STRIPE_SECRET_KEY);
    let event;
    try {
      event = stripe.webhooks.constructEvent(
        req.body,
        sig,
        process.env.STRIPE_WEBHOOK_SECRET
      );
    } catch (err) {
      logger.error('Webhook signature verification failed:', err.message);
      return res.status(400).json({ error: 'Invalid webhook signature' });
    }

    try {
      if (event.type === 'checkout.session.completed') {
        const session = event.data.object;
        const safeSessionId = escapeFilterValue(session.id);

        const paymentRecord = await pb
          .collection('payments')
          .getFirstListItem(`stripe_session_id = "${safeSessionId}"`)
          .catch(() => null);

        if (!paymentRecord) {
          logger.warn(`Webhook received for unknown Stripe session ${session.id}`);
          return res.json({ received: true, ignored: 'payment_not_found' });
        }

        // Only publish after Stripe confirms the funds were actually captured.
        if (session.payment_status && session.payment_status !== 'paid') {
          return res.json({ received: true, ignored: 'payment_not_captured' });
        }

        // Idempotency: never reprocess an already completed payment.
        if (paymentRecord.status === 'completed') {
          return res.json({ received: true, ignored: 'already_completed' });
        }

        await pb.collection('payments').update(paymentRecord.id, {
          status: 'completed',
          stripe_payment_intent_id:
            typeof session.payment_intent === 'string' ? session.payment_intent : '',
        });
        logger.info(`Payment ${paymentRecord.id} marked as completed`);

        // Publish only the property linked to our own pending payment record,
        // never an arbitrary id taken from webhook metadata.
        if (paymentRecord.propertyId) {
          await pb.collection('properties').update(paymentRecord.propertyId, {
            published: true,
          });
          logger.info(`Property ${paymentRecord.propertyId} marked as published`);
        }
      } else if (event.type === 'checkout.session.expired' || event.type === 'payment_intent.payment_failed') {
        const obj = event.data.object;
        const sessionId = event.type === 'checkout.session.expired' ? obj.id : null;
        if (sessionId) {
          const safeSessionId = escapeFilterValue(sessionId);
          const paymentRecord = await pb
            .collection('payments')
            .getFirstListItem(`stripe_session_id = "${safeSessionId}"`)
            .catch(() => null);
          if (paymentRecord && paymentRecord.status === 'pending') {
            await pb.collection('payments').update(paymentRecord.id, { status: 'failed' });
          }
        }
      }
    } catch (err) {
      logger.error('Error processing Stripe webhook event:', err.message);
      return res.status(500).json({ error: 'Failed to process webhook event' });
    }

    return res.json({ received: true });
  },
];

export default router;
