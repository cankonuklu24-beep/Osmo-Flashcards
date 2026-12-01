import type { LeagueTier } from '../types/vocab';

interface LeagueEmblemProps {
  tier: LeagueTier;
  size?: number;
}

export function LeagueEmblem({ tier, size = 28 }: LeagueEmblemProps) {
  const palette: Record<LeagueTier, { outer: string; inner: string; stroke: string }> = {
    bronze: { outer: '#B45309', inner: '#F59E0B', stroke: '#78350F' },
    silver: { outer: '#64748B', inner: '#CBD5E1', stroke: '#334155' },
    gold: { outer: '#D97706', inner: '#FDE047', stroke: '#92400E' },
    diamond: { outer: '#0284C7', inner: '#67E8F9', stroke: '#075985' },
  };

  const c = palette[tier];

  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 32 32"
      fill="none"
      aria-hidden="true"
      className="shrink-0"
    >
      <path
        d="M16 2L28 8.5V16.5C28 23.2 22.8 28.4 16 30C9.2 28.4 4 23.2 4 16.5V8.5L16 2Z"
        fill={c.outer}
        stroke={c.stroke}
        strokeWidth="1.5"
      />
      <path
        d="M16 7L22 14L16 23L10 14L16 7Z"
        fill={c.inner}
        fillOpacity="0.92"
      />
    </svg>
  );
}
