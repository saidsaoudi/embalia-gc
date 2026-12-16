import {
  ChevronLeft,
  ChevronRight,
  Eye,
  Filter,
  MessageCircle,
  Pencil,
  Search,
  Trash2,
  X,
} from 'lucide-react';
import {
  EXPEDITION_STATUSES,
  ORDER_STATUSES,
  type ExpeditionStatus,
  type Order,
  type OrderStatus,
} from '../types/order';
import { useI18n } from '../i18n/I18nContext';
import {
  buildWhatsAppUrl,
  formatCurrencyDH,
  formatDateFr,
  formatInteger,
  formatOrderDimensionsSummary,
} from '../utils/orderMath';

interface OrdersTableCardProps {
  orders: Order[];
  totalCount: number;
  searchQuery: string;
  onSearchChange: (q: string) => void;
  statusFilter: OrderStatus | 'Tous';
  onStatusFilterChange: (status: OrderStatus | 'Tous') => void;
  currentPage: number;
  pageSize: number;
  onPageChange: (page: number) => void;
  isLoading: boolean;
  onViewOrder: (order: Order) => void;
  onEditOrder: (order: Order) => void;
  onDeleteOrder: (order: Order) => void;
  onQuickStatusChange: (orderId: number, nextStatus: OrderStatus) => Promise<void>;
  onQuickExpeditionChange: (
    orderId: number,
    nextStatus: ExpeditionStatus,
  ) => Promise<void>;
}

const EXPEDITION_SELECT_STYLES: Record<ExpeditionStatus, string> = {
  Pending: 'bg-[#FDF4DE] text-[#8F5B00] border-[#F0DCB0]',
  Delivered: 'bg-[#E6F4EC] text-[#1D6B41] border-[#BFE2CD]',
  Returned: 'bg-[#FDECEB] text-[#A93529] border-[#F2C2BE]',
};

const STATUS_SELECT_STYLES: Record<OrderStatus, string> = {
  'En attente': 'bg-[#FDF4DE] text-[#8F5B00] border-[#F0DCB0]',
  'En production': 'bg-[#E9F1FB] text-[#1F5699] border-[#C9DCF5]',
  'Terminée': 'bg-[#E6F4EC] text-[#1D6B41] border-[#BFE2CD]',
};

