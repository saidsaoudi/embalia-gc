import {
  BarChart3,
  ExternalLink,
  Globe,
  Home,
  LogOut,
  Settings,
  ShoppingBag,
  Truck,
  UserCog,
  Users,
  X,
} from 'lucide-react';
import { BotanicalMottoCard, EmbaliaBrandMark } from './EmbaliaLogo';
import { useI18n } from '../i18n/I18nContext';
import type { TranslationKey } from '../i18n/translations';

export type NavSection =
  | 'dashboard'
  | 'commandes'
  | 'expedition'
  | 'clients'
  | 'utilisateurs'
  | 'rapports'
  | 'parametres';

interface SidebarProps {
  activeSection: NavSection;
  onSelectSection: (section: NavSection) => void;
  mobileOpen: boolean;
  onCloseMobile: () => void;
  companyName: string;
  tagline: string;
  onOpenSessionInfo: () => void;
}

const NAV_ITEMS: Array<{
  id: NavSection;
  labelKey: TranslationKey;
  fallbackLabel: string;
  icon: typeof Home;
}> = [
  { id: 'dashboard', labelKey: 'nav.dashboard', fallbackLabel: 'Dashboard', icon: Home },
  { id: 'commandes', labelKey: 'nav.orders', fallbackLabel: 'Commandes', icon: ShoppingBag },
  { id: 'expedition', labelKey: 'nav.expedition', fallbackLabel: 'Expédition', icon: Truck },
  { id: 'clients', labelKey: 'nav.clients', fallbackLabel: 'Clients', icon: Users },
  { id: 'utilisateurs', labelKey: 'nav.users', fallbackLabel: 'Utilisateurs', icon: UserCog },
  { id: 'rapports', labelKey: 'nav.stats', fallbackLabel: 'Rapports', icon: BarChart3 },
  { id: 'parametres', labelKey: 'nav.settings', fallbackLabel: 'Paramètres', icon: Settings },
];

export function Sidebar({
  activeSection,
  onSelectSection,
  mobileOpen,
  onCloseMobile,
  companyName,
  tagline,
  onOpenSessionInfo,
}: SidebarProps) {
  const { t, lang } = useI18n();
  const handleNavClick = (section: NavSection) => {
    onSelectSection(section);
    onCloseMobile();
  };

  const sidebarBody = (
    <div className="flex h-full flex-col justify-between bg-[#F3EDE4] px-4 py-6 text-[#231E19]">
      <div>
        <div className="relative flex items-center justify-center pb-7 pt-1">
          <EmbaliaBrandMark companyName={companyName} tagline={tagline} />
          <button
            type="button"
            onClick={onCloseMobile}
            aria-label={t('nav.closeMenu')}
            className="absolute end-0 top-0 rounded-lg p-2 text-[#6F6559] hover:bg-[#E7DEC9] lg:hidden"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <nav aria-label="Navigation principale" className="space-y-1.5">
          {NAV_ITEMS.map((item) => {
            const Icon = item.icon;
            const isActive = activeSection === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => handleNavClick(item.id)}
                aria-current={isActive ? 'page' : undefined}
                className={`flex w-full items-center gap-3 rounded-xl px-4 py-3 text-start text-[15px] transition-colors whitespace-nowrap ${
                  isActive
                    ? 'bg-[#E6DAC7] font-semibold text-[#231E19]'
                    : 'font-medium text-[#4E453B] hover:bg-[#ECE3D5] hover:text-[#231E19]'
                }`}
              >
                <Icon
                  className={`h-[18px] w-[18px] shrink-0 ${
                    isActive ? 'text-[#9E7234]' : 'text-[#5C5145]'
                  }`}
                />
                <span>{t(item.labelKey)}</span>
              </button>
            );
          })}
        </nav>
      </div>

      <div className="mt-6 space-y-2.5">
        <BotanicalMottoCard />
        <a
          href="https://embalia.vercel.app/"
          target="_blank"
          rel="noopener noreferrer"
          className="flex w-full items-center justify-between gap-2 rounded-xl border border-[#DFD2BD] bg-white/75 px-3 py-2.5 text-sm font-semibold text-[#8A6229] transition-colors hover:bg-white hover:text-[#6E4D1E]"
        >
          <span className="flex items-center gap-2.5">
            <Globe className="h-4 w-4 shrink-0 text-[#9E7234]" />
            <span>{lang === 'ar' ? 'زيارة الموقع' : 'Voir le site web'}</span>
          </span>
          <ExternalLink className="h-3.5 w-3.5 shrink-0 text-[#9E7234]" />
        </a>
        <button
          type="button"
          onClick={onOpenSessionInfo}
          className="flex w-full items-center gap-3 rounded-xl px-3 py-2.5 text-sm font-medium text-[#5A4F43] transition-colors hover:bg-[#ECE3D5] hover:text-[#231E19]"
        >
          <LogOut className="h-4 w-4 shrink-0 text-[#7A6D5E]" />
          <span>{t('nav.logout')}</span>
        </button>
      </div>
    </div>
  );

  return (
    <>
      <aside className="hidden w-[216px] shrink-0 border-r border-[#E7DEC9] bg-[#F3EDE4] lg:block">
        <div className="sticky top-0 h-screen">{sidebarBody}</div>
      </aside>

      {mobileOpen && (
        <div className="fixed inset-0 z-50 flex lg:hidden">
          <div
            className="fixed inset-0 bg-[#231E19]/35 backdrop-blur-[1px]"
            onClick={onCloseMobile}
            aria-hidden="true"
          />
          <aside className="relative z-10 h-full w-[264px] max-w-[82vw] border-r border-[#E7DEC9] bg-[#F3EDE4] shadow-xl">
            {sidebarBody}
          </aside>
        </div>
      )}
    </>
  );
}
