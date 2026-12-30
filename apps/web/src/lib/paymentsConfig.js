// Central feature flag for online payments (Stripe).
// Kept FALSE by default so users publish freely without seeing any pricing or checkout UI.
// To enable later: set VITE_PAYMENTS_ENABLED=true in apps/web/.env and PAYMENTS_ENABLED=true in apps/api/.env
// alongside real STRIPE_SECRET_KEY and STRIPE_WEBHOOK_SECRET values.
export const PAYMENTS_ENABLED = String(import.meta.env.VITE_PAYMENTS_ENABLED || 'false').toLowerCase() === 'true';

export const PUBLICATION_PRICE_USD = Number(import.meta.env.VITE_PUBLICATION_PRICE_USD || 3);

export const WHATSAPP_NUMBER = String(import.meta.env.VITE_WHATSAPP_NUMBER || '573160494262').replace(/\D/g, '');

export const INSTAGRAM_URL =
  import.meta.env.VITE_INSTAGRAM_URL || 'https://www.instagram.com/inmoraiz_?lqvp=dzNkamdzOGFucG56';

export function buildWhatsAppLink(text, phoneNumber) {
  const targetNumber = String(phoneNumber || WHATSAPP_NUMBER || '').replace(/\D/g, '');
  const encoded = encodeURIComponent(text);
  return targetNumber
    ? `https://wa.me/${targetNumber}?text=${encoded}`
    : `https://wa.me/?text=${encoded}`;
}
