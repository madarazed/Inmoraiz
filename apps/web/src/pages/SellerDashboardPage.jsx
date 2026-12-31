import React, { useState, useEffect, useCallback } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { Helmet } from 'react-helmet';
import { Home, Calendar, User, Edit, Briefcase, CheckCircle2, MessageCircle } from 'lucide-react';
import pb, { escapeFilterValue, getPropertyImages } from '@/lib/pocketbaseClient.js';
import { buildWhatsAppLink } from '@/lib/paymentsConfig.js';
import { useAuth } from '@/contexts/AuthContext.jsx';
import { useLanguage } from '@/contexts/LanguageContext.jsx';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { toast } from 'sonner';

const VALID_TABS = new Set(['properties', 'reservations', 'profile']);
const FALLBACK_IMAGE = 'https://images.unsplash.com/photo-1560518883-ce09059eeffa?w=400&h=300&fit=crop';

const SellerDashboardPage = () => {
  const { currentUser, isAdmin, updateOwnProfile } = useAuth();
  const { t, locale } = useLanguage();
  const [searchParams, setSearchParams] = useSearchParams();
  const requestedTab = searchParams.get('tab');
  const activeTab = VALID_TABS.has(requestedTab) ? requestedTab : 'properties';

  const [properties, setProperties] = useState([]);
  const [reservations, setReservations] = useState([]);
  const [loading, setLoading] = useState(true);
  const [profileForm, setProfileForm] = useState({
    name: currentUser?.name || '',
    phone: currentUser?.phone || '',
    bio: currentUser?.bio || '',
  });
  const [savingProfile, setSavingProfile] = useState(false);

  const fetchData = useCallback(async () => {
    if (!currentUser) return;
    const safeUid = escapeFilterValue(currentUser.id);
    try {
      const [sellerProps, sellerRes] = await Promise.all([
        pb.collection('properties').getList(1, 100, {
          filter: `userId = "${safeUid}" || assigned_seller = "${safeUid}"`,
          sort: '-created',
          $autoCancel: false,
        }),
        pb.collection('reservations').getList(1, 100, {
          filter: `sellerId = "${safeUid}"`,
          sort: '-created',
          $autoCancel: false,
        }),
      ]);
      setProperties(sellerProps.items || []);
      setReservations(sellerRes.items || []);
    } catch (error) {
      console.error('Error loading seller dashboard:', error);
      toast.error(t('admin.loadError'));
    } finally {
      setLoading(false);
    }
  }, [currentUser, t]);

  useEffect(() => {
    fetchData();
  }, [fetchData]);

  useEffect(() => {
    setProfileForm({
      name: currentUser?.name || '',
      phone: currentUser?.phone || '',
      bio: currentUser?.bio || '',
    });
  }, [currentUser]);

  const handleDealStatusChange = async (propertyId, dealStatus) => {
    try {
      const updated = await pb
        .collection('properties')
        .update(propertyId, { deal_status: dealStatus }, { $autoCancel: false });
      setProperties((prev) => prev.map((p) => (p.id === propertyId ? { ...p, ...updated } : p)));
      toast.success(t('admin.updated'));
    } catch {
      toast.error(t('admin.updateError'));
    }
  };

  const handleReservationStatusChange = async (reservationId, status) => {
    try {
      await pb
        .collection('reservations')
        .update(reservationId, { status }, { $autoCancel: false });
      setReservations((prev) => prev.map((r) => (r.id === reservationId ? { ...r, status } : r)));
      toast.success(t('admin.updated'));
    } catch {
      toast.error(t('admin.updateError'));
    }
  };

  const handleSaveProfile = async (e) => {
    e.preventDefault();
    setSavingProfile(true);
    try {
      await updateOwnProfile({
        name: profileForm.name.trim(),
        phone: profileForm.phone.trim(),
        bio: profileForm.bio.trim(),
      });
      toast.success(t('admin.updated'));
    } catch {
      toast.error(t('admin.updateError'));
    } finally {
      setSavingProfile(false);
    }
  };

  const formatPrice = (price, country) => {
    const isUS = country === 'US';
    return new Intl.NumberFormat(isUS ? 'en-US' : 'es-CO', {
      style: 'currency',
      currency: isUS ? 'USD' : 'COP',
      minimumFractionDigits: 0,
    }).format(price || 0);
  };

  const formatDate = (dateString) => {
    if (!dateString) return '-';
    return new Date(dateString).toLocaleDateString(locale, {
      year: 'numeric',
      month: 'long',
      day: 'numeric',
    });
  };

  const getStatusBadge = (status) => {
    const styles = {
      pending: 'bg-yellow-100 text-yellow-800',
      confirmed: 'bg-green-100 text-green-800',
      completed: 'bg-blue-100 text-blue-800',
      cancelled: 'bg-red-100 text-red-800',
    };
    return (
      <span className={`px-3 py-1 rounded-full text-xs font-semibold ${styles[status] || 'bg-muted text-foreground'}`}>
        {t(`status.${status}`)}
      </span>
    );
  };

  if (loading) {
    return (
      <div className="min-h-screen flex items-center justify-center">
        <div className="text-center">
          <div className="w-16 h-16 border-4 border-primary border-t-transparent rounded-full animate-spin mx-auto mb-4" />
          <p className="text-muted-foreground">{t('common.loading')}</p>
        </div>
      </div>
    );
  }

  const availableCount = properties.filter((p) => (p.deal_status || 'available') === 'available').length;
  const closedCount = properties.filter((p) => p.deal_status === 'sold' || p.deal_status === 'rented').length;
  const pendingVisits = reservations.filter((r) => r.status === 'pending').length;

  return (
    <>
      <Helmet>
        <title>{t('seller.metaTitle')}</title>
        <meta name="description" content={t('seller.metaDesc')} />
      </Helmet>

      <div className="min-h-screen bg-background dark:bg-transparent py-10">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4 mb-8">
            <div>
              <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-cyan-500/15 text-cyan-700 dark:text-cyan-300 text-xs font-bold mb-2">
                <Briefcase className="w-3.5 h-3.5" />
                {t(`role.${currentUser?.role || 'seller'}`)}
              </div>
              <h1 className="font-display text-3xl sm:text-4xl font-extrabold text-navy mb-1 text-balance">
                {t('seller.title')}
              </h1>
              <p className="text-base text-muted-foreground">
                {t('dash.welcome', { name: currentUser?.name || currentUser?.email })}
              </p>
            </div>

            <div className="flex flex-wrap gap-2">
              {isAdmin && (
                <Link to="/admin">
                  <Button variant="outline" className="rounded-full">
                    {t('nav.admin')}
                  </Button>
                </Link>
              )}
              <Link to="/publish">
                <Button className="rounded-full bg-primary text-primary-foreground">{t('dash.publishNew')}</Button>
              </Link>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-5 mb-8">
            <div className="bg-card rounded-2xl border border-border p-5 shadow-sm">
              <div className="flex items-center gap-2.5 text-sm text-muted-foreground mb-1">
                <Home className="w-5 h-5 text-primary" />
                {t('seller.assignedProps')}
              </div>
              <p className="font-display text-3xl font-extrabold text-navy">{properties.length}</p>
              <p className="text-xs text-muted-foreground mt-1">
                {availableCount} {t('deal.available').toLowerCase()}
              </p>
            </div>

            <div className="bg-card rounded-2xl border border-border p-5 shadow-sm">
              <div className="flex items-center gap-2.5 text-sm text-muted-foreground mb-1">
                <Calendar className="w-5 h-5 text-brand-blue" />
                {t('seller.clientVisits')}
              </div>
              <p className="font-display text-3xl font-extrabold text-navy">{reservations.length}</p>
              <p className="text-xs text-muted-foreground mt-1">
                {pendingVisits} {t('status.pending').toLowerCase()}
              </p>
            </div>

            <div className="bg-card rounded-2xl border border-border p-5 shadow-sm">
              <div className="flex items-center gap-2.5 text-sm text-muted-foreground mb-1">
                <CheckCircle2 className="w-5 h-5 text-emerald-500" />
                {t('seller.closedDeals')}
              </div>
              <p className="font-display text-3xl font-extrabold text-navy">{closedCount}</p>
            </div>
          </div>

          <Tabs
            value={activeTab}
            onValueChange={(val) => setSearchParams({ tab: val })}
            className="space-y-8"
          >
            <TabsList className="grid w-full grid-cols-3 max-w-md">
              <TabsTrigger value="properties" className="gap-2">
                <Home className="w-4 h-4" />
                {t('dash.properties')}
              </TabsTrigger>
              <TabsTrigger value="reservations" className="gap-2">
                <Calendar className="w-4 h-4" />
                {t('seller.visitsTab')}
              </TabsTrigger>
              <TabsTrigger value="profile" className="gap-2">
                <User className="w-4 h-4" />
                {t('dash.profile')}
              </TabsTrigger>
            </TabsList>

            <TabsContent value="properties" className="space-y-6">
              {properties.length > 0 ? (
                <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
                  {properties.map((property) => {
                    const imgs = getPropertyImages(property, { thumb: '400x300' });
                    return (
                      <div key={property.id} className="bg-card rounded-2xl border border-border overflow-hidden shadow-sm">
                        <div className="relative h-48">
                          <img
                            src={imgs[0] || FALLBACK_IMAGE}
                            alt={property.title}
                            className="w-full h-full object-cover"
                          />
                          <div className="absolute top-3 left-3 flex gap-1.5">
                            <span className="bg-black/75 text-white px-2.5 py-1 rounded-full text-xs font-semibold">
                              {t(`deal.${property.deal_status || 'available'}`)}
                            </span>
                          </div>
                        </div>
                        <div className="p-5 space-y-3">
                          <div>
                            <h3 className="font-display text-lg font-bold text-navy line-clamp-1">{property.title}</h3>
                            <p className="text-xl font-extrabold text-primary">
                              {formatPrice(property.price, property.location_country)}
                            </p>
                          </div>

                          <div>
                            <Label className="text-xs text-muted-foreground">{t('admin.colDeal')}</Label>
                            <Select
                              value={property.deal_status || 'available'}
                              onValueChange={(value) => handleDealStatusChange(property.id, value)}
                            >
                              <SelectTrigger className="mt-1 h-9 text-xs text-foreground">
                                <SelectValue />
                              </SelectTrigger>
                              <SelectContent>
                                <SelectItem value="available">{t('deal.available')}</SelectItem>
                                <SelectItem value="reserved">{t('deal.reserved')}</SelectItem>
                                <SelectItem value="sold">{t('deal.sold')}</SelectItem>
                                <SelectItem value="rented">{t('deal.rented')}</SelectItem>
                              </SelectContent>
                            </Select>
                          </div>

                          <div className="flex gap-2 pt-1">
                            <Link to={`/property/${property.id}`} className="flex-1">
                              <Button variant="outline" size="sm" className="w-full rounded-full">
                                {t('dash.view')}
                              </Button>
                            </Link>
                            <Link to={`/edit/${property.id}`} className="flex-1">
                              <Button size="sm" className="w-full rounded-full gap-1.5 bg-primary text-primary-foreground">
                                <Edit className="w-4 h-4" />
                                {t('dash.edit')}
                              </Button>
                            </Link>
                          </div>
                        </div>
                      </div>
                    );
                  })}
                </div>
              ) : (
                <div className="text-center py-16 bg-card rounded-2xl border border-border">
                  <Home className="w-14 h-14 text-muted-foreground mx-auto mb-4 opacity-60" />
                  <h3 className="font-display text-xl font-bold text-navy mb-2">{t('seller.noAssignedTitle')}</h3>
                  <p className="text-muted-foreground mb-6">{t('seller.noAssignedDesc')}</p>
                  <Link to="/publish">
                    <Button className="rounded-full bg-primary text-primary-foreground">{t('nav.publish')}</Button>
                  </Link>
                </div>
              )}
            </TabsContent>

            <TabsContent value="reservations" className="space-y-4">
              {reservations.length > 0 ? (
                reservations.map((res) => (
                  <div key={res.id} className="bg-card rounded-2xl border border-border p-6 shadow-sm">
                    <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 mb-4">
                      <div>
                        <h3 className="font-display text-lg font-bold text-navy">
                          {res.visitor_name} ·{' '}
                          <Link to={`/property/${res.propertyId}`} className="text-brand-blue hover:underline text-base">
                            {res.property_title || res.propertyId}
                          </Link>
                        </h3>
                        <p className="text-sm text-muted-foreground">
                          {formatDate(res.preferred_date)} {res.preferred_time ? `· ${res.preferred_time}` : ''}
                        </p>
                      </div>
                      <div className="flex flex-wrap items-center gap-2">
                        {getStatusBadge(res.status)}
                        <Select
                          value={res.status}
                          onValueChange={(value) => handleReservationStatusChange(res.id, value)}
                        >
                          <SelectTrigger className="w-36 h-9 text-foreground">
                            <SelectValue />
                          </SelectTrigger>
                          <SelectContent>
                            <SelectItem value="pending">{t('status.pending')}</SelectItem>
                            <SelectItem value="confirmed">{t('status.confirmed')}</SelectItem>
                            <SelectItem value="completed">{t('status.completed')}</SelectItem>
                            <SelectItem value="cancelled">{t('status.cancelled')}</SelectItem>
                          </SelectContent>
                        </Select>
                      </div>
                    </div>

                    <div className="flex flex-wrap items-center gap-4 text-sm">
                      <span className="text-muted-foreground">
                        Email: <strong className="text-foreground">{res.visitor_email}</strong>
                      </span>
                      <span className="text-muted-foreground">
                        {t('detail.phone')}: <strong className="text-foreground">{res.visitor_phone}</strong>
                      </span>
                      {res.visitor_phone && (
                        <a
                          href={buildWhatsAppLink(
                            `Hola ${res.visitor_name}, te contacto de Inmoraiz respecto a tu visita.`,
                            res.visitor_phone
                          )}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="inline-flex items-center gap-1.5 text-emerald-600 font-semibold hover:underline"
                        >
                          <MessageCircle className="w-4 h-4" />
                          WhatsApp
                        </a>
                      )}
                    </div>

                    {res.notes && (
                      <p className="mt-3 pt-3 border-t border-border text-sm text-muted-foreground">
                        <span className="font-medium">{t('dash.notes')}</span> {res.notes}
                      </p>
                    )}
                  </div>
                ))
              ) : (
                <div className="text-center py-16 bg-card rounded-2xl border border-border">
                  <Calendar className="w-14 h-14 text-muted-foreground mx-auto mb-4 opacity-60" />
                  <h3 className="font-display text-xl font-bold text-navy mb-2">{t('dash.noReservations')}</h3>
                  <p className="text-muted-foreground">{t('seller.noVisitsDesc')}</p>
                </div>
              )}
            </TabsContent>

            <TabsContent value="profile">
              <div className="bg-card rounded-2xl border border-border p-8 shadow-sm max-w-2xl">
                <h2 className="font-display text-xl font-bold text-navy mb-5">{t('dash.myProfile')}</h2>
                <form onSubmit={handleSaveProfile} className="space-y-4">
                  <div>
                    <Label htmlFor="seller-name">{t('dash.name')}</Label>
                    <Input
                      id="seller-name"
                      value={profileForm.name}
                      onChange={(e) => setProfileForm((p) => ({ ...p, name: e.target.value }))}
                      className="mt-1 text-foreground"
                    />
                  </div>
                  <div>
                    <Label htmlFor="seller-phone">{t('detail.phone')}</Label>
                    <Input
                      id="seller-phone"
                      value={profileForm.phone}
                      onChange={(e) => setProfileForm((p) => ({ ...p, phone: e.target.value }))}
                      className="mt-1 text-foreground"
                    />
                  </div>
                  <div>
                    <Label htmlFor="seller-bio">{t('admin.userBio')}</Label>
                    <Textarea
                      id="seller-bio"
                      rows={3}
                      value={profileForm.bio}
                      onChange={(e) => setProfileForm((p) => ({ ...p, bio: e.target.value }))}
                      className="mt-1 text-foreground"
                    />
                  </div>
                  <Button type="submit" disabled={savingProfile} className="rounded-full bg-primary text-primary-foreground">
                    {savingProfile ? t('publish.processing') : t('admin.saveUser')}
                  </Button>
                </form>
              </div>
            </TabsContent>
          </Tabs>
        </div>
      </div>
    </>
  );
};

export default SellerDashboardPage;
