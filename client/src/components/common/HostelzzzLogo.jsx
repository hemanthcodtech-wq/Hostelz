export default function HostelzzzLogo({
  theme = 'dark', // 'dark' (white + mint logo for dark surfaces) | 'light' (forest + teal logo for light surfaces)
  size = 'md', // 'sm' | 'md' | 'lg'
  className = '',
}) {
  const heightClass =
    size === 'sm'
      ? 'h-9 sm:h-10'
      : size === 'lg'
        ? 'h-16 sm:h-20 md:h-24'
        : 'h-12 sm:h-14';

  const src =
    theme === 'light'
      ? '/images/hostelzzz-logo-dark.png'
      : '/images/hostelzzz-logo.png';

  return (
    <img
      src={src}
      alt="Hostelzzz — Book • Stay • Manage"
      decoding="async"
      draggable={false}
      className={`${heightClass} w-auto max-w-full object-contain select-none shrink-0 ${className}`.trim()}
    />
  );
}
