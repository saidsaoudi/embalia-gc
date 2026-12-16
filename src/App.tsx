import { useCallback, useEffect, useMemo, useState } from 'react';
import { Calendar, ChevronDown, ExternalLink, Globe, Menu } from 'lucide-react';
import { KpiStrip } from './components/KpiStrip';
import { LanguageSwitcher } from './components/LanguageSwitcher';
import { useI18n } from './i18n/I18nContext';
import { LoginPage } from './components/LoginPage';
import { OrderFormCard } from './components/OrderFormCard';
import {
  DeleteOrderModal,
  EditOrderModal,
  OrderDetailsModal,
} from './components/OrderModals';
import { OrdersTableCard } from './components/OrdersTableCard';
import {
  ClientsView,
  DashboardOverview,
  ExpeditionView,
  ReportsView,
  SettingsView,
} from './components/SecondaryViews';
import { Sidebar, type NavSection } from './components/Sidebar';
import { UsersView } from './components/UsersView';
import type {
  BackofficeUser,
  BusinessSettings,
  ExpeditionStatus,
  Order,
  OrderInput,
  OrderStatus,
  UserCreateInput,
  UserUpdateInput,
} from './types/order';
import { computeDashboardStats, filterOrders } from './utils/orderMath';

const DEFAULT_SETTINGS: BusinessSettings = {
  companyName: 'Embalia',
  tagline: 'Packaging with style',
  city: 'Casablanca, Maroc',
  phone: '+212 6 12 34 56 78',
  instagram: '',
  facebook: '',
  tiktok: '',
  logoUrl: '',
  defaultPrices: {
    'Sachets notice': 3,
    'Sachets E-Commerce': 2.5,
    'Boîte': 4,
    'Autre': 5,
  },
};

const SECTION_META: Record<
  NavSection,
  { fr: { title: string; subtitle: string }; ar: { title: string; subtitle: string } }
> = {
  dashboard: {
    fr: {
      title: 'Tableau de bord',
      subtitle: 'Vue globale de votre activité et de vos encaissements',
    },
    ar: {
      title: 'لوحة القيادة',
      subtitle: 'نظرة شاملة على نشاطك ومستحقاتك',
    },
  },
  commandes: {
    fr: {
      title: 'Gestion des Commandes',
      subtitle: 'Suivez vos commandes en toute simplicité',
    },
    ar: {
      title: 'إدارة الطلبات',
      subtitle: 'تتبع طلباتك بكل سهولة',
    },
  },
  expedition: {
    fr: {
      title: 'Gestion des Expéditions',
      subtitle: 'Suivez les livraisons (Delivered, Pending, Returned)',
    },
    ar: {
      title: 'إدارة الشحن',
      subtitle: 'تتبع حالة تسليم الطلبات (Delivered, Pending, Returned)',
    },
  },
  clients: {
    fr: {
      title: 'Répertoire Clients',
      subtitle: 'Consultez l’historique et le solde de chaque client',
    },
    ar: {
      title: 'دليل العملاء',
      subtitle: 'اطلع على سجل ورصيد كل عميل',
    },
  },
  utilisateurs: {
    fr: {
      title: 'Utilisateurs Backoffice',
      subtitle: 'Gérez les comptes d’accès, rôles et autorisations',
    },
    ar: {
      title: 'مستخدمو الإدارة',
      subtitle: 'إدارة حسابات الدخول والأدوار والصلاحيات',
    },
  },
  rapports: {
    fr: {
      title: 'Rapports & Ventes',
      subtitle: 'Analysez vos revenus en Dirhams et exportez vos données',
    },
    ar: {
      title: 'التقارير والمبيعات',
      subtitle: 'حلل مداخيلك بالدرهم وصدّر بياناتك',
    },
  },
  parametres: {
    fr: {
      title: 'Paramètres',
      subtitle: 'Configurez votre atelier Embalia et vos tarifs unitaires',
    },
    ar: {
      title: 'الإعدادات',
      subtitle: 'اضبط ورشة إمباليا وأسعار الوحدة',
    },
  },
};

function formatToday(lang: 'fr' | 'ar'): string {
  const formatted = new Intl.DateTimeFormat(lang === 'ar' ? 'ar-MA' : 'fr-FR', {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
  }).format(new Date());
  return formatted.replace(/(?:^|\s)\S/g, (char) => char.toUpperCase());
}

