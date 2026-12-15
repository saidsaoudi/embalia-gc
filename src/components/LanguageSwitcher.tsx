import { Languages } from 'lucide-react';
import { useI18n } from '../i18n/I18nContext';

interface LanguageSwitcherProps {
  compact?: boolean;
  className?: string;
}

export function LanguageSwitcher({ compact = false, className = '' }: LanguageSwitcherProps) {
  const { lang, setLang, t } = useI18n();

  return (
    <div
      className={`inline-flex items-center gap-1 rounded-xl border border-[#E5DDD3] bg-[#FAF8F5] p-1 ${className}`}
      role="group"
      aria-label={t('common.language')}
    >
      {!compact && (
        <span className="px-2 text-xs font-medium text-[#7A6F64]">
          <Languages className="h-3.5 w-3.5" />
        </span>
      )}
      <button
        type="button"
        onClick={() => setLang('fr')}
        className={`rounded-lg px-2.5 py-1 text-xs font-semibold transition-colors ${
          lang === 'fr'
            ? 'bg-[#231E19] text-[#FAF8F5] shadow-xs'
            : 'text-[#6B6157] hover:bg-[#EFE9E0] hover:text-[#231E19]'
        }`}
      >
        FR
      </button>
      <button
        type="button"
        onClick={() => setLang('ar')}
        className={`rounded-lg px-2.5 py-1 text-xs font-semibold transition-colors ${
          lang === 'ar'
            ? 'bg-[#231E19] text-[#FAF8F5] shadow-xs'
            : 'text-[#6B6157] hover:bg-[#EFE9E0] hover:text-[#231E19]'
        }`}
      >
        العربية
      </button>
    </div>
  );
}
