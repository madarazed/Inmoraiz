import React, { useEffect, useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { Helmet } from 'react-helmet';
import { motion } from 'framer-motion';
import { Upload, Home, CreditCard, CheckCircle2, MapPin, X, Clock } from 'lucide-react';
import pb, { getPbFileUrl } from '@/lib/pocketbaseClient.js';
import apiServerClient from '@/lib/apiServerClient.js';
import { useAuth } from '@/contexts/AuthContext.jsx';
import { useLanguage } from '@/contexts/LanguageContext.jsx';
import { PAYMENTS_ENABLED, PUBLICATION_PRICE_USD } from '@/lib/paymentsConfig.js';
import {
  COLOMBIA_CITY_LIST,
  getColombiaMunicipalities,
  US_STATE_LIST,
  getUSCities,
} from '@/lib/locations.js';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { toast } from 'sonner';

const PublishPropertyPage = () => {
  const { id: editId } = useParams();
  const isEditing = Boolean(editId);
  const navigate = useNavigate();
  const { currentUser, isAdmin, isSeller, isStaff } = useAuth();
  const { t } = useLanguage();

  const [step, setStep] = useState(1);
  const [loading, setLoading] = useState(false);
  const [loadingRecord, setLoadingRecord] = useState(isEditing);
  const [existingImages, setExistingImages] = useState([]);
  const [removedImages, setRemovedImages] = useState([]);
  const [existingExternalImages, setExistingExternalImages] = useState([]);
  const [editingRecord, setEditingRecord] = useState(null);

  const [formData, setFormData] = useState({
    title: '',
    description: '',
    price: '',
    location_country: '',
    neighborhood: '',
    municipality: '',
    location_address: '',
    city: '',
    state: '',
    postal_code: '',
    latitude: '',
    longitude: '',
    bedrooms: '',
    bathrooms: '',
    area: '',
    parking: '',
    amenities: '',
    property_type: '',
    listing_type: 'venta',
    images: [],
  });

  useEffect(() => {
    if (!isEditing) return;
    let active = true;
    const load = async () => {
      try {
        const record = await pb.collection('properties').getOne(editId, { $autoCancel: false });
        if (!active) return;
        const canEdit =
          record.userId === currentUser?.id ||
          record.assigned_seller === currentUser?.id ||
          isAdmin;
        if (!canEdit) {
          toast.error(t('publish.error'));
          navigate('/dashboard');
          return;
        }
        setEditingRecord(record);
        setExistingImages(Array.isArray(record.images) ? record.images : []);
        setExistingExternalImages(Array.isArray(record.external_images) ? record.external_images : []);
        const amenitiesText = Array.isArray(record.amenities)
          ? record.amenities.join(', ')
          : typeof record.amenities === 'string'
          ? record.amenities
          : '';
        setFormData({
          title: record.title || '',
          description: record.description || '',
          price: record.price ?? '',
          location_country: record.location_country || 'CO',
          neighborhood: record.location_neighborhood || '',
          municipality: record.location_municipality || '',
          location_address: record.location_address || '',
          city: record.location_city || '',
          state: record.location_state || '',
          postal_code: record.location_postal_code || '',
          latitude: record.latitude ?? '',
          longitude: record.longitude ?? '',
          bedrooms: record.bedrooms ?? '',
          bathrooms: record.bathrooms ?? '',
          area: record.area ?? '',
          parking: record.parking ?? '',
          amenities: amenitiesText,
          property_type: record.property_type || 'Casa',
          listing_type: record.listing_type || 'venta',
          images: [],
        });
      } catch (err) {
        console.error('Error loading property for edit:', err);
        toast.error(t('detail.notFound'));
        navigate('/dashboard');
      } finally {
        if (active) setLoadingRecord(false);
      }
    };
    load();
    return () => {
      active = false;
    };
  }, [editId, isEditing, currentUser?.id, isAdmin, navigate, t]);

  const colombiaMunicipalities = getColombiaMunicipalities(formData.city);
  const usCities = getUSCities(formData.state);

  const handleChange = (e) => {
    setFormData((prev) => ({ ...prev, [e.target.name]: e.target.value }));
  };

  const handleCountryChange = (value) => {
    setFormData((prev) => ({
      ...prev,
      location_country: value,
      city: '',
      municipality: '',
      neighborhood: '',
      state: '',
      postal_code: '',
    }));
  };

  const handleColombiaCityChange = (value) => {
    setFormData((prev) => ({ ...prev, city: value, municipality: '' }));
  };

  const handleUSStateChange = (value) => {
    setFormData((prev) => ({ ...prev, state: value, city: '' }));
  };

  const handleImageUpload = (e) => {
    const files = Array.from(e.target.files || []);
    setFormData((prev) => ({ ...prev, images: files }));
  };

  const handleRemoveExistingImage = (filename) => {
    setExistingImages((prev) => prev.filter((img) => img !== filename));
    setRemovedImages((prev) => [...prev, filename]);
  };

  const handleRemoveExistingExternalImage = (url) => {
    setExistingExternalImages((prev) => prev.filter((img) => img !== url));
  };

  const handleSubmit = async (e) => {
    e.preventDefault();

    if (!currentUser) {
      toast.error(t('publish.loginRequired'));
      navigate('/login');
      return;
    }

    setLoading(true);
    try {
      const propertyData = new FormData();
      propertyData.append('title', formData.title);
      propertyData.append('description', formData.description);
      propertyData.append('price', formData.price);
      propertyData.append('location_country', formData.location_country);
      propertyData.append('location_neighborhood', formData.neighborhood || '');
      propertyData.append('location_municipality', formData.municipality || '');
      propertyData.append('location_address', formData.location_address || '');
      propertyData.append('location_city', formData.city);
      if (formData.location_country === 'US') {
        propertyData.append('location_state', formData.state);
        propertyData.append('location_postal_code', formData.postal_code);
      } else {
        propertyData.append('location_state', '');
        propertyData.append('location_postal_code', '');
      }
      if (formData.latitude !== '' && formData.latitude != null) {
        propertyData.append('latitude', formData.latitude);
      }
      if (formData.longitude !== '' && formData.longitude != null) {
        propertyData.append('longitude', formData.longitude);
      }
      propertyData.append('bedrooms', formData.bedrooms || '0');
      propertyData.append('bathrooms', formData.bathrooms || '0');
      propertyData.append('area', formData.area || '0');
      propertyData.append('parking', formData.parking || '0');
      const amenitiesArray = String(formData.amenities || '')
        .split(',')
        .map((s) => s.trim())
        .filter(Boolean);
      propertyData.append('amenities', JSON.stringify(amenitiesArray));
      propertyData.append('property_type', formData.property_type);
      propertyData.append('listing_type', formData.listing_type);

      if (isEditing) {
        removedImages.forEach((filename) => {
          propertyData.append('images-', filename);
        });
        formData.images.forEach((image) => {
          propertyData.append('images+', image);
        });
        propertyData.append('external_images', JSON.stringify(existingExternalImages));
        await pb.collection('properties').update(editId, propertyData, { $autoCancel: false });
        toast.success(t('publish.editSuccess'));
        navigate(isAdmin ? '/admin' : isSeller ? '/seller' : `/property/${editId}`);
        return;
      }

      propertyData.append('userId', currentUser.id);
      propertyData.append('published', isStaff ? (PAYMENTS_ENABLED ? 'false' : 'true') : 'false');
      propertyData.append('approval_status', isStaff ? 'approved' : 'pending_review');
      propertyData.append('featured', 'false');

      formData.images.forEach((image) => {
        propertyData.append('images', image);
      });

      const property = await pb.collection('properties').create(propertyData, { $autoCancel: false });

      if (!isStaff) {
        toast.success(t('publish.successReview'));
        navigate('/dashboard');
        return;
      }

      if (!PAYMENTS_ENABLED) {
        toast.success(t('publish.successFree'));
        navigate(isAdmin ? '/admin' : '/seller');
        return;
      }

      // Active only when PAYMENTS_ENABLED=true (server enforces pricing & auth)
      const response = await apiServerClient.fetch('/stripe/create-checkout', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ propertyId: property.id }),
      });

      if (!response.ok) {
        const errBody = await response.json().catch(() => ({}));
        throw new Error(errBody.message || t('publish.paymentError'));
      }

      const data = await response.json();
      if (!data?.url) {
        throw new Error(t('publish.paymentError'));
      }

      toast.success(t('publish.redirecting'));
      window.location.assign(data.url);
    } catch (error) {
      console.error('Error:', error);
      toast.error(error?.message || t('publish.error'));
    } finally {
      setLoading(false);
    }
  };

  if (loadingRecord) {
    return (
      <div className="min-h-screen flex items-center justify-center">
        <div className="text-center">
          <div className="w-12 h-12 border-4 border-primary border-t-transparent rounded-full animate-spin mx-auto mb-3" />
          <p className="text-muted-foreground">{t('common.loading')}</p>
        </div>
      </div>
    );
  }

  const priceCurrency = formData.location_country === 'US' ? 'USD' : 'COP';

  const canGoStep3 = () => {
    if (!formData.location_country) return false;
    if (formData.location_country === 'CO') {
      return Boolean(formData.city && formData.municipality);
    }
    if (formData.location_country === 'US') {
      return Boolean(formData.state && formData.city && formData.postal_code?.trim());
    }
    return false;
  };

  const renderStep1 = () => (
    <div className="space-y-6">
      <div>
        <Label htmlFor="title">{t('publish.propertyTitle')}</Label>
        <Input
          id="title"
          name="title"
          required
          value={formData.title}
          onChange={handleChange}
          className="mt-1 text-foreground"
          placeholder={t('publish.titlePlaceholder')}
        />
      </div>

      <div>
        <Label htmlFor="description">{t('publish.descriptionLabel')}</Label>
        <Textarea
          id="description"
          name="description"
          required
          value={formData.description}
          onChange={handleChange}
          className="mt-1 text-foreground"
          placeholder={t('publish.descriptionPlaceholder')}
          rows={5}
        />
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
        <div>
          <Label htmlFor="property_type">{t('publish.propertyType')}</Label>
          <Select
            value={formData.property_type}
            onValueChange={(value) => setFormData((prev) => ({ ...prev, property_type: value }))}
          >
            <SelectTrigger className="mt-1 text-foreground">
              <SelectValue placeholder={t('publish.selectType')} />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="Casa">{t('type.Casa')}</SelectItem>
              <SelectItem value="Apartamento">{t('type.Apartamento')}</SelectItem>
              <SelectItem value="Lote">{t('type.Lote')}</SelectItem>
              <SelectItem value="Finca">{t('type.Finca')}</SelectItem>
            </SelectContent>
          </Select>
        </div>

        <div>
          <Label htmlFor="listing_type">{t('publish.listingType')}</Label>
          <Select
            value={formData.listing_type}
            onValueChange={(value) => setFormData((prev) => ({ ...prev, listing_type: value }))}
          >
            <SelectTrigger className="mt-1 text-foreground">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="venta">{t('publish.sale')}</SelectItem>
              <SelectItem value="arriendo">{t('publish.rent')}</SelectItem>
            </SelectContent>
          </Select>
        </div>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
        <div>
          <Label htmlFor="location_country">{t('publish.country')}</Label>
          <Select value={formData.location_country} onValueChange={handleCountryChange}>
            <SelectTrigger className="mt-1 text-foreground">
              <SelectValue placeholder={t('publish.selectCountry')} />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="CO">{t('country.CO')}</SelectItem>
              <SelectItem value="US">{t('country.US')}</SelectItem>
            </SelectContent>
          </Select>
        </div>

        <div>
          <Label htmlFor="price">{t('publish.price', { currency: priceCurrency })}</Label>
          <Input
            id="price"
            name="price"
            type="number"
            required
            value={formData.price}
            onChange={handleChange}
            className="mt-1 text-foreground"
            placeholder={formData.location_country === 'US' ? '250000' : '250000000'}
          />
        </div>
      </div>

      <Button
        type="button"
        onClick={() => {
          if (!formData.location_country) {
            toast.error(t('publish.selectCountry'));
            return;
          }
          if (!formData.property_type) {
            toast.error(t('publish.selectType'));
            return;
          }
          setStep(2);
        }}
        className="w-full rounded-full bg-primary text-primary-foreground"
      >
        {t('publish.next')}
      </Button>
    </div>
  );

  const renderStep2 = () => (
    <div className="space-y-6">
      {formData.location_country === 'CO' && (
        <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
          <div>
            <Label>{t('publish.city')}</Label>
            <Select value={formData.city || undefined} onValueChange={handleColombiaCityChange}>
              <SelectTrigger className="mt-1 text-foreground">
                <SelectValue placeholder={t('publish.selectCity')} />
              </SelectTrigger>
              <SelectContent className="max-h-72">
                {COLOMBIA_CITY_LIST.map((city) => (
                  <SelectItem key={city} value={city}>{city}</SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
          <div>
            <Label>{t('publish.municipality')}</Label>
            <Select
              value={formData.municipality || undefined}
              onValueChange={(value) => setFormData((prev) => ({ ...prev, municipality: value }))}
              disabled={!formData.city}
            >
              <SelectTrigger className="mt-1 text-foreground">
                <SelectValue placeholder={formData.city ? t('publish.selectMunicipality') : t('publish.selectCityFirst')} />
              </SelectTrigger>
              <SelectContent className="max-h-72">
                {colombiaMunicipalities.map((m) => (
                  <SelectItem key={m} value={m}>{m}</SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
          <div>
            <Label htmlFor="neighborhood">{t('publish.neighborhood')}</Label>
            <Input
              id="neighborhood"
              name="neighborhood"
              value={formData.neighborhood}
              onChange={handleChange}
              className="mt-1 text-foreground"
              placeholder={t('publish.neighborhoodPlaceholder')}
            />
          </div>
        </div>
      )}

      {formData.location_country === 'US' && (
        <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
          <div>
            <Label>{t('publish.state')}</Label>
            <Select value={formData.state || undefined} onValueChange={handleUSStateChange}>
              <SelectTrigger className="mt-1 text-foreground">
                <SelectValue placeholder={t('publish.selectState')} />
              </SelectTrigger>
              <SelectContent className="max-h-72">
                {US_STATE_LIST.map((s) => (
                  <SelectItem key={s.code} value={s.code}>{s.name}</SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
          <div>
            <Label>{t('publish.city')}</Label>
            <Select
              value={formData.city || undefined}
              onValueChange={(value) => setFormData((prev) => ({ ...prev, city: value }))}
              disabled={!formData.state}
            >
              <SelectTrigger className="mt-1 text-foreground">
                <SelectValue placeholder={formData.state ? t('publish.selectCity') : t('publish.selectStateFirst')} />
              </SelectTrigger>
              <SelectContent className="max-h-72">
                {usCities.map((city) => (
                  <SelectItem key={city} value={city}>{city}</SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
          <div>
            <Label htmlFor="postal_code">{t('publish.postalCode')}</Label>
            <Input
              id="postal_code"
              name="postal_code"
              required
              value={formData.postal_code}
              onChange={handleChange}
              className="mt-1 text-foreground"
              placeholder={t('publish.postalCodePlaceholder')}
              maxLength={10}
            />
          </div>
        </div>
      )}

      <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
        <div>
          <Label htmlFor="bedrooms">{t('publish.bedrooms')}</Label>
          <Input id="bedrooms" name="bedrooms" type="number" min="0" required value={formData.bedrooms} onChange={handleChange} className="mt-1" placeholder="3" />
        </div>
        <div>
          <Label htmlFor="bathrooms">{t('publish.bathrooms')}</Label>
          <Input id="bathrooms" name="bathrooms" type="number" min="0" required value={formData.bathrooms} onChange={handleChange} className="mt-1" placeholder="2" />
        </div>
        <div>
          <Label htmlFor="area">{t('publish.area')}</Label>
          <Input id="area" name="area" type="number" min="0" required value={formData.area} onChange={handleChange} className="mt-1" placeholder="120" />
        </div>
        <div>
          <Label htmlFor="parking">{t('publish.parking')}</Label>
          <Input id="parking" name="parking" type="number" min="0" value={formData.parking} onChange={handleChange} className="mt-1" placeholder="1" />
        </div>
      </div>

      <div>
        <Label htmlFor="amenities">{t('publish.amenities')}</Label>
        <Input
          id="amenities"
          name="amenities"
          value={formData.amenities}
          onChange={handleChange}
          className="mt-1"
          placeholder={t('publish.amenitiesPlaceholder')}
        />
      </div>

      <div className="bg-muted/60 rounded-xl p-4 space-y-3 border border-border">
        <div className="flex items-center gap-2 text-sm font-semibold text-navy">
          <MapPin className="w-4 h-4 text-primary" />
          {t('publish.coordsTitle')}
        </div>
        <p className="text-xs text-muted-foreground">{t('publish.coordsHint')}</p>
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div>
            <Label htmlFor="latitude">{t('publish.latitude')}</Label>
            <Input
              id="latitude"
              name="latitude"
              type="number"
              step="any"
              value={formData.latitude}
              onChange={handleChange}
              className="mt-1"
              placeholder="4.4389"
            />
          </div>
          <div>
            <Label htmlFor="longitude">{t('publish.longitude')}</Label>
            <Input
              id="longitude"
              name="longitude"
              type="number"
              step="any"
              value={formData.longitude}
              onChange={handleChange}
              className="mt-1"
              placeholder="-75.2322"
            />
          </div>
        </div>
      </div>

      <div className="flex gap-4">
        <Button type="button" variant="outline" onClick={() => setStep(1)} className="flex-1 rounded-full">
          {t('publish.previous')}
        </Button>
        <Button
          type="button"
          onClick={() => {
            if (!canGoStep3()) {
              toast.error(t('publish.locationRequired'));
              return;
            }
            setStep(3);
          }}
          className="flex-1 rounded-full bg-primary text-primary-foreground"
        >
          {t('publish.next')}
        </Button>
      </div>
    </div>
  );

  const renderStep3 = () => (
    <div className="space-y-6">
      {isEditing && (existingImages.length > 0 || existingExternalImages.length > 0) && editingRecord && (
        <div>
          <Label>{t('publish.existingImages')}</Label>
          <div className="grid grid-cols-3 sm:grid-cols-4 gap-3 mt-2">
            {existingImages.map((img) => (
              <div key={img} className="relative rounded-xl overflow-hidden border border-border group aspect-square">
                <img
                  src={getPbFileUrl(editingRecord, img, { thumb: '300x300' })}
                  alt=""
                  className="w-full h-full object-cover"
                />
                <button
                  type="button"
                  onClick={() => handleRemoveExistingImage(img)}
                  aria-label={t('publish.removeImage')}
                  className="absolute top-1.5 right-1.5 w-7 h-7 rounded-full bg-black/70 text-white flex items-center justify-center opacity-90 hover:bg-destructive transition-colors"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>
            ))}
            {existingExternalImages.map((url) => (
              <div key={url} className="relative rounded-xl overflow-hidden border border-border group aspect-square">
                <img src={url} alt="" className="w-full h-full object-cover" />
                <button
                  type="button"
                  onClick={() => handleRemoveExistingExternalImage(url)}
                  aria-label={t('publish.removeImage')}
                  className="absolute top-1.5 right-1.5 w-7 h-7 rounded-full bg-black/70 text-white flex items-center justify-center opacity-90 hover:bg-destructive transition-colors"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>
            ))}
          </div>
        </div>
      )}

      <div>
        <Label htmlFor="images">{t('publish.images')}</Label>
        <div className="mt-1 border-2 border-dashed border-border rounded-xl p-8 text-center">
          <Upload className="w-10 h-10 text-muted-foreground mx-auto mb-3" />
          <Input
            id="images"
            type="file"
            multiple
            accept="image/*"
            onChange={handleImageUpload}
            className="hidden"
          />
          <label htmlFor="images" className="cursor-pointer">
            <span className="text-primary font-semibold hover:underline">{t('publish.selectImages')}</span>
            <span className="text-muted-foreground"> {t('publish.dragHere')}</span>
          </label>
          {formData.images.length > 0 && (
            <p className="text-sm text-muted-foreground mt-2">
              {t('publish.imagesSelected', { count: formData.images.length })}
            </p>
          )}
        </div>
      </div>

      {!isEditing && (
        !isStaff ? (
          <div className="bg-amber-500/10 border border-amber-500/30 rounded-xl p-6">
            <div className="flex items-center gap-3 mb-2">
              <Clock className="w-6 h-6 text-amber-600" />
              <h3 className="font-display text-lg font-bold text-navy">{t('publish.reviewTitle')}</h3>
            </div>
            <p className="text-muted-foreground text-sm">{t('publish.reviewText')}</p>
          </div>
        ) : PAYMENTS_ENABLED ? (
          <div className="bg-muted rounded-xl p-6">
            <div className="flex items-center gap-3 mb-3">
              <CreditCard className="w-6 h-6 text-primary" />
              <h3 className="text-lg font-semibold text-foreground">{t('publish.costTitle')}</h3>
            </div>
            <p className="text-muted-foreground mb-4">
              {t('publish.costText')} <span className="font-bold text-foreground">${PUBLICATION_PRICE_USD} USD</span>
            </p>
            <ul className="space-y-2 text-sm text-muted-foreground">
              <li>✓ {t('publish.costBullet1')}</li>
              <li>✓ {t('publish.costBullet2')}</li>
              <li>✓ {t('publish.costBullet3')}</li>
            </ul>
          </div>
        ) : (
          <div className="bg-accent/70 border border-primary/20 rounded-xl p-6">
            <div className="flex items-center gap-3 mb-3">
              <CheckCircle2 className="w-6 h-6 text-primary" />
              <h3 className="font-display text-lg font-bold text-navy">{t('publish.directTitle')}</h3>
            </div>
            <p className="text-muted-foreground text-sm mb-4">{t('publish.directText')}</p>
            <ul className="space-y-2 text-sm text-foreground/85">
              <li>✓ {t('publish.directBullet1')}</li>
              <li>✓ {t('publish.directBullet2')}</li>
              <li>✓ {t('publish.directBullet3')}</li>
            </ul>
          </div>
        )
      )}

      <div className="flex gap-4">
        <Button type="button" variant="outline" onClick={() => setStep(2)} className="flex-1 rounded-full">
          {t('publish.previous')}
        </Button>
        <Button type="submit" disabled={loading} className="flex-1 rounded-full bg-primary text-primary-foreground">
          {loading
            ? t('publish.processing')
            : isEditing
            ? t('publish.editSave')
            : !isStaff
            ? t('publish.submitReview')
            : PAYMENTS_ENABLED
            ? t('publish.submitPaid')
            : t('publish.submitDirect')}
        </Button>
      </div>
    </div>
  );

  return (
    <>
      <Helmet>
        <title>{isEditing ? t('publish.editMetaTitle') : t('publish.metaTitle')}</title>
        <meta name="description" content={t('publish.metaDesc')} />
      </Helmet>

      <div className="min-h-screen bg-background dark:bg-transparent py-12">
        <div className="max-w-3xl mx-auto px-4 sm:px-6 lg:px-8">
          <motion.div
            initial={{ opacity: 0, y: 16 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.4 }}
            className="bg-card rounded-2xl border border-border shadow-lg p-6 md:p-8"
          >
            <div className="text-center mb-8">
              <div className="flex justify-center mb-4">
                <div className="w-14 h-14 bg-accent rounded-full flex items-center justify-center">
                  <Home className="w-7 h-7 text-primary" />
                </div>
              </div>
              <h1 className="font-display text-3xl font-extrabold text-navy mb-2 text-balance">
                {isEditing ? t('publish.editTitle') : t('publish.title')}
              </h1>
              <p className="text-muted-foreground text-sm">
                {isEditing ? t('publish.editSubtitle') : t('publish.step', { step })}
              </p>
            </div>

            <div className="flex justify-between mb-8 gap-2">
              {[1, 2, 3].map((s) => (
                <div key={s} className="flex-1">
                  <div className={`h-2 rounded-full transition-colors ${s <= step ? 'bg-primary' : 'bg-muted'}`} />
                </div>
              ))}
            </div>

            <form onSubmit={handleSubmit}>
              {step === 1 && renderStep1()}
              {step === 2 && renderStep2()}
              {step === 3 && renderStep3()}
            </form>
          </motion.div>
        </div>
      </div>
    </>
  );
};

export default PublishPropertyPage;