export default function App() {
  // Jeton d'authentification conservé uniquement en mémoire React (jamais en localStorage)
  const [authToken, setAuthToken] = useState<string | null>(null);
  const [currentUser, setCurrentUser] = useState<BackofficeUser | null>(null);
  const [authChecking, setAuthChecking] = useState(true);
  const [needsInitialSetup, setNeedsInitialSetup] = useState(false);

  const [activeSection, setActiveSection] = useState<NavSection>('commandes');
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  const [orders, setOrders] = useState<Order[]>([]);
  const [users, setUsers] = useState<BackofficeUser[]>([]);
  const [canManageUsers, setCanManageUsers] = useState(false);
  const [settings, setSettings] = useState<BusinessSettings>(DEFAULT_SETTINGS);
  const [isLoading, setIsLoading] = useState(false);
  const [isLoadingUsers, setIsLoadingUsers] = useState(false);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);

  const [searchQuery, setSearchQuery] = useState('');
  const [statusFilter, setStatusFilter] = useState<OrderStatus | 'Tous'>('Tous');
  const [currentPage, setCurrentPage] = useState(1);

  const [viewingOrder, setViewingOrder] = useState<Order | null>(null);
  const [editingOrder, setEditingOrder] = useState<Order | null>(null);
  const [deletingOrder, setDeletingOrder] = useState<Order | null>(null);

  const [profileMenuOpen, setProfileMenuOpen] = useState(false);

  const refreshAuthStatus = useCallback(async () => {
    setAuthChecking(true);
    try {
      const res = await fetch('/api/auth/status', {
        credentials: 'include',
        cache: 'no-store',
      });
      if (res.ok) {
        const data = (await res.json()) as {
          needsInitialSetup?: boolean;
          authenticated?: boolean;
          user?: BackofficeUser | null;
        };
        setNeedsInitialSetup(Boolean(data.needsInitialSetup));
        if (data.authenticated && data.user) {
          setCurrentUser(data.user);
        } else {
          setCurrentUser(null);
          setAuthToken(null);
        }
      }
    } catch {
      // ignore network startup glitch
    } finally {
      setAuthChecking(false);
    }
  }, []);

  useEffect(() => {
    void refreshAuthStatus();
  }, [refreshAuthStatus]);

  const authFetch = useCallback(
    async (url: string, init: RequestInit = {}) => {
      const headers = new Headers(init.headers);
      if (authToken) {
        headers.set('Authorization', `Bearer ${authToken}`);
      }
      if (typeof init.body === 'string' && !headers.has('Content-Type')) {
        headers.set('Content-Type', 'application/json');
      }
      const res = await fetch(url, {
        ...init,
        headers,
        credentials: 'include',
        cache: 'no-store',
      });
      if (res.status === 401) {
        setAuthToken(null);
        setCurrentUser(null);
        void refreshAuthStatus();
      }
      return res;
    },
    [authToken, refreshAuthStatus],
  );

  const fetchBackofficeData = useCallback(async () => {
    if (!currentUser) return;
    setIsLoading(true);
    setIsLoadingUsers(true);
    setLoadError(null);
    try {
      const [ordersRes, settingsRes, usersRes] = await Promise.all([
        authFetch('/api/orders'),
        authFetch('/api/settings'),
        authFetch('/api/users'),
      ]);

      if (!ordersRes.ok) {
        throw new Error('Impossible de charger les commandes.');
      }

      const ordersData = (await ordersRes.json()) as { orders: Order[] };
      setOrders(ordersData.orders ?? []);

      if (settingsRes.ok) {
        const settingsData = (await settingsRes.json()) as {
          settings: BusinessSettings;
        };
        if (settingsData.settings) {
          setSettings(settingsData.settings);
        }
      }

      if (usersRes.ok) {
        const usersData = (await usersRes.json()) as {
          users: BackofficeUser[];
          canManageUsers: boolean;
        };
        setUsers(usersData.users ?? []);
        setCanManageUsers(Boolean(usersData.canManageUsers));
      }
    } catch (err) {
      setLoadError(
        err instanceof Error
          ? err.message
          : 'Erreur de connexion au serveur.',
      );
    } finally {
      setIsLoading(false);
      setIsLoadingUsers(false);
    }
  }, [authFetch, currentUser]);

  useEffect(() => {
    if (currentUser) {
      void fetchBackofficeData();
    }
  }, [currentUser, fetchBackofficeData]);

  const handleAuthenticated = (token: string, user: BackofficeUser) => {
    setAuthToken(token);
    setCurrentUser(user);
    setNeedsInitialSetup(false);
    setActiveSection('commandes');
  };

  const handleLogout = async () => {
    try {
      await authFetch('/api/auth/logout', { method: 'POST' });
    } catch {
      // ignore logout network errors
    }
    setAuthToken(null);
    setCurrentUser(null);
    setOrders([]);
    setUsers([]);
    setProfileMenuOpen(false);
    void refreshAuthStatus();
  };

  const stats = useMemo(() => computeDashboardStats(orders), [orders]);

  const filteredOrders = useMemo(
    () => filterOrders(orders, searchQuery, statusFilter),
    [orders, searchQuery, statusFilter],
  );

  const handleSearchChange = (q: string) => {
    setSearchQuery(q);
    setCurrentPage(1);
  };

  const handleStatusFilterChange = (nextStatus: OrderStatus | 'Tous') => {
    setStatusFilter(nextStatus);
    setCurrentPage(1);
  };

  const handleCreateOrder = async (input: OrderInput) => {
    setIsSubmitting(true);
    try {
      const res = await authFetch('/api/orders', {
        method: 'POST',
        body: JSON.stringify(input),
      });
      const data = (await res.json()) as { order?: Order; error?: string };
      if (!res.ok || !data.order) {
        throw new Error(data.error ?? "Erreur lors de l'enregistrement.");
      }
      setOrders((prev) => [data.order!, ...prev]);
      setCurrentPage(1);
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleUpdateOrder = async (id: number, input: OrderInput) => {
    const res = await authFetch(`/api/orders/${id}`, {
      method: 'PUT',
      body: JSON.stringify(input),
    });
    const data = (await res.json()) as { order?: Order; error?: string };
    if (!res.ok || !data.order) {
      throw new Error(data.error ?? 'Erreur lors de la mise à jour.');
    }
    setOrders((prev) => prev.map((o) => (o.id === id ? data.order! : o)));
    if (viewingOrder?.id === id) {
      setViewingOrder(data.order);
    }
  };

  const handleQuickStatusChange = async (id: number, nextStatus: OrderStatus) => {
    setLoadError(null);
    try {
      const res = await authFetch(`/api/orders/${id}/status`, {
        method: 'PATCH',
        body: JSON.stringify({ status: nextStatus }),
      });
      const data = (await res.json()) as { order?: Order; error?: string };
      if (!res.ok || !data.order) {
        throw new Error(data.error ?? 'Impossible de modifier le statut.');
      }
      setOrders((prev) => prev.map((o) => (o.id === id ? data.order! : o)));
      if (viewingOrder?.id === id) {
        setViewingOrder(data.order);
      }
    } catch (err) {
      setLoadError(
        err instanceof Error
          ? err.message
          : 'Impossible de modifier le statut.',
      );
    }
  };

  const handleDeleteOrder = async (id: number) => {
    const res = await authFetch(`/api/orders/${id}`, { method: 'DELETE' });
    const data = (await res.json()) as { error?: string };
    if (!res.ok) {
      throw new Error(data.error ?? 'Impossible de supprimer la commande.');
    }
    setOrders((prev) => prev.filter((o) => o.id !== id));
    if (viewingOrder?.id === id) setViewingOrder(null);
  };

  const handleQuickExpeditionChange = async (
    id: number,
    expeditionStatus: ExpeditionStatus,
  ) => {
    const res = await authFetch(`/api/orders/${id}/expedition`, {
      method: 'PATCH',
      body: JSON.stringify({ expeditionStatus }),
    });
    const data = (await res.json()) as { order?: Order; error?: string };
    if (!res.ok || !data.order) {
      throw new Error(
        data.error ?? "Impossible de changer le statut d'expédition.",
      );
    }
    setOrders((prev) => prev.map((o) => (o.id === id ? data.order! : o)));
    if (viewingOrder?.id === id) setViewingOrder(data.order);
  };

  const handleSaveSettings = async (next: BusinessSettings) => {
    const res = await authFetch('/api/settings', {
      method: 'PUT',
      body: JSON.stringify(next),
    });
    const data = (await res.json()) as {
      settings?: BusinessSettings;
      error?: string;
    };
    if (!res.ok || !data.settings) {
      throw new Error(
        data.error ?? "Impossible d'enregistrer les paramètres.",
      );
    }
    setSettings(data.settings);
  };

  const handleResetDemo = async () => {
    const res = await authFetch('/api/orders/reset-demo', { method: 'POST' });
    const data = (await res.json()) as { orders?: Order[]; error?: string };
    if (!res.ok || !data.orders) {
      throw new Error(
        data.error ??
          'Impossible de réinitialiser les commandes de démonstration.',
      );
    }
    setOrders(data.orders);
    setActiveSection('commandes');
    setCurrentPage(1);
  };

  // Actions Backoffice Utilisateurs
  const handleCreateUser = async (input: UserCreateInput) => {
    const res = await authFetch('/api/users', {
      method: 'POST',
      body: JSON.stringify(input),
    });
    const data = (await res.json()) as { user?: BackofficeUser; error?: string };
    if (!res.ok || !data.user) {
      throw new Error(data.error ?? "Impossible de créer l'utilisateur.");
    }
    setUsers((prev) => [...prev, data.user!]);
  };

  const handleUpdateUser = async (id: number, input: UserUpdateInput) => {
    const res = await authFetch(`/api/users/${id}`, {
      method: 'PUT',
      body: JSON.stringify(input),
    });
    const data = (await res.json()) as { user?: BackofficeUser; error?: string };
    if (!res.ok || !data.user) {
      throw new Error(data.error ?? "Impossible de modifier l'utilisateur.");
    }
    setUsers((prev) => prev.map((u) => (u.id === id ? data.user! : u)));
    if (currentUser?.id === id) {
      setCurrentUser(data.user);
    }
  };

  const handleToggleUserStatus = async (id: number, nextActive: boolean) => {
    const res = await authFetch(`/api/users/${id}/status`, {
      method: 'PATCH',
      body: JSON.stringify({ isActive: nextActive }),
    });
    const data = (await res.json()) as { user?: BackofficeUser; error?: string };
    if (!res.ok || !data.user) {
      throw new Error(data.error ?? 'Impossible de modifier le statut.');
    }
    setUsers((prev) => prev.map((u) => (u.id === id ? data.user! : u)));
  };

  const handleDeleteUser = async (id: number) => {
    const res = await authFetch(`/api/users/${id}`, { method: 'DELETE' });
    const data = (await res.json()) as { error?: string };
    if (!res.ok) {
      throw new Error(data.error ?? "Impossible de supprimer l'utilisateur.");
    }
    setUsers((prev) => prev.filter((u) => u.id !== id));
  };

  if (authChecking) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-[#FAF8F5]">
        <div className="text-sm font-medium text-[#7A6E61]">
          Chargement d&apos;Embalia...
        </div>
      </div>
    );
  }

  if (!currentUser) {
    return (
      <LoginPage
        needsInitialSetup={needsInitialSetup}
        onAuthenticated={handleAuthenticated}
      />
    );
  }

  const { lang } = useI18n();
  const meta = SECTION_META[activeSection][lang];

  return (
    <div className="flex min-h-screen bg-[#FAF8F5] text-[#231E19]">
      <Sidebar
        activeSection={activeSection}
        onSelectSection={setActiveSection}
        mobileOpen={mobileMenuOpen}
        onCloseMobile={() => setMobileMenuOpen(false)}
        companyName={settings.companyName}
        tagline={settings.tagline}
        onOpenSessionInfo={() => void handleLogout()}
      />

      <div className="flex min-w-0 flex-1 flex-col">
        {/* En-tête supérieur */}
        <header className="border-b border-[#EFE7DA] bg-[#FAF8F5] px-4 py-3.5 sm:px-6">
          <div className="flex items-center justify-between gap-3">
            <div className="flex min-w-0 items-center gap-3">
              <button
                type="button"
                onClick={() => setMobileMenuOpen(true)}
                aria-label="Ouvrir le menu de navigation"
                className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border border-[#E6DDD0] bg-white text-[#3C332B] hover:bg-[#F3EDE4] lg:hidden"
              >
                <Menu className="h-5 w-5" />
              </button>
              <div className="min-w-0">
                <h1 className="truncate text-xl font-bold tracking-tight text-[#231E19] sm:text-[26px] leading-tight">
                  {meta.title}
                </h1>
                <p className="mt-0.5 truncate text-xs sm:text-sm text-[#6E6256]">
                  {meta.subtitle}
                </p>
              </div>
            </div>

            <div className="flex shrink-0 items-center gap-2.5 sm:gap-3">
              <LanguageSwitcher compact />
              <div className="hidden items-center gap-2 text-sm font-medium text-[#4E453B] md:flex">
                <Calendar className="h-4 w-4 text-[#8F652A]" aria-hidden="true" />
                <span>{lang === 'ar' ? 'اليوم :' : 'Aujourd’hui :'} {formatToday(lang)}</span>
              </div>

              <a
                href="https://embalia.vercel.app/"
                target="_blank"
                rel="noopener noreferrer"
                title="Voir le site web Embalia"
                className="inline-flex items-center gap-1.5 rounded-xl border border-[#DFD2BD] bg-white px-2.5 py-1.5 sm:px-3 text-xs sm:text-sm font-semibold text-[#8A6229] transition-colors hover:bg-[#F5EFE6]"
              >
                <Globe className="h-4 w-4 shrink-0 text-[#9E7234]" aria-hidden="true" />
                <span className="hidden sm:inline">Voir le site web</span>
                <ExternalLink className="h-3.5 w-3.5 shrink-0 text-[#9E7234]" aria-hidden="true" />
              </a>

              <div className="relative">
                <button
                  type="button"
                  onClick={() => setProfileMenuOpen((v) => !v)}
                  aria-expanded={profileMenuOpen}
                  aria-label={`Menu ${currentUser.fullName}`}
                  className="flex items-center gap-2 rounded-full border border-[#E6DDD0] bg-white py-1.5 pl-1.5 pr-2.5 sm:pr-3 text-sm font-semibold text-[#231E19] transition-colors hover:bg-[#F5EFE6] cursor-pointer"
                >
                  <span className="flex h-7 w-7 items-center justify-center rounded-full bg-[#A57A3B] text-xs font-bold text-white">
                    {currentUser.fullName.slice(0, 1).toUpperCase()}
                  </span>
                  <span className="hidden sm:inline max-w-[140px] truncate">
                    {currentUser.fullName}
                  </span>
                  <ChevronDown className="h-4 w-4 text-[#7D6E5D]" />
                </button>

                {profileMenuOpen && (
                  <div className="absolute end-0 z-30 mt-2 w-56 rounded-xl border border-[#E6DDD0] bg-white p-1.5 shadow-lg">
                    <div className="border-b border-[#F2ECE2] px-3 py-2">
                      <p className="truncate text-xs font-bold text-[#231E19]">
                        {currentUser.fullName}
                      </p>
                      <p className="truncate text-[11px] text-[#7A6E61]">
                        {currentUser.email} · {currentUser.role}
                      </p>
                    </div>
                    <a
                      href="https://embalia.vercel.app/"
                      target="_blank"
                      rel="noopener noreferrer"
                      onClick={() => setProfileMenuOpen(false)}
                      className="mt-1 flex w-full items-center justify-between rounded-lg px-3 py-2 text-left text-sm font-medium text-[#8A6229] hover:bg-[#F5EFE6]"
                    >
                      <span>{lang === 'ar' ? 'زيارة الموقع' : 'Voir le site web'}</span>
                      <ExternalLink className="h-3.5 w-3.5" />
                    </a>
                    <button
                      type="button"
                      onClick={() => {
                        setActiveSection('utilisateurs');
                        setProfileMenuOpen(false);
                      }}
                      className="block w-full rounded-lg px-3 py-2 text-left text-sm font-medium text-[#3C332B] hover:bg-[#F5EFE6]"
                    >
                      {lang === 'ar' ? 'مستخدمو الإدارة' : 'Utilisateurs backoffice'}
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        setActiveSection('parametres');
                        setProfileMenuOpen(false);
                      }}
                      className="block w-full rounded-lg px-3 py-2 text-left text-sm font-medium text-[#3C332B] hover:bg-[#F5EFE6]"
                    >
                      {lang === 'ar' ? 'إعدادات الورشة' : 'Paramètres atelier'}
                    </button>
                    <button
                      type="button"
                      onClick={() => void handleLogout()}
                      className="block w-full rounded-lg px-3 py-2 text-left text-sm font-medium text-[#B93829] hover:bg-[#FCECE9]"
                    >
                      {lang === 'ar' ? 'تسجيل الخروج' : 'Se déconnecter'}
                    </button>
                  </div>
                )}
              </div>
            </div>
          </div>
        </header>

        {/* Contenu principal */}
        <main className="flex-1 px-4 py-4 sm:px-6 space-y-4">
          {loadError && (
            <div
              role="alert"
              className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-[#E8B4AE] bg-[#FDF2F0] px-4 py-3 text-sm text-[#A93529]"
            >
              <span>{loadError}</span>
              <button
                type="button"
                onClick={() => void fetchBackofficeData()}
                className="rounded-lg bg-white px-3 py-1.5 text-xs font-semibold text-[#A93529] border border-[#E8B4AE]"
              >
                Réessayer
              </button>
            </div>
          )}

          {(activeSection === 'commandes' || activeSection === 'dashboard') && (
            <KpiStrip
              stats={stats}
              activeStatusFilter={statusFilter}
              onFilterByStatus={(st) => {
                setActiveSection('commandes');
                handleStatusFilterChange(st);
              }}
              onOpenReports={() => setActiveSection('rapports')}
            />
          )}

          {activeSection === 'commandes' && (
            <div className="grid grid-cols-1 items-start gap-4 xl:grid-cols-[345px_minmax(0,1fr)]">
              <OrderFormCard
                defaultPrices={settings.defaultPrices}
                onCreateOrder={handleCreateOrder}
                isSubmitting={isSubmitting}
              />

              <OrdersTableCard
                orders={filteredOrders}
                totalCount={orders.length}
                searchQuery={searchQuery}
                onSearchChange={handleSearchChange}
                statusFilter={statusFilter}
                onStatusFilterChange={handleStatusFilterChange}
                currentPage={currentPage}
                pageSize={5}
                onPageChange={setCurrentPage}
                isLoading={isLoading}
                onViewOrder={setViewingOrder}
                onEditOrder={setEditingOrder}
                onDeleteOrder={setDeletingOrder}
                onQuickStatusChange={handleQuickStatusChange}
              />
            </div>
          )}

          {activeSection === 'dashboard' && (
            <DashboardOverview
              orders={orders}
              stats={stats}
              onGoToOrders={() => setActiveSection('commandes')}
              onViewOrder={setViewingOrder}
            />
          )}

          {activeSection === 'expedition' && (
            <ExpeditionView
              orders={orders}
              settings={settings}
              onExpeditionChange={handleQuickExpeditionChange}
            />
          )}

          {activeSection === 'clients' && <ClientsView orders={orders} />}

          {activeSection === 'utilisateurs' && (
            <UsersView
              users={users}
              currentUser={currentUser}
              canManageUsers={canManageUsers}
              isLoading={isLoadingUsers}
              onCreateUser={handleCreateUser}
              onUpdateUser={handleUpdateUser}
              onToggleStatus={handleToggleUserStatus}
              onDeleteUser={handleDeleteUser}
            />
          )}

          {activeSection === 'rapports' && (
            <ReportsView orders={orders} stats={stats} />
          )}

          {activeSection === 'parametres' && (
            <SettingsView
              settings={settings}
              onSaveSettings={handleSaveSettings}
              onResetDemo={handleResetDemo}
            />
          )}
        </main>
      </div>

      {viewingOrder && (
        <OrderDetailsModal
          order={viewingOrder}
          onClose={() => setViewingOrder(null)}
          onEdit={(o) => setEditingOrder(o)}
          onDelete={(o) => setDeletingOrder(o)}
          onStatusChange={handleQuickStatusChange}
        />
      )}

      {editingOrder && (
        <EditOrderModal
          order={editingOrder}
          onClose={() => setEditingOrder(null)}
          onSave={handleUpdateOrder}
        />
      )}

      {deletingOrder && (
        <DeleteOrderModal
          order={deletingOrder}
          onClose={() => setDeletingOrder(null)}
          onConfirm={handleDeleteOrder}
        />
      )}
    </div>
  );
}
