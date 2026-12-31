import React, { useState, useEffect, useMemo, useCallback } from 'react';
import { Link } from 'react-router-dom';
import { Helmet } from 'react-helmet';
import {
  Home,
  Calendar,
  Users,
  DollarSign,
  Search,
  Plus,
  Edit,
  ShieldCheck,
  Briefcase,
  Activity,
  CheckCircle2,
  XCircle,
  UserCheck,
  Ban,
  RefreshCw,
} from 'lucide-react';
import pb from '@/lib/pocketbaseClient.js';
import { PAYMENTS_ENABLED } from '@/lib/paymentsConfig.js';
import { useAuth } from '@/contexts/AuthContext.jsx';
import { useLanguage } from '@/contexts/LanguageContext.jsx';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
  DialogFooter,
} from '@/components/ui/dialog';
import { toast } from 'sonner';

const PAGE_SIZE = 100;

const ROLE_BADGE_STYLES = {
  superadmin: 'bg-amber-500/20 text-amber-700 dark:text-amber-300 border border-amber-500/40',
  admin: 'bg-primary/15 text-primary border border-primary/30',
  seller: 'bg-cyan-500/15 text-cyan-700 dark:text-cyan-300 border border-cyan-500/30',
  user: 'bg-muted text-muted-foreground border border-border',
};

const DEAL_BADGE_STYLES = {
  available: 'bg-emerald-100 text-emerald-800',
  reserved: 'bg-amber-100 text-amber-800',
  sold: 'bg-slate-200 text-slate-800',
  rented: 'bg-sky-100 text-sky-800',
};

const APPROVAL_BADGE_STYLES = {
  approved: 'bg-green-100 text-green-800',
  pending_review: 'bg-amber-100 text-amber-800',
  rejected: 'bg-red-100 text-red-800',
};