export function OrdersTableCard({
  orders,
  totalCount,
  searchQuery,
  onSearchChange,
  statusFilter,
  onStatusFilterChange,
  currentPage,
  pageSize,
  onPageChange,
  isLoading,
  onViewOrder,
  onEditOrder,
  onDeleteOrder,
  onQuickStatusChange,
  onQuickExpeditionChange,
}: OrdersTableCardProps) {
  const { t, lang } = useI18n();
  const totalFiltered = orders.length;
  const totalPages = Math.max(1, Math.ceil(totalFiltered / pageSize));
  const safePage = Math.min(currentPage, totalPages);
  const startIndex = (safePage - 1) * pageSize;
  const paginatedOrders = orders.slice(startIndex, startIndex + pageSize);

  const showingFrom = totalFiltered === 0 ? 0 : startIndex + 1;
  const showingTo = Math.min(startIndex + pageSize, totalFiltered);

  const pageNumbers: number[] = [];
  for (let i = 1; i <= totalPages; i += 1) {
    if (
      i === 1 ||
      i === totalPages ||
      (i >= safePage - 1 && i <= safePage + 1)
    ) {
      pageNumbers.push(i);
    }
  }

  return (
    <section
      aria-labelledby="orders-list-heading"
      className="flex flex-col rounded-2xl border border-[#EAE2D6] bg-white p-4 sm:p-5"
    >
      <h2 id="orders-list-heading" className="sr-only">
        {t('orders.title')}
      </h2>

      {/* Barre de recherche et filtre statut */}
      <div className="mb-4 flex flex-col gap-3 sm:flex-row sm:items-center">
        <div className="relative flex-1">
          <Search
            className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-[#8E8172]"
            aria-hidden="true"
          />
          <input
            type="search"
            aria-label={t('orders.searchPlaceholder')}
            value={searchQuery}
            onChange={(e) => onSearchChange(e.target.value)}
            placeholder={t('orders.searchPlaceholder')}
            className="w-full rounded-xl border border-[#E6DDD0] bg-[#FAF8F5] py-2.5 pl-10 pr-9 text-sm text-[#231E19] placeholder:text-[#9C9082] focus:border-[#A57A3B] focus:bg-white focus:outline-none"
          />
          {searchQuery && (
            <button
              type="button"
              onClick={() => onSearchChange('')}
              aria-label="Effacer la recherche"
              className="absolute right-2.5 top-1/2 -translate-y-1/2 rounded-md p-1 text-[#7D6E5D] hover:bg-[#EAE2D6] hover:text-[#231E19]"
            >
              <X className="h-3.5 w-3.5" />
            </button>
          )}
        </div>

        <div className="relative shrink-0 sm:w-44">
          <Filter
            className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[#7D6E5D]"
            aria-hidden="true"
          />
          <select
            aria-label={t('orders.filterStatus')}
            value={statusFilter}
            onChange={(e) =>
              onStatusFilterChange(e.target.value as OrderStatus | 'Tous')
            }
            className="w-full rounded-xl border border-[#E6DDD0] bg-[#FAF8F5] py-2.5 pl-9 pr-3 text-sm font-medium text-[#231E19] focus:border-[#A57A3B] focus:bg-white focus:outline-none"
          >
            <option value="Tous">{t('common.all')}</option>
            {ORDER_STATUSES.map((st) => (
              <option key={st} value={st}>
                {st}
              </option>
            ))}
          </select>
        </div>
      </div>

      {/* État de chargement */}
      {isLoading ? (
        <div className="space-y-3 py-4" aria-label="Chargement des commandes">
          {[1, 2, 3, 4, 5].map((row) => (
            <div
              key={row}
              className="h-12 animate-pulse rounded-xl bg-[#F4EFE7]"
            />
          ))}
        </div>
      ) : paginatedOrders.length === 0 ? (
        <div className="flex flex-col items-center justify-center rounded-xl border border-dashed border-[#DFD4C4] bg-[#FAF8F5] px-6 py-12 text-center">
          <p className="text-base font-semibold text-[#231E19]">
            {totalCount === 0
              ? 'Aucune commande enregistrée pour le moment.'
              : 'Aucune commande ne correspond à votre recherche.'}
          </p>
          <p className="mt-1 text-sm text-[#7A6E61]">
            {totalCount === 0
              ? 'Utilisez le formulaire « Nouvelle commande » pour créer votre première commande.'
              : 'Essayez un autre nom de client, un autre numéro ou réinitialisez les filtres.'}
          </p>
          {(searchQuery || statusFilter !== 'Tous') && (
            <button
              type="button"
              onClick={() => {
                onSearchChange('');
                onStatusFilterChange('Tous');
              }}
              className="mt-4 rounded-xl border border-[#D8C8B0] bg-white px-4 py-2 text-sm font-semibold text-[#7A5928] hover:bg-[#F3E9D8]"
            >
              Réinitialiser les filtres
            </button>
          )}
        </div>
      ) : (
        <>
          {/* Tableau Desktop / Tablette */}
          <div className="hidden md:block overflow-x-auto">
            <table className="w-full border-collapse text-left">
              <thead>
                <tr className="border-b border-[#EDE5D9] text-[12px] font-semibold text-[#6E6256]">
                  <th className="py-2.5 pr-1.5 whitespace-nowrap">#</th>
                  <th className="py-2.5 px-1.5">{t('orders.col.client')}</th>
                  <th className="py-2.5 px-1.5 whitespace-nowrap">Téléphone</th>
                  <th className="py-2.5 px-1.5 whitespace-nowrap">{t('orders.col.products')}</th>
                  <th className="py-2.5 px-1.5 text-right whitespace-nowrap">
                    Qté
                  </th>
                  <th className="py-2.5 px-1.5 text-right whitespace-nowrap">
                    Total
                  </th>
                  <th className="py-2.5 px-1.5 whitespace-nowrap">{t('orders.col.status')}</th>
                  <th className="py-2.5 px-1.5 whitespace-nowrap">
                    {lang === 'ar' ? 'الشحن' : 'Expédition'}
                  </th>
                  <th className="py-2.5 px-1.5 whitespace-nowrap">Date</th>
                  <th className="py-2.5 pl-1.5 text-right whitespace-nowrap">
                    Actions
                  </th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#F2ECE2] text-[12.5px] text-[#231E19]">
                {paginatedOrders.map((order) => {
                  const dimSummary = formatOrderDimensionsSummary(order);
                  return (
                  <tr
                    key={order.id}
                    className="transition-colors hover:bg-[#FAF7F2]"
                  >
                    <td className="py-3 pr-1.5 font-semibold text-[#5C4E41] tabular-nums whitespace-nowrap">
                      {order.orderNumber}
                    </td>
                    <td className="py-3 px-1.5 font-semibold text-[#231E19]">
                      <div className="max-w-[118px] truncate" title={order.client}>
                        {order.client}
                      </div>
                    </td>
                    <td className="py-3 px-1.5 text-[12px] text-[#544A3F] tabular-nums whitespace-nowrap">
                      {order.phone}
                    </td>
                    <td className="py-3 px-1.5 text-[#3D342C]">
                      <div className="whitespace-nowrap">{order.product}</div>
                      {dimSummary && (
                        <div
                          className="max-w-[125px] truncate text-[11px] font-medium text-[#8A6229] tabular-nums"
                          title={dimSummary}
                        >
                          {dimSummary}
                        </div>
                      )}
                    </td>
                    <td className="py-3 px-1.5 text-right font-medium tabular-nums whitespace-nowrap">
                      {formatInteger(order.quantity)}
                    </td>
                    <td className="py-3 px-1.5 text-right font-bold text-[#231E19] tabular-nums whitespace-nowrap">
                      {formatCurrencyDH(order.total)}
                    </td>
                    <td className="py-3 px-1.5 whitespace-nowrap">
                      <select
                        aria-label={`Statut de la commande ${order.orderNumber}`}
                        value={order.status}
                        onChange={(e) =>
                          onQuickStatusChange(
                            order.id,
                            e.target.value as OrderStatus,
                          )
                        }
                        className={`rounded-lg border px-2 py-1 text-[11.5px] font-semibold focus:outline-none cursor-pointer ${
                          STATUS_SELECT_STYLES[order.status]
                        }`}
                      >
                        {ORDER_STATUSES.map((st) => (
                          <option key={st} value={st} className="bg-white text-[#231E19]">
                            {st}
                          </option>
                        ))}
                      </select>
                    </td>
                    <td className="py-3 px-1.5 whitespace-nowrap">
                      <select
                        aria-label={`Expédition de la commande ${order.orderNumber}`}
                        value={order.expeditionStatus || 'Pending'}
                        onChange={(e) =>
                          onQuickExpeditionChange(
                            order.id,
                            e.target.value as ExpeditionStatus,
                          )
                        }
                        className={`rounded-lg border px-2 py-1 text-[11.5px] font-semibold focus:outline-none cursor-pointer ${
                          EXPEDITION_SELECT_STYLES[order.expeditionStatus || 'Pending']
                        }`}
                      >
                        {EXPEDITION_STATUSES.map((s) => (
                          <option key={s} value={s} className="bg-white text-[#231E19]">
                            {lang === 'ar'
                              ? s === 'Delivered'
                                ? 'تم التسليم'
                                : s === 'Returned'
                                  ? 'مرتجع'
                                  : 'قيد الانتظار'
                              : s}
                          </option>
                        ))}
                      </select>
                    </td>
                    <td className="py-3 px-1.5 text-[12px] text-[#665A4E] tabular-nums whitespace-nowrap">
                      {formatDateFr(order.createdAt)}
                    </td>
                    <td className="py-3 pl-1.5 text-right whitespace-nowrap">
                      <div className="inline-flex items-center justify-end gap-0.5">
                        <button
                          type="button"
                          onClick={() => onViewOrder(order)}
                          aria-label={`Voir les détails de ${order.orderNumber}`}
                          title="Voir détails"
                          className="rounded-lg p-1 text-[#5D5246] transition-colors hover:bg-[#EFE7DA] hover:text-[#231E19] cursor-pointer"
                        >
                          <Eye className="h-4 w-4" />
                        </button>
                        <button
                          type="button"
                          onClick={() => onEditOrder(order)}
                          aria-label={`Modifier ${order.orderNumber}`}
                          title="Modifier"
                          className="rounded-lg p-1 text-[#5D5246] transition-colors hover:bg-[#EFE7DA] hover:text-[#8F652A] cursor-pointer"
                        >
                          <Pencil className="h-4 w-4" />
                        </button>
                        <button
                          type="button"
                          onClick={() => onDeleteOrder(order)}
                          aria-label={`Supprimer ${order.orderNumber}`}
                          title="Supprimer"
                          className="rounded-lg p-1 text-[#5D5246] transition-colors hover:bg-[#FCECE9] hover:text-[#B93829] cursor-pointer"
                        >
                          <Trash2 className="h-4 w-4" />
                        </button>
                      </div>
                    </td>
                  </tr>
                  );
                })}
              </tbody>
            </table>
          </div>

          {/* Cartes Mobile */}
          <div className="space-y-3 md:hidden">
            {paginatedOrders.map((order) => {
              const waUrl = buildWhatsAppUrl(
                order.phone,
                order.client,
                order.orderNumber,
              );
              const dimSummary = formatOrderDimensionsSummary(order);
              return (
                <article
                  key={order.id}
                  className="rounded-xl border border-[#EAE2D6] bg-[#FAF8F5] p-4 space-y-3"
                >
                  <div className="flex items-start justify-between gap-3">
                    <div className="min-w-0">
                      <div className="text-xs font-semibold text-[#8F652A] tabular-nums">
                        {order.orderNumber} · {formatDateFr(order.createdAt)}
                      </div>
                      <h3 className="mt-0.5 text-base font-bold text-[#231E19] truncate">
                        {order.client}
                      </h3>
                      <div className="mt-0.5 flex items-center gap-2 text-xs text-[#665A4E] tabular-nums">
                        <span>{order.phone}</span>
                        {waUrl && (
                          <a
                            href={waUrl}
                            target="_blank"
                            rel="noopener noreferrer"
                            aria-label={`WhatsApp ${order.client}`}
                            className="inline-flex items-center gap-1 text-[#25A249] font-medium"
                          >
                            <MessageCircle className="h-3.5 w-3.5" />
                            <span>WhatsApp</span>
                          </a>
                        )}
                      </div>
                    </div>
                    <select
                      aria-label={`Statut de la commande ${order.orderNumber}`}
                      value={order.status}
                      onChange={(e) =>
                        onQuickStatusChange(
                          order.id,
                          e.target.value as OrderStatus,
                        )
                      }
                      className={`shrink-0 rounded-lg border px-2 py-1 text-xs font-semibold ${
                        STATUS_SELECT_STYLES[order.status]
                      }`}
                    >
                      {ORDER_STATUSES.map((st) => (
                        <option key={st} value={st} className="bg-white text-[#231E19]">
                          {st}
                        </option>
                      ))}
                    </select>
                  </div>

                  <div className="grid grid-cols-3 gap-2 border-t border-[#E8DFD1] pt-2.5 text-xs">
                    <div>
                      <span className="block text-[#7A6E61]">{t('orders.col.products')}</span>
                      <span className="font-semibold text-[#231E19]">
                        {order.product}
                      </span>
                      {dimSummary && (
                        <span className="block truncate text-[11px] font-medium text-[#8A6229] tabular-nums">
                          {dimSummary}
                        </span>
                      )}
                    </div>
                    <div>
                      <span className="block text-[#7A6E61]">Quantité</span>
                      <span className="font-semibold text-[#231E19] tabular-nums">
                        {formatInteger(order.quantity)}
                      </span>
                    </div>
                    <div className="text-right">
                      <span className="block text-[#7A6E61]">{t('orders.col.total')}</span>
                      <span className="font-bold text-[#231E19] tabular-nums">
                        {formatCurrencyDH(order.total)}
                      </span>
                    </div>
                  </div>

                  <div className="flex items-center justify-end gap-2 border-t border-[#E8DFD1] pt-2.5">
                    <button
                      type="button"
                      onClick={() => onViewOrder(order)}
                      className="inline-flex items-center gap-1.5 rounded-lg border border-[#E1D7C7] bg-white px-3 py-2 text-xs font-semibold text-[#3C332B]"
                    >
                      <Eye className="h-3.5 w-3.5" />
                      <span>Détails</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => onEditOrder(order)}
                      className="inline-flex items-center gap-1.5 rounded-lg border border-[#E1D7C7] bg-white px-3 py-2 text-xs font-semibold text-[#8F652A]"
                    >
                      <Pencil className="h-3.5 w-3.5" />
                      <span>Modifier</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => onDeleteOrder(order)}
                      aria-label={`Supprimer ${order.orderNumber}`}
                      className="inline-flex items-center gap-1.5 rounded-lg border border-[#F0C8C3] bg-white px-3 py-2 text-xs font-semibold text-[#B93829]"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  </div>
                </article>
              );
            })}
          </div>

          {/* Pied de pagination */}
          <div className="mt-5 flex flex-col items-center justify-between gap-3 border-t border-[#F0E9DE] pt-4 text-[13px] text-[#6E6256] sm:flex-row">
            <p className="tabular-nums">
              {lang === 'ar'
                ? `عرض ${showingFrom} إلى ${showingTo} من أصل ${totalFiltered} طلب`
                : `Affichage de ${showingFrom} à ${showingTo} sur ${totalFiltered} ${totalFiltered > 1 ? 'commandes' : 'commande'}`}
              {totalFiltered !== totalCount ? ` (${totalCount} au total)` : ''}
            </p>

            <div className="flex items-center gap-1.5">
              <button
                type="button"
                onClick={() => onPageChange(Math.max(1, safePage - 1))}
                disabled={safePage <= 1}
                aria-label="Page précédente"
                className="flex h-8 w-8 items-center justify-center rounded-lg border border-[#E6DDD0] bg-white text-[#544A3F] hover:bg-[#FAF6EF] disabled:cursor-not-allowed disabled:opacity-40"
              >
                <ChevronLeft className="h-4 w-4" />
              </button>

              {pageNumbers.map((page, idx) => {
                const prev = pageNumbers[idx - 1];
                const showEllipsis = prev && page - prev > 1;
                return (
                  <span key={page} className="inline-flex items-center gap-1.5">
                    {showEllipsis && (
                      <span className="px-1 text-[#9A8E80]">…</span>
                    )}
                    <button
                      type="button"
                      onClick={() => onPageChange(page)}
                      aria-label={`Page ${page}`}
                      aria-current={page === safePage ? 'page' : undefined}
                      className={`flex h-8 min-w-8 items-center justify-center rounded-lg px-2.5 text-xs font-semibold tabular-nums transition-colors ${
                        page === safePage
                          ? 'bg-[#A57A3B] text-white'
                          : 'border border-[#E6DDD0] bg-white text-[#4E453B] hover:bg-[#FAF6EF]'
                      }`}
                    >
                      {page}
                    </button>
                  </span>
                );
              })}

              <button
                type="button"
                onClick={() => onPageChange(Math.min(totalPages, safePage + 1))}
                disabled={safePage >= totalPages}
                aria-label="Page suivante"
                className="flex h-8 w-8 items-center justify-center rounded-lg border border-[#E6DDD0] bg-white text-[#544A3F] hover:bg-[#FAF6EF] disabled:cursor-not-allowed disabled:opacity-40"
              >
                <ChevronRight className="h-4 w-4" />
              </button>
            </div>
          </div>
        </>
      )}
    </section>
  );
}
