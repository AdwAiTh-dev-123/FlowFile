export default function BrandLogo({ size = 'sm', showText = true }) {
  const iconClass = size === 'lg' ? 'w-11 h-11' : 'w-8 h-8';
  const textClass =
    size === 'lg'
      ? 'text-3xl font-extrabold tracking-tight'
      : 'text-base font-bold tracking-tight';

  return (
    <div className="inline-flex items-center gap-2.5 select-none">
      <svg
        viewBox="0 0 48 48"
        fill="none"
        xmlns="http://www.w3.org/2000/svg"
        className={iconClass}
        aria-hidden="true"
      >
        <rect
          x="1"
          y="1"
          width="46"
          height="46"
          rx="12"
          fill="#111115"
          stroke="#27272A"
          strokeWidth="2"
        />
        <path d="M24 10L37 17L24 24L11 17L24 10Z" fill="#34D399" />
        <path
          d="M11 24L24 31L37 24"
          stroke="#10B981"
          strokeWidth="3"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
        <path
          d="M11 31.5L24 38.5L37 31.5"
          stroke="#059669"
          strokeWidth="3"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
      </svg>
      {showText && (
        <span className={`${textClass} text-white`}>
          Flow<span className="text-emerald-400">File</span>
        </span>
      )}
    </div>
  );
}
