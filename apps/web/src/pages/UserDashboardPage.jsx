import React, { useState, useEffect } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { Helmet } from 'react-helmet';
import { Home, Calendar, User, Edit, Trash2, Shield, Briefcase } from 'lucide-react';
import pb, { escapeFilterValue, getPropertyImages } from '@/lib/pocketbaseClient.js';
import { PAYMENTS_ENABLED } from '@/lib/paymentsConfig.js';
import { useAuth } from '@/contexts/AuthContext.jsx';
import { useLanguage } from '@/contexts/LanguageContext.jsx';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { toast } from 'sonner';

const VALID_TABS = new Set(['properties', 'reservations', 'profile']);
const FALLBACK_IMAGE = 'https://images.unsplash.com/photo-1560518883-ce09059eeffa?w=400&h=300&fit=crop';

const UserDashboardPage = () => {
  const { currentUser, isAdmin, isSeller, updateOwnProfile } = useAuth();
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
  });
  const [savingProfile, setSavingProfile] = useState(false);

  useEffect(() => {
    setProfileForm({
      name: currentUser?.name || '',
      phone: currentUser?.phone || '',
    });
  }, [currentUser]);

  useEffect(() => {
    const fetchData = async () => {
      if (!currentUser) return;
      const safeUid = escapeFilterValue(currentUser.id);

      try {
        const [userProperties, userReservations] = await Promise.all([
          pb.collection('properties').getList(1, 50, {
            filter: `userId = "${safeUid}"`,
            sort: '-created',
            $autoCancel: false,
          }),
          pb.collection('reservations').getList(1, 50, {
            filter: `userId = "${safeUid}"`,
            sort: '-created',
            $autoCancel: false,
          }),
        ]);
        setProperties(userProperties.items);
        setReservations(userReservations.items);
      } catch (error) {
        console.error('Error fetching data:', error);
      } finally {
        setLoading(false);
      }
    };

    fetchData();
  }, [currentUser]);

  const handleDeleteProperty = async (id) => {
    if (!window.confirm(t('dash.deleteConfirm'))) return;

    try {
      await pb.collection('properties').delete(id, { $autoCancel: false });
      setProperties((prev) => prev.filter((p) => p.id !== id));
      toast.success(t('dash.deleted'));
    } catch {
      toast.error(t('dash.deleteError'));
    }
  };

  const handleSaveProfile = async (e) => {
    e.preventDefault();
    setSavingProfile(true);
    try {
      await updateOwnProfile({
        name: profileForm.name.trim(),
        phone: profileForm.phone.trim(),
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

  return (
    <>
      <Helmet>
        <title>{t('dash.metaTitle')}</title>
        <meta name="description" content={t('dash.metaDesc')} />
      </Helmet>

      <div className="min-h-screen bg-background dark:bg-transparent py-12">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4 mb-8">
            <div>
              <h1 className="font-display text-4xl font-extrabold text-navy mb-2 text-balance">{t('dash.title')}</h1>
              <p className="text-lg text-muted-foreground">{t('dash.welcome', { name: currentUser?.name })}</p>
            </div>
            <div className="flex flex-wrap gap-2">
              {isAdmin && (
                <Link to="/admin">
                  <Button variant="outline" className="rounded-full gap-2">
                    <Shield className="w-4 h-4" />
                    {t('nav.admin')}
                  </Button>
                </Link>
              )}
              {(isSeller || isAdmin) && (
                <Link to="/seller">
                  <Button variant="outline" className="rounded-full gap-2">
                    <Briefcase className="w-4 h-4" />
                    {t('nav.sellerPanel')}
                  </Button>
                </Link>
              )}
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
                {t('dash.reservations')}
              </TabsTrigger>
              <TabsTrigger value="profile" className="gap-2">
                <User className="w-4 h-4" />
                {t('dash.profile')}
              </TabsTrigger>
            </TabsList>

            <TabsContent value="properties" className="space-y-6">
              <div className="flex justify-between items-center">
                <h2 className="font-display text-2xl font-bold text-navy">{t('dash.myProperties')}</h2>
                <Link to="/publish">
                  <Button className="rounded-full bg-primary text-primary-foreground">{t('dash.publishNew')}</Button>
                </Link>
              </div>

              {properties.length > 0 ? (
                <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
                  {properties.map((property) => {
                    const resolvedImgs = getPropertyImages(property, { thumb: '400x300' });
                    return (
                      <div key={property.id} className="bg-card rounded-2xl border border-border overflow-hidden shadow-sm">
                        <div className="relative h-48">
                          <img
                            src={resolvedImgs[0] || FALLBACK_IMAGE}
                            alt={property.title}
                            className="w-full h-full object-cover"
                          />
                          {!property.published && (
                            <div className="absolute top-3 right-3 bg-amber-500 text-white px-3 py-1 rounded-full text-xs font-semibold">
                              {property.approval_status === 'pending_review'
                                ? t('approval.pending_review')
                                : property.approval_status === 'rejected'
                                ? t('approval.rejected')
                                : PAYMENTS_ENABLED
                                ? t('dash.pendingPayment')
                                : t('admin.draft')}
                            </div>
                          )}
                        </div>
                        <div className="p-5">
                          <h3 className="font-display text-lg font-bold text-navy mb-1 line-clamp-1">
                            {property.title}
                          </h3>
                          <p className="text-xl font-extrabold text-primary mb-4">
                            {formatPrice(property.price, property.location_country)}
                          </p>
                          <div className="flex gap-2">
                            <Link to={`/property/${property.id}`} className="flex-1">
                              <Button variant="outline" size="sm" className="w-full rounded-full">
                                {t('dash.view')}
                              </Button>
                            </Link>
                            <Link to={`/edit/${property.id}`}>
                              <Button variant="outline" size="sm" className="rounded-full gap-1.5" aria-label={t('dash.edit')}>
                                <Edit className="w-4 h-4" />
                                {t('dash.edit')}
                              </Button>
                            </Link>
                            <Button
                              variant="outline"
                              size="sm"
                              onClick={() => handleDeleteProperty(property.id)}
                              className="rounded-full text-destructive hover:text-destructive"
                              aria-label={t('admin.delete')}
                            >
                              <Trash2 className="w-4 h-4" />
                            </Button>
                          </div>
                        </div>
                      </div>
                    );
                  })}
                </div>
              ) : (
                <div className="text-center py-16 bg-card rounded-2xl border border-border">
                  <Home className="w-14 h-14 text-muted-foreground mx-auto mb-4 opacity-60" />
                  <h3 className="font-display text-xl font-bold text-navy mb-2">{t('dash.noProperties')}</h3>
                  <p className="text-muted-foreground mb-6">{t('dash.noPropertiesText')}</p>
                  <Link to="/publish">
                    <Button className="rounded-full bg-primary text-primary-foreground">{t('nav.publish')}</Button>
                  </Link>
                </div>
              )}
            </TabsContent>

            <TabsContent value="reservations" className="space-y-6">
              <h2 className="font-display text-2xl font-bold text-navy">{t('dash.myReservations')}</h2>

              {reservations.length > 0 ? (
                <div className="space-y-4">
                  {reservations.map((reservation) => (
                    <div key={reservation.id} className="bg-card rounded-2xl border border-border p-6 shadow-sm">
                      <div className="flex justify-between items-start mb-4">
                        <div>
                          <h3 className="font-display text-lg font-bold text-navy mb-1">
                            {t('dash.reservationFor', { name: reservation.visitor_name })}
                          </h3>
                          <p className="text-sm text-muted-foreground">
                            {t('dash.propertyId')}:{' '}
                            <Link to={`/property/${reservation.propertyId}`} className="text-brand-blue hover:underline">
                              {reservation.property_title || reservation.propertyId}
                            </Link>
                          </p>
                        </div>
                        {getStatusBadge(reservation.status)}
                      </div>
                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-sm">
                        <div>
                          <span className="text-muted-foreground">{t('dash.date')}</span>
                          <span className="ml-2 text-foreground font-medium">
                            {formatDate(reservation.preferred_date)}
                          </span>
                        </div>
                        <div>
                          <span className="text-muted-foreground">{t('dash.time')}</span>
                          <span className="ml-2 text-foreground font-medium">{reservation.preferred_time}</span>
                        </div>
                        <div>
                          <span className="text-muted-foreground">Email:</span>
                          <span className="ml-2 text-foreground font-medium">{reservation.visitor_email}</span>
                        </div>
                        <div>
                          <span className="text-muted-foreground">{t('detail.phone')}:</span>
                          <span className="ml-2 text-foreground font-medium">{reservation.visitor_phone}</span>
                        </div>
                      </div>
                      {reservation.notes && (
                        <div className="mt-4 pt-4 border-t border-border">
                          <p className="text-sm text-muted-foreground">
                            <span className="font-medium">{t('dash.notes')}</span> {reservation.notes}
                          </p>
                        </div>
                      )}
                    </div>
                  ))}
                </div>
              ) : (
                <div className="text-center py-16 bg-card rounded-2xl border border-border">
                  <Calendar className="w-14 h-14 text-muted-foreground mx-auto mb-4 opacity-60" />
                  <h3 className="font-display text-xl font-bold text-navy mb-2">{t('dash.noReservations')}</h3>
                  <p className="text-muted-foreground">{t('dash.noReservationsText')}</p>
                </div>
              )}
            </TabsContent>

            <TabsContent value="profile" className="space-y-6">
              <h2 className="font-display text-2xl font-bold text-navy">{t('dash.myProfile')}</h2>

              <div className="bg-card rounded-2xl border border-border p-8 shadow-sm max-w-2xl">
                <form onSubmit={handleSaveProfile} className="space-y-5">
                  <div>
                    <Label htmlFor="user-name">{t('dash.name')}</Label>
                    <Input
                      id="user-name"
                      value={profileForm.name}
                      onChange={(e) => setProfileForm((p) => ({ ...p, name: e.target.value }))}
                      className="mt-1 text-foreground"
                    />
                  </div>
                  <div>
                    <Label htmlFor="user-phone">{t('detail.phone')}</Label>
                    <Input
                      id="user-phone"
                      value={profileForm.phone}
                      onChange={(e) => setProfileForm((p) => ({ ...p, phone: e.target.value }))}
                      placeholder="+57 316 049 4262"
                      className="mt-1 text-foreground"
                    />
                  </div>
                  <div>
                    <label className="text-sm font-medium text-muted-foreground">{t('dash.email')}</label>
                    <p className="text-base text-foreground mt-1">{currentUser?.email}</p>
                  </div>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                    <div>
                      <label className="text-sm font-medium text-muted-foreground">{t('dash.role')}</label>
                      <p className="text-base text-foreground mt-1 capitalize">
                        {t(`role.${currentUser?.role || 'user'}`)}
                      </p>
                    </div>
                    <div>
                      <label className="text-sm font-medium text-muted-foreground">{t('dash.memberSince')}</label>
                      <p className="text-base text-foreground mt-1">{formatDate(currentUser?.created)}</p>
                    </div>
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

export default UserDashboardPage;
