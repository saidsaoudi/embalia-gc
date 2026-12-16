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
            {lang === 'ar' ? 'تتبع التسليم' : 'Suivez les livraisons'}
          </h2>
          <p className="mt-1 text-xs text-[#7A6E61]">
            {lang === 'ar'
              ? 'حالة الشحن الحالية (Delivered, Pending, Returned)'
              : 'Répartition des commandes (Delivered, Pending, Returned)'}
          </p>

          <div className="mt-5 grid grid-cols-3 gap-2.5 text-xs">
            <div className="rounded-xl border border-[#CFEAD9] bg-[#EAF5EE] p-3">
              <span className="block font-medium text-[#247A4B]">Delivered</span>
              <span className="mt-1 block text-lg font-bold text-[#1D6B41] tabular-nums">
                {formatInteger(orders.filter((o) => o.expeditionStatus === 'Delivered').length)}
              </span>
            </div>
            <div className="rounded-xl border border-[#F0DCB0] bg-[#FDF4DE] p-3">
              <span className="block font-medium text-[#8F5B00]">Pending</span>
              <span className="mt-1 block text-lg font-bold text-[#8F5B00] tabular-nums">
                {formatInteger(orders.filter((o) => (o.expeditionStatus || 'Pending') === 'Pending').length)}
              </span>
            </div>
            <div className="rounded-xl border border-[#F2C2BE] bg-[#FDECEB] p-3">
              <span className="block font-medium text-[#A93529]">Returned</span>
              <span className="mt-1 block text-lg font-bold text-[#A93529] tabular-nums">
                {formatInteger(orders.filter((o) => o.expeditionStatus === 'Returned').length)}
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
  settings,
  onExpeditionChange,
}: {
  orders: Order[];
  settings: BusinessSettings;
  onExpeditionChange: (id: number, status: ExpeditionStatus) => Promise<void>;
}) {
  const { lang } = useI18n();
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState<ExpeditionStatus | 'Tous'>('Tous');
  const [currentPage, setCurrentPage] = useState(1);
  const pageSize = 5;
  const [invoiceOrder, setInvoiceOrder] = useState<Order | null>(null);

  const deliveredCount = orders.filter((o) => o.expeditionStatus === 'Delivered').length;
  const deliveredRevenue = orders
    .filter((o) => o.expeditionStatus === 'Delivered')
    .reduce((sum, o) => sum + o.total, 0);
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

  const totalPages = Math.max(1, Math.ceil(filtered.length / pageSize));
  const safePage = Math.min(currentPage, totalPages);
  const paginated = filtered.slice((safePage - 1) * pageSize, safePage * pageSize);

  const badgeStyles: Record<ExpeditionStatus, string> = {
    Pending: 'bg-[#FDF4DE] text-[#8F5B00] border-[#F0DCB0]',
    Delivered: 'bg-[#E6F4EC] text-[#1D6B41] border-[#BFE2CD]',
    Returned: 'bg-[#FDECEB] text-[#A93529] border-[#F2C2BE]',
  };

  return (
    <div className="space-y-4">
      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
        <div className="rounded-2xl border border-[#E6D5B8] bg-[#F3E9D8] p-4">
          <p className="text-xs font-medium text-[#8F652A]">
            {lang === 'ar' ? 'إجمالي رقم المعاملات' : "Chiffre d'affaires total"}
          </p>
          <p className="mt-1 text-2xl font-bold text-[#231E19] tabular-nums">
            {formatCurrencyDH(deliveredRevenue)}
          </p>
        </div>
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
              onChange={(e) => {
                setStatusFilter(e.target.value as ExpeditionStatus | 'Tous');
                setCurrentPage(1);
              }}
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
                onChange={(e) => {
                  setSearch(e.target.value);
                  setCurrentPage(1);
                }}
                placeholder={lang === 'ar' ? 'ابحث...' : 'Rechercher...'}
                className="w-full rounded-xl border border-[#E6DDD0] bg-[#FAF8F5] py-2 ps-9 pe-3 text-sm text-[#231E19] focus:border-[#A57A3B] focus:bg-white focus:outline-none"
              />
            </div>
          </div>
        </div>

        <div className="space-y-2.5 sm:hidden">
          {paginated.map((order) => {
            const exp = order.expeditionStatus || 'Pending';
            return (
              <div
                key={order.id}
                className="rounded-2xl border border-[#EFE7DA] bg-[#FCF9F4] p-3.5 space-y-2.5"
              >
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <p className="font-mono text-xs text-[#7A6E61]">{order.orderNumber}</p>
                    <p className="font-bold text-[#231E19]">{order.client}</p>
                    <p className="text-xs text-[#5C5145]">{order.phone} · {order.product}</p>
                  </div>
                  <span className="font-bold text-sm text-[#231E19] tabular-nums">
                    {formatCurrencyDH(order.total)}
                  </span>
                </div>
                <div className="flex items-center justify-between gap-2 pt-1 border-t border-[#EFE7DA]">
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
                  <button
                    type="button"
                    onClick={() => setInvoiceOrder(order)}
                    className="rounded-lg border border-[#DFD2BD] bg-white px-3 py-1 text-xs font-semibold text-[#8A6229] hover:bg-[#F3E9D8]"
                  >
                    {lang === 'ar' ? 'الفاتورة' : 'Facture'}
                  </button>
                </div>
              </div>
            );
          })}
        </div>

        <div className="hidden overflow-x-auto sm:block">
          <table className="w-full border-collapse text-start text-sm">
            <thead>
              <tr className="border-b border-[#EFE7DA] text-[12px] font-semibold text-[#7A6E61]">
                <th className="py-3 px-2 text-start">#</th>
                <th className="py-3 px-2 text-start">{lang === 'ar' ? 'العميل' : 'Client'}</th>
                <th className="py-3 px-2 text-start">{lang === 'ar' ? 'الهاتف' : 'Téléphone'}</th>
                <th className="py-3 px-2 text-start">{lang === 'ar' ? 'المنتج' : 'Produit'}</th>
                <th className="py-3 px-2 text-end">{lang === 'ar' ? 'المبلغ' : 'Total'}</th>
                <th className="py-3 px-2 text-start">{lang === 'ar' ? 'حالة الشحن' : 'Expédition'}</th>
                <th className="py-3 px-2 text-center">{lang === 'ar' ? 'الفاتورة' : 'Facture'}</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#F3ECE1]">
              {paginated.map((order) => {
                const exp = order.expeditionStatus || 'Pending';
                return (
                  <tr key={order.id} className="hover:bg-[#FCF9F4]">
                    <td className="py-3 px-2 font-mono text-xs text-[#7A6E61]">
                      {order.orderNumber}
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
                    <td className="py-3 px-2 text-center">
                      <button
                        type="button"
                        onClick={() => setInvoiceOrder(order)}
                        className="rounded-lg border border-[#DFD2BD] bg-[#FAF8F5] px-2.5 py-1 text-xs font-semibold text-[#8A6229] hover:bg-[#F3E9D8]"
                      >
                        {lang === 'ar' ? 'الفاتورة' : 'Facture'}
                      </button>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>

        {totalPages > 1 && (
          <div className="mt-4 flex flex-wrap items-center justify-between gap-2 border-t border-[#EFE7DA] pt-3 text-xs text-[#6E6256]">
            <span>
              {lang === 'ar'
                ? `صفحة ${safePage} من ${totalPages} (${filtered.length} طلب)`
                : `Page ${safePage} sur ${totalPages} (${filtered.length} commandes)`}
            </span>
            <div className="flex items-center gap-1">
              <button
                type="button"
                disabled={safePage <= 1}
                onClick={() => setCurrentPage((p) => Math.max(1, p - 1))}
                className="rounded-lg border border-[#E6DDD0] bg-white px-2.5 py-1 font-medium text-[#231E19] hover:bg-[#FAF8F5] disabled:opacity-45"
              >
                {lang === 'ar' ? 'السابق' : 'Précédent'}
              </button>
              <button
                type="button"
                disabled={safePage >= totalPages}
                onClick={() => setCurrentPage((p) => Math.min(totalPages, p + 1))}
                className="rounded-lg border border-[#E6DDD0] bg-white px-2.5 py-1 font-medium text-[#231E19] hover:bg-[#FAF8F5] disabled:opacity-45"
              >
                {lang === 'ar' ? 'التالي' : 'Suivant'}
              </button>
            </div>
          </div>
        )}
      </section>

      {invoiceOrder && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/45 p-4 backdrop-blur-[1px]"
          onClick={() => setInvoiceOrder(null)}
        >
          <div
            className="max-h-[90vh] w-full max-w-xl overflow-y-auto rounded-3xl border border-[#EAE2D6] bg-white p-6 shadow-xl"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-start justify-between border-b border-[#EFE7DA] pb-4">
              <div className="flex items-center gap-3">
                {settings.logoUrl ? (
                  <img
                    src={settings.logoUrl}
                    alt={settings.companyName}
                    className="h-14 w-14 rounded-xl border border-[#EAE2D6] object-contain p-1"
                  />
                ) : (
                  <div className="flex h-12 w-12 items-center justify-center rounded-xl bg-[#F3E9D8] text-lg font-bold text-[#8A6229]">
                    {settings.companyName.slice(0, 1)}
                  </div>
                )}
                <div>
                  <h3 className="text-lg font-bold text-[#231E19]">{settings.companyName}</h3>
                  <p className="text-xs text-[#6E6256]">{settings.tagline}</p>
                  <p className="text-xs text-[#6E6256]">
                    {settings.city} · {settings.phone}
                  </p>
                </div>
              </div>
              <div className="text-end">
                <p className="text-xs font-semibold uppercase text-[#9E7234]">
                  {lang === 'ar' ? 'فاتورة' : 'FACTURE'}
                </p>
                <p className="font-mono text-sm font-bold text-[#231E19]">
                  #{invoiceOrder.orderNumber}
                </p>
                <p className="text-xs text-[#7A6E61]">{formatDateFr(invoiceOrder.createdAt)}</p>
              </div>
            </div>

            {(settings.instagram || settings.facebook || settings.tiktok) && (
              <div className="mt-3 flex flex-wrap gap-3 text-xs text-[#6E6256]">
                {settings.instagram && <span>Instagram: {settings.instagram}</span>}
                {settings.facebook && <span>Facebook: {settings.facebook}</span>}
                {settings.tiktok && <span>TikTok: {settings.tiktok}</span>}
              </div>
            )}

            <div className="mt-4 rounded-xl border border-[#EFE7DA] bg-[#FAF8F5] p-3 text-sm">
              <p className="text-xs font-semibold text-[#7A6E61]">
                {lang === 'ar' ? 'العميل' : 'Client'}
              </p>
              <p className="font-bold text-[#231E19]">{invoiceOrder.client}</p>
              <p className="text-xs text-[#5C5145]">{invoiceOrder.phone}</p>
            </div>

            <div className="mt-4 overflow-x-auto">
              <table className="w-full text-start text-sm">
                <thead>
                  <tr className="border-b border-[#EFE7DA] text-xs text-[#7A6E61]">
                    <th className="py-2 text-start">{lang === 'ar' ? 'المنتج' : 'Produit'}</th>
                    <th className="py-2 text-start">{lang === 'ar' ? 'الكمية' : 'Qté'}</th>
                    <th className="py-2 text-end">{lang === 'ar' ? 'المجموع' : 'Total'}</th>
                  </tr>
                </thead>
                <tbody>
                  <tr className="border-b border-[#F3ECE1]">
                    <td className="py-2.5 font-medium text-[#231E19]">{invoiceOrder.product}</td>
                    <td className="py-2.5 tabular-nums">{formatInteger(invoiceOrder.quantity)}</td>
                    <td className="py-2.5 text-end font-bold tabular-nums">
                      {formatCurrencyDH(invoiceOrder.total)}
                    </td>
                  </tr>
                </tbody>
              </table>
            </div>

            <div className="mt-4 space-y-1.5 rounded-xl bg-[#FAF4EA] p-3.5 text-sm">
              <div className="flex justify-between">
                <span className="text-[#5C5145]">{lang === 'ar' ? 'المبلغ الإجمالي' : 'Total'}</span>
                <span className="font-bold text-[#231E19]">{formatCurrencyDH(invoiceOrder.total)}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-[#5C5145]">{lang === 'ar' ? 'المدفوع' : 'Avance payée'}</span>
                <span className="font-semibold text-[#247A4B]">
                  {formatCurrencyDH(invoiceOrder.advancePaid)}
                </span>
              </div>
              <div className="flex justify-between border-t border-[#E6D8C3] pt-1.5 font-bold">
                <span>{lang === 'ar' ? 'المبلغ المتبقي' : 'Reste à payer'}</span>
                <span className="text-[#9E7234]">{formatCurrencyDH(invoiceOrder.remainingPayment)}</span>
              </div>
            </div>

            <div className="mt-5 flex justify-end gap-2 print:hidden">
              <button
                type="button"
                onClick={() => window.print()}
                className="rounded-xl bg-[#A57A3B] px-4 py-2 text-sm font-semibold text-white hover:bg-[#8E672F]"
              >
                {lang === 'ar' ? 'طباعة' : 'Imprimer'}
              </button>
              <button
                type="button"
                onClick={() => setInvoiceOrder(null)}
                className="rounded-xl border border-[#E6DDD0] bg-white px-4 py-2 text-sm font-semibold text-[#5C5145] hover:bg-[#FAF8F5]"
              >
                {lang === 'ar' ? 'إغلاق' : 'Fermer'}
              </button>
            </div>
          </div>
        </div>
      )}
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

        <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
          <div>
            <label htmlFor="set-instagram" className="mb-1.5 block text-xs font-semibold text-[#5C5145]">
              Instagram
            </label>
            <input
              id="set-instagram"
              type="text"
              placeholder="@embalia.ma"
              value={form.instagram ?? ''}
              onChange={(e) => setForm({ ...form, instagram: e.target.value })}
              className="w-full rounded-xl border border-[#E6DDD0] bg-[#FAF8F5] px-3.5 py-2.5 text-sm"
            />
          </div>
          <div>
            <label htmlFor="set-facebook" className="mb-1.5 block text-xs font-semibold text-[#5C5145]">
              Facebook
            </label>
            <input
              id="set-facebook"
              type="text"
              placeholder="Embalia Packaging"
              value={form.facebook ?? ''}
              onChange={(e) => setForm({ ...form, facebook: e.target.value })}
              className="w-full rounded-xl border border-[#E6DDD0] bg-[#FAF8F5] px-3.5 py-2.5 text-sm"
            />
          </div>
          <div>
            <label htmlFor="set-tiktok" className="mb-1.5 block text-xs font-semibold text-[#5C5145]">
              TikTok
            </label>
            <input
              id="set-tiktok"
              type="text"
              placeholder="@embalia.ma"
              value={form.tiktok ?? ''}
              onChange={(e) => setForm({ ...form, tiktok: e.target.value })}
              className="w-full rounded-xl border border-[#E6DDD0] bg-[#FAF8F5] px-3.5 py-2.5 text-sm"
            />
          </div>
        </div>

        <div className="rounded-xl border border-[#EFE7DA] bg-[#FAF8F5] p-4">
          <label htmlFor="set-logo" className="mb-2 block text-xs font-semibold text-[#5C5145]">
            {lang === 'ar' ? 'شعار الشركة (Logo)' : 'Logo Embalia (pour les factures)'}
          </label>
          <div className="flex flex-wrap items-center gap-4">
            {form.logoUrl && (
              <img
                src={form.logoUrl}
                alt="Logo"
                className="h-14 w-14 rounded-xl border border-[#E6DDD0] bg-white object-contain p-1"
              />
            )}
            <input
              id="set-logo"
              type="file"
              accept="image/*"
              onChange={(e) => {
                const file = e.target.files?.[0];
                if (!file) return;
                const reader = new FileReader();
                reader.onload = () => {
                  if (typeof reader.result === 'string') {
                    setForm((prev) => ({ ...prev, logoUrl: reader.result as string }));
                  }
                };
                reader.readAsDataURL(file);
              }}
              className="text-xs text-[#5C5145] file:me-3 file:rounded-lg file:border-0 file:bg-[#E6DAC7] file:px-3 file:py-1.5 file:text-xs file:font-semibold file:text-[#231E19] hover:file:bg-[#DCCBB2]"
            />
            {form.logoUrl && (
              <button
                type="button"
                onClick={() => setForm((prev) => ({ ...prev, logoUrl: '' }))}
                className="rounded-lg border border-[#E8B4AE] bg-white px-2.5 py-1 text-xs font-semibold text-[#A93529] hover:bg-[#FDF2F0]"
              >
                {t('common.delete')}
              </button>
            )}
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
