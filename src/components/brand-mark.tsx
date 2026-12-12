export function BrandMark({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 64 64" className={className} aria-hidden="true">
      <g fill="none" stroke="currentColor" strokeWidth="3">
        <rect x="14" y="14" width="36" height="36" />
        <rect x="14" y="14" width="36" height="36" transform="rotate(45 32 32)" />
      </g>
      <circle cx="32" cy="32" r="5" fill="currentColor" />
    </svg>
  );
}
