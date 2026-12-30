import React from 'react';
import { Link } from 'react-router-dom';
import { motion } from 'framer-motion';
import { Bed, Bath, Maximize, MapPin, Car, Camera, Crosshair } from 'lucide-react';
import { getPbFileUrl } from '@/lib/pocketbaseClient.js';
import { useLanguage } from '@/contexts/LanguageContext.jsx';
import { useTheme } from '@/contexts/ThemeContext.jsx';
import { getUSStateName } from '@/lib/locations.js';

const FALLBACK_IMAGE = 'https://images.unsplash.com/photo-1560518883-ce09059eeffa?w=600&h=400&fit=crop';

const PropertyCard = ({ property, onLocateOnMap }) => {
  const { t } = useLanguage();
  const { isLight } = useTheme();

  if (!property) return null;

  const isDemo = Boolean(property._demo);
  const imageCount = Array.isArray(property.images) ? property.images.length : 0;
  const imageUrl =
    imageCount > 0
      ? getPbFileUrl(property, property.images[0], { thumb: '400x300' })
      : property._photoUrl || FALLBACK_IMAGE;

  const formatPrice = (price, country) => {
    if (price === undefined || price === null) return t('common.priceNotAvailable');
    const isUS = country === 'US';
    return new Intl.NumberFormat(isUS ? 'en-US' : 'es-CO', {
      style: 'currency',
      currency: isUS ? 'USD' : 'COP',
      minimumFractionDigits: 0,
    }).format(price);
  };

  const locationText =
    property.location_country === 'US'
      ? [
          property.location_city,
          property.location_state ? getUSStateName(property.location_state) : null,
          property.location_postal_code,
          t('country.US'),
        ]
          .filter(Boolean)
          .join(', ')
      : [
          property.location_neighborhood,
          property.location_municipality,
          property.location_city,
          property.location_country ? t(`country.${property.location_country}`) : null,
        ]
          .filter(Boolean)
          .join(', ') || t('common.locationNotSpecified');

  const handleLocateClick = (e) => {
    e.preventDefault();
    e.stopPropagation();
    onLocateOnMap?.(property);
  };

  const cardInner = (
    <motion.div
      whileHover={{ y: -5 }}
      whileTap={{ scale: 0.985 }}
      transition={{ type: 'spring', stiffness: 380, damping: 28 }}
      className={`property-card group h-full flex flex-col transition-all duration-300 ${
        isLight
          ? 'bg-white border-slate-200 hover:border-primary/45 hover:shadow-[0_18px_42px_-14px_rgba(7,59,112,0.2)]'
          : 'bg-[#080c14]/95 border-white/[0.09] hover:border-cyan-400/50 hover:shadow-[0_22px_50px_-16px_rgba(34,211,238,0.24)]'
      }`}
    >
      <div className={`relative h-56 overflow-hidden shrink-0 ${isLight ? 'bg-slate-100' : 'bg-black'}`}>
        <img
          src={imageUrl}
          alt={property.title || t('common.untitled')}
          loading="lazy"
          className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-500"
          onError={(e) => {
            e.currentTarget.src = FALLBACK_IMAGE;
          }}
        />
        <div
          className="absolute inset-x-0 bottom-0 h-20 bg-gradient-to-t from-black/80 via-black/25 to-transparent pointer-events-none"
          aria-hidden="true"
        />

        <div className="absolute top-3.5 left-3.5 flex flex-wrap gap-1.5">
          {property.listing_type && (
            <span
              className={`px-2.5 py-1 rounded-full text-xs font-bold shadow-sm ${
                isLight
                  ? property.listing_type === 'arriendo'
                    ? 'bg-brand-blue text-white'
                    : 'bg-primary text-white'
                  : property.listing_type === 'arriendo'
                  ? 'bg-amber-400 text-black'
                  : 'bg-cyan-400 text-black'
              }`}
            >
              {property.listing_type === 'arriendo' ? t('detail.rent') : t('detail.sale')}
            </span>
          )}
          {property.property_type && (
            <span
              className={`backdrop-blur-md px-2.5 py-1 rounded-full text-xs font-semibold shadow-sm ${
                isLight
                  ? 'bg-navy/90 text-white'
                  : 'bg-black/75 border border-white/15 text-white'
              }`}
            >
              {t(`type.${property.property_type}`)}
            </span>
          )}
        </div>

        {property.featured && (
          <div
            className={`absolute top-3.5 right-3.5 px-2.5 py-1 rounded-full text-xs font-extrabold shadow-sm ${
              isLight
                ? 'bg-brand-lime text-navy-950'
                : 'bg-gradient-to-r from-amber-300 to-amber-400 text-black'
            }`}
          >
            {t('common.featured')}
          </div>
        )}

        {imageCount > 1 && (
          <div className="absolute bottom-3 right-3 bg-black/75 border border-white/15 backdrop-blur-md text-white px-2.5 py-1 rounded-full text-[11px] font-semibold inline-flex items-center gap-1">
            <Camera className={`w-3 h-3 ${isLight ? 'text-white' : 'text-cyan-300'}`} />
            <span>{imageCount}</span>
          </div>
        )}
      </div>

      <div className="p-5 flex flex-col flex-grow">
        <div className="mb-2">
          <span className="font-display text-2xl font-extrabold text-navy tracking-tight">
            {formatPrice(property.price, property.location_country)}
          </span>
          {property.listing_type === 'arriendo' && (
            <span className={`text-xs font-semibold ml-1 ${isLight ? 'text-muted-foreground' : 'text-amber-300/90'}`}>
              {t('common.perMonth')}
            </span>
          )}
        </div>

        <h3
          className={`font-display text-lg font-bold mb-1.5 line-clamp-1 text-balance transition-colors ${
            isLight
              ? 'text-foreground group-hover:text-navy'
              : 'text-white/95 group-hover:text-cyan-300'
          }`}
        >
          {property.title || t('common.untitled')}
        </h3>

        <div className="flex items-center gap-1.5 text-muted-foreground text-sm mb-3">
          <MapPin className={`w-4 h-4 shrink-0 ${isLight ? 'text-primary' : 'text-cyan-400'}`} />
          <span className="line-clamp-1">{locationText}</span>
        </div>

        <p className="text-muted-foreground text-sm line-clamp-2 mb-4 leading-relaxed flex-grow">
          {property.description || t('common.noDescription')}
        </p>

        <div className={`flex flex-wrap items-center gap-2 mb-4 text-xs font-semibold ${isLight ? 'text-slate-700' : 'text-white/85'}`}>
          <span
            className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full border ${
              isLight ? 'bg-slate-100 border-slate-200' : 'bg-white/[0.06] border-white/10'
            }`}
            title={t('common.bedrooms')}
          >
            <Bed className={`w-3.5 h-3.5 ${isLight ? 'text-brand-blue' : 'text-cyan-400'}`} />
            {property.bedrooms || 0}
          </span>
          <span
            className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full border ${
              isLight ? 'bg-slate-100 border-slate-200' : 'bg-white/[0.06] border-white/10'
            }`}
            title={t('common.bathrooms')}
          >
            <Bath className={`w-3.5 h-3.5 ${isLight ? 'text-brand-blue' : 'text-cyan-400'}`} />
            {property.bathrooms || 0}
          </span>
          <span
            className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full border ${
              isLight ? 'bg-slate-100 border-slate-200' : 'bg-white/[0.06] border-white/10'
            }`}
            title={t('common.area')}
          >
            <Maximize className={`w-3.5 h-3.5 ${isLight ? 'text-brand-blue' : 'text-amber-400'}`} />
            {property.area || 0} m²
          </span>
          {Number(property.parking) > 0 && (
            <span
              className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full border ${
                isLight ? 'bg-slate-100 border-slate-200' : 'bg-white/[0.06] border-white/10'
              }`}
              title={t('detail.parking')}
            >
              <Car className={`w-3.5 h-3.5 ${isLight ? 'text-brand-blue' : 'text-cyan-400'}`} />
              {property.parking}
            </span>
          )}
        </div>

        <div className={`flex items-center justify-between gap-2 pt-3.5 border-t mt-auto ${isLight ? 'border-slate-200' : 'border-white/10'}`}>
          {onLocateOnMap ? (
            <button
              type="button"
              onClick={handleLocateClick}
              className={`inline-flex items-center gap-1.5 text-xs font-bold border px-3 py-1.5 rounded-full transition-all ${
                isLight
                  ? 'text-brand-blue bg-brand-blue/10 border-brand-blue/25 hover:bg-brand-blue hover:text-white'
                  : 'text-cyan-300 hover:text-black bg-cyan-400/10 hover:bg-cyan-400 border-cyan-400/25'
              }`}
            >
              <Crosshair className="w-3.5 h-3.5" />
              {t('common.locateOnMap')}
            </button>
          ) : (
            <span className="text-xs font-semibold text-muted-foreground">
              {property.location_country ? t(`country.${property.location_country}`) : ''}
            </span>
          )}

          <span
            className={`inline-flex items-center gap-1 text-sm font-bold group-hover:translate-x-0.5 transition-all ml-auto ${
              isLight ? 'text-brand-green-ink' : 'text-amber-300 group-hover:text-cyan-300'
            }`}
          >
            {isDemo ? t('common.demoBadge') : t('common.viewDetails')}
          </span>
        </div>
      </div>
    </motion.div>
  );

  if (isDemo) {
    return cardInner;
  }

  return (
    <Link to={`/property/${property.id}`} className="block h-full">
      {cardInner}
    </Link>
  );
};

export default PropertyCard;
