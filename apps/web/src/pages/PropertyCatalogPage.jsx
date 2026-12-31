import React, { useState, useEffect, useMemo } from 'react';
import { useSearchParams } from 'react-router-dom';
import { Helmet } from 'react-helmet';
import { SlidersHorizontal, Home, AlertCircle } from 'lucide-react';
import { fetchPublishedProperties, filterProperties } from '@/lib/propertiesRepository.js';
import PropertyCard from '@/components/PropertyCard.jsx';
import { Reveal, RevealCard } from '@/components/Reveal.jsx';
import { useLanguage } from '@/contexts/LanguageContext.jsx';
import { useTheme } from '@/contexts/ThemeContext.jsx';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Sheet, SheetContent, SheetHeader, SheetTitle, SheetTrigger } from '@/components/ui/sheet';

const PAGE_SIZE = 12;

const FilterSidebar = ({ filters, onFilterChange, onClearFilters, t, idPrefix = 'desktop' }) => (
  <div className="space-y-5">
    <div>
      <Label htmlFor={`${idPrefix}-search`}>{t('catalog.searchLabel')}</Label>
      <Input
        id={`${idPrefix}-search`}
        placeholder={t('catalog.searchPlaceholder')}
        value={filters.search}
        onChange={(e) => onFilterChange('search', e.target.value)}
        className="mt-1 text-foreground"
      />
    </div>

    <div>
      <Label>{t('publish.listingType')}</Label>
      <Select value={filters.listing} onValueChange={(value) => onFilterChange('listing', value)}>
        <SelectTrigger className="mt-1 text-foreground">
          <SelectValue placeholder={t('home.allOps')} />
        </SelectTrigger>
        <SelectContent>
          <SelectItem value="all">{t('home.allOps')}</SelectItem>
          <SelectItem value="venta">{t('home.opSale')}</SelectItem>
          <SelectItem value="arriendo">{t('home.opRent')}</SelectItem>
        </SelectContent>
      </Select>
    </div>

    <div>
      <Label>{t('country.label')}</Label>
      <Select value={filters.country} onValueChange={(value) => onFilterChange('country', value)}>
        <SelectTrigger className="mt-1 text-foreground">
          <SelectValue placeholder={t('country.all')} />
        </SelectTrigger>
        <SelectContent>
          <SelectItem value="all">{t('country.all')}</SelectItem>
          <SelectItem value="CO">{t('country.CO')}</SelectItem>
          <SelectItem value="US">{t('country.US')}</SelectItem>
        </SelectContent>
      </Select>
    </div>

    <div>
      <Label>{t('catalog.propertyType')}</Label>
      <Select value={filters.propertyType} onValueChange={(value) => onFilterChange('propertyType', value)}>
        <SelectTrigger className="mt-1 text-foreground">
          <SelectValue placeholder={t('catalog.all')} />
        </SelectTrigger>
        <SelectContent>
          <SelectItem value="all">{t('catalog.all')}</SelectItem>
          <SelectItem value="Casa">{t('type.Casa')}</SelectItem>
          <SelectItem value="Apartamento">{t('type.Apartamento')}</SelectItem>
          <SelectItem value="Lote">{t('type.Lote')}</SelectItem>
          <SelectItem value="Finca">{t('type.Finca')}</SelectItem>
        </SelectContent>
      </Select>
    </div>

    <div>
      <Label htmlFor={`${idPrefix}-city`}>{t('catalog.city')}</Label>
      <Input
        id={`${idPrefix}-city`}
        placeholder={t('catalog.cityPlaceholder')}
        value={filters.city}
        onChange={(e) => onFilterChange('city', e.target.value)}
        className="mt-1 text-foreground"
      />
    </div>

    <div>
      <Label htmlFor={`${idPrefix}-municipality`}>{t('catalog.municipality')}</Label>
      <Input
        id={`${idPrefix}-municipality`}
        placeholder={t('catalog.municipalityPlaceholder')}
        value={filters.municipality}
        onChange={(e) => onFilterChange('municipality', e.target.value)}
        className="mt-1 text-foreground"
      />
    </div>

    <div>
      <Label htmlFor={`${idPrefix}-neighborhood`}>{t('catalog.neighborhood')}</Label>
      <Input
        id={`${idPrefix}-neighborhood`}
        placeholder={t('catalog.neighborhoodPlaceholder')}
        value={filters.neighborhood}
        onChange={(e) => onFilterChange('neighborhood', e.target.value)}
        className="mt-1 text-foreground"
      />
    </div>

    {(filters.country === 'US' || filters.country === 'all' || !filters.country) && (
      <>
        <div>
          <Label htmlFor={`${idPrefix}-state`}>{t('catalog.state')}</Label>
          <Input
            id={`${idPrefix}-state`}
            placeholder={t('catalog.statePlaceholder')}
            value={filters.state}
            onChange={(e) => onFilterChange('state', e.target.value)}
            className="mt-1 text-foreground"
          />
        </div>
        <div>
          <Label htmlFor={`${idPrefix}-postalCode`}>{t('catalog.postalCode')}</Label>
          <Input
            id={`${idPrefix}-postalCode`}
            placeholder={t('catalog.postalCodePlaceholder')}
            value={filters.postalCode}
            onChange={(e) => onFilterChange('postalCode', e.target.value)}
            className="mt-1 text-foreground"
          />
        </div>
      </>
    )}

    <div>
      <Label>{t('catalog.priceRange')}</Label>
      <div className="grid grid-cols-2 gap-2 mt-1">
        <Input
          placeholder={t('catalog.min')}
          type="number"
          value={filters.minPrice}
          onChange={(e) => onFilterChange('minPrice', e.target.value)}
          className="text-foreground"
        />
        <Input
          placeholder={t('catalog.max')}
          type="number"
          value={filters.maxPrice}
          onChange={(e) => onFilterChange('maxPrice', e.target.value)}
          className="text-foreground"
        />
      </div>
    </div>

    <div>
      <Label>{t('catalog.minBedrooms')}</Label>
      <Select value={filters.bedrooms} onValueChange={(value) => onFilterChange('bedrooms', value)}>
        <SelectTrigger className="mt-1 text-foreground">
          <SelectValue placeholder={t('catalog.anyBedrooms')} />
        </SelectTrigger>
        <SelectContent>
          <SelectItem value="all">{t('catalog.anyBedrooms')}</SelectItem>
          <SelectItem value="1">1+</SelectItem>
          <SelectItem value="2">2+</SelectItem>
          <SelectItem value="3">3+</SelectItem>
          <SelectItem value="4">4+</SelectItem>
        </SelectContent>
      </Select>
    </div>

    <Button variant="outline" className="w-full rounded-full" onClick={onClearFilters}>
      {t('catalog.clearFilters')}
    </Button>
  </div>
);

