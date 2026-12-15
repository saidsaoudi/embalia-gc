import { CheckCircle2, Clock, Coins, Settings, ShoppingBag } from 'lucide-react';
import type { DashboardStats, OrderStatus } from '../types/order';
import { formatCurrencyDH, formatInteger } from '../utils/orderMath';
import { useI18n } from '../i18n/I18nContext';

interface KpiStripProps {
  stats: DashboardStats;
  activeStatusFilter: OrderStatus | 'Tous';
  onFilterByStatus: (status: OrderStatus | 'Tous') => void;
  onOpenReports: () => void;
}

export function KpiStrip({
  stats,
  activeStatusFilter,
  onFilterByStatus,
  onOpenReports,
}: KpiStripProps) {
  const { t } = useI18n();
  const cards: Array<{
    id: string;
    label: string;
    value: string;
    icon: typeof ShoppingBag;
    cardBg: string;
    iconBg: string;
    iconColor: string;
    filterValue?: OrderStatus | 'Tous';
    onClick: () => void;
  }> = [
    {
      id: 'total',
      label: t('kpi.totalOrders'),
      value: formatInteger(stats.totalOrders),
      icon: ShoppingBag,
      cardBg: 'bg-white',
      iconBg: 'bg-[#EADCC4]',
      iconColor: 'text-[#8F652A]',
      filterValue: 'Tous',
      onClick: () => onFilterByStatus('Tous'),
    },
    {
      id: 'pending',
      label: t('status.En attente'),
      value: formatInteger(stats.pendingCount),
      icon: Clock,
      cardBg: 'bg-[#EEF6EF]',
      iconBg: 'bg-[#DCEEE0]',
      iconColor: 'text-[#2D7A47]',
      filterValue: 'En attente',
      onClick: () =>
        onFilterByStatus(
          activeStatusFilter === 'En attente' ? 'Tous' : 'En attente',
        ),
    },
    {
      id: 'production',
      label: t('kpi.inProgress'),
      value: formatInteger(stats.productionCount),
      icon: Settings,
      cardBg: 'bg-[#EDF3FB]',
      iconBg: 'bg-[#D7E6F7]',
      iconColor: 'text-[#2563A8]',
      filterValue: 'En production',
      onClick: () =>
        onFilterByStatus(
          activeStatusFilter === 'En production' ? 'Tous' : 'En production',
        ),
    },
    {
      id: 'completed',
      label: t('kpi.delivered'),
      value: formatInteger(stats.completedCount),
      icon: CheckCircle2,
      cardBg: 'bg-[#EAF5EE]',
      iconBg: 'bg-[#CFEAD9]',
      iconColor: 'text-[#247A4B]',
      filterValue: 'Terminée',
      onClick: () =>
        onFilterByStatus(
          activeStatusFilter === 'Terminée' ? 'Tous' : 'Terminée',
        ),
    },
    {
      id: 'sales',
      label: t('kpi.revenue'),
      value: formatCurrencyDH(stats.totalSales),
      icon: Coins,
      cardBg: 'bg-[#F3E9D8]',
      iconBg: 'bg-[#E6D5B8]',
      iconColor: 'text-[#8F652A]',
      onClick: onOpenReports,
    },
  ];

  return (
    <section
      aria-label="Indicateurs clés des commandes"
      className="grid grid-cols-2 gap-2.5 sm:gap-3 lg:grid-cols-5"
    >
      {cards.map((card) => {
        const Icon = card.icon;
        const isSelected =
          card.filterValue &&
          card.filterValue !== 'Tous' &&
          activeStatusFilter === card.filterValue;
        const spanMobile = card.id === 'sales' ? 'col-span-2 lg:col-span-1' : '';
        return (
          <button
            key={card.id}
            type="button"
            onClick={card.onClick}
            className={`group flex items-center gap-3 rounded-2xl border px-3.5 py-3 text-start transition-all focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#A57A3B] ${
              card.cardBg
            } ${spanMobile} ${
              isSelected
                ? 'border-[#A57A3B] ring-1 ring-[#A57A3B]'
                : 'border-[#EAE2D6] hover:border-[#D4C4AC]'
            }`}
          >
            <div
              className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-xl ${card.iconBg} ${card.iconColor}`}
            >
              <Icon className="h-5 w-5" />
            </div>
            <div className="min-w-0">
              <div className="tabular-nums text-[18px] sm:text-[21px] font-bold leading-tight text-[#231E19] truncate">
                {card.value}
              </div>
              <div className="mt-0.5 text-[12px] font-medium text-[#6C6155] truncate">
                {card.label}
              </div>
            </div>
          </button>
        );
      })}
    </section>
  );
}
