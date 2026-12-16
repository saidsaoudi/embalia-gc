import { useEffect, useState, type FormEvent } from 'react';
import { useI18n } from '../i18n/I18nContext';
import {
  ArrowRight,
  Check,
  Download,
  MessageCircle,
  Package,
  RotateCcw,
  Search,
  Users,
} from 'lucide-react';
import {
  EXPEDITION_STATUSES,
  PRODUCT_OPTIONS,
  type BusinessSettings,
  type DashboardStats,
  type ExpeditionStatus,
  type Order,
  type OrderProduct,
} from '../types/order';
import {
  aggregateClients,
  buildWhatsAppUrl,
  formatCurrencyDH,
  formatDateFr,
  formatInteger,
  formatOrderDimensionsSummary,
} from '../utils/orderMath';

export function DashboardOverview({
  orders,
  stats,
  onGoToOrders,
  onViewOrder,
}: {
  orders: Order[];
  stats: DashboardStats;
  onGoToOrders: () => void;
  onViewOrder: (order: Order) => void;
}) {
  const { lang } = useI18n();
  const collectionRate =
    stats.totalSales > 0
      ? Math.round((stats.totalAdvance / stats.totalSales) * 100)
      : 0;

  const productStats = PRODUCT_OPTIONS.map((product) => {
    const matching = orders.filter((o) => o.product === product);
    const revenue = matching.reduce((sum, o) => sum + o.total, 0);
    const qty = matching.reduce((sum, o) => sum + o.quantity, 0);
    return { product, count: matching.length, revenue, qty };
  });

  const recentOrders = orders.slice(0, 5);

  return (
    <div className="space-y-5">
      <div className="grid grid-cols-1 gap-5 lg:grid-cols-3">
        <div className="rounded-2xl border border-[#EAE2D6] bg-white p-6">
          <h2 className="text-base font-bold text-[#231E19]">
            {lang === 'ar' ? 'متابعة التحصيلات' : 'Suivi des encaissements'}
          </h2>
          <p className="mt-1 text-xs text-[#7A6E61]">
            {lang === 'ar'
              ? 'التسبيقات المستلمة مقارنة بإجمالي رقم المعاملات'
              : "Avances reçues par rapport au chiffre d'affaires total"}
          </p>

          <div className="mt-5 space-y-3">
            <div className="flex items-baseline justify-between">
              <span className="text-sm text-[#5C5145]">{lang === 'ar' ? 'المحصّل' : 'Encaissé'}</span>
              <span className="text-lg font-bold text-[#247A4B] tabular-nums">
                {formatCurrencyDH(stats.totalAdvance)}
              </span>
            </div>
            <div className="h-2.5 w-full overflow-hidden rounded-full bg-[#EFE7DA]">
              <div
                className="h-full rounded-full bg-[#A57A3B] transition-all"
                style={{ width: `${Math.min(100, collectionRate)}%` }}
              />
            </div>
            <div className="flex items-baseline justify-between text-sm">
              <span className="text-[#5C5145]">{lang === 'ar' ? 'المتبقي للتحصيل' : 'Reste à encaisser'}</span>
              <span className="font-bold text-[#9E7234] tabular-nums">
                {formatCurrencyDH(stats.totalRemaining)}
              </span>
            </div>
          </div>
        </div>

        <div className="rounded-2xl border border-[#EAE2D6] bg-white p-6 lg:col-span-2">
          <div className="flex items-center justify-between">
            <div>
              <h2 className="text-base font-bold text-[#231E19]">
                {lang === 'ar' ? 'الأداء حسب نوع التغليف' : "Performance par type d'emballage"}
              </h2>
              <p className="mt-1 text-xs text-[#7A6E61]">
                {lang === 'ar' ? 'الحجم ورقم المعاملات الإجمالي' : "Volume et chiffre d'affaires cumulé"}
              </p>
            </div>
            <Package className="h-5 w-5 text-[#9E7234]" />
          </div>

          <div className="mt-4 grid grid-cols-1 gap-3 sm:grid-cols-2">
            {productStats.map((item) => (
              <div
                key={item.product}
                className="flex items-center justify-between rounded-xl border border-[#EDE5D9] bg-[#FAF8F5] px-4 py-3"
              >
                <div>
                  <p className="text-sm font-bold text-[#231E19]">
                    {item.product}
                  </p>
                  <p className="text-xs text-[#7A6E61] tabular-nums">
                    {item.count} cmd · {formatInteger(item.qty)} pcs
                  </p>
                </div>
                <span className="text-sm font-bold text-[#8F652A] tabular-nums">
                  {formatCurrencyDH(item.revenue)}
                </span>
              </div>
            ))}
          </div>
        </div>
      </div>

      <div className="rounded-2xl border border-[#EAE2D6] bg-white p-6">
        <div className="mb-4 flex items-center justify-between">
          <h2 className="text-base font-bold text-[#231E19]">
            {lang === 'ar' ? 'آخر الطلبات المسجلة' : 'Dernières commandes enregistrées'}
          </h2>
          <button
            type="button"
            onClick={onGoToOrders}
            className="inline-flex items-center gap-1.5 text-sm font-semibold text-[#9E7234] hover:text-[#7D5824]"
          >
            <span>{lang === 'ar' ? 'إدارة جميع الطلبات' : 'Gérer toutes les commandes'}</span>
            <ArrowRight className="h-4 w-4" />
          </button>
        </div>

        <div className="divide-y divide-[#F2ECE2]">
          {recentOrders.map((order) => (
            <div
              key={order.id}
              className="flex flex-wrap items-center justify-between gap-3 py-3"
            >
              <div>
                <p className="text-sm font-bold text-[#231E19]">
                  {order.orderNumber} · {order.client}
                </p>
                <p className="text-xs text-[#7A6E61]">
                  {order.product} · {formatInteger(order.quantity)} pcs ·{' '}
                  {order.status}
                </p>
              </div>
              <div className="flex items-center gap-3">
                <span className="text-sm font-bold text-[#231E19] tabular-nums">
                  {formatCurrencyDH(order.total)}
                </span>
                <button
                  type="button"
                  onClick={() => onViewOrder(order)}
                  className="rounded-lg border border-[#E6DDD0] bg-[#FAF8F5] px-3 py-1.5 text-xs font-semibold text-[#4E453B] hover:bg-[#EFE7DA]"
                >
                  {lang === 'ar' ? 'التفاصيل' : 'Détails'}
                </button>
              </div>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}

export function ExpeditionView({
  orders,
  onExpeditionChange,
}: {
  orders: Order[];
  onExpeditionChange: (id: number, status: ExpeditionStatus) => Promise<void>;
}) {
  const { lang } = useI18n();
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState<ExpeditionStatus | 'Tous'>('Tous');

  const deliveredCount = orders.filter((o) => o.expeditionStatus === 'Delivered').length;
  const returnedCount = orders.filter((o) => o.expeditionStatus === 'Returned').length;
  const pendingCount = orders.filter((o) => (o.expeditionStatus || 'Pending') === 'Pending').length;

  const filtered = orders.filter((o) => {
    const exp = o.expeditionStatus || 'Pending';
    if (statusFilter !== 'Tous' && exp !== statusFilter) return false;
    const q = search.trim().toLowerCase();
    if (!q) return true;
    return (
      o.client.toLowerCase().includes(q) ||
      o.phone.toLowerCase().includes(q) ||
      o.orderNumber.toLowerCase().includes(q)
    );
  });

  const badgeStyles: Record<ExpeditionStatus, string> = {
    Pending: 'bg-[#FDF4DE] text-[#8F5B00] border-[#F0DCB0]',
    Delivered: 'bg-[#E6F4EC] text-[#1D6B41] border-[#BFE2CD]',
    Returned: 'bg-[#FDECEB] text-[#A93529] border-[#F2C2BE]',
  };

  return (
    <div className="space-y-4">
      <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
        <div className="rounded-2xl border border-[#CFEAD9] bg-[#EAF5EE] p-4">
          <p className="text-xs font-medium text-[#247A4B]">
            {lang === 'ar' ? 'تم التسليم (Delivered)' : 'Delivered'}
          </p>
          <p className="mt-1 text-2xl font-bold text-[#1D6B41] tabular-nums">
            {formatInteger(deliveredCount)}
          </p>
        </div>
        <div className="rounded-2xl border border-[#F0DCB0] bg-[#FDF4DE] p-4">
          <p className="text-xs font-medium text-[#8F5B00]">
            {lang === 'ar' ? 'قيد الانتظار (Pending)' : 'Pending'}
          </p>
          <p className="mt-1 text-2xl font-bold text-[#8F5B00] tabular-nums">
            {formatInteger(pendingCount)}
          </p>
        </div>
        <div className="rounded-2xl border border-[#F2C2BE] bg-[#FDECEB] p-4">
          <p className="text-xs font-medium text-[#A93529]">
            {lang === 'ar' ? 'مرتجع (Returned)' : 'Returned'}
          </p>
          <p className="mt-1 text-2xl font-bold text-[#A93529] tabular-nums">
            {formatInteger(returnedCount)}
          </p>
        </div>
      </div>

      <section className="rounded-2xl border border-[#EAE2D6] bg-white p-5 shadow-xs">
        <div className="mb-4 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <h2 className="text-lg font-bold text-[#231E19]">
              {lang === 'ar' ? 'إدارة الشحن' : 'Gestion des Expéditions'} ({filtered.length})
            </h2>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <select
              value={statusFilter}
              onChange={(e) => setStatusFilter(e.target.value as ExpeditionStatus | 'Tous')}
              className="rounded-xl border border-[#E6DDD0] bg-[#FAF8F5] px-3 py-2 text-sm text-[#231E19] focus:border-[#A57A3B] focus:outline-none"
            >
              <option value="Tous">{lang === 'ar' ? 'الكل' : 'Tous'}</option>
              {EXPEDITION_STATUSES.map((s) => (
                <option key={s} value={s}>
                  {s}
                </option>
              ))}
            </select>
            <div className="relative w-full sm:w-64">
              <Search className="pointer-events-none absolute start-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[#9B8E7F]" />
              <input
                type="search"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder={lang === 'ar' ? 'ابحث...' : 'Rechercher...'}
                className="w-full rounded-xl border border-[#E6DDD0] bg-[#FAF8F5] py-2 ps-9 pe-3 text-sm text-[#231E19] focus:border-[#A57A3B] focus:bg-white focus:outline-none"
              />
            </div>
          </div>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full border-collapse text-start text-sm">
            <thead>
              <tr className="border-b border-[#EFE7DA] text-[12px] font-semibold text-[#7A6E61]">
                <th className="py-3 px-2">#</th>
                <th className="py-3 px-2">{lang === 'ar' ? 'العميل' : 'Client'}</th>
                <th className="py-3 px-2">{lang === 'ar' ? 'الهاتف' : 'Téléphone'}</th>
                <th className="py-3 px-2">{lang === 'ar' ? 'المنتج' : 'Produit'}</th>
                <th className="py-3 px-2 text-end">{lang === 'ar' ? 'المبلغ' : 'Total'}</th>
                <th className="py-3 px-2">{lang === 'ar' ? 'حالة الشحن' : 'Expédition'}</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#F3ECE1]">
              {filtered.map((order) => {
                const exp = order.expeditionStatus || 'Pending';
                return (
                  <tr key={order.id} className="hover:bg-[#FCF9F4]">
                    <td className="py-3 px-2 font-mono text-xs text-[#7A6E61]">
                      #{order.orderNumber}
                    </td>
                    <td className="py-3 px-2 font-semibold text-[#231E19]">{order.client}</td>
                    <td className="py-3 px-2 tabular-nums text-[#5C5145]">{order.phone}</td>
                    <td className="py-3 px-2 text-[#5C5145]">{order.product}</td>
                    <td className="py-3 px-2 text-end font-bold text-[#231E19] tabular-nums">
                      {formatCurrencyDH(order.total)}
                    </td>
                    <td className="py-3 px-2">
                      <select
                        value={exp}
                        onChange={(e) =>
                          void onExpeditionChange(order.id, e.target.value as ExpeditionStatus)
                        }
                        className={`rounded-lg border px-2 py-1 text-xs font-semibold focus:outline-none cursor-pointer ${badgeStyles[exp]}`}
                      >
                        {EXPEDITION_STATUSES.map((s) => (
                          <option key={s} value={s} className="bg-white text-[#231E19]">
                            {s}
                          </option>
                        ))}
                      </select>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </section>
    </div>
  );
}

export function ClientsView({ orders }: { orders: Order[] }) {
  const { t, lang } = useI18n();
  const [search, setSearch] = useState('');
  const clients = aggregateClients(orders).filter(
    (c) =>
      c.name.toLowerCase().includes(search.toLowerCase()) ||
      c.phone.toLowerCase().includes(search.toLowerCase()),
  );

  return (
    <section className="rounded-2xl border border-[#EAE2D6] bg-white p-6">
      <div className="mb-5 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex items-center gap-2.5">
          <Users className="h-5 w-5 text-[#9E7234]" />
          <div>
            <h2 className="text-lg font-bold text-[#231E19]">
              {t('clients.title')} ({clients.length})
            </h2>
            <p className="text-xs text-[#7A6E61]">
              {lang === 'ar' ? 'ملخص تلقائي مبني على سجل الطلبات' : "Synthèse automatique basée sur l'historique des commandes"}
            </p>
          </div>
        </div>

        <div className="relative sm:w-72">
          <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[#8E8172]" />
          <input
            type="search"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder={lang === 'ar' ? 'تصفية العملاء...' : 'Filtrer les clients...'}
            className="w-full rounded-xl border border-[#E6DDD0] bg-[#FAF8F5] py-2 pl-9 pr-3 text-sm focus:border-[#A57A3B] focus:bg-white focus:outline-none"
          />
        </div>
      </div>

      {clients.length === 0 ? (
        <p className="py-8 text-center text-sm text-[#7A6E61]">
          Aucun client trouvé.
        </p>
      ) : (
        <div className="overflow-x-auto">
          <table className="w-full border-collapse text-left text-sm">
            <thead>
              <tr className="border-b border-[#EDE5D9] text-xs font-semibold text-[#6E6256]">
                <th className="py-3 pr-3">{lang === 'ar' ? 'العميل' : 'Client'}</th>
                <th className="py-3 px-3">{lang === 'ar' ? 'الهاتف' : 'Téléphone'}</th>
                <th className="py-3 px-3 text-right">{lang === 'ar' ? 'الطلبات' : 'Commandes'}</th>
                <th className="py-3 px-3 text-right">{lang === 'ar' ? 'إجمالي المشتريات' : 'Total achats'}</th>
                <th className="py-3 px-3 text-right">{lang === 'ar' ? 'المبلغ المتبقي' : 'Reste à payer'}</th>
                <th className="py-3 px-3">{lang === 'ar' ? 'آخر طلب' : 'Dernière commande'}</th>
                <th className="py-3 pl-3 text-right">{lang === 'ar' ? 'تواصل' : 'Contact'}</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#F2ECE2]">
              {clients.map((client) => {
                const waUrl = buildWhatsAppUrl(client.phone, client.name);
                return (
                  <tr key={`${client.name}-${client.phone}`} className="hover:bg-[#FAF7F2]">
                    <td className="py-3.5 pr-3 font-semibold text-[#231E19]">
                      {client.name}
                    </td>
                    <td className="py-3.5 px-3 text-[#544A3F] tabular-nums">
                      {client.phone}
                    </td>
                    <td className="py-3.5 px-3 text-right tabular-nums">
                      {client.ordersCount}
                    </td>
                    <td className="py-3.5 px-3 text-right font-bold tabular-nums">
                      {formatCurrencyDH(client.totalSpent)}
                    </td>
                    <td className="py-3.5 px-3 text-right font-semibold text-[#9E7234] tabular-nums">
                      {formatCurrencyDH(client.totalRemaining)}
                    </td>
                    <td className="py-3.5 px-3 text-[#665A4E] tabular-nums">
                      {formatDateFr(client.lastOrderDate)}
                    </td>
                    <td className="py-3.5 pl-3 text-right">
                      {waUrl && (
                        <a
                          href={waUrl}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="inline-flex items-center gap-1 rounded-lg bg-[#25A249] px-2.5 py-1 text-xs font-semibold text-white hover:bg-[#1E873C]"
                        >
                          <MessageCircle className="h-3.5 w-3.5" />
                          <span>WhatsApp</span>
                        </a>
                      )}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}
    </section>
  );
}

export function ReportsView({
  orders,
  stats,
}: {
  orders: Order[];
  stats: DashboardStats;
}) {
  const { lang } = useI18n();
  const exportCsv = () => {
    const headers = [
      'Numero',
      'Client',
      'Telephone',
      'Produit',
      'Dimensions',
      'Quantite',
      'Prix unitaire (DH)',
      'Total (DH)',
      'Avance payee (DH)',
      'Reste a payer (DH)',
      'Statut',
      'Date',
    ];
    const rows = orders.map((o) => [
      o.orderNumber,
      `"${o.client.replace(/"/g, '""')}"`,
      `"${o.phone}"`,
      `"${o.product}"`,
      `"${formatOrderDimensionsSummary(o).replace(/"/g, '""')}"`,
      o.quantity,
      o.unitPrice,
      o.total,
      o.advancePaid,
      o.remainingPayment,
      `"${o.status}"`,
      formatDateFr(o.createdAt),
    ]);

    const csv = [headers.join(';'), ...rows.map((r) => r.join(';'))].join('\n');
    const blob = new Blob([`\uFEFF${csv}`], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = 'embalia-commandes.csv';
    link.click();
    URL.revokeObjectURL(url);
  };

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-4 rounded-2xl border border-[#EAE2D6] bg-white p-6">
        <div>
          <h2 className="text-lg font-bold text-[#231E19]">
            {lang === 'ar' ? 'التقارير المالية والإنتاج' : 'Rapports financiers & production'}
          </h2>
          <p className="text-xs text-[#7A6E61]">
            {lang === 'ar' ? 'تحليل شامل للمبيعات والمستحقات بالدرهم (DH)' : 'Analyse complète des ventes et créances en Dirhams (DH)'}
          </p>
        </div>
        <button
          type="button"
          onClick={exportCsv}
          className="inline-flex items-center gap-2 rounded-xl bg-[#A57A3B] px-4 py-2.5 text-sm font-semibold text-white hover:bg-[#8E672F] cursor-pointer"
        >
          <Download className="h-4 w-4" />
          <span>{lang === 'ar' ? 'تصدير CSV' : 'Exporter en CSV'}</span>
        </button>
      </div>

      <div className="grid grid-cols-1 gap-4 md:grid-cols-3">
        <div className="rounded-2xl border border-[#EAE2D6] bg-white p-5">
          <span className="text-xs font-semibold text-[#7A6E61]">
            {lang === 'ar' ? 'إجمالي رقم المعاملات' : "Chiffre d'affaires total"}
          </span>
          <p className="mt-2 text-2xl font-bold text-[#231E19] tabular-nums">
            {formatCurrencyDH(stats.totalSales)}
          </p>
        </div>
        <div className="rounded-2xl border border-[#EAE2D6] bg-white p-5">
          <span className="text-xs font-semibold text-[#7A6E61]">
            {lang === 'ar' ? 'إجمالي التسبيقات المحصلة' : 'Total avances encaissées'}
          </span>
          <p className="mt-2 text-2xl font-bold text-[#247A4B] tabular-nums">
            {formatCurrencyDH(stats.totalAdvance)}
          </p>
        </div>
        <div className="rounded-2xl border border-[#EAE2D6] bg-white p-5">
          <span className="text-xs font-semibold text-[#7A6E61]">
            {lang === 'ar' ? 'الرصيد المتبقي للتحصيل' : 'Solde restant à percevoir'}
          </span>
          <p className="mt-2 text-2xl font-bold text-[#9E7234] tabular-nums">
            {formatCurrencyDH(stats.totalRemaining)}
          </p>
        </div>
      </div>

      <div className="rounded-2xl border border-[#EAE2D6] bg-white p-6">
        <h3 className="mb-4 text-base font-bold text-[#231E19]">
          {lang === 'ar' ? 'توزيع المبيعات حسب المنتج' : 'Répartition des ventes par produit'}
        </h3>
        <div className="space-y-3">
          {PRODUCT_OPTIONS.map((product) => {
            const productOrders = orders.filter((o) => o.product === product);
            const total = productOrders
              .filter((o) => o.expeditionStatus === 'Delivered')
              .reduce((s, o) => s + o.total, 0);
            const share =
              stats.totalSales > 0
                ? Math.round((total / stats.totalSales) * 100)
                : 0;
            return (
              <div key={product} className="space-y-1.5">
                <div className="flex items-center justify-between text-sm">
                  <span className="font-semibold text-[#231E19]">
                    {product} ({productOrders.length})
                  </span>
                  <span className="font-bold text-[#231E19] tabular-nums">
                    {formatCurrencyDH(total)} ({share}%)
                  </span>
                </div>
                <div className="h-2.5 w-full overflow-hidden rounded-full bg-[#F1EAE0]">
                  <div
                    className="h-full rounded-full bg-[#A57A3B]"
                    style={{ width: `${share}%` }}
                  />
                </div>
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
}

export function SettingsView({
  settings,
  onSaveSettings,
  onResetDemo,
}: {
  settings: BusinessSettings;
  onSaveSettings: (next: BusinessSettings) => Promise<void>;
  onResetDemo: () => Promise<void>;
}) {
  const { t, lang } = useI18n();
  const [form, setForm] = useState<BusinessSettings>(settings);
  const [saving, setSaving] = useState(false);
  const [resetting, setResetting] = useState(false);
  const [savedMsg, setSavedMsg] = useState<string | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  useEffect(() => {
    setForm(settings);
  }, [settings]);

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setSaving(true);
    setSavedMsg(null);
    setErrorMsg(null);
    try {
      await onSaveSettings(form);
      setSavedMsg('Paramètres enregistrés dans la base de données.');
      window.setTimeout(() => setSavedMsg(null), 3500);
    } catch (err) {
      setErrorMsg(
        err instanceof Error
          ? err.message
          : "Impossible d'enregistrer les paramètres.",
      );
    } finally {
      setSaving(false);
    }
  };

  const handleResetClick = async () => {
    setResetting(true);
    setErrorMsg(null);
    try {
      await onResetDemo();
    } catch (err) {
      setErrorMsg(
        err instanceof Error
          ? err.message
          : 'Impossible de restaurer les commandes de démonstration.',
      );
    } finally {
      setResetting(false);
    }
  };

  const updatePrice = (product: OrderProduct, val: string) => {
    setForm((prev) => ({
      ...prev,
      defaultPrices: {
        ...prev.defaultPrices,
        [product]: Number(val) || 0,
      },
    }));
  };

  return (
    <div className="grid grid-cols-1 gap-5 lg:grid-cols-3">
      <form
        onSubmit={handleSubmit}
        className="rounded-2xl border border-[#EAE2D6] bg-white p-6 space-y-5 lg:col-span-2"
      >
        <div>
          <h2 className="text-lg font-bold text-[#231E19]">
            {t('settings.title')}
          </h2>
          <p className="text-xs text-[#7A6E61]">
            {lang === 'ar' ? 'هوية العلامة التجارية وأسعار الوحدة الافتراضية المقترحة' : 'Identité de la marque et tarifs unitaires suggérés par défaut'}
          </p>
        </div>

        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <div>
            <label
              htmlFor="set-company"
              className="mb-1 block text-xs font-semibold text-[#3C332B]"
            >
              Nom commercial
            </label>
            <input
              id="set-company"
              type="text"
              value={form.companyName}
              onChange={(e) => setForm({ ...form, companyName: e.target.value })}
              className="w-full rounded-xl border border-[#E6DDD0] bg-[#FAF8F5] px-3.5 py-2.5 text-sm"
            />
          </div>
          <div>
            <label
              htmlFor="set-tagline"
              className="mb-1 block text-xs font-semibold text-[#3C332B]"
            >
              Slogan
            </label>
            <input
              id="set-tagline"
              type="text"
              value={form.tagline}
              onChange={(e) => setForm({ ...form, tagline: e.target.value })}
              className="w-full rounded-xl border border-[#E6DDD0] bg-[#FAF8F5] px-3.5 py-2.5 text-sm"
            />
          </div>
          <div>
            <label
              htmlFor="set-city"
              className="mb-1 block text-xs font-semibold text-[#3C332B]"
            >
              Ville
            </label>
            <input
              id="set-city"
              type="text"
              value={form.city}
              onChange={(e) => setForm({ ...form, city: e.target.value })}
              className="w-full rounded-xl border border-[#E6DDD0] bg-[#FAF8F5] px-3.5 py-2.5 text-sm"
            />
          </div>
          <div>
            <label
              htmlFor="set-phone"
              className="mb-1 block text-xs font-semibold text-[#3C332B]"
            >
              Téléphone atelier
            </label>
            <input
              id="set-phone"
              type="text"
              value={form.phone}
              onChange={(e) => setForm({ ...form, phone: e.target.value })}
              className="w-full rounded-xl border border-[#E6DDD0] bg-[#FAF8F5] px-3.5 py-2.5 text-sm tabular-nums"
            />
          </div>
        </div>

        <div className="border-t border-[#F0E9DE] pt-4">
          <h3 className="mb-3 text-sm font-bold text-[#231E19]">
            {lang === 'ar' ? 'أسعار الوحدة الافتراضية (DH)' : 'Prix unitaires par défaut (DH)'}
          </h3>
          <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
            {PRODUCT_OPTIONS.map((product) => (
              <div key={product}>
                <label
                  htmlFor={`price-${product}`}
                  className="mb-1 block text-xs font-medium text-[#5C5145]"
                >
                  {product}
                </label>
                <input
                  id={`price-${product}`}
                  type="number"
                  min={0}
                  step="0.01"
                  value={form.defaultPrices[product]}
                  onChange={(e) => updatePrice(product, e.target.value)}
                  className="w-full rounded-xl border border-[#E6DDD0] bg-[#FAF8F5] px-3 py-2 text-sm font-semibold tabular-nums"
                />
              </div>
            ))}
          </div>
        </div>

        {errorMsg && (
          <p
            role="alert"
            className="rounded-xl bg-[#FDF2F0] px-3.5 py-2 text-xs font-medium text-[#A93529]"
          >
            {errorMsg}
          </p>
        )}

        {savedMsg && (
          <p className="rounded-xl bg-[#EEF7F1] px-3.5 py-2 text-xs font-medium text-[#226B3F]">
            {savedMsg}
          </p>
        )}

        <button
          type="submit"
          disabled={saving}
          className="inline-flex items-center gap-2 rounded-xl bg-[#A57A3B] px-5 py-2.5 text-sm font-semibold text-white hover:bg-[#8E672F] disabled:opacity-65 cursor-pointer"
        >
          <Check className="h-4 w-4" />
          <span>{saving ? t('common.loading') : t('common.save')}</span>
        </button>
      </form>

      <div className="rounded-2xl border border-[#EAE2D6] bg-white p-6 space-y-4">
        <h3 className="text-base font-bold text-[#231E19]">
          {lang === 'ar' ? 'قاعدة بيانات PostgreSQL' : 'Base de données PostgreSQL'}
        </h3>
        <p className="text-sm text-[#6E6256]">
          Vos commandes, comptes et paramètres sont enregistrés dans la base
          Neon PostgreSQL configurée pour l'application.
        </p>
        <button
          type="button"
          disabled={resetting}
          onClick={() => void handleResetClick()}
          className="inline-flex w-full items-center justify-center gap-2 rounded-xl border border-[#DECBB0] bg-[#FAF4EA] px-4 py-2.5 text-sm font-semibold text-[#7D5824] hover:bg-[#F3E9D8] disabled:opacity-65 cursor-pointer"
        >
          <RotateCcw className="h-4 w-4" />
          <span>
            {resetting
              ? 'Restauration...'
              : lang === 'ar'
                ? 'استعادة الطلبات التجريبية'
                : 'Restaurer les commandes de démonstration'}
          </span>
        </button>
      </div>
    </div>
  );
}