const AdminDashboardPage = () => {
  const { currentUser, isSuperAdmin } = useAuth();
  const { t, locale } = useLanguage();
  const [properties, setProperties] = useState([]);
  const [reservations, setReservations] = useState([]);
  const [users, setUsers] = useState([]);
  const [payments, setPayments] = useState([]);
  const [activityLogs, setActivityLogs] = useState([]);
  const [propsPage, setPropsPage] = useState(1);
  const [propsTotalPages, setPropsTotalPages] = useState(1);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);

  const [searchTerm, setSearchTerm] = useState('');
  const [propFilter, setPropFilter] = useState('all');
  const [userSearch, setUserSearch] = useState('');
  const [roleFilter, setRoleFilter] = useState('all');

  // Create / Edit User Modal state
  const [userModalOpen, setUserModalOpen] = useState(false);
  const [editingUser, setEditingUser] = useState(null);
  const [savingUser, setSavingUser] = useState(false);
  const [userForm, setUserForm] = useState({
    name: '',
    email: '',
    phone: '',
    bio: '',
    role: 'seller',
    suspended: false,
    password: '',
    passwordConfirm: '',
  });

  const fetchData = useCallback(
    async (silent = false) => {
      if (silent) setRefreshing(true);
      else setLoading(true);
      try {
        const requests = [
          pb.collection('properties').getList(propsPage, PAGE_SIZE, { sort: '-created', $autoCancel: false }),
          pb.collection('reservations').getList(1, 150, { sort: '-created', $autoCancel: false }),
          pb.collection('users').getList(1, 200, { sort: '-created', $autoCancel: false }),
          pb
            .collection('activity_logs')
            .getList(1, 80, { sort: '-created', $autoCancel: false })
            .catch(() => ({ items: [] })),
          ...(PAYMENTS_ENABLED
            ? [pb.collection('payments').getList(1, 100, { sort: '-created', $autoCancel: false })]
            : []),
        ];

        const [propsData, resData, usersData, logsData, paymentsData] = await Promise.all(requests);

        setProperties(propsData.items || []);
        setPropsTotalPages(propsData.totalPages || 1);
        setReservations(resData.items || []);
        setUsers(usersData.items || []);
        setActivityLogs(logsData?.items || []);
        if (paymentsData) setPayments(paymentsData.items || []);
      } catch (error) {
        console.error('Error fetching admin data:', error);
        toast.error(t('admin.loadError'));
      } finally {
        setLoading(false);
        setRefreshing(false);
      }
    },
    [propsPage, t]
  );

  useEffect(() => {
    fetchData();
  }, [fetchData]);

  const sellers = useMemo(
    () => users.filter((u) => (u.role === 'seller' || u.role === 'admin' || u.role === 'superadmin') && !u.suspended),
    [users]
  );

  const usersById = useMemo(() => {
    const map = new Map();
    users.forEach((u) => map.set(u.id, u));
    return map;
  }, [users]);

  const pendingProperties = useMemo(
    () => properties.filter((p) => p.approval_status === 'pending_review'),
    [properties]
  );

  const sellerStats = useMemo(() => {
    const sellerUsers = users.filter((u) => u.role === 'seller');
    return sellerUsers.map((seller) => {
      const assignedProps = properties.filter(
        (p) => p.assigned_seller === seller.id || p.userId === seller.id
      );
      const sellerRes = reservations.filter((r) => r.sellerId === seller.id);
      const closedDeals = assignedProps.filter(
        (p) => p.deal_status === 'sold' || p.deal_status === 'rented'
      );
      return {
        seller,
        totalProps: assignedProps.length,
        activeProps: assignedProps.filter((p) => p.published && p.deal_status !== 'sold' && p.deal_status !== 'rented').length,
        reservationsCount: sellerRes.length,
        closedCount: closedDeals.length,
      };
    });
  }, [users, properties, reservations]);

  const filteredProperties = useMemo(() => {
    const q = searchTerm.trim().toLowerCase();
    return properties.filter((p) => {
      if (propFilter === 'pending_review' && p.approval_status !== 'pending_review') return false;
      if (propFilter === 'published' && !p.published) return false;
      if (propFilter === 'draft' && p.published) return false;
      if (!q) return true;
      return (
        (p.title || '').toLowerCase().includes(q) ||
        (p.location_city || '').toLowerCase().includes(q) ||
        (p.location_neighborhood || '').toLowerCase().includes(q)
      );
    });
  }, [properties, propFilter, searchTerm]);

  const filteredUsers = useMemo(() => {
    const q = userSearch.trim().toLowerCase();
    return users.filter((u) => {
      const uRole = u.role || 'user';
      if (roleFilter !== 'all' && uRole !== roleFilter) return false;
      if (!q) return true;
      return (
        (u.name || '').toLowerCase().includes(q) ||
        (u.email || '').toLowerCase().includes(q) ||
        (u.phone || '').toLowerCase().includes(q)
      );
    });
  }, [users, roleFilter, userSearch]);

  const handleUpdateProperty = async (id, patch) => {
    try {
      const updated = await pb.collection('properties').update(id, patch, { $autoCancel: false });
      setProperties((prev) => prev.map((p) => (p.id === id ? { ...p, ...updated } : p)));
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

  const handleUpdateReservationStatus = async (id, status) => {
    try {
      await pb.collection('reservations').update(id, { status }, { $autoCancel: false });
      setReservations((prev) => prev.map((r) => (r.id === id ? { ...r, status } : r)));
      toast.success(t('admin.updated'));
    } catch {
      toast.error(t('admin.updateError'));
    }
  };

  const openCreateUserModal = () => {
    setEditingUser(null);
    setUserForm({
      name: '',
      email: '',
      phone: '',
      bio: '',
      role: 'seller',
      suspended: false,
      password: '',
      passwordConfirm: '',
    });
    setUserModalOpen(true);
  };

  const openEditUserModal = (user) => {
    setEditingUser(user);
    setUserForm({
      name: user.name || '',
      email: user.email || '',
      phone: user.phone || '',
      bio: user.bio || '',
      role: user.role || 'user',
      suspended: Boolean(user.suspended),
      password: '',
      passwordConfirm: '',
    });
    setUserModalOpen(true);
  };

  const canModifyUser = (targetUser) => {
    if (!targetUser) return false;
    if (isSuperAdmin) return true;
    const targetRole = targetUser.role || 'user';
    if (targetRole === 'superadmin') return false;
    if (targetRole === 'admin' && targetUser.id !== currentUser?.id) return false;
    return true;
  };

  const handleSaveUser = async (e) => {
    e.preventDefault();
    if (!userForm.name.trim()) {
      toast.error(t('signup.nameRequired'));
      return;
    }

    if (!editingUser) {
      if (!userForm.email.trim()) {
        toast.error(t('login.emailRequired'));
        return;
      }
      if (!userForm.password || userForm.password.length < 8) {
        toast.error(t('signup.passwordShort'));
        return;
      }
      if (userForm.password !== userForm.passwordConfirm) {
        toast.error(t('signup.passwordMismatch'));
        return;
      }
    } else if (userForm.password && userForm.password !== userForm.passwordConfirm) {
      toast.error(t('signup.passwordMismatch'));
      return;
    }

    setSavingUser(true);
    try {
      if (editingUser) {
        const payload = {
          name: userForm.name.trim(),
          phone: userForm.phone.trim(),
          bio: userForm.bio.trim(),
          role: userForm.role,
          suspended: Boolean(userForm.suspended),
        };
        if (userForm.password) {
          payload.password = userForm.password;
          payload.passwordConfirm = userForm.passwordConfirm;
        }
        const updated = await pb.collection('users').update(editingUser.id, payload, { $autoCancel: false });
        setUsers((prev) => prev.map((u) => (u.id === editingUser.id ? { ...u, ...updated } : u)));
      } else {
        const created = await pb.collection('users').create(
          {
            name: userForm.name.trim(),
            email: userForm.email.trim(),
            phone: userForm.phone.trim(),
            bio: userForm.bio.trim(),
            role: userForm.role,
            suspended: Boolean(userForm.suspended),
            password: userForm.password,
            passwordConfirm: userForm.passwordConfirm,
            verified: true,
            emailVisibility: true,
            auth_provider: 'email',
          },
          { $autoCancel: false }
        );
        setUsers((prev) => [created, ...prev]);
      }

      toast.success(t('admin.userSaved'));
      setUserModalOpen(false);
      fetchData(true);
    } catch (error) {
      console.error('Error saving user:', error);
      toast.error(error?.message || t('admin.updateError'));
    } finally {
      setSavingUser(false);
    }
  };

  const handleToggleSuspendUser = async (user) => {
    if (!canModifyUser(user) || user.id === currentUser?.id) return;
    try {
      const nextSuspended = !user.suspended;
      await pb.collection('users').update(user.id, { suspended: nextSuspended }, { $autoCancel: false });
      setUsers((prev) => prev.map((u) => (u.id === user.id ? { ...u, suspended: nextSuspended } : u)));
      toast.success(t('admin.updated'));
    } catch {
      toast.error(t('admin.updateError'));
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
      month: 'short',
      day: 'numeric',
    });
  };

  const formatDateTime = (dateString) => {
    if (!dateString) return '-';
    return new Date(dateString).toLocaleString(locale, {
      month: 'short',
      day: 'numeric',
      hour: '2-digit',
      minute: '2-digit',
    });
  };

  const getStatusBadge = (status) => {
    const styles = {
      pending: 'bg-yellow-100 text-yellow-800',
      confirmed: 'bg-green-100 text-green-800',
      cancelled: 'bg-red-100 text-red-800',
      completed: 'bg-blue-100 text-blue-800',
    };
    const labelKeys = ['pending', 'confirmed', 'cancelled', 'completed'];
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

  const totalSellers = users.filter((u) => u.role === 'seller').length;
  const totalClients = users.filter((u) => !u.role || u.role === 'user').length;

  return (
    <>
      <Helmet>
        <title>{t('admin.metaTitle')}</title>
        <meta name="description" content={t('admin.metaDesc')} />
      </Helmet>

      <div className="min-h-screen bg-background dark:bg-transparent py-10">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4 mb-8">
            <div>
              <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-amber-500/15 text-amber-700 dark:text-amber-300 text-xs font-bold mb-2">
                <ShieldCheck className="w-3.5 h-3.5" />
                {t(`role.${currentUser?.role || 'admin'}`)}
              </div>
              <h1 className="font-display text-3xl sm:text-4xl font-extrabold text-navy mb-1 text-balance">
                {t('admin.title')}
              </h1>
              <p className="text-base text-muted-foreground">{t('admin.subtitle')}</p>
            </div>
            <div className="flex flex-wrap gap-2">
              <Button
                type="button"
                variant="outline"
                onClick={() => fetchData(true)}
                disabled={refreshing}
                className="rounded-full gap-2"
              >
                <RefreshCw className={`w-4 h-4 ${refreshing ? 'animate-spin' : ''}`} />
                {t('admin.refresh')}
              </Button>
              <Button type="button" onClick={openCreateUserModal} className="rounded-full gap-2 bg-primary text-primary-foreground">
                <Plus className="w-4 h-4" />
                {t('admin.newUser')}
              </Button>
            </div>
          </div>

          <div className={`grid grid-cols-1 sm:grid-cols-2 ${PAYMENTS_ENABLED ? 'lg:grid-cols-4' : 'lg:grid-cols-4'} gap-5 mb-8`}>
            <div className="bg-card rounded-2xl border border-border p-5 shadow-sm">
              <div className="flex items-center gap-3 mb-2">
                <Home className="w-6 h-6 text-primary" />
                <span className="text-sm text-muted-foreground">{t('admin.properties')}</span>
              </div>
              <p className="font-display text-3xl font-extrabold text-navy">{properties.length}</p>
              <p className="text-xs text-muted-foreground mt-1">
                {pendingProperties.length} {t('admin.pendingReviewCount')}
              </p>
            </div>

            <div className="bg-card rounded-2xl border border-border p-5 shadow-sm">
              <div className="flex items-center gap-3 mb-2">
                <Briefcase className="w-6 h-6 text-cyan-500" />
                <span className="text-sm text-muted-foreground">{t('admin.sellersTeam')}</span>
              </div>
              <p className="font-display text-3xl font-extrabold text-navy">{totalSellers}</p>
              <p className="text-xs text-muted-foreground mt-1">
                {totalClients} {t('admin.endUsersCount')}
              </p>
            </div>

            <div className="bg-card rounded-2xl border border-border p-5 shadow-sm">
              <div className="flex items-center gap-3 mb-2">
                <Calendar className="w-6 h-6 text-brand-blue" />
                <span className="text-sm text-muted-foreground">{t('admin.reservations')}</span>
              </div>
              <p className="font-display text-3xl font-extrabold text-navy">{reservations.length}</p>
              <p className="text-xs text-muted-foreground mt-1">
                {reservations.filter((r) => r.status === 'pending').length} {t('status.pending').toLowerCase()}
              </p>
            </div>

            {PAYMENTS_ENABLED ? (
              <div className="bg-card rounded-2xl border border-border p-5 shadow-sm">
                <div className="flex items-center gap-3 mb-2">
                  <DollarSign className="w-6 h-6 text-brand-blue" />
                  <span className="text-sm text-muted-foreground">{t('admin.payments')}</span>
                </div>
                <p className="font-display text-3xl font-extrabold text-navy">{payments.length}</p>
              </div>
            ) : (
              <div className="bg-card rounded-2xl border border-border p-5 shadow-sm">
                <div className="flex items-center gap-3 mb-2">
                  <Activity className="w-6 h-6 text-amber-500" />
                  <span className="text-sm text-muted-foreground">{t('admin.processesTitle')}</span>
                </div>
                <p className="font-display text-3xl font-extrabold text-navy">{activityLogs.length}</p>
                <p className="text-xs text-muted-foreground mt-1">{t('admin.recentEvents')}</p>
              </div>
            )}
          </div>

          <Tabs defaultValue="processes" className="space-y-8">
            <TabsList className="flex flex-wrap h-auto gap-1 p-1.5 w-full max-w-4xl">
              <TabsTrigger value="processes" className="gap-1.5">
                <Activity className="w-4 h-4" />
                {t('admin.tabProcesses')}
              </TabsTrigger>
              <TabsTrigger value="properties" className="gap-1.5">
                <Home className="w-4 h-4" />
                {t('admin.properties')}
              </TabsTrigger>
              <TabsTrigger value="users" className="gap-1.5">
                <Users className="w-4 h-4" />
                {t('admin.tabUsersAndSellers')}
              </TabsTrigger>
              <TabsTrigger value="reservations" className="gap-1.5">
                <Calendar className="w-4 h-4" />
                {t('admin.reservations')}
              </TabsTrigger>
              {PAYMENTS_ENABLED && <TabsTrigger value="payments">{t('admin.payments')}</TabsTrigger>}
            </TabsList>

            {/* TAB 1: INTERNAL PROCESSES & MODERATION */}
            <TabsContent value="processes" className="space-y-8">
              <div className="bg-card rounded-2xl border border-border p-6 shadow-sm">
                <div className="flex flex-wrap items-center justify-between gap-3 mb-4">
                  <div>
                    <h2 className="font-display text-xl font-bold text-navy">{t('admin.pendingQueueTitle')}</h2>
                    <p className="text-sm text-muted-foreground">{t('admin.pendingQueueDesc')}</p>
                  </div>
                  <span className="px-3 py-1 rounded-full text-xs font-bold bg-amber-100 text-amber-800">
                    {pendingProperties.length}
                  </span>
                </div>

                {pendingProperties.length > 0 ? (
                  <div className="space-y-3">
                    {pendingProperties.map((prop) => (
                      <div
                        key={prop.id}
                        className="flex flex-col md:flex-row md:items-center justify-between gap-4 p-4 rounded-xl border border-border bg-muted/30"
                      >
                        <div>
                          <p className="font-semibold text-foreground">{prop.title}</p>
                          <p className="text-xs text-muted-foreground">
                            {prop.location_city} · {formatPrice(prop.price, prop.location_country)} ·{' '}
                            {usersById.get(prop.userId)?.name || usersById.get(prop.userId)?.email || prop.userId}
                          </p>
                        </div>
                        <div className="flex flex-wrap items-center gap-2">
                          <Link to={`/edit/${prop.id}`}>
                            <Button size="sm" variant="outline" className="rounded-full gap-1">
                              <Edit className="w-3.5 h-3.5" />
                              {t('dash.edit')}
                            </Button>
                          </Link>
                          <Button
                            size="sm"
                            onClick={() =>
                              handleUpdateProperty(prop.id, {
                                approval_status: 'approved',
                                published: true,
                              })
                            }
                            className="rounded-full gap-1 bg-emerald-600 hover:bg-emerald-700 text-white"
                          >
                            <CheckCircle2 className="w-3.5 h-3.5" />
                            {t('admin.approvePublish')}
                          </Button>
                          <Button
                            size="sm"
                            variant="outline"
                            onClick={() =>
                              handleUpdateProperty(prop.id, {
                                approval_status: 'rejected',
                                published: false,
                              })
                            }
                            className="rounded-full gap-1 text-destructive"
                          >
                            <XCircle className="w-3.5 h-3.5" />
                            {t('admin.reject')}
                          </Button>
                        </div>
                      </div>
                    ))}
                  </div>
                ) : (
                  <p className="text-sm text-muted-foreground py-4">{t('admin.noPendingQueue')}</p>
                )}
              </div>

              <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
                <div className="bg-card rounded-2xl border border-border p-6 shadow-sm">
                  <h2 className="font-display text-xl font-bold text-navy mb-4">{t('admin.sellerPerformance')}</h2>
                  {sellerStats.length > 0 ? (
                    <div className="space-y-3">
                      {sellerStats.map(({ seller, totalProps, activeProps, reservationsCount, closedCount }) => (
                        <div
                          key={seller.id}
                          className="flex items-center justify-between gap-3 p-3.5 rounded-xl border border-border"
                        >
                          <div className="min-w-0">
                            <p className="font-semibold text-foreground truncate">{seller.name || seller.email}</p>
                            <p className="text-xs text-muted-foreground truncate">
                              {seller.phone || seller.email}
                            </p>
                          </div>
                          <div className="flex items-center gap-3 text-xs shrink-0">
                            <span className="px-2.5 py-1 rounded-full bg-primary/10 text-primary font-semibold">
                              {activeProps}/{totalProps} {t('admin.propShort')}
                            </span>
                            <span className="px-2.5 py-1 rounded-full bg-cyan-500/15 text-cyan-700 dark:text-cyan-300 font-semibold">
                              {reservationsCount} {t('admin.visitsShort')}
                            </span>
                            <span className="px-2.5 py-1 rounded-full bg-emerald-500/15 text-emerald-700 dark:text-emerald-300 font-semibold">
                              {closedCount} {t('admin.closedShort')}
                            </span>
                          </div>
                        </div>
                      ))}
                    </div>
                  ) : (
                    <p className="text-sm text-muted-foreground">{t('admin.noSellersYet')}</p>
                  )}
                </div>

                <div className="bg-card rounded-2xl border border-border p-6 shadow-sm">
                  <h2 className="font-display text-xl font-bold text-navy mb-4">{t('admin.activityFeed')}</h2>
                  {activityLogs.length > 0 ? (
                    <div className="space-y-3 max-h-[380px] overflow-y-auto pr-1">
                      {activityLogs.map((log) => (
                        <div key={log.id} className="p-3 rounded-xl border border-border bg-muted/20 text-sm">
                          <div className="flex items-center justify-between gap-2 mb-1">
                            <span className="font-semibold text-foreground">
                              {log.actor_name || 'Sistema'}{' '}
                              <span className="text-xs font-normal text-muted-foreground">
                                ({t(`role.${log.actor_role || 'user'}`)})
                              </span>
                            </span>
                            <span className="text-xs text-muted-foreground">{formatDateTime(log.created)}</span>
                          </div>
                          <p className="text-muted-foreground text-xs">{log.summary}</p>
                        </div>
                      ))}
                    </div>
                  ) : (
                    <p className="text-sm text-muted-foreground">{t('admin.noActivityYet')}</p>
                  )}
                </div>
              </div>
            </TabsContent>

            {/* TAB 2: PROPERTIES MANAGEMENT */}
            <TabsContent value="properties" className="space-y-6">
              <div className="flex flex-col sm:flex-row gap-3 sm:items-center sm:justify-between">
                <div className="flex flex-wrap gap-3 items-center flex-1">
                  <div className="relative flex-1 min-w-[220px] max-w-md">
                    <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-5 h-5 text-muted-foreground" />
                    <Input
                      placeholder={t('admin.searchPlaceholder')}
                      value={searchTerm}
                      onChange={(e) => setSearchTerm(e.target.value)}
                      className="pl-10 text-foreground rounded-full"
                    />
                  </div>
                  <Select value={propFilter} onValueChange={setPropFilter}>
                    <SelectTrigger className="w-48 rounded-full text-foreground">
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="all">{t('admin.filterAllProps')}</SelectItem>
                      <SelectItem value="pending_review">{t('admin.filterPendingProps')}</SelectItem>
                      <SelectItem value="published">{t('admin.filterPublishedProps')}</SelectItem>
                      <SelectItem value="draft">{t('admin.filterDraftProps')}</SelectItem>
                    </SelectContent>
                  </Select>
                </div>
                <Link to="/publish">
                  <Button className="rounded-full gap-2 bg-primary text-primary-foreground">
                    <Plus className="w-4 h-4" />
                    {t('dash.publishNew')}
                  </Button>
                </Link>
              </div>

              <div className="bg-card rounded-2xl border border-border shadow-sm overflow-hidden">
                <div className="overflow-x-auto">
                  <table className="w-full">
                    <thead className="bg-muted">
                      <tr>
                        <th className="px-4 py-4 text-left text-sm font-semibold text-foreground">{t('admin.colTitle')}</th>
                        <th className="px-4 py-4 text-left text-sm font-semibold text-foreground">{t('admin.colPrice')}</th>
                        <th className="px-4 py-4 text-left text-sm font-semibold text-foreground">{t('admin.colSeller')}</th>
                        <th className="px-4 py-4 text-left text-sm font-semibold text-foreground">{t('admin.colDeal')}</th>
                        <th className="px-4 py-4 text-left text-sm font-semibold text-foreground">{t('admin.colStatus')}</th>
                        <th className="px-4 py-4 text-left text-sm font-semibold text-foreground">{t('admin.colActions')}</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-border">
                      {filteredProperties.map((property) => (
                        <tr key={property.id} className="hover:bg-muted/50 transition-colors">
                          <td className="px-4 py-4 text-sm font-medium text-foreground max-w-[240px]">
                            <Link to={`/property/${property.id}`} className="hover:text-primary hover:underline line-clamp-1">
                              {property.title}
                            </Link>
                            <p className="text-xs text-muted-foreground">
                              {property.location_city}
                              {property.location_neighborhood ? ` · ${property.location_neighborhood}` : ''}
                            </p>
                          </td>
                          <td className="px-4 py-4 text-sm text-foreground whitespace-nowrap">
                            {formatPrice(property.price, property.location_country)}
                          </td>
                          <td className="px-4 py-4">
                            <Select
                              value={property.assigned_seller || '__none__'}
                              onValueChange={(value) =>
                                handleUpdateProperty(property.id, {
                                  assigned_seller: value === '__none__' ? '' : value,
                                })
                              }
                            >
                              <SelectTrigger className="w-44 text-xs text-foreground">
                                <SelectValue placeholder={t('admin.unassigned')} />
                              </SelectTrigger>
                              <SelectContent>
                                <SelectItem value="__none__">{t('admin.unassigned')}</SelectItem>
                                {sellers.map((s) => (
                                  <SelectItem key={s.id} value={s.id}>
                                    {s.name || s.email}
                                  </SelectItem>
                                ))}
                              </SelectContent>
                            </Select>
                          </td>
                          <td className="px-4 py-4">
                            <Select
                              value={property.deal_status || 'available'}
                              onValueChange={(value) =>
                                handleUpdateProperty(property.id, { deal_status: value })
                              }
                            >
                              <SelectTrigger
                                className={`w-32 text-xs font-semibold border-0 ${
                                  DEAL_BADGE_STYLES[property.deal_status || 'available'] || ''
                                }`}
                              >
                                <SelectValue />
                              </SelectTrigger>
                              <SelectContent>
                                <SelectItem value="available">{t('deal.available')}</SelectItem>
                                <SelectItem value="reserved">{t('deal.reserved')}</SelectItem>
                                <SelectItem value="sold">{t('deal.sold')}</SelectItem>
                                <SelectItem value="rented">{t('deal.rented')}</SelectItem>
                              </SelectContent>
                            </Select>
                          </td>
                          <td className="px-4 py-4">
                            <div className="flex flex-wrap gap-1">
                              {property.approval_status && property.approval_status !== 'approved' && (
                                <span
                                  className={`px-2 py-0.5 rounded-full text-xs font-semibold ${
                                    APPROVAL_BADGE_STYLES[property.approval_status] || 'bg-muted'
                                  }`}
                                >
                                  {t(`approval.${property.approval_status}`)}
                                </span>
                              )}
                              {property.published ? (
                                <span className="px-2 py-0.5 bg-green-100 text-green-800 rounded-full text-xs font-semibold">
                                  {t('admin.published')}
                                </span>
                              ) : (
                                <span className="px-2 py-0.5 bg-amber-100 text-amber-800 rounded-full text-xs font-semibold">
                                  {t('admin.draft')}
                                </span>
                              )}
                              {property.featured && (
                                <span className="px-2 py-0.5 bg-accent text-navy rounded-full text-xs font-semibold">
                                  {t('admin.featured')}
                                </span>
                              )}
                            </div>
                          </td>
                          <td className="px-4 py-4">
                            <div className="flex flex-wrap gap-1.5">
                              <Link to={`/edit/${property.id}`}>
                                <Button size="sm" variant="outline" className="gap-1">
                                  <Edit className="w-3.5 h-3.5" />
                                  {t('dash.edit')}
                                </Button>
                              </Link>
                              <Button
                                size="sm"
                                variant="outline"
                                onClick={() =>
                                  handleUpdateProperty(property.id, {
                                    published: !property.published,
                                    approval_status: !property.published ? 'approved' : property.approval_status,
                                  })
                                }
                              >
                                {property.published ? t('admin.unpublish') : t('admin.publish')}
                              </Button>
                              <Button
                                size="sm"
                                variant="outline"
                                onClick={() =>
                                  handleUpdateProperty(property.id, { featured: !property.featured })
                                }
                              >
                                {property.featured ? t('admin.unfeature') : t('admin.feature')}
                              </Button>
                              <Button
                                size="sm"
                                variant="outline"
                                className="text-destructive hover:text-destructive"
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
                  <Button variant="outline" disabled={propsPage === 1} onClick={() => setPropsPage((p) => p - 1)}>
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

            {/* TAB 3: SELLERS & END USERS MANAGEMENT */}
            <TabsContent value="users" className="space-y-6">
              <div className="flex flex-col sm:flex-row gap-3 sm:items-center sm:justify-between">
                <div className="flex flex-wrap gap-3 items-center flex-1">
                  <div className="relative flex-1 min-w-[220px] max-w-md">
                    <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-5 h-5 text-muted-foreground" />
                    <Input
                      placeholder={t('admin.searchUsersPlaceholder')}
                      value={userSearch}
                      onChange={(e) => setUserSearch(e.target.value)}
                      className="pl-10 text-foreground rounded-full"
                    />
                  </div>
                  <Select value={roleFilter} onValueChange={setRoleFilter}>
                    <SelectTrigger className="w-48 rounded-full text-foreground">
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="all">{t('admin.allRoles')}</SelectItem>
                      <SelectItem value="seller">{t('role.seller')}</SelectItem>
                      <SelectItem value="user">{t('role.user')}</SelectItem>
                      <SelectItem value="admin">{t('role.admin')}</SelectItem>
                      <SelectItem value="superadmin">{t('role.superadmin')}</SelectItem>
                    </SelectContent>
                  </Select>
                </div>
                <Button onClick={openCreateUserModal} className="rounded-full gap-2 bg-primary text-primary-foreground">
                  <Plus className="w-4 h-4" />
                  {t('admin.newUser')}
                </Button>
              </div>

              <div className="bg-card rounded-2xl border border-border shadow-sm overflow-hidden">
                <div className="overflow-x-auto">
                  <table className="w-full">
                    <thead className="bg-muted">
                      <tr>
                        <th className="px-4 py-4 text-left text-sm font-semibold text-foreground">{t('admin.colName')}</th>
                        <th className="px-4 py-4 text-left text-sm font-semibold text-foreground">{t('admin.colEmail')}</th>
                        <th className="px-4 py-4 text-left text-sm font-semibold text-foreground">{t('admin.colRole')}</th>
                        <th className="px-4 py-4 text-left text-sm font-semibold text-foreground">{t('admin.colStatus')}</th>
                        <th className="px-4 py-4 text-left text-sm font-semibold text-foreground">{t('admin.colRegistered')}</th>
                        <th className="px-4 py-4 text-left text-sm font-semibold text-foreground">{t('admin.colActions')}</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-border">
                      {filteredUsers.map((user) => {
                        const uRole = user.role || 'user';
                        const editable = canModifyUser(user);
                        return (
                          <tr key={user.id} className="hover:bg-muted/50 transition-colors">
                            <td className="px-4 py-4 text-sm text-foreground">
                              <p className="font-semibold">{user.name || '-'}</p>
                              {user.auth_provider === 'google' && (
                                <span className="text-[11px] text-muted-foreground">Google OAuth</span>
                              )}
                            </td>
                            <td className="px-4 py-4 text-sm text-foreground">
                              <p>{user.email || '-'}</p>
                              {user.phone && <p className="text-xs text-muted-foreground">{user.phone}</p>}
                            </td>
                            <td className="px-4 py-4">
                              <span
                                className={`px-2.5 py-1 rounded-full text-xs font-semibold capitalize ${
                                  ROLE_BADGE_STYLES[uRole] || ROLE_BADGE_STYLES.user
                                }`}
                              >
                                {t(`role.${uRole}`)}
                              </span>
                            </td>
                            <td className="px-4 py-4">
                              {user.suspended ? (
                                <span className="px-2.5 py-1 rounded-full text-xs font-semibold bg-red-100 text-red-800">
                                  {t('admin.suspended')}
                                </span>
                              ) : (
                                <span className="px-2.5 py-1 rounded-full text-xs font-semibold bg-emerald-100 text-emerald-800">
                                  {t('admin.active')}
                                </span>
                              )}
                            </td>
                            <td className="px-4 py-4 text-sm text-foreground">{formatDate(user.created)}</td>
                            <td className="px-4 py-4">
                              <div className="flex flex-wrap gap-2">
                                <Button
                                  size="sm"
                                  variant="outline"
                                  disabled={!editable}
                                  onClick={() => openEditUserModal(user)}
                                  className="gap-1"
                                >
                                  <Edit className="w-3.5 h-3.5" />
                                  {t('dash.edit')}
                                </Button>
                                {user.id !== currentUser?.id && editable && (
                                  <Button
                                    size="sm"
                                    variant="outline"
                                    onClick={() => handleToggleSuspendUser(user)}
                                    className={user.suspended ? 'text-emerald-700' : 'text-destructive'}
                                  >
                                    {user.suspended ? (
                                      <>
                                        <UserCheck className="w-3.5 h-3.5 mr-1" />
                                        {t('admin.activate')}
                                      </>
                                    ) : (
                                      <>
                                        <Ban className="w-3.5 h-3.5 mr-1" />
                                        {t('admin.suspend')}
                                      </>
                                    )}
                                  </Button>
                                )}
                              </div>
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>
              </div>
            </TabsContent>

            {/* TAB 4: RESERVATIONS */}
            <TabsContent value="reservations" className="space-y-6">
              <div className="bg-card rounded-2xl border border-border shadow-sm overflow-hidden">
                <div className="overflow-x-auto">
                  <table className="w-full">
                    <thead className="bg-muted">
                      <tr>
                        <th className="px-4 py-4 text-left text-sm font-semibold text-foreground">{t('admin.colName')}</th>
                        <th className="px-4 py-4 text-left text-sm font-semibold text-foreground">{t('admin.colProperty')}</th>
                        <th className="px-4 py-4 text-left text-sm font-semibold text-foreground">{t('admin.colSeller')}</th>
                        <th className="px-4 py-4 text-left text-sm font-semibold text-foreground">{t('admin.colDate')}</th>
                        <th className="px-4 py-4 text-left text-sm font-semibold text-foreground">{t('admin.colStatus')}</th>
                        <th className="px-4 py-4 text-left text-sm font-semibold text-foreground">{t('admin.colActions')}</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-border">
                      {reservations.map((reservation) => {
                        const assignedSeller = reservation.sellerId ? usersById.get(reservation.sellerId) : null;
                        return (
                          <tr key={reservation.id} className="hover:bg-muted/50 transition-colors">
                            <td className="px-4 py-4 text-sm text-foreground">
                              <p className="font-semibold">{reservation.visitor_name}</p>
                              <p className="text-xs text-muted-foreground">
                                {reservation.visitor_email} · {reservation.visitor_phone}
                              </p>
                            </td>
                            <td className="px-4 py-4 text-sm text-foreground">
                              <Link to={`/property/${reservation.propertyId}`} className="text-brand-blue hover:underline">
                                {reservation.property_title || reservation.propertyId}
                              </Link>
                            </td>
                            <td className="px-4 py-4 text-sm text-foreground">
                              {assignedSeller ? assignedSeller.name || assignedSeller.email : t('admin.unassigned')}
                            </td>
                            <td className="px-4 py-4 text-sm text-foreground">{formatDate(reservation.preferred_date)}</td>
                            <td className="px-4 py-4">{getStatusBadge(reservation.status)}</td>
                            <td className="px-4 py-4">
                              <Select
                                value={reservation.status}
                                onValueChange={(value) => handleUpdateReservationStatus(reservation.id, value)}
                              >
                                <SelectTrigger className="w-36 text-foreground">
                                  <SelectValue />
                                </SelectTrigger>
                                <SelectContent>
                                  <SelectItem value="pending">{t('status.pending')}</SelectItem>
                                  <SelectItem value="confirmed">{t('status.confirmed')}</SelectItem>
                                  <SelectItem value="completed">{t('status.completed')}</SelectItem>
                                  <SelectItem value="cancelled">{t('status.cancelled')}</SelectItem>
                                </SelectContent>
                              </Select>
                            </td>
                          </tr>
                        );
                      })}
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

      {/* Create / Edit User or Seller Modal */}
      <Dialog open={userModalOpen} onOpenChange={setUserModalOpen}>
        <DialogContent className="sm:max-w-lg max-h-[90vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle>{editingUser ? t('admin.editUserTitle') : t('admin.createUserTitle')}</DialogTitle>
            <DialogDescription>
              {editingUser ? t('admin.editUserDesc') : t('admin.createUserDesc')}
            </DialogDescription>
          </DialogHeader>

          <form onSubmit={handleSaveUser} className="space-y-4">
            <div>
              <Label htmlFor="admin-user-name">{t('signup.name')}</Label>
              <Input
                id="admin-user-name"
                value={userForm.name}
                onChange={(e) => setUserForm((p) => ({ ...p, name: e.target.value }))}
                required
                className="mt-1 text-foreground"
              />
            </div>

            <div>
              <Label htmlFor="admin-user-email">{t('login.email')}</Label>
              <Input
                id="admin-user-email"
                type="email"
                value={userForm.email}
                disabled={Boolean(editingUser)}
                onChange={(e) => setUserForm((p) => ({ ...p, email: e.target.value }))}
                required={!editingUser}
                className="mt-1 text-foreground"
              />
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <Label htmlFor="admin-user-phone">{t('detail.phone')}</Label>
                <Input
                  id="admin-user-phone"
                  value={userForm.phone}
                  onChange={(e) => setUserForm((p) => ({ ...p, phone: e.target.value }))}
                  placeholder="+57 316 049 4262"
                  className="mt-1 text-foreground"
                />
              </div>
              <div>
                <Label>{t('admin.colRole')}</Label>
                <Select
                  value={userForm.role}
                  disabled={editingUser?.id === currentUser?.id}
                  onValueChange={(value) => setUserForm((p) => ({ ...p, role: value }))}
                >
                  <SelectTrigger className="mt-1 text-foreground">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="seller">{t('role.seller')}</SelectItem>
                    <SelectItem value="user">{t('role.user')}</SelectItem>
                    {(isSuperAdmin || editingUser?.role === 'admin') && (
                      <SelectItem value="admin">{t('role.admin')}</SelectItem>
                    )}
                    {isSuperAdmin && (
                      <SelectItem value="superadmin">{t('role.superadmin')}</SelectItem>
                    )}
                  </SelectContent>
                </Select>
              </div>
            </div>

            <div>
              <Label htmlFor="admin-user-bio">{t('admin.userBio')}</Label>
              <Textarea
                id="admin-user-bio"
                rows={2}
                value={userForm.bio}
                onChange={(e) => setUserForm((p) => ({ ...p, bio: e.target.value }))}
                placeholder={t('admin.userBioPlaceholder')}
                className="mt-1 text-foreground"
              />
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <Label htmlFor="admin-user-pass">
                  {editingUser ? t('admin.newPasswordOptional') : t('signup.password')}
                </Label>
                <Input
                  id="admin-user-pass"
                  type="password"
                  value={userForm.password}
                  onChange={(e) => setUserForm((p) => ({ ...p, password: e.target.value }))}
                  placeholder="••••••••"
                  className="mt-1 text-foreground"
                />
              </div>
              <div>
                <Label htmlFor="admin-user-pass2">{t('signup.confirmPassword')}</Label>
                <Input
                  id="admin-user-pass2"
                  type="password"
                  value={userForm.passwordConfirm}
                  onChange={(e) => setUserForm((p) => ({ ...p, passwordConfirm: e.target.value }))}
                  placeholder="••••••••"
                  className="mt-1 text-foreground"
                />
              </div>
            </div>

            {editingUser && editingUser.id !== currentUser?.id && (
              <div className="flex items-center justify-between rounded-xl border border-border p-3">
                <span className="text-sm font-medium text-foreground">{t('admin.suspendAccount')}</span>
                <input
                  type="checkbox"
                  checked={userForm.suspended}
                  onChange={(e) => setUserForm((p) => ({ ...p, suspended: e.target.checked }))}
                  className="h-4 w-4 accent-primary"
                />
              </div>
            )}

            <DialogFooter className="gap-2">
              <Button type="button" variant="outline" onClick={() => setUserModalOpen(false)}>
                {t('common.cancel')}
              </Button>
              <Button type="submit" disabled={savingUser} className="bg-primary text-primary-foreground">
                {savingUser ? t('publish.processing') : t('admin.saveUser')}
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>
    </>
  );
};

export default AdminDashboardPage;
