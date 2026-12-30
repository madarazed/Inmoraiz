import React, { useState, useEffect, useRef, useCallback } from 'react';
import { useParams, Link } from 'react-router-dom';
import { Helmet } from 'react-helmet';
import { motion } from 'framer-motion';
import {
  Bed,
  Bath,
  Maximize,
  MapPin,
  ChevronLeft,
  ChevronRight,
  X,
  Car,
  MessageCircle,
  Check,
  Expand,
  Images,
} from 'lucide-react';
import pb, { getPbFileUrl } from '@/lib/pocketbaseClient.js';
import { fetchPropertyById, fetchPublishedProperties } from '@/lib/propertiesRepository.js';
import { normText } from '@/lib/geoUtils.js';
import { buildWhatsAppLink } from '@/lib/paymentsConfig.js';
import PropertyCard from '@/components/PropertyCard.jsx';
import { useLanguage } from '@/contexts/LanguageContext.jsx';
import { useTheme } from '@/contexts/ThemeContext.jsx';
import { getUSStateName } from '@/lib/locations.js';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { toast } from 'sonner';

const PropertyDetailPage = () => {
  const { id } = useParams();
  const { t } = useLanguage();
  const { isLight } = useTheme();
  const [property, setProperty] = useState(null);
  const [relatedProperties, setRelatedProperties] = useState([]);
  const [loading, setLoading] = useState(true);
  const [currentImageIndex, setCurrentImageIndex] = useState(0);
  const [showGallery, setShowGallery] = useState(false);
  const thumbRefs = useRef([]);
  const [reservationForm, setReservationForm] = useState({
    visitor_name: '',
    visitor_email: '',
    visitor_phone: '',
    preferred_date: '',
    preferred_time: '',
    reservation_type: 'property_visit',
    notes: '',
  });
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    setLoading(true);
    setCurrentImageIndex(0);
    const fetchProperty = async () => {
      try {
        const record = await fetchPropertyById(id);
        setProperty(record);

        const { items } = await fetchPublishedProperties();
        const related = items
          .filter(
            (p) =>
              String(p.id) !== String(record.id) &&
              normText(p.location_city) === normText(record.location_city)
          )
          .slice(0, 4);
        setRelatedProperties(related);
      } catch (error) {
        console.error('Error fetching property:', error);
        setProperty(null);
      } finally {
        setLoading(false);
      }
    };

    fetchProperty();
  }, [id]);

  const handleReservationSubmit = async (e) => {
    e.preventDefault();
    setSubmitting(true);

    try {
      await pb.collection('reservations').create(
        {
          propertyId: property.id,
          userId: pb.authStore.model?.id || '',
          ...reservationForm,
          status: 'pending',
        },
        { $autoCancel: false }
      );

      toast.success(t('detail.success'));
      setReservationForm({
        visitor_name: '',
        visitor_email: '',
        visitor_phone: '',
        preferred_date: '',
        preferred_time: '',
        reservation_type: 'property_visit',
        notes: '',
      });
    } catch (error) {
      toast.error(t('detail.error'));
      console.error('Error:', error);
    } finally {
      setSubmitting(false);
    }
  };

  const formatPrice = (price, country) => {
    const isUS = country === 'US';
    return new Intl.NumberFormat(isUS ? 'en-US' : 'es-CO', {
      style: 'currency',
      currency: isUS ? 'USD' : 'COP',
      minimumFractionDigits: 0,
    }).format(price);
  };

  const imageTotal = property?.images?.length || 0;

  const nextImage = useCallback(() => {
    if (imageTotal > 1) {
      setCurrentImageIndex((prev) => (prev + 1) % imageTotal);
    }
  }, [imageTotal]);

  const prevImage = useCallback(() => {
    if (imageTotal > 1) {
      setCurrentImageIndex((prev) => (prev - 1 + imageTotal) % imageTotal);
    }
  }, [imageTotal]);

  useEffect(() => {
    const activeThumb = thumbRefs.current[currentImageIndex];
    if (activeThumb) {
      activeThumb.scrollIntoView({ behavior: 'smooth', inline: 'center', block: 'nearest' });
    }
  }, [currentImageIndex]);

  useEffect(() => {
    const onKeyDown = (e) => {
      if (e.target instanceof HTMLInputElement || e.target instanceof HTMLTextAreaElement) return;
      if (e.key === 'ArrowLeft') prevImage();
      else if (e.key === 'ArrowRight') nextImage();
      else if (e.key === 'Escape' && showGallery) setShowGallery(false);
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [prevImage, nextImage, showGallery]);

  if (loading) {
    return (
      <div className="min-h-screen flex items-center justify-center">
        <div className="text-center">
          <div className="w-16 h-16 border-4 border-primary border-t-transparent rounded-full animate-spin mx-auto mb-4" />
          <p className="text-muted-foreground">{t('detail.loading')}</p>
        </div>
      </div>
    );
  }

  if (!property) {
    return (
      <div className="min-h-screen flex items-center justify-center">
        <div className="text-center">
          <h2 className="font-display text-2xl font-bold text-navy mb-3">{t('detail.notFound')}</h2>
          <Link to="/catalog">
            <Button className="rounded-full">{t('detail.backToCatalog')}</Button>
          </Link>
        </div>
      </div>
    );
  }

  const images =
    property.images && property.images.length > 0
      ? property.images.map((img) => getPbFileUrl(property, img))
      : ['https://images.unsplash.com/photo-1560518883-ce09059eeffa?w=1200&h=800&fit=crop'];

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
          property.location_address,
          property.location_neighborhood,
          property.location_municipality,
          property.location_city,
          property.location_country ? t(`country.${property.location_country}`) : null,
        ]
          .filter(Boolean)
          .join(', ');

  const amenitiesList = Array.isArray(property.amenities)
    ? property.amenities
    : typeof property.amenities === 'string' && property.amenities.trim()
    ? property.amenities.split(',').map((s) => s.trim()).filter(Boolean)
    : [];

  return (
    <>
      <Helmet>
        <title>{`${property.title} - Inmoraiz`}</title>
        <meta name="description" content={property.description} />
      </Helmet>

      <div className="min-h-screen bg-background">
        {/* Ambient Glass Frame Gallery: full uncropped photos + thumbnail strip */}
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 pt-6">
          <div
            className={`relative overflow-hidden rounded-3xl border shadow-xl h-[360px] sm:h-[480px] lg:h-[580px] ${
              isLight ? 'bg-slate-100 border-slate-200' : 'bg-[#060911] border-white/10'
            }`}
          >
            {/* Blurred ambient backdrop matching active photo colors */}
            <img
              src={images[currentImageIndex]}
              alt=""
              aria-hidden="true"
              className={`absolute inset-0 w-full h-full object-cover blur-2xl scale-110 pointer-events-none select-none transition-opacity duration-500 ${
                isLight ? 'opacity-35' : 'opacity-45'
              }`}
            />
            <div
              className={`absolute inset-0 pointer-events-none ${
                isLight
                  ? 'bg-gradient-to-b from-white/25 via-transparent to-black/15'
                  : 'bg-gradient-to-b from-black/35 via-transparent to-black/55'
              }`}
              aria-hidden="true"
            />

            {/* Full uncropped photo */}
            <img
              src={images[currentImageIndex]}
              alt={property.title}
              onClick={() => setShowGallery(true)}
              className="relative z-10 w-full h-full object-contain p-2 sm:p-5 cursor-zoom-in transition-all duration-300"
            />

            {images.length > 1 && (
              <>
                <button
                  type="button"
                  onClick={prevImage}
                  aria-label={t('common.previous')}
                  className="z-20 absolute left-3 sm:left-4 top-1/2 -translate-y-1/2 w-11 h-11 bg-black/75 border border-white/15 text-white backdrop-blur-md rounded-full flex items-center justify-center hover:bg-black hover:border-cyan-400/50 hover:scale-105 transition-all shadow-lg"
                >
                  <ChevronLeft className="w-6 h-6" />
                </button>
                <button
                  type="button"
                  onClick={nextImage}
                  aria-label={t('common.next')}
                  className="z-20 absolute right-3 sm:right-4 top-1/2 -translate-y-1/2 w-11 h-11 bg-black/75 border border-white/15 text-white backdrop-blur-md rounded-full flex items-center justify-center hover:bg-black hover:border-cyan-400/50 hover:scale-105 transition-all shadow-lg"
                >
                  <ChevronRight className="w-6 h-6" />
                </button>
              </>
            )}

            {/* Counter & Fullscreen Zoom Trigger */}
            <div className="z-20 absolute bottom-4 right-4 flex items-center gap-2">
              {images.length > 1 && (
                <span className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-black/75 border border-white/15 backdrop-blur-md text-white text-xs font-bold shadow">
                  <Images className="w-3.5 h-3.5 text-cyan-300" />
                  {currentImageIndex + 1} / {images.length}
                </span>
              )}
              <button
                type="button"
                onClick={() => setShowGallery(true)}
                aria-label="Fullscreen"
                className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-full bg-black/75 border border-white/15 backdrop-blur-md text-white hover:bg-black hover:border-cyan-400/50 text-xs font-bold shadow transition-all"
              >
                <Expand className="w-3.5 h-3.5 text-cyan-300" />
                <span className="hidden sm:inline">Zoom</span>
              </button>
            </div>
          </div>

          {/* Scrollable Thumbnail Strip */}
          {images.length > 1 && (
            <div className="mt-3 flex items-center gap-2.5 overflow-x-auto pb-1.5 scrollbar-none">
              {images.map((imgSrc, index) => {
                const active = index === currentImageIndex;
                return (
                  <button
                    key={imgSrc + index}
                    ref={(el) => {
                      thumbRefs.current[index] = el;
                    }}
                    type="button"
                    onClick={() => setCurrentImageIndex(index)}
                    aria-label={`Image ${index + 1}`}
                    className={`relative shrink-0 w-20 h-16 sm:w-24 sm:h-[68px] rounded-xl overflow-hidden border transition-all ${
                      active
                        ? isLight
                          ? 'ring-2 ring-[#0878CE] border-[#0878CE] opacity-100 scale-[1.02]'
                          : 'ring-2 ring-cyan-400 border-cyan-400 opacity-100 scale-[1.02]'
                        : isLight
                        ? 'border-slate-200 opacity-65 hover:opacity-100'
                        : 'border-white/10 opacity-60 hover:opacity-100'
                    }`}
                  >
                    <img
                      src={imgSrc}
                      alt=""
                      loading="lazy"
                      className="w-full h-full object-cover"
                    />
                  </button>
                );
              })}
            </div>
          )}
        </div>

        {showGallery && (
          <div className="fixed inset-0 bg-black/95 backdrop-blur-md z-50 flex flex-col justify-between p-4 sm:p-6">
            <div className="flex items-center justify-between gap-4 text-white">
              <div className="min-w-0">
                <p className="font-display font-bold truncate text-sm sm:text-base">{property.title}</p>
                <p className="text-xs text-white/65">
                  {currentImageIndex + 1} / {images.length}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setShowGallery(false)}
                aria-label="Cerrar galería"
                className="w-11 h-11 bg-white/10 border border-white/15 rounded-full flex items-center justify-center hover:bg-white/20 transition-all shrink-0"
              >
                <X className="w-5 h-5 text-white" />
              </button>
            </div>

            <div className="relative flex-1 flex items-center justify-center min-h-0 my-3">
              <img
                src={images[currentImageIndex]}
                alt={property.title}
                className="max-w-full max-h-[74vh] object-contain rounded-xl shadow-2xl"
              />
              {images.length > 1 && (
                <>
                  <button
                    type="button"
                    onClick={prevImage}
                    aria-label={t('common.previous')}
                    className="absolute left-2 sm:left-4 top-1/2 -translate-y-1/2 w-12 h-12 bg-black/75 border border-white/15 rounded-full flex items-center justify-center hover:bg-black hover:border-cyan-400/50 transition-all"
                  >
                    <ChevronLeft className="w-6 h-6 text-white" />
                  </button>
                  <button
                    type="button"
                    onClick={nextImage}
                    aria-label={t('common.next')}
                    className="absolute right-2 sm:right-4 top-1/2 -translate-y-1/2 w-12 h-12 bg-black/75 border border-white/15 rounded-full flex items-center justify-center hover:bg-black hover:border-cyan-400/50 transition-all"
                  >
                    <ChevronRight className="w-6 h-6 text-white" />
                  </button>
                </>
              )}
            </div>

            {images.length > 1 && (
              <div className="flex items-center justify-start sm:justify-center gap-2 overflow-x-auto pb-1 scrollbar-none">
                {images.map((imgSrc, index) => (
                  <button
                    key={`lb-${index}`}
                    type="button"
                    onClick={() => setCurrentImageIndex(index)}
                    className={`shrink-0 w-16 h-12 rounded-lg overflow-hidden border transition-all ${
                      index === currentImageIndex
                        ? 'ring-2 ring-cyan-400 border-cyan-400 opacity-100'
                        : 'border-white/15 opacity-55 hover:opacity-100'
                    }`}
                  >
                    <img src={imgSrc} alt="" className="w-full h-full object-cover" />
                  </button>
                ))}
              </div>
            )}
          </div>
        )}

        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-12">
          <div className="grid grid-cols-1 lg:grid-cols-3 gap-12">
            <div className="lg:col-span-2">
              <motion.div initial={{ opacity: 0, y: 16 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.4 }}>
                <div className="flex flex-wrap items-center gap-2.5 mb-4">
                  <span
                    className={`px-3 py-1 rounded-full text-xs font-bold ${
                      isLight
                        ? 'bg-[#073B70] text-white'
                        : 'bg-white/10 border border-white/15 text-white'
                    }`}
                  >
                    {t(`type.${property.property_type}`)}
                  </span>
                  {property.listing_type && (
                    <span
                      className={`px-3 py-1 rounded-full text-xs font-bold ${
                        isLight
                          ? property.listing_type === 'arriendo'
                            ? 'bg-brand-blue text-white'
                            : 'bg-primary text-white'
                          : property.listing_type === 'arriendo'
                          ? 'bg-amber-400 text-black'
                          : 'bg-cyan-400 text-black'
                      }`}
                    >
                      {property.listing_type === 'venta' ? t('detail.sale') : t('detail.rent')}
                    </span>
                  )}
                  {property.featured && (
                    <span className="bg-amber-400 text-black px-3 py-1 rounded-full text-xs font-bold">
                      {t('common.featured')}
                    </span>
                  )}
                </div>

                <h1 className="font-display text-3xl md:text-5xl font-extrabold text-navy mb-3 text-balance">
                  {property.title}
                </h1>

                <div className="flex items-center gap-2 text-muted-foreground mb-5">
                  <MapPin className="w-5 h-5 text-primary shrink-0" />
                  <span className="text-lg">{locationText}</span>
                </div>

                <div className="font-display text-3xl md:text-4xl font-extrabold text-primary mb-8">
                  {formatPrice(property.price, property.location_country)}
                  {property.listing_type === 'arriendo' && (
                    <span className="text-base font-semibold text-muted-foreground ml-1.5">
                      {t('common.perMonth')}
                    </span>
                  )}
                </div>

                <div className="grid grid-cols-2 sm:grid-cols-4 gap-4 mb-8 p-5 bg-card border border-border rounded-2xl">
                  <div className="text-center">
                    <Bed className="w-7 h-7 text-brand-blue mx-auto mb-1.5" />
                    <div className="text-xl font-bold text-navy">{property.bedrooms || 0}</div>
                    <div className="text-xs text-muted-foreground">{t('detail.fBedrooms')}</div>
                  </div>
                  <div className="text-center">
                    <Bath className="w-7 h-7 text-brand-blue mx-auto mb-1.5" />
                    <div className="text-xl font-bold text-navy">{property.bathrooms || 0}</div>
                    <div className="text-xs text-muted-foreground">{t('detail.fBathrooms')}</div>
                  </div>
                  <div className="text-center">
                    <Maximize className="w-7 h-7 text-brand-blue mx-auto mb-1.5" />
                    <div className="text-xl font-bold text-navy">{property.area || 0}</div>
                    <div className="text-xs text-muted-foreground">m²</div>
                  </div>
                  <div className="text-center">
                    <Car className="w-7 h-7 text-brand-blue mx-auto mb-1.5" />
                    <div className="text-xl font-bold text-navy">{property.parking || 0}</div>
                    <div className="text-xs text-muted-foreground">{t('detail.parking')}</div>
                  </div>
                </div>

                <div className="mb-8">
                  <h2 className="font-display text-2xl font-bold text-navy mb-3">{t('detail.description')}</h2>
                  <p className="text-muted-foreground leading-relaxed whitespace-pre-line">
                    {property.description}
                  </p>
                </div>

                {amenitiesList.length > 0 && (
                  <div className="mb-8">
                    <h2 className="font-display text-2xl font-bold text-navy mb-3">{t('detail.amenities')}</h2>
                    <div className="flex flex-wrap gap-2.5">
                      {amenitiesList.map((item) => (
                        <span
                          key={item}
                          className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-full bg-accent text-navy text-sm font-semibold"
                        >
                          <Check className="w-4 h-4 text-primary" />
                          {item}
                        </span>
                      ))}
                    </div>
                  </div>
                )}

                <div className="mb-8">
                  <h2 className="font-display text-2xl font-bold text-navy mb-4">{t('detail.features')}</h2>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    {[
                      { label: t('detail.fType'), value: t(`type.${property.property_type}`) },
                      { label: t('detail.fBedrooms'), value: property.bedrooms || 0 },
                      { label: t('detail.fBathrooms'), value: property.bathrooms || 0 },
                      { label: t('detail.fArea'), value: `${property.area || 0} m²` },
                      { label: t('detail.fCity'), value: property.location_city },
                      ...(property.location_country === 'US'
                        ? [
                            {
                              label: t('detail.fState'),
                              value: property.location_state ? getUSStateName(property.location_state) : '—',
                            },
                            { label: t('detail.fPostalCode'), value: property.location_postal_code || '—' },
                          ]
                        : [{ label: t('detail.fMunicipality'), value: property.location_municipality || '—' }]),
                      {
                        label: t('detail.fCountry'),
                        value: property.location_country ? t(`country.${property.location_country}`) : '—',
                      },
                      {
                        label: t('detail.fListingType'),
                        value: property.listing_type
                          ? property.listing_type === 'venta'
                            ? t('detail.sale')
                            : t('detail.rent')
                          : '—',
                      },
                    ].map((item) => (
                      <div key={item.label} className="flex justify-between p-4 bg-card border border-border rounded-xl">
                        <span className="text-muted-foreground text-sm">{item.label}</span>
                        <span className="font-semibold text-navy text-sm">{item.value}</span>
                      </div>
                    ))}
                  </div>
                </div>
              </motion.div>
            </div>

            <div className="lg:col-span-1">
              <motion.div
                initial={{ opacity: 0, y: 16 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ duration: 0.4, delay: 0.15 }}
                className="bg-card rounded-2xl border border-border p-6 shadow-lg sticky top-24 space-y-5"
              >
                <a
                  href={buildWhatsAppLink(
                    t('detail.waMessage', {
                      title: property.title,
                      location: locationText,
                    }),
                    property.contact_whatsapp
                  )}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="block"
                >
                  <Button className="w-full rounded-full bg-[#25D366] hover:bg-[#1fb858] text-white font-bold gap-2 h-11">
                    <MessageCircle className="w-5 h-5" />
                    {t('detail.whatsappBtn')}
                  </Button>
                </a>

                <div className="border-t border-border pt-5">
                  <h3 className="font-display text-xl font-bold text-navy mb-4">{t('detail.visitTitle')}</h3>

                  <form onSubmit={handleReservationSubmit} className="space-y-4">
                    <div>
                      <Label htmlFor="visitor_name">{t('detail.name')}</Label>
                      <Input
                        id="visitor_name"
                        required
                        value={reservationForm.visitor_name}
                        onChange={(e) => setReservationForm({ ...reservationForm, visitor_name: e.target.value })}
                        className="mt-1 text-foreground"
                        placeholder={t('detail.namePlaceholder')}
                      />
                    </div>

                    <div>
                      <Label htmlFor="visitor_email">{t('detail.email')}</Label>
                      <Input
                        id="visitor_email"
                        type="email"
                        required
                        value={reservationForm.visitor_email}
                        onChange={(e) => setReservationForm({ ...reservationForm, visitor_email: e.target.value })}
                        className="mt-1 text-foreground"
                        placeholder={t('detail.emailPlaceholder')}
                      />
                    </div>

                    <div>
                      <Label htmlFor="visitor_phone">{t('detail.phone')}</Label>
                      <Input
                        id="visitor_phone"
                        type="tel"
                        required
                        value={reservationForm.visitor_phone}
                        onChange={(e) => setReservationForm({ ...reservationForm, visitor_phone: e.target.value })}
                        className="mt-1 text-foreground"
                        placeholder={t('detail.phonePlaceholder')}
                      />
                    </div>

                    <div className="grid grid-cols-2 gap-3">
                      <div>
                        <Label htmlFor="preferred_date">{t('detail.date')}</Label>
                        <Input
                          id="preferred_date"
                          type="date"
                          required
                          value={reservationForm.preferred_date}
                          onChange={(e) => setReservationForm({ ...reservationForm, preferred_date: e.target.value })}
                          className="mt-1 text-foreground"
                        />
                      </div>

                      <div>
                        <Label htmlFor="preferred_time">{t('detail.time')}</Label>
                        <Input
                          id="preferred_time"
                          type="time"
                          required
                          value={reservationForm.preferred_time}
                          onChange={(e) => setReservationForm({ ...reservationForm, preferred_time: e.target.value })}
                          className="mt-1 text-foreground"
                        />
                      </div>
                    </div>

                    <div>
                      <Label>{t('detail.reservationType')}</Label>
                      <Select
                        value={reservationForm.reservation_type}
                        onValueChange={(value) => setReservationForm({ ...reservationForm, reservation_type: value })}
                      >
                        <SelectTrigger className="mt-1 text-foreground">
                          <SelectValue />
                        </SelectTrigger>
                        <SelectContent>
                          <SelectItem value="property_visit">{t('detail.typeVisit')}</SelectItem>
                          <SelectItem value="weekend_rental">{t('detail.typeWeekend')}</SelectItem>
                        </SelectContent>
                      </Select>
                    </div>

                    <div>
                      <Label htmlFor="notes">{t('detail.notes')}</Label>
                      <Textarea
                        id="notes"
                        value={reservationForm.notes}
                        onChange={(e) => setReservationForm({ ...reservationForm, notes: e.target.value })}
                        className="mt-1 text-foreground"
                        placeholder={t('detail.notesPlaceholder')}
                        rows={3}
                      />
                    </div>

                    <Button
                      type="submit"
                      disabled={submitting}
                      className="w-full rounded-full bg-primary text-primary-foreground hover:bg-primary/90"
                    >
                      {submitting ? t('detail.submitting') : t('detail.submit')}
                    </Button>
                  </form>
                </div>
              </motion.div>
            </div>
          </div>

          {relatedProperties.length > 0 && (
            <div className="mt-20">
              <h2 className="font-display text-3xl font-extrabold text-navy mb-8">{t('detail.related')}</h2>
              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6">
                {relatedProperties.map((prop) => (
                  <PropertyCard key={prop.id} property={prop} />
                ))}
              </div>
            </div>
          )}
        </div>
      </div>
    </>
  );
};

export default PropertyDetailPage;
