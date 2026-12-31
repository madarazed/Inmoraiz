import React, { useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { Helmet } from 'react-helmet';
import { motion } from 'framer-motion';
import {
  Search,
  Home,
  MapPin,
  Tag,
  Smartphone,
  MessageCircle,
  Check,
  Globe2,
  Building2,
  Languages,
  SlidersHorizontal,
  Compass,
  Bed,
  Bath,
  Maximize,
  Crosshair,
  Sparkles,
  ArrowRight,
} from 'lucide-react';
import { getPropertyImages } from '@/lib/pocketbaseClient.js';
import { formatFullPrice, normText } from '@/lib/geoUtils.js';
import { fetchPublishedProperties, filterProperties } from '@/lib/propertiesRepository.js';
import { buildWhatsAppLink } from '@/lib/paymentsConfig.js';
import { useLanguage } from '@/contexts/LanguageContext.jsx';
import { useTheme } from '@/contexts/ThemeContext.jsx';
import GlobeMapExplorer from '@/components/GlobeMapExplorer.jsx';
import PropertyCard from '@/components/PropertyCard.jsx';
import { Reveal, RevealCard } from '@/components/Reveal.jsx';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';

const FALLBACK_IMAGE =
  'https://images.unsplash.com/photo-1560518883-ce09059eeffa?w=900&h=650&fit=crop';

const PUBLISH_SHOWCASE_IMAGE =
  'https://images.unsplash.com/photo-1600585154340-be6161a56a0c?w=900&h=700&fit=crop';

const getPropertyThumb = (property) => {
  const imgs = getPropertyImages(property, { thumb: '800x600' });
  if (imgs.length > 0) {
    return imgs[0];
  }
  return property?._photoUrl || FALLBACK_IMAGE;
};

const HomePage = ({ preloaderActive = false }) => {
  const { t } = useLanguage();
  const { isLight } = useTheme();
  const [rawProperties, setRawProperties] = useState([]);
  const [hasDemoData, setHasDemoData] = useState(false);
  const [loading, setLoading] = useState(true);
  const [focusRequest, setFocusRequest] = useState(null);
  const [showFilters, setShowFilters] = useState(false);
  const [filters, setFilters] = useState({
    q: '',
    op: 'all',
    country: 'all',
    type: 'all',
    zone: 'all',
    beds: '0',
    minPrice: '',
    maxPrice: '',
  });

  useEffect(() => {
    let active = true;
    const loadProperties = async () => {
      try {
        const { items, hasDemoData: demoFlag } = await fetchPublishedProperties();
        if (!active) return;
        setRawProperties(items);
        setHasDemoData(demoFlag);
      } catch (error) {
        console.error('Error fetching properties:', error);
      } finally {
        if (active) setLoading(false);
      }
    };

    loadProperties();
    return () => {
      active = false;
    };
  }, []);

  const filteredProperties = useMemo(
    () => filterProperties(rawProperties, filters),
    [rawProperties, filters]
  );

  const featuredProperties = useMemo(() => {
    const marked = rawProperties.filter((p) => p.featured);
    return (marked.length ? marked : rawProperties).slice(0, 3);
  }, [rawProperties]);

  const uniqueCities = useMemo(() => {
    const s = new Set(rawProperties.map((p) => p.location_city).filter(Boolean));
    return s.size || 0;
  }, [rawProperties]);

  const uniqueZones = useMemo(() => {
    const map = new Map();
    rawProperties.forEach((p) => {
      const z = p.location_neighborhood;
      if (z && !map.has(normText(z))) map.set(normText(z), z);
    });
    return Array.from(map.values()).sort((a, b) => a.localeCompare(b, 'es'));
  }, [rawProperties]);

  const clearFilters = () =>
    setFilters({
      q: '',
      op: 'all',
      country: 'all',
      type: 'all',
      zone: 'all',
      beds: '0',
      minPrice: '',
      maxPrice: '',
    });

  const scrollToMapAndFocus = () => {
    document.getElementById('explorar')?.scrollIntoView({ behavior: 'smooth' });
    setFocusRequest({ type: 'fit-all', ts: Date.now() });
  };

  const locatePropertyOnMap = (property) => {
    if (!property?.id) return;
    document.getElementById('explorar')?.scrollIntoView({ behavior: 'smooth' });
    setFocusRequest({ id: property.id, ts: Date.now() });
  };

  const activeFilterCount =
    (filters.op !== 'all' ? 1 : 0) +
    (filters.country !== 'all' ? 1 : 0) +
    (filters.type !== 'all' ? 1 : 0) +
    (filters.zone !== 'all' ? 1 : 0) +
    (filters.beds !== '0' ? 1 : 0) +
    (filters.minPrice ? 1 : 0) +
    (filters.maxPrice ? 1 : 0);

  const leadFeatured = featuredProperties[0] || null;
  const secondaryFeatured = featuredProperties.slice(1, 3);

  return (
    <>
      <Helmet>
        <title>{t('home.metaTitle')}</title>
        <meta name="description" content={t('home.metaDesc')} />
      </Helmet>

      <div className={`min-h-screen ${isLight ? 'bg-background' : 'bg-transparent'}`}>
        {/* Hero with interactive Globe -> City Map explorer */}
        <GlobeMapExplorer
          properties={filteredProperties}
          hasDemoData={hasDemoData}
          focusRequest={focusRequest}
          isPreloading={preloaderActive}
        />

        {/* Real-time Search + Quick Filter Chips + Grid synced with map */}
        <section className="section-container" id="buscar">
          <Reveal className="flex flex-col md:flex-row md:items-end justify-between gap-4 mb-7">
            <div>
              <h2 className={`font-display text-3xl md:text-4xl font-extrabold mb-2 text-balance ${isLight ? 'text-[#073B70]' : 'text-white'}`}>
                {t('home.searchTitle')}
              </h2>
              <p className="text-muted-foreground max-w-2xl">{t('home.searchSubtitle')}</p>
            </div>
            <div className="flex items-center gap-2.5 shrink-0">
              <Button
                type="button"
                variant="outline"
                size="sm"
                className={`rounded-full gap-2 transition-all ${
                  isLight
                    ? 'border-[#073B70]/25 bg-white text-[#073B70] hover:bg-slate-100'
                    : 'border-cyan-400/30 bg-cyan-400/10 text-cyan-300 hover:bg-cyan-400 hover:text-black'
                }`}
                onClick={scrollToMapAndFocus}
              >
                <MapPin className="w-4 h-4" />
                {t('home.showOnMap')}
              </Button>
              <Link to="/catalog">
                <Button
                  size="sm"
                  className={`rounded-full gap-1.5 font-bold ${
                    isLight
                      ? 'bg-[#27A719] hover:bg-[#17780E] text-white'
                      : 'bg-gradient-to-r from-amber-300 to-amber-400 hover:from-amber-200 hover:to-amber-300 text-black'
                  }`}
                >
                  {t('home.viewAll')}
                  <ArrowRight className="w-3.5 h-3.5" />
                </Button>
              </Link>
            </div>
          </Reveal>

          <Reveal
            delay={0.08}
            className={`backdrop-blur-md rounded-3xl border p-4 md:p-6 mb-8 space-y-4 ${
              isLight
                ? 'bg-white border-slate-200 shadow-[0_10px_30px_-14px_rgba(7,59,112,0.14)]'
                : 'bg-[#080c14]/70 border-white/10 shadow-[0_14px_40px_-14px_rgba(34,211,238,0.14)]'
            }`}
          >
            <div className="flex flex-col sm:flex-row gap-3">
              <div className="relative flex-1">
                <Search className={`w-4 h-4 absolute left-4 top-1/2 -translate-y-1/2 ${isLight ? 'text-slate-400' : 'text-cyan-400/80'}`} />
                <Input
                  value={filters.q}
                  onChange={(e) => setFilters((f) => ({ ...f, q: e.target.value }))}
                  placeholder={t('catalog.searchPlaceholder')}
                  className={`pl-11 rounded-full h-11 ${
                    isLight
                      ? 'bg-slate-50 border-slate-200 text-slate-900 placeholder:text-slate-400'
                      : 'bg-black/60 border-white/10 text-white placeholder:text-white/40 focus-visible:border-cyan-400/60'
                  }`}
                />
              </div>
              <div className="flex gap-2">
                <Select value={filters.op} onValueChange={(v) => setFilters((f) => ({ ...f, op: v }))}>
                  <SelectTrigger
                    className={`rounded-full h-11 w-[140px] ${
                      isLight ? 'bg-slate-50 border-slate-200 text-slate-900' : 'bg-black/60 border-white/10 text-white'
                    }`}
                  >
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="all">{t('home.allOps')}</SelectItem>
                    <SelectItem value="venta">{t('home.opSale')}</SelectItem>
                    <SelectItem value="arriendo">{t('home.opRent')}</SelectItem>
                  </SelectContent>
                </Select>
                <Button
                  type="button"
                  variant={showFilters || activeFilterCount > 0 ? 'secondary' : 'outline'}
                  className={`rounded-full h-11 gap-2 ${
                    showFilters || activeFilterCount > 0
                      ? isLight
                        ? 'bg-[#0878CE] text-white hover:bg-[#0878CE]/90 font-bold'
                        : 'bg-cyan-400 text-black hover:bg-cyan-300 font-bold'
                      : isLight
                      ? 'border-slate-200 bg-slate-50 text-slate-800 hover:border-[#073B70]/40'
                      : 'border-white/15 bg-black/60 text-white hover:border-cyan-400/45'
                  }`}
                  onClick={() => setShowFilters((s) => !s)}
                >
                  <SlidersHorizontal className="w-4 h-4" />
                  {t('catalog.filters')}
                  {activeFilterCount > 0 && (
                    <span className="bg-amber-400 text-black text-xs font-bold rounded-full px-1.5 py-0.5 leading-none">
                      {activeFilterCount}
                    </span>
                  )}
                </Button>
              </div>
            </div>

            {/* One-click quick filter chips */}
            <div className="flex items-center gap-2 overflow-x-auto pb-1 scrollbar-none">
              {[
                { key: 'op', val: 'all', label: t('home.allOps'), active: filters.op === 'all' && filters.type === 'all' && filters.country === 'all' },
                { key: 'op', val: 'venta', label: t('home.opSale'), active: filters.op === 'venta' },
                { key: 'op', val: 'arriendo', label: t('home.opRent'), active: filters.op === 'arriendo' },
              ].map((pill) => (
                <button
                  key={`op-${pill.val}`}
                  type="button"
                  onClick={() => {
                    if (pill.val === 'all') {
                      clearFilters();
                    } else {
                      setFilters((f) => ({ ...f, op: f.op === pill.val ? 'all' : pill.val }));
                    }
                  }}
                  className={`shrink-0 px-3.5 py-1.5 rounded-full text-xs font-bold border transition-all active:scale-95 ${
                    pill.active
                      ? isLight
                        ? 'bg-[#073B70] text-white border-[#073B70] shadow-sm'
                        : 'bg-cyan-400 text-black border-cyan-300 shadow-[0_0_16px_-2px_rgba(34,211,238,0.45)]'
                      : isLight
                      ? 'bg-slate-50 text-slate-700 border-slate-200 hover:border-[#073B70]/40 hover:text-[#073B70]'
                      : 'bg-white/[0.04] text-white/75 border-white/10 hover:border-cyan-400/45 hover:text-cyan-200'
                  }`}
                >
                  {pill.label}
                </button>
              ))}

              <span className={`h-4 w-px shrink-0 mx-0.5 ${isLight ? 'bg-slate-200' : 'bg-white/15'}`} aria-hidden="true" />

              {['Casa', 'Apartamento', 'Lote', 'Finca'].map((typeKey) => {
                const active = filters.type === typeKey;
                return (
                  <button
                    key={typeKey}
                    type="button"
                    onClick={() => setFilters((f) => ({ ...f, type: active ? 'all' : typeKey }))}
                    className={`shrink-0 px-3.5 py-1.5 rounded-full text-xs font-semibold border transition-all active:scale-95 ${
                      active
                        ? isLight
                          ? 'bg-[#27A719] text-white border-[#27A719] shadow-sm'
                          : 'bg-amber-400 text-black border-amber-300 shadow-[0_0_16px_-2px_rgba(251,191,36,0.45)]'
                        : isLight
                        ? 'bg-slate-50 text-slate-700 border-slate-200 hover:border-[#27A719]/50 hover:text-[#073B70]'
                        : 'bg-white/[0.04] text-white/75 border-white/10 hover:border-amber-400/45 hover:text-amber-200'
                    }`}
                  >
                    {t(`type.${typeKey}`)}
                  </button>
                );
              })}

              <span className={`h-4 w-px shrink-0 mx-0.5 ${isLight ? 'bg-slate-200' : 'bg-white/15'}`} aria-hidden="true" />

              {['CO', 'US'].map((countryCode) => {
                const active = filters.country === countryCode;
                return (
                  <button
                    key={countryCode}
                    type="button"
                    onClick={() => setFilters((f) => ({ ...f, country: active ? 'all' : countryCode }))}
                    className={`shrink-0 px-3.5 py-1.5 rounded-full text-xs font-semibold border transition-all active:scale-95 ${
                      active
                        ? isLight
                          ? 'bg-[#0878CE] text-white border-[#0878CE] shadow-sm'
                          : 'bg-cyan-400 text-black border-cyan-300 shadow-sm'
                        : isLight
                        ? 'bg-slate-50 text-slate-700 border-slate-200 hover:border-[#0878CE]/50 hover:text-[#073B70]'
                        : 'bg-white/[0.04] text-white/75 border-white/10 hover:border-cyan-400/45 hover:text-cyan-200'
                    }`}
                  >
                    {t(`country.${countryCode}`)}
                  </button>
                );
              })}
            </div>

            {showFilters && (
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-6 gap-3 pt-4 border-t border-border">
                <Select value={filters.country} onValueChange={(v) => setFilters((f) => ({ ...f, country: v }))}>
                  <SelectTrigger className="rounded-xl">
                    <SelectValue placeholder={t('country.label')} />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="all">{t('country.all')}</SelectItem>
                    <SelectItem value="CO">{t('country.CO')}</SelectItem>
                    <SelectItem value="US">{t('country.US')}</SelectItem>
                  </SelectContent>
                </Select>

                <Select value={filters.type} onValueChange={(v) => setFilters((f) => ({ ...f, type: v }))}>
                  <SelectTrigger className="rounded-xl">
                    <SelectValue placeholder={t('catalog.propertyType')} />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="all">{t('common.all')}</SelectItem>
                    <SelectItem value="Casa">{t('type.Casa')}</SelectItem>
                    <SelectItem value="Apartamento">{t('type.Apartamento')}</SelectItem>
                    <SelectItem value="Lote">{t('type.Lote')}</SelectItem>
                    <SelectItem value="Finca">{t('type.Finca')}</SelectItem>
                  </SelectContent>
                </Select>

                <Select value={filters.zone} onValueChange={(v) => setFilters((f) => ({ ...f, zone: v }))}>
                  <SelectTrigger className="rounded-xl">
                    <SelectValue placeholder={t('home.zone')} />
                  </SelectTrigger>
                  <SelectContent className="max-h-72">
                    <SelectItem value="all">{t('home.zoneAny')}</SelectItem>
                    {uniqueZones.map((z) => (
                      <SelectItem key={z} value={z}>{z}</SelectItem>
                    ))}
                  </SelectContent>
                </Select>

                <Select value={filters.beds} onValueChange={(v) => setFilters((f) => ({ ...f, beds: v }))}>
                  <SelectTrigger className="rounded-xl">
                    <SelectValue placeholder={t('catalog.minBedrooms')} />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="0">{t('catalog.anyBedrooms')}</SelectItem>
                    <SelectItem value="1">1+</SelectItem>
                    <SelectItem value="2">2+</SelectItem>
                    <SelectItem value="3">3+</SelectItem>
                    <SelectItem value="4">4+</SelectItem>
                  </SelectContent>
                </Select>

                <Input
                  type="number"
                  placeholder={t('catalog.min')}
                  value={filters.minPrice}
                  onChange={(e) => setFilters((f) => ({ ...f, minPrice: e.target.value }))}
                  className="rounded-xl"
                />

                <div className="flex gap-2">
                  <Input
                    type="number"
                    placeholder={t('catalog.max')}
                    value={filters.maxPrice}
                    onChange={(e) => setFilters((f) => ({ ...f, maxPrice: e.target.value }))}
                    className="rounded-xl"
                  />
                  {activeFilterCount > 0 && (
                    <Button type="button" variant="ghost" size="sm" onClick={clearFilters}>
                      {t('catalog.clearFilters')}
                    </Button>
                  )}
                </div>
              </div>
            )}
          </Reveal>

          <div className="flex items-center justify-between gap-4 mb-5">
            <p className="text-sm font-semibold text-muted-foreground">
              {t('home.searchResults', { count: filteredProperties.length })}
            </p>
            {(activeFilterCount > 0 || filters.q) && (
              <button
                type="button"
                onClick={clearFilters}
                className="text-xs font-bold text-cyan-400 hover:underline"
              >
                {t('catalog.clearFilters')}
              </button>
            )}
          </div>

          {loading ? (
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
              {[1, 2, 3].map((i) => (
                <div key={i} className="bg-[#080c14] rounded-2xl overflow-hidden border border-white/10">
                  <div className="h-56 bg-white/5 animate-pulse" />
                  <div className="p-5 space-y-3">
                    <div className="h-6 bg-white/5 rounded animate-pulse w-3/4" />
                    <div className="h-4 bg-white/5 rounded animate-pulse w-1/2" />
                    <div className="h-4 bg-white/5 rounded animate-pulse w-2/3" />
                  </div>
                </div>
              ))}
            </div>
          ) : filteredProperties.length > 0 ? (
            <>
              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
                {filteredProperties.slice(0, 9).map((property, index) => (
                  <RevealCard key={property.id} index={index}>
                    <PropertyCard property={property} onLocateOnMap={locatePropertyOnMap} />
                  </RevealCard>
                ))}
              </div>

              {filteredProperties.length > 9 && (
                <Reveal className="mt-10 flex justify-center">
                  <Link to="/catalog">
                    <motion.div whileHover={{ scale: 1.03 }} whileTap={{ scale: 0.97 }}>
                      <Button
                        size="lg"
                        variant="outline"
                        className={`rounded-full gap-2 px-7 font-bold ${
                          isLight
                            ? 'border-[#073B70]/25 bg-white text-[#073B70] hover:bg-[#073B70] hover:text-white'
                            : 'border-cyan-400/35 bg-cyan-400/10 text-cyan-300 hover:bg-cyan-400 hover:text-black'
                        }`}
                      >
                        {t('home.viewMoreCatalog', { count: filteredProperties.length })}
                        <ArrowRight className="w-4 h-4" />
                      </Button>
                    </motion.div>
                  </Link>
                </Reveal>
              )}
            </>
          ) : (
            <Reveal
              className={`text-center py-14 rounded-3xl border border-dashed backdrop-blur-md ${
                isLight ? 'bg-white border-slate-300' : 'bg-[#080c14]/70 border-white/15'
              }`}
            >
              <Home className="w-12 h-12 text-muted-foreground mx-auto mb-3 opacity-60" />
              <h3 className={`font-display text-xl font-bold mb-1 ${isLight ? 'text-[#073B70]' : 'text-white'}`}>
                {rawProperties.length === 0 ? t('home.noFeatured') : t('home.noMatches')}
              </h3>
              <p className="text-muted-foreground mb-5 max-w-md mx-auto">
                {rawProperties.length === 0 ? t('home.noFeaturedText') : t('home.noMatchesText')}
              </p>
              {rawProperties.length > 0 ? (
                <Button
                  variant="outline"
                  className={`rounded-full ${isLight ? 'border-slate-300 text-[#073B70]' : 'border-white/20 text-white'}`}
                  onClick={clearFilters}
                >
                  {t('catalog.clearFilters')}
                </Button>
              ) : (
                <Link to="/publish">
                  <Button className={`rounded-full font-bold ${isLight ? 'bg-primary text-white' : 'bg-cyan-400 text-black'}`}>
                    {t('home.publishCtaButton')}
                  </Button>
                </Link>
              )}
            </Reveal>
          )}
        </section>

        {/* Featured Properties — Editorial Asymmetric Showcase */}
        {leadFeatured && (
          <section
            className={`border-y py-16 md:py-20 ${
              isLight ? 'bg-white border-slate-200' : 'bg-[#03050a]/45 backdrop-blur-[2px] border-white/10'
            }`}
          >
            <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
              <Reveal className="flex flex-col md:flex-row md:items-end justify-between gap-4 mb-10">
                <div>
                  <span
                    className={`inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-extrabold uppercase tracking-wider mb-3 border ${
                      isLight
                        ? 'bg-emerald-50 border-emerald-200 text-brand-green-ink'
                        : 'bg-amber-400/15 border-amber-400/30 text-amber-300'
                    }`}
                  >
                    <Sparkles className="w-3.5 h-3.5" />
                    {t('home.featuredTopPick')}
                  </span>
                  <h2 className={`font-display text-3xl md:text-4xl font-extrabold mb-2 text-balance ${isLight ? 'text-[#073B70]' : 'text-white'}`}>
                    {t('home.featuredTitle')}
                  </h2>
                  <p className="text-muted-foreground max-w-2xl">{t('home.featuredSubtitle')}</p>
                </div>
                <Link to="/catalog" className="shrink-0">
                  <Button
                    variant="ghost"
                    className={`rounded-full font-bold gap-1.5 ${
                      isLight
                        ? 'text-brand-blue hover:bg-sky-50'
                        : 'text-cyan-300 hover:text-cyan-200 hover:bg-cyan-400/10'
                    }`}
                  >
                    {t('home.viewAll')}
                    <ArrowRight className="w-4 h-4" />
                  </Button>
                </Link>
              </Reveal>

              <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-stretch">
                {/* Lead Spotlight Card */}
                <Reveal
                  delay={0.08}
                  className={`${
                    secondaryFeatured.length > 0 ? 'lg:col-span-7' : 'lg:col-span-12'
                  } group relative rounded-3xl overflow-hidden border shadow-xl transition-all duration-300 flex flex-col ${
                    isLight
                      ? 'border-slate-200 bg-white hover:border-primary/45'
                      : 'border-white/10 bg-[#080c14]/75 backdrop-blur-md hover:border-cyan-400/45 hover:shadow-[0_24px_60px_-20px_rgba(34,211,238,0.22)]'
                  }`}
                >
                  <div className="relative flex-1 min-h-[300px] lg:min-h-[380px] overflow-hidden bg-black">
                    <img
                      src={getPropertyThumb(leadFeatured)}
                      alt={leadFeatured.title || ''}
                      loading="lazy"
                      className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-700"
                      onError={(e) => {
                        e.currentTarget.src = FALLBACK_IMAGE;
                      }}
                    />
                    <div className="absolute inset-0 bg-gradient-to-t from-black/95 via-black/45 to-transparent" />

                    <div className="absolute top-4 left-4 flex flex-wrap gap-2">
                      <span className="bg-amber-400 text-black px-3 py-1 rounded-full text-xs font-extrabold shadow">
                        {t('common.featured')}
                      </span>
                      {leadFeatured.listing_type && (
                        <span
                          className={`px-3 py-1 rounded-full text-xs font-bold shadow ${
                            leadFeatured.listing_type === 'arriendo' ? 'bg-amber-400 text-black' : 'bg-cyan-400 text-black'
                          }`}
                        >
                          {leadFeatured.listing_type === 'arriendo' ? t('detail.rent') : t('detail.sale')}
                        </span>
                      )}
                      {leadFeatured.property_type && (
                        <span className="bg-black/75 border border-white/15 backdrop-blur-sm text-white px-3 py-1 rounded-full text-xs font-semibold">
                          {t(`type.${leadFeatured.property_type}`)}
                        </span>
                      )}
                    </div>

                    <div className="absolute inset-x-0 bottom-0 p-6 md:p-8 text-white">
                      <p className="font-display text-2xl md:text-3xl font-extrabold text-amber-300 mb-1">
                        {formatFullPrice(leadFeatured.price, leadFeatured.location_country)}
                        {leadFeatured.listing_type === 'arriendo' && (
                          <span className="text-sm font-semibold text-white/80 ml-1">{t('common.perMonth')}</span>
                        )}
                      </p>
                      <h3 className="font-display text-2xl md:text-3xl font-bold text-white mb-2 text-balance">
                        {leadFeatured.title}
                      </h3>
                      <p className="text-sm text-white/80 flex items-center gap-1.5 mb-4">
                        <MapPin className="w-4 h-4 text-cyan-400 shrink-0" />
                        {[leadFeatured.location_neighborhood, leadFeatured.location_city].filter(Boolean).join(', ')}
                      </p>

                      <div className="flex flex-wrap items-center justify-between gap-4 pt-4 border-t border-white/15">
                        <div className="flex items-center gap-4 text-sm text-white/90 font-semibold">
                          <span className="inline-flex items-center gap-1.5">
                            <Bed className="w-4 h-4 text-cyan-400" /> {leadFeatured.bedrooms || 0}
                          </span>
                          <span className="inline-flex items-center gap-1.5">
                            <Bath className="w-4 h-4 text-cyan-400" /> {leadFeatured.bathrooms || 0}
                          </span>
                          <span className="inline-flex items-center gap-1.5">
                            <Maximize className="w-4 h-4 text-amber-400" /> {leadFeatured.area || 0} m²
                          </span>
                        </div>
                        <div className="flex items-center gap-2">
                          <Button
                            type="button"
                            size="sm"
                            variant="outline"
                            onClick={() => locatePropertyOnMap(leadFeatured)}
                            className="rounded-full border-white/25 bg-black/50 backdrop-blur-md text-white hover:bg-cyan-400 hover:text-black hover:border-cyan-400 gap-1.5 transition-all"
                          >
                            <Crosshair className="w-3.5 h-3.5" />
                            {t('common.locateOnMap')}
                          </Button>
                          {!leadFeatured._demo && (
                            <Link to={`/property/${leadFeatured.id}`}>
                              <Button size="sm" className="rounded-full bg-gradient-to-r from-cyan-400 to-cyan-500 hover:from-cyan-300 hover:to-cyan-400 text-black font-bold">
                                {t('map.viewListing')}
                              </Button>
                            </Link>
                          )}
                        </div>
                      </div>
                    </div>
                  </div>
                </Reveal>

                {/* Secondary Stacked Featured Cards */}
                {secondaryFeatured.length > 0 && (
                  <div className="lg:col-span-5 flex flex-col gap-6">
                    {secondaryFeatured.map((prop, idx) => {
                      const cardContent = (
                        <motion.article
                          whileHover={{ y: -3 }}
                          whileTap={{ scale: 0.99 }}
                          className={`group rounded-2xl border overflow-hidden shadow-md transition-all duration-300 flex flex-col sm:flex-row h-full ${
                            isLight
                              ? 'bg-white border-slate-200 hover:shadow-lg hover:border-primary/45'
                              : 'bg-[#080c14]/75 backdrop-blur-md border-white/10 hover:shadow-[0_18px_40px_-14px_rgba(34,211,238,0.2)] hover:border-cyan-400/45'
                          }`}
                        >
                          <div className={`relative sm:w-44 h-44 sm:h-auto shrink-0 overflow-hidden ${isLight ? 'bg-slate-100' : 'bg-black'}`}>
                            <img
                              src={getPropertyThumb(prop)}
                              alt={prop.title || ''}
                              loading="lazy"
                              className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-500"
                              onError={(e) => {
                                e.currentTarget.src = FALLBACK_IMAGE;
                              }}
                            />
                            {prop.listing_type && (
                              <span
                                className={`absolute top-3 left-3 px-2.5 py-0.5 rounded-full text-[11px] font-bold shadow ${
                                  isLight
                                    ? prop.listing_type === 'arriendo'
                                      ? 'bg-brand-blue text-white'
                                      : 'bg-primary text-white'
                                    : prop.listing_type === 'arriendo'
                                    ? 'bg-amber-400 text-black'
                                    : 'bg-cyan-400 text-black'
                                }`}
                              >
                                {prop.listing_type === 'arriendo' ? t('detail.rent') : t('detail.sale')}
                              </span>
                            )}
                          </div>
                          <div className="p-5 flex flex-col flex-1 min-w-0">
                            <p className={`font-display text-xl font-extrabold ${isLight ? 'text-[#073B70]' : 'text-white'}`}>
                              {formatFullPrice(prop.price, prop.location_country)}
                              {prop.listing_type === 'arriendo' && (
                                <span className={`text-xs font-semibold ml-1 ${isLight ? 'text-muted-foreground' : 'text-amber-300'}`}>
                                  {t('common.perMonth')}
                                </span>
                              )}
                            </p>
                            <h3
                              className={`font-display text-lg font-bold truncate mt-1 transition-colors ${
                                isLight
                                  ? 'text-foreground group-hover:text-[#073B70]'
                                  : 'text-white/95 group-hover:text-cyan-300'
                              }`}
                            >
                              {prop.title}
                            </h3>
                            <p className="text-xs text-muted-foreground flex items-center gap-1 mt-1 truncate">
                              <MapPin className={`w-3.5 h-3.5 shrink-0 ${isLight ? 'text-primary' : 'text-cyan-400'}`} />
                              {[prop.location_neighborhood, prop.location_city].filter(Boolean).join(', ')}
                            </p>
                            <div className="flex items-center gap-3 text-xs font-semibold text-muted-foreground mt-3">
                              <span className="inline-flex items-center gap-1">
                                <Bed className={`w-3.5 h-3.5 ${isLight ? 'text-brand-blue' : 'text-cyan-400'}`} /> {prop.bedrooms || 0}
                              </span>
                              <span className="inline-flex items-center gap-1">
                                <Bath className={`w-3.5 h-3.5 ${isLight ? 'text-brand-blue' : 'text-cyan-400'}`} /> {prop.bathrooms || 0}
                              </span>
                              <span className="inline-flex items-center gap-1">
                                <Maximize className={`w-3.5 h-3.5 ${isLight ? 'text-brand-blue' : 'text-amber-400'}`} /> {prop.area || 0} m²
                              </span>
                            </div>
                            <div className={`flex items-center justify-between gap-2 pt-3 mt-auto border-t ${isLight ? 'border-slate-200' : 'border-white/10'}`}>
                              <button
                                type="button"
                                onClick={(e) => {
                                  e.preventDefault();
                                  e.stopPropagation();
                                  locatePropertyOnMap(prop);
                                }}
                                className={`inline-flex items-center gap-1 text-xs font-bold hover:underline ${
                                  isLight ? 'text-brand-blue' : 'text-cyan-300'
                                }`}
                              >
                                <Crosshair className="w-3.5 h-3.5" />
                                {t('common.locateOnMap')}
                              </button>
                              <span className={`text-xs font-bold ${isLight ? 'text-brand-green-ink' : 'text-amber-300'}`}>
                                {prop._demo ? t('common.demoBadge') : t('common.viewDetails')}
                              </span>
                            </div>
                          </div>
                        </motion.article>
                      );

                      return prop._demo ? (
                        <RevealCard key={`feat-${prop.id}`} index={idx} className="flex-1">
                          {cardContent}
                        </RevealCard>
                      ) : (
                        <RevealCard key={`feat-${prop.id}`} index={idx} className="flex-1">
                          <Link to={`/property/${prop.id}`} className="block h-full">
                            {cardContent}
                          </Link>
                        </RevealCard>
                      );
                    })}
                  </div>
                )}
              </div>
            </div>
          </section>
        )}

        {/* How it works — Connected Timeline Steps */}
        <section className="section-container" id="como-funciona">
          <Reveal className="max-w-2xl mb-12">
            <h2 className={`font-display text-3xl md:text-4xl font-extrabold mb-2 text-balance ${isLight ? 'text-[#073B70]' : 'text-white'}`}>
              {t('home.howTitle')}
            </h2>
            <p className="text-muted-foreground text-lg">{t('home.howSubtitle')}</p>
          </Reveal>
          <ol className="relative grid grid-cols-1 md:grid-cols-3 gap-6">
            <div
              className={`hidden md:block absolute top-11 left-[16%] right-[16%] h-0.5 border-t-2 border-dashed pointer-events-none ${
                isLight ? 'border-brand-blue/25' : 'border-cyan-400/25'
              }`}
              aria-hidden="true"
            />
            {[
              { n: '01', icon: Compass, title: t('home.step1Title'), text: t('home.step1Text'), scale: t('home.step1Scale') },
              { n: '02', icon: MapPin, title: t('home.step2Title'), text: t('home.step2Text'), scale: t('home.step2Scale') },
              { n: '03', icon: MessageCircle, title: t('home.step3Title'), text: t('home.step3Text'), scale: t('home.step3Scale') },
            ].map((step, idx) => (
              <RevealCard key={step.n} index={idx}>
                <li
                  className={`relative h-full rounded-3xl border p-7 shadow-sm hover:-translate-y-1 transition-all duration-300 flex flex-col ${
                    isLight
                      ? 'bg-white border-slate-200 hover:shadow-lg hover:border-primary/40'
                      : 'bg-[#080c14]/75 backdrop-blur-md border-white/10 hover:border-cyan-400/40 hover:shadow-[0_18px_40px_-14px_rgba(34,211,238,0.18)]'
                  }`}
                >
                  <div className="flex items-center justify-between mb-5">
                    <span
                      className={`w-12 h-12 rounded-2xl border flex items-center justify-center shadow-md relative z-10 ${
                        isLight
                          ? 'bg-[#073B70] border-[#073B70] text-brand-lime'
                          : 'bg-gradient-to-br from-cyan-500/20 to-amber-400/15 border-cyan-400/30 text-cyan-300'
                      }`}
                    >
                      <step.icon className="w-6 h-6" />
                    </span>
                    <span className={`font-display text-3xl font-extrabold ${isLight ? 'text-brand-blue/20' : 'text-white/10'}`}>
                      {step.n}
                    </span>
                  </div>
                  <h3 className={`font-display text-xl font-bold mb-2 ${isLight ? 'text-[#073B70]' : 'text-white'}`}>
                    {step.title}
                  </h3>
                  <p className="text-muted-foreground text-sm leading-relaxed flex-grow">{step.text}</p>
                  <span
                    className={`mt-5 inline-flex self-start px-3 py-1 rounded-full border text-xs font-bold ${
                      isLight
                        ? 'bg-emerald-50 border-emerald-200 text-brand-green-ink'
                        : 'bg-amber-400/10 border-amber-400/25 text-amber-300'
                    }`}
                  >
                    {step.scale}
                  </span>
                </li>
              </RevealCard>
            ))}
          </ol>
        </section>

        {/* Advantages */}
        <section className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 pb-16 md:pb-20">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 items-start">
            <Reveal className="lg:col-span-4 lg:sticky lg:top-24">
              <h2 className={`font-display text-3xl md:text-4xl font-extrabold mb-3 text-balance ${isLight ? 'text-[#073B70]' : 'text-white'}`}>
                {t('home.whyTitle')}
              </h2>
              <p className="text-muted-foreground leading-relaxed">{t('home.whySubtitle')}</p>
            </Reveal>
            <ul className="lg:col-span-8 grid grid-cols-1 sm:grid-cols-2 gap-5">
              {[
                { icon: MapPin, title: t('home.why1Title'), text: t('home.why1Text') },
                { icon: Tag, title: t('home.why2Title'), text: t('home.why2Text') },
                { icon: Smartphone, title: t('home.why3Title'), text: t('home.why3Text') },
                { icon: MessageCircle, title: t('home.why4Title'), text: t('home.why4Text') },
              ].map((item, idx) => (
                <RevealCard key={item.title} index={idx}>
                  <li
                    className={`h-full rounded-2xl border p-6 flex gap-4 shadow-sm transition-all duration-200 ${
                      isLight
                        ? 'bg-white border-slate-200 hover:shadow-md hover:border-primary/40'
                        : 'bg-[#080c14]/75 backdrop-blur-md border-white/10 hover:shadow-[0_14px_34px_-12px_rgba(34,211,238,0.16)] hover:border-cyan-400/40'
                    }`}
                  >
                    <span
                      className={`w-12 h-12 rounded-2xl border flex items-center justify-center shrink-0 ${
                        isLight
                          ? 'bg-emerald-50 border-emerald-200 text-primary'
                          : 'bg-cyan-400/10 border-cyan-400/25 text-cyan-300'
                      }`}
                    >
                      <item.icon className="w-5 h-5" />
                    </span>
                    <div>
                      <h3 className={`font-display font-bold mb-1 ${isLight ? 'text-[#073B70]' : 'text-white'}`}>
                        {item.title}
                      </h3>
                      <p className="text-sm text-muted-foreground leading-relaxed">{item.text}</p>
                    </div>
                  </li>
                </RevealCard>
              ))}
            </ul>
          </div>
        </section>

        {/* Real Platform Counters */}
        <section
          className={`relative overflow-hidden border-y text-white py-16 ${
            isLight
              ? 'bg-[#04223F] border-[#04223F]'
              : 'bg-[#04070e]/45 backdrop-blur-[2px] border-white/10'
          }`}
        >
          <div
            className="absolute inset-0 bg-[radial-gradient(60%_80%_at_50%_0%,rgba(34,211,238,0.14),transparent)] pointer-events-none"
            aria-hidden="true"
          />
          <div className="relative max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 grid grid-cols-2 md:grid-cols-4 gap-5 text-center">
            {[
              { icon: Building2, value: String(rawProperties.length), label: t('home.statsRealProperties') },
              { icon: MapPin, value: String(uniqueCities), label: t('home.statsCities') },
              { icon: Globe2, value: '2', label: t('home.statsCountries') },
              { icon: Languages, value: 'ES / EN / IT', label: t('home.statsLanguages') },
            ].map((stat, idx) => (
              <RevealCard key={stat.label} index={idx}>
                <div className="h-full rounded-2xl bg-white/[0.04] border border-white/10 hover:border-cyan-400/35 backdrop-blur-sm p-6 transition-colors">
                  <stat.icon className="w-8 h-8 mx-auto mb-3 text-amber-400" />
                  <div className="font-display text-3xl font-extrabold mb-1 text-white">{stat.value}</div>
                  <div className="text-sm text-white/70">{stat.label}</div>
                </div>
              </RevealCard>
            ))}
          </div>
        </section>

        {/* Publish CTA with Live Listing Mockup Preview */}
        <section className="section-container" id="publicar">
          <Reveal
            className={`relative overflow-hidden border text-white rounded-3xl p-8 md:p-12 grid grid-cols-1 lg:grid-cols-2 gap-10 items-center shadow-2xl ${
              isLight
                ? 'bg-[#04223F] border-[#04223F]'
                : 'bg-gradient-to-br from-[#080c14]/80 via-[#050810]/75 to-black/70 backdrop-blur-md border-white/10'
            }`}
          >
            <div
              className="absolute -right-24 -top-24 w-96 h-96 rounded-full bg-cyan-500/15 blur-3xl pointer-events-none"
              aria-hidden="true"
            />
            <div className="relative">
              <h2 className="font-display text-3xl md:text-4xl font-extrabold mb-4 text-balance">
                {t('home.publishCtaTitle')}
              </h2>
              <p className="text-white/75 mb-6 leading-relaxed">{t('home.publishCtaText')}</p>
              <ul className="space-y-3 mb-8 text-sm text-white/90">
                {[t('home.publishBullet1'), t('home.publishBullet2'), t('home.publishBullet3')].map((b) => (
                  <li key={b} className="flex items-start gap-2.5">
                    <Check className={`w-5 h-5 shrink-0 mt-0.5 ${isLight ? 'text-brand-lime' : 'text-cyan-400'}`} />
                    <span>{b}</span>
                  </li>
                ))}
              </ul>
              <div className="flex flex-wrap gap-3">
                <Link to="/publish">
                  <motion.div whileHover={{ scale: 1.03 }} whileTap={{ scale: 0.97 }}>
                    <Button
                      size="lg"
                      className={`rounded-full font-bold px-7 shadow-lg ${
                        isLight
                          ? 'bg-primary hover:bg-primary/90 text-white'
                          : 'bg-gradient-to-r from-cyan-400 to-cyan-500 hover:from-cyan-300 hover:to-cyan-400 text-black shadow-[0_10px_25px_-6px_rgba(34,211,238,0.45)]'
                      }`}
                    >
                      {t('home.publishCtaButton')}
                    </Button>
                  </motion.div>
                </Link>
                <a
                  href={buildWhatsAppLink(t('nav.whatsappGreeting'))}
                  target="_blank"
                  rel="noopener noreferrer"
                >
                  <motion.div whileHover={{ scale: 1.03 }} whileTap={{ scale: 0.97 }}>
                    <Button
                      size="lg"
                      variant="outline"
                      className="rounded-full border-white/25 bg-transparent text-white hover:bg-white/10 hover:text-white gap-2"
                    >
                      <MessageCircle className={`w-4 h-4 ${isLight ? 'text-brand-lime' : 'text-amber-400'}`} />
                      {t('home.publishWaButton')}
                    </Button>
                  </motion.div>
                </a>
              </div>
            </div>

            <div className="relative">
              <img
                src={PUBLISH_SHOWCASE_IMAGE}
                alt={t('home.publishCtaTitle')}
                loading="lazy"
                className="rounded-2xl shadow-xl w-full object-cover aspect-[4/3] border border-white/10"
              />
              {/* Floating live pin preview card */}
              <div
                className={`mt-4 sm:mt-0 sm:absolute sm:-bottom-4 sm:left-4 sm:right-4 backdrop-blur-md rounded-2xl p-4 shadow-2xl border flex items-center justify-between gap-4 ${
                  isLight
                    ? 'bg-white/95 text-[#073B70] border-white/40'
                    : 'bg-black/85 text-white border-cyan-400/30'
                }`}
              >
                <div className="min-w-0">
                  <span className={`inline-flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-wide ${isLight ? 'text-brand-green-ink' : 'text-cyan-300'}`}>
                    <span className={`w-2 h-2 rounded-full ${isLight ? 'bg-primary' : 'bg-cyan-400'}`} />
                    {t('home.publishPreviewBadge')}
                  </span>
                  <p className={`font-display font-bold truncate mt-0.5 ${isLight ? 'text-[#073B70]' : 'text-white'}`}>
                    {t('home.publishPreviewSampleTitle')}
                  </p>
                  <p className="text-xs text-muted-foreground truncate">
                    {t('home.publishPreviewSampleMeta')}
                  </p>
                </div>
                <div
                  className={`shrink-0 px-3.5 py-2 rounded-full font-display font-extrabold text-sm shadow ${
                    isLight
                      ? 'bg-[#073B70] text-white'
                      : 'bg-gradient-to-r from-amber-300 to-amber-400 text-black'
                  }`}
                >
                  $690M
                </div>
              </div>
            </div>
          </Reveal>
        </section>

        {/* Final Banner */}
        <section className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 pb-20">
          <Reveal
            className={`relative overflow-hidden flex flex-col md:flex-row md:items-center justify-between gap-8 rounded-3xl border p-8 md:p-12 shadow-xl ${
              isLight
                ? 'bg-gradient-to-br from-white via-white to-emerald-50/80 border-slate-200'
                : 'bg-gradient-to-br from-[#080c14]/80 via-[#050810]/75 to-cyan-950/35 backdrop-blur-md border-white/10'
            }`}
          >
            <div className="max-w-2xl">
              <h2 className={`font-display text-3xl md:text-5xl font-extrabold mb-3 tracking-tight text-balance ${isLight ? 'text-[#073B70]' : 'text-white'}`}>
                {t('home.finalTitle')}
              </h2>
              <p className="text-muted-foreground text-base md:text-lg">{t('home.finalText')}</p>
            </div>
            <div className="flex flex-wrap gap-3 shrink-0">
              <motion.div whileHover={{ scale: 1.03 }} whileTap={{ scale: 0.97 }}>
                <Button
                  type="button"
                  size="lg"
                  className={`rounded-full px-7 font-bold shadow-md ${
                    isLight
                      ? 'bg-[#0878CE] hover:bg-[#0878CE]/90 text-white'
                      : 'bg-gradient-to-r from-cyan-400 to-cyan-500 hover:from-cyan-300 hover:to-cyan-400 text-black shadow-[0_10px_25px_-6px_rgba(34,211,238,0.4)]'
                  }`}
                  onClick={scrollToMapAndFocus}
                >
                  {t('map.ctaExplore')}
                </Button>
              </motion.div>
              <Link to="/publish">
                <motion.div whileHover={{ scale: 1.03 }} whileTap={{ scale: 0.97 }}>
                  <Button
                    size="lg"
                    variant="outline"
                    className={`rounded-full px-7 font-semibold ${
                      isLight
                        ? 'border-[#073B70]/25 text-[#073B70] hover:bg-[#073B70] hover:text-white'
                        : 'border-amber-400/35 text-amber-300 hover:bg-amber-400 hover:text-black'
                    }`}
                  >
                    {t('home.publishCtaButton')}
                  </Button>
                </motion.div>
              </Link>
            </div>
          </Reveal>
        </section>
      </div>
    </>
  );
};

export default HomePage;
