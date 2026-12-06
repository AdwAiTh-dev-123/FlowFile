export default function BrandLogo({ size = 'sm', showText = true }) {
  const iconClass = size === 'lg' ? 'w-14 h-12' : 'w-7 h-6';
  const textClass = size === 'lg' ? 'text-4xl font-bold tracking-tight' : 'text-lg font-bold tracking-tight';

  return (
    <div className="inline-flex items-center gap-2.5 select-none">
      <svg
        viewBox="0 0 64 52"
        fill="none"
        xmlns="http://www.w3.org/2000/svg"
        className={iconClass}
        aria-hidden="true"
      >
        {/* Speed lines */}
        <rect x="2" y="16" width="12" height="3" rx="1.5" fill="#F59E0B" opacity="0.85" />
        <rect x="0" y="25" width="15" height="3" rx="1.5" fill="#FBBF24" />
        <rect x="4" y="34" width="11" height="3" rx="1.5" fill="#F59E0B" opacity="0.85" />
        {/* Back folder tab */}
        <path
          d="M18 11C18 8.79086 19.7909 7 22 7H33L37 12H56C58.2091 12 60 13.7909 60 16V40C60 42.2091 58.2091 44 56 44H22C19.7909 44 18 42.2091 18 40V11Z"
          fill="#D97706"
        />
        {/* Paper sheet peeking */}
        <rect x="24" y="13" width="28" height="10" rx="2" fill="#F8FAFC" />
        {/* Front folder body */}
        <path
          d="M16 19C16 16.7909 17.7909 15 20 15H58C60.2091 15 62 16.7909 62 19L58 41C57.6 43.1 55.8 44 53.7 44H20C17.7909 44 16 42.2091 16 40V19Z"
          fill="#FBBF24"
        />
      </svg>
      {showText && (
        <span className={`${textClass} text-white`}>
          Flow<span className="text-slate-300 font-semibold">File</span>
        </span>
      )}
    </div>
  );
}
