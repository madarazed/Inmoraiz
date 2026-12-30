import { PAYMENTS_ENABLED, PUBLICATION_PRICE_USD } from './paymentsConfig.js';

// Kept for backward compatibility; returns true (free publication) while PAYMENTS_ENABLED is false.
export const PROMO_END_DATE = new Date('2027-03-09T23:59:59');

export { PAYMENTS_ENABLED, PUBLICATION_PRICE_USD };

export const isPublicationFree = () => !PAYMENTS_ENABLED;

export const isPaymentsActive = () => PAYMENTS_ENABLED;

export const formatPromoEndDate = (locale) => {
  const targetLocale =
    locale === 'en' || locale === 'en-US'
      ? 'en-US'
      : locale === 'it' || locale === 'it-IT'
      ? 'it-IT'
      : 'es-CO';
  return PROMO_END_DATE.toLocaleDateString(targetLocale, {
    day: 'numeric',
    month: 'long',
    year: 'numeric',
  });
};
