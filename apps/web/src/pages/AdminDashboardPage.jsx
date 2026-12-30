import React, { useState, useEffect } from 'react';
import { Helmet } from 'react-helmet';
import { Home, Calendar, Users, DollarSign, Search } from 'lucide-react';
import pb from '@/lib/pocketbaseClient.js';
import { PAYMENTS_ENABLED } from '@/lib/paymentsConfig.js';
import { useLanguage } from '@/contexts/LanguageContext.jsx';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { toast } from 'sonner';

const PAGE_SIZE = 50;

const AdminDashboardPage = () => {
  const { t, locale } = useLanguage();
  const [properties, setProperties] = useState([]);
  const [reservations, setReservations] = useState([]);
  const [users, setUsers] = useState([]);
  const [payments, setPayments] = useState([]);
  const [propsPage, setPropsPage] = useState(1);
  const [propsTotalPages, setPropsTotalPages] = useState(1);
  const [loading, setLoading] = useState(true);
  const [searchTerm, setSearchTerm] = useState('');

  useEffect(() => {
    const fetchData = async () => {
      try {
        const requests = [
          pb.collection('properties').getList(propsPage, PAGE_SIZE, { sort: '-created', $autoCancel: false }),
          pb.collection('reservations').getList(1, 100, { sort: '-created', $autoCancel: false }),
          pb.collection('users').getList(1, 100, { sort: '-created', $autoCancel: false }),
          ...(PAYMENTS_ENABLED
            ? [pb.collection('payments').getList(1, 100, { sort: '-created', $autoCancel: false })]
            : []),
        ];

        const [propsData, resData, usersData, paymentsData] = await Promise.all(requests);

        setProperties(propsData.items);
        setPropsTotalPages(propsData.totalPages || 1);
        setReservations(resData.items);
        setUsers(usersData.items);
        if (paymentsData) setPayments(paymentsData.items);
      } catch (error) {
        console.error('Error fetching data:', error);
        toast.error(t('admin.loadError'));
      } finally {
        setLoading(false);
      }
    };

    fetchData();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [propsPage]);

  const handleToggleFeatured = async (id, currentStatus) => {
    try {
      await pb.collection('properties').update(id, { featured: !currentStatus }, { $autoCancel: false });
      setProperties((prev) => prev.map((p) => (p.id === id ? { ...p, featured: !currentStatus } : p)));
      toast.success(t('admin.updated'));
    } catch {
      toast.error(t('admin.updateError'));
    }
  };

  const handleTogglePublished = async (id, currentStatus) => {
    try {
      await pb.collection('properties').update(id, { published: !currentStatus }, { $autoCancel: false });
      setProperties((prev) => prev.map((p) => (p.id === id ? { ...p, published: !currentStatus } : p)));
      toast.success(t('admin.updated'));
    } catch {
      toast.error(t('admin.updateError'));
    }
  };

  const handleUpdateReservationStatus = async (id, status) => {
    try {
      await pb.collection('reservations').update(id, { status }, { $autoCancel: false });
      setReservations((prev) => prev.map((r) => (r.id === id ? { ...r, status } : r)));
      toast.success(t('admin.updated'));
    } catch {
      toast.error(t('admin.updateError'));
    }
  };

  const handleDeleteProperty = async (id) => {
    if (!window.confirm(t('admin.deleteConfirm'))) return;

    try {
      await pb.collection('properties').delete(id, { $autoCancel: false });
      setProperties((prev) => prev.filter((p) => p.id !== id));
      toast.success(t('admin.deleted'));
    } catch {
      toast.error(t('admin.deleteError'));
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

  const formatDate = (dateString) => {
    return new Date(dateString).toLocaleDateString(locale, {
      year: 'numeric',
      month: 'short',
      day: 'numeric',
    });
  };

  const getStatusBadge = (status) => {
    const styles = {
      pending: 'bg-yellow-100 text-yellow-800',
      confirmed: 'bg-green-100 text-green-800',
      cancelled: 'bg-red-100 text-red-800',
      completed: 'bg-blue-100 text-blue-800',
    };
    const labelKeys = ['pending', 'confirmed', 'cancelled'];
    return (
      <span className={`px-2 py-1 rounded-full text-xs font-semibold ${styles[status] || 'bg-muted text-foreground'}`}>
        {labelKeys.includes(status) ? t(`status.${status}`) : status}
      </span>
    );
  };

  if (loading) {
    return (
      <div className="min-h-screen flex items-center justify-center">
        <div className="text-center">
          <div className="w-16 h-16 border-4 border-primary border-t-transparent rounded-full animate-spin mx-auto mb-4" />
          <p className="text-muted-foreground">{t('admin.loading')}</p>
        </div>
      </div>
    );
  }

  return (
    <>
      <Helmet>
        <title>{t('admin.metaTitle')}</title>
        <meta name="description" content={t('admin.metaDesc')} />
      </Helmet>

      <div className="min-h-screen bg-background py-12">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="mb-8">
            <h1 className="font-display text-4xl font-extrabold text-navy mb-2 text-balance">{t('admin.title')}</h1>
            <p className="text-lg text-muted-foreground">{t('admin.subtitle')}</p>
          </div>

          <div className={`grid grid-cols-1 ${PAYMENTS_ENABLED ? 'md:grid-cols-4' : 'md:grid-cols-3'} gap-6 mb-8`}>
            <div className="bg-card rounded-2xl border border-border p-6 shadow-sm">
              <div className="flex items-center gap-3 mb-2">
                <Home className="w-7 h-7 text-primary" />
                <span className="text-sm text-muted-foreground">{t('admin.properties')}</span>
              </div>
              <p className="font-display text-3xl font-extrabold text-navy">{properties.length}</p>
            </div>
            <div className="bg-card rounded-2xl border border-border p-6 shadow-sm">
              <div className="flex items-center gap-3 mb-2">
                <Calendar className="w-7 h-7 text-brand-blue" />
                <span className="text-sm text-muted-foreground">{t('admin.reservations')}</span>
              </div>
              <p className="font-display text-3xl font-extrabold text-navy">{reservations.length}</p>
            </div>
            <div className="bg-card rounded-2xl border border-border p-6 shadow-sm">
              <div className="flex items-center gap-3 mb-2">
                <Users className="w-7 h-7 text-primary" />
                <span className="text-sm text-muted-foreground">{t('admin.users')}</span>
              </div>
              <p className="font-display text-3xl font-extrabold text-navy">{users.length}</p>
            </div>
            {PAYMENTS_ENABLED && (
              <div className="bg-card rounded-2xl border border-border p-6 shadow-sm">
                <div className="flex items-center gap-3 mb-2">
                  <DollarSign className="w-7 h-7 text-brand-blue" />
                  <span className="text-sm text-muted-foreground">{t('admin.payments')}</span>
                </div>
                <p className="font-display text-3xl font-extrabold text-navy">{payments.length}</p>
              </div>
            )}
          </div>

          <Tabs defaultValue="properties" className="space-y-8">
            <TabsList className={`grid w-full ${PAYMENTS_ENABLED ? 'grid-cols-4 max-w-2xl' : 'grid-cols-3 max-w-lg'}`}>
              <TabsTrigger value="properties">{t('admin.properties')}</TabsTrigger>
              <TabsTrigger value="reservations">{t('admin.reservations')}</TabsTrigger>
              <TabsTrigger value="users">{t('admin.users')}</TabsTrigger>
              {PAYMENTS_ENABLED && <TabsTrigger value="payments">{t('admin.payments')}</TabsTrigger>}
            </TabsList>

            <TabsContent value="properties" className="space-y-6">
              <div className="flex gap-4 items-center">
                <div className="relative flex-1 max-w-md">
                  <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-5 h-5 text-muted-foreground" />
                  <Input
                    placeholder={t('admin.searchPlaceholder')}
                    value={searchTerm}
                    onChange={(e) => setSearchTerm(e.target.value)}
                    className="pl-10 text-foreground rounded-full"
                  />
                </div>
              </div>

              <div className="bg-card rounded-2xl border border-border shadow-sm overflow-hidden">
                <div className="overflow-x-auto">
                  <table className="w-full">
                    <thead className="bg-muted">
                      <tr>
                        <th className="px-6 py-4 text-left text-sm font-semibold text-foreground">{t('admin.colTitle')}</th>
                        <th className="px-6 py-4 text-left text-sm font-semibold text-foreground">{t('admin.colPrice')}</th>
                        <th className="px-6 py-4 text-left text-sm font-semibold text-foreground">{t('admin.colCity')}</th>
                        <th className="px-6 py-4 text-left text-sm font-semibold text-foreground">{t('admin.colStatus')}</th>
                        <th className="px-6 py-4 text-left text-sm font-semibold text-foreground">{t('admin.colActions')}</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-border">
                      {properties
                        .filter((p) => (p.title || '').toLowerCase().includes(searchTerm.toLowerCase()))
                        .map((property) => (
                          <tr key={property.id} className="hover:bg-muted/50 transition-colors">
                            <td className="px-6 py-4 text-sm font-medium text-foreground">{property.title}</td>
                            <td className="px-6 py-4 text-sm text-foreground">
                              {formatPrice(property.price, property.location_country)}
                            </td>
                            <td className="px-6 py-4 text-sm text-foreground">{property.location_city}</td>
                            <td className="px-6 py-4">
                              <div className="flex flex-wrap gap-1.5">
                                {property.published ? (
                                  <span className="px-2 py-1 bg-green-100 text-green-800 rounded-full text-xs font-semibold">
                                    {t('admin.published')}
                                  </span>
                                ) : (
                                  <span className="px-2 py-1 bg-amber-100 text-amber-800 rounded-full text-xs font-semibold">
                                    {t('admin.draft')}
                                  </span>
                                )}
                                {property.featured && (
                                  <span className="px-2 py-1 bg-accent text-navy rounded-full text-xs font-semibold">
                                    {t('admin.featured')}
                                  </span>
                                )}
                              </div>
                            </td>
                            <td className="px-6 py-4">
                              <div className="flex flex-wrap gap-2">
                                <Button
                                  size="sm"
                                  variant="outline"
                                  onClick={() => handleTogglePublished(property.id, property.published)}
                                >
                                  {property.published ? t('admin.unpublish') : t('admin.publish')}
                                </Button>
                                <Button
                                  size="sm"
                                  variant="outline"
                                  onClick={() => handleToggleFeatured(property.id, property.featured)}
                                >
                                  {property.featured ? t('admin.unfeature') : t('admin.feature')}
                                </Button>
                                <Button
                                  size="sm"
                                  variant="outline"
                                  onClick={() => handleDeleteProperty(property.id)}
                                >
                                  {t('admin.delete')}
                                </Button>
                              </div>
                            </td>
                          </tr>
                        ))}
                    </tbody>
                  </table>
                </div>
              </div>

              {propsTotalPages > 1 && (
                <div className="flex justify-center gap-2">
                  <Button
                    variant="outline"
                    disabled={propsPage === 1}
                    onClick={() => setPropsPage((p) => p - 1)}
                  >
                    {t('common.previous')}
                  </Button>
                  <span className="flex items-center px-3 text-sm text-muted-foreground">
                    {t('catalog.pageOf', { page: propsPage, total: propsTotalPages })}
                  </span>
                  <Button
                    variant="outline"
                    disabled={propsPage === propsTotalPages}
                    onClick={() => setPropsPage((p) => p + 1)}
                  >
                    {t('common.next')}
                  </Button>
                </div>
              )}
            </TabsContent>

            <TabsContent value="reservations" className="space-y-6">
              <div className="bg-card rounded-2xl border border-border shadow-sm overflow-hidden">
                <div className="overflow-x-auto">
                  <table className="w-full">
                    <thead className="bg-muted">
                      <tr>
                        <th className="px-6 py-4 text-left text-sm font-semibold text-foreground">{t('admin.colName')}</th>
                        <th className="px-6 py-4 text-left text-sm font-semibold text-foreground">{t('admin.colEmail')}</th>
                        <th className="px-6 py-4 text-left text-sm font-semibold text-foreground">{t('admin.colDate')}</th>
                        <th className="px-6 py-4 text-left text-sm font-semibold text-foreground">{t('admin.colStatus')}</th>
                        <th className="px-6 py-4 text-left text-sm font-semibold text-foreground">{t('admin.colActions')}</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-border">
                      {reservations.map((reservation) => (
                        <tr key={reservation.id} className="hover:bg-muted/50 transition-colors">
                          <td className="px-6 py-4 text-sm text-foreground">{reservation.visitor_name}</td>
                          <td className="px-6 py-4 text-sm text-foreground">{reservation.visitor_email}</td>
                          <td className="px-6 py-4 text-sm text-foreground">{formatDate(reservation.preferred_date)}</td>
                          <td className="px-6 py-4">{getStatusBadge(reservation.status)}</td>
                          <td className="px-6 py-4">
                            <Select
                              value={reservation.status}
                              onValueChange={(value) => handleUpdateReservationStatus(reservation.id, value)}
                            >
                              <SelectTrigger className="w-32 text-foreground">
                                <SelectValue />
                              </SelectTrigger>
                              <SelectContent>
                                <SelectItem value="pending">{t('status.pending')}</SelectItem>
                                <SelectItem value="confirmed">{t('status.confirmed')}</SelectItem>
                                <SelectItem value="cancelled">{t('status.cancelled')}</SelectItem>
                              </SelectContent>
                            </Select>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>
            </TabsContent>

            <TabsContent value="users" className="space-y-6">
              <div className="bg-card rounded-2xl border border-border shadow-sm overflow-hidden">
                <div className="overflow-x-auto">
                  <table className="w-full">
                    <thead className="bg-muted">
                      <tr>
                        <th className="px-6 py-4 text-left text-sm font-semibold text-foreground">{t('admin.colName')}</th>
                        <th className="px-6 py-4 text-left text-sm font-semibold text-foreground">{t('admin.colEmail')}</th>
                        <th className="px-6 py-4 text-left text-sm font-semibold text-foreground">{t('admin.colRole')}</th>
                        <th className="px-6 py-4 text-left text-sm font-semibold text-foreground">{t('admin.colRegistered')}</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-border">
                      {users.map((user) => (
                        <tr key={user.id} className="hover:bg-muted/50 transition-colors">
                          <td className="px-6 py-4 text-sm text-foreground">{user.name}</td>
                          <td className="px-6 py-4 text-sm text-foreground">{user.email}</td>
                          <td className="px-6 py-4">
                            <span
                              className={`px-2 py-1 rounded-full text-xs font-semibold ${
                                user.role === 'admin' ? 'bg-accent text-navy' : 'bg-muted text-foreground'
                              }`}
                            >
                              {t(`role.${user.role || 'user'}`)}
                            </span>
                          </td>
                          <td className="px-6 py-4 text-sm text-foreground">{formatDate(user.created)}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>
            </TabsContent>

            {PAYMENTS_ENABLED && (
              <TabsContent value="payments" className="space-y-6">
                <div className="bg-card rounded-2xl border border-border shadow-sm overflow-hidden">
                  <div className="overflow-x-auto">
                    <table className="w-full">
                      <thead className="bg-muted">
                        <tr>
                          <th className="px-6 py-4 text-left text-sm font-semibold text-foreground">{t('admin.colUser')}</th>
                          <th className="px-6 py-4 text-left text-sm font-semibold text-foreground">{t('admin.colAmount')}</th>
                          <th className="px-6 py-4 text-left text-sm font-semibold text-foreground">{t('admin.colType')}</th>
                          <th className="px-6 py-4 text-left text-sm font-semibold text-foreground">{t('admin.colStatus')}</th>
                          <th className="px-6 py-4 text-left text-sm font-semibold text-foreground">{t('admin.colDate')}</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-border">
                        {payments.map((payment) => (
                          <tr key={payment.id} className="hover:bg-muted/50 transition-colors">
                            <td className="px-6 py-4 text-sm text-foreground">{payment.userId}</td>
                            <td className="px-6 py-4 text-sm text-foreground">
                              ${payment.amount} {(payment.currency || 'usd').toUpperCase()}
                            </td>
                            <td className="px-6 py-4 text-sm text-foreground">{payment.payment_type}</td>
                            <td className="px-6 py-4">{getStatusBadge(payment.status)}</td>
                            <td className="px-6 py-4 text-sm text-foreground">{formatDate(payment.created)}</td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                </div>
              </TabsContent>
            )}
          </Tabs>
        </div>
      </div>
    </>
  );
};

export default AdminDashboardPage;
