import { useI18n } from '../i18n/I18nContext';

export function EmbaliaBrandMark({
  companyName = 'Embalia',
  tagline = 'Packaging with style',
}: {
  companyName?: string;
  tagline?: string;
}) {
  return (
    <div className="flex flex-col items-center text-center select-none">
      <svg
        width="44"
        height="44"
        viewBox="0 0 48 48"
        fill="none"
        xmlns="http://www.w3.org/2000/svg"
        aria-hidden="true"
        className="mb-1.5"
      >
        <path
          d="M17 16V13C17 9.13401 20.134 6 24 6C27.866 6 31 9.13401 31 13V16"
          stroke="#9E7234"
          strokeWidth="2.2"
          strokeLinecap="round"
        />
        <path
          d="M19.5 16V13.5C19.5 11.0147 21.5147 9 24 9C26.4853 9 28.5 11.0147 28.5 13.5V16"
          stroke="#C69C5D"
          strokeWidth="1.6"
          strokeLinecap="round"
        />
        <path
          d="M10.5 17.5C10.7 16.1 11.9 15 13.3 15H34.7C36.1 15 37.3 16.1 37.5 17.5L39.6 37.2C39.8 39.2 38.2 41 36.2 41H11.8C9.8 41 8.2 39.2 8.4 37.2L10.5 17.5Z"
          fill="#F9F4EC"
          stroke="#2E261F"
          strokeWidth="2"
          strokeLinejoin="round"
        />
        <path
          d="M14 23C18.5 26 29.5 26 34 23"
          stroke="#9E7234"
          strokeWidth="1.8"
          strokeLinecap="round"
        />
        <path
          d="M18 31.5C21.5 28.5 26.5 28.5 30 31.5"
          stroke="#C69C5D"
          strokeWidth="1.5"
          strokeLinecap="round"
        />
      </svg>
      <span className="font-serif-brand text-[30px] font-bold leading-none tracking-tight text-[#231E19]">
        {companyName}
      </span>
      <span className="mt-1 text-[11px] font-medium tracking-[0.06em] text-[#7A6E61]">
        {tagline}
      </span>
    </div>
  );
}

export function BotanicalMottoCard() {
  const { lang } = useI18n();
  return (
    <div className="relative overflow-hidden rounded-2xl bg-[#EAE0D0] px-4 py-5 text-left">
      <svg
        viewBox="0 0 180 140"
        fill="none"
        xmlns="http://www.w3.org/2000/svg"
        aria-hidden="true"
        className="pointer-events-none absolute -right-2 -bottom-2 h-28 w-28 opacity-85"
      >
        <path
          d="M95 135C110 95 135 60 172 30"
          stroke="#9B8160"
          strokeWidth="2.2"
          strokeLinecap="round"
        />
        <ellipse
          cx="120"
          cy="88"
          rx="11"
          ry="5"
          transform="rotate(-48 120 88)"
          fill="#B69973"
        />
        <ellipse
          cx="138"
          cy="66"
          rx="10"
          ry="4.5"
          transform="rotate(-52 138 66)"
          fill="#A98A63"
        />
        <ellipse
          cx="155"
          cy="47"
          rx="9"
          ry="4"
          transform="rotate(-56 155 47)"
          fill="#B69973"
        />
        <ellipse
          cx="106"
          cy="108"
          rx="11"
          ry="5"
          transform="rotate(-15 106 108)"
          fill="#A98A63"
        />
        <ellipse
          cx="128"
          cy="97"
          rx="10"
          ry="4.5"
          transform="rotate(8 128 97)"
          fill="#B69973"
        />
        <ellipse
          cx="146"
          cy="78"
          rx="9.5"
          ry="4"
          transform="rotate(5 146 78)"
          fill="#A98A63"
        />
      </svg>
      <p className="relative z-10 font-serif-brand text-[21px] italic font-semibold leading-[1.2] text-[#6B543A]">
        {lang === 'ar' ? 'الجودة' : 'Qualité'}
        <br />
        {lang === 'ar' ? 'الأناقة' : 'Élégance'}
        <br />
        {lang === 'ar' ? 'الثقة' : 'Confiance'}
      </p>
    </div>
  );
}