const PropertyCatalogPage = () => {
  const { t } = useLanguage();
  const { isLight } = useTheme();
  const [searchParams, setSearchParams] = useSearchParams();
  const [allProperties, setAllProperties] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [page, setPage] = useState(1);
  const [filters, setFilters] = useState({
    search: searchParams.get('q') || '',
    listing: searchParams.get('listing') || '',
    country: searchParams.get('country') || '',
    propertyType: searchParams.get('type') || '',
    city: searchParams.get('city') || '',
    municipality: searchParams.get('municipality') || '',
    neighborhood: searchParams.get('neighborhood') || '',
    state: searchParams.get('state') || '',
    postalCode: searchParams.get('postalCode') || '',
    minPrice: searchParams.get('minPrice') || '',
    maxPrice: searchParams.get('maxPrice') || '',
    bedrooms: searchParams.get('bedrooms') || '',
  });

  // Sync listing param if navigated from Header Buy/Rent links
  useEffect(() => {
    const listingParam = searchParams.get('listing') || '';
    const typeParam = searchParams.get('type') || '';
    setFilters((prev) => {
      if (prev.listing === listingParam && prev.propertyType === typeParam) return prev;
      return { ...prev, listing: listingParam, propertyType: typeParam };
    });
  }, [searchParams]);

  const loadProperties = async () => {
    setLoading(true);
    setError(null);
    try {
      const { items } = await fetchPublishedProperties();
      setAllProperties(items);
    } catch (err) {
      console.error('Error fetching properties:', err);
      setError(err.message || t('catalog.errorGeneric'));
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadProperties();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const filteredProperties = useMemo(
    () => filterProperties(allProperties, filters),
    [allProperties, filters]
  );

  const totalPages = Math.max(1, Math.ceil(filteredProperties.length / PAGE_SIZE));
  const safePage = Math.min(page, totalPages);
  const properties = useMemo(
    () => filteredProperties.slice((safePage - 1) * PAGE_SIZE, safePage * PAGE_SIZE),
    [filteredProperties, safePage]
  );

  const handleFilterChange = (key, value) => {
    setFilters((prev) => ({ ...prev, [key]: value }));
    setPage(1);
  };

  const clearFilters = () => {
    setFilters({
      search: '',
      listing: '',
      country: '',
      propertyType: '',
      city: '',
      municipality: '',
      neighborhood: '',
      state: '',
      postalCode: '',
      minPrice: '',
      maxPrice: '',
      bedrooms: '',
    });
    setSearchParams({});
    setPage(1);
  };

  return (
    <>
      <Helmet>
        <title>{t('catalog.metaTitle')}</title>
        <meta name="description" content={t('catalog.metaDesc')} />
      </Helmet>

      <div className="min-h-screen bg-background dark:bg-transparent">
        <div
          className={`relative overflow-hidden border-b text-white py-14 ${
            isLight
              ? 'bg-[#073B70] border-[#073B70]'
              : 'bg-[#04070e]/50 backdrop-blur-sm border-white/10'
          }`}
        >
          <div
            className={`absolute inset-0 pointer-events-none ${
              isLight
                ? 'bg-[radial-gradient(60%_80%_at_50%_0%,rgba(8,120,206,0.28),transparent)]'
                : 'bg-[radial-gradient(60%_80%_at_50%_0%,rgba(34,211,238,0.16),transparent)]'
            }`}
            aria-hidden="true"
          />
          <Reveal className="relative max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 text-center">
            <h1 className="font-display text-4xl md:text-5xl font-extrabold mb-3 text-balance">
              {t('catalog.title')}
            </h1>
            <p className="text-lg text-white/80 max-w-2xl mx-auto">{t('catalog.subtitle')}</p>
          </Reveal>
        </div>

        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-12">
          <div className="flex flex-col lg:flex-row gap-8">
            <aside className="hidden lg:block w-80 flex-shrink-0">
              <Reveal
                className={`rounded-2xl border p-6 shadow-xl sticky top-24 ${
                  isLight ? 'bg-white border-slate-200' : 'bg-[#080c14]/78 backdrop-blur-md border-white/10'
                }`}
              >
                <div className="flex items-center gap-2 mb-6">
                  <SlidersHorizontal className={`w-5 h-5 ${isLight ? 'text-primary' : 'text-cyan-400'}`} />
                  <h2 className="font-display text-xl font-bold text-navy">{t('catalog.filters')}</h2>
                </div>
                <FilterSidebar
                  filters={filters}
                  onFilterChange={handleFilterChange}
                  onClearFilters={clearFilters}
                  t={t}
                  idPrefix="desktop"
                />
              </Reveal>
            </aside>

            <div className="flex-1">
              <div className="flex items-center justify-between mb-8">
                <p className="text-muted-foreground font-medium">
                  {loading
                    ? t('catalog.searching')
                    : error
                    ? t('catalog.searchError')
                    : t('catalog.results', { count: filteredProperties.length })}
                </p>

                <Sheet>
                  <SheetTrigger asChild>
                    <Button variant="outline" className="lg:hidden gap-2 rounded-full">
                      <SlidersHorizontal className="w-4 h-4" />
                      {t('catalog.filters')}
                    </Button>
                  </SheetTrigger>
                  <SheetContent side="left" className="w-[300px] sm:w-[400px] overflow-y-auto">
                    <SheetHeader>
                      <SheetTitle>{t('catalog.filtersTitle')}</SheetTitle>
                    </SheetHeader>
                    <div className="mt-6">
                      <FilterSidebar
                        filters={filters}
                        onFilterChange={handleFilterChange}
                        onClearFilters={clearFilters}
                        t={t}
                        idPrefix="mobile"
                      />
                    </div>
                  </SheetContent>
                </Sheet>
              </div>

              {error ? (
                <div className="text-center py-16 bg-destructive/10 rounded-2xl border border-destructive/20">
                  <AlertCircle className="w-16 h-16 text-destructive mx-auto mb-4" />
                  <h3 className="text-xl font-semibold text-destructive mb-2">{t('catalog.errorTitle')}</h3>
                  <p className="text-destructive/80 mb-6 max-w-md mx-auto">{error}</p>
                  <Button variant="outline" onClick={loadProperties}>
                    {t('catalog.retry')}
                  </Button>
                </div>
              ) : loading ? (
                <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-6">
                  {[1, 2, 3, 4, 5, 6].map((i) => (
                    <div key={i} className="bg-card rounded-2xl overflow-hidden shadow-sm border border-border">
                      <div className="h-56 bg-muted animate-pulse" />
                      <div className="p-5 space-y-4">
                        <div className="h-6 bg-muted rounded animate-pulse w-3/4" />
                        <div className="h-4 bg-muted rounded animate-pulse w-1/2" />
                        <div className="h-4 bg-muted rounded animate-pulse w-2/3" />
                      </div>
                    </div>
                  ))}
                </div>
              ) : properties.length > 0 ? (
                <>
                  <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-6">
                    {properties.map((property, index) => (
                      <RevealCard key={property.id} index={index} stagger={0.04} className="h-full">
                        <PropertyCard property={property} />
                      </RevealCard>
                    ))}
                  </div>

                  {totalPages > 1 && (
                    <div className="flex justify-center gap-2 mt-12">
                      <Button variant="outline" disabled={page === 1} onClick={() => setPage(page - 1)}>
                        {t('common.previous')}
                      </Button>
                      <div className="flex items-center gap-2 px-4">
                        <span className="text-sm text-muted-foreground font-medium">
                          {t('catalog.pageOf', { page, total: totalPages })}
                        </span>
                      </div>
                      <Button variant="outline" disabled={page === totalPages} onClick={() => setPage(page + 1)}>
                        {t('common.next')}
                      </Button>
                    </div>
                  )}
                </>
              ) : (
                <div className="text-center py-16 bg-card rounded-2xl border border-border shadow-sm">
                  <Home className="w-16 h-16 text-muted-foreground mx-auto mb-4 opacity-50" />
                  <h3 className="font-display text-xl font-bold text-navy mb-2">{t('catalog.emptyTitle')}</h3>
                  <p className="text-muted-foreground mb-6 max-w-md mx-auto">{t('catalog.emptyText')}</p>
                  <Button variant="outline" className="rounded-full" onClick={clearFilters}>
                    {t('catalog.clearFilters')}
                  </Button>
                </div>
              )}
            </div>
          </div>
        </div>
      </div>
    </>
  );
};

export default PropertyCatalogPage;
