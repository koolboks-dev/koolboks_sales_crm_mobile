import React from 'react';
import { Path, Rect } from './svg';
import { Illustration, IllustrationProps, ink, Sparkle } from './Illustration';

/*
 * Apps (the marketplace), in the house style (illustrations.tsx): chunky
 * charcoal outlines, a white main object, one or two orange focal points.
 */

const S = 'var(--ill-surface)';
const A = 'var(--ill-accent)';
const AS = 'var(--ill-accent-soft)';
const M = 'var(--ill-muted)';
const K = 'var(--ill-ink)';

/** More apps coming: an open box with app tiles rising out of it, the last still a dashed outline. */
export const AppsComingIllustration: React.FC<IllustrationProps> = (p) => (
	<Illustration {...p}>
		{/* tiles rising out of the box */}
		<Rect x="60" y="46" width="30" height="30" rx="8" fill={A} {...ink} transform="rotate(-10 75 61)" />
		<Path d="M75 54v14M68 61h14" stroke={S} strokeWidth="3.5" transform="rotate(-10 75 61)" />
		<Rect x="88" y="28" width="30" height="30" rx="8" fill={S} {...ink} />
		<Rect x="95" y="35" width="7" height="7" rx="2" fill={AS} />
		<Rect x="105" y="35" width="7" height="7" rx="2" fill={M} />
		<Rect x="95" y="45" width="7" height="7" rx="2" fill={M} />
		<Rect x="105" y="45" width="7" height="7" rx="2" fill={AS} />
		<Rect x="116" y="52" width="30" height="30" rx="8" fill="none" stroke={M} strokeWidth="3" strokeDasharray="5 5" transform="rotate(10 131 67)" />
		{/* motion lines */}
		<Path d="M70 86v-4M103 70v-6M134 92v-4" stroke={M} strokeWidth="3" />
		{/* the open box */}
		<Path d="M54 92h92v38a4 4 0 0 1-4 4H58a4 4 0 0 1-4-4z" fill={S} {...ink} />
		<Path d="M54 92l-14-14h40l14 14M146 92l14-14h-40l-14 14" fill={AS} {...ink} />
		<Path d="M86 112h28" stroke={K} strokeWidth="3" />
		<Sparkle x={150} y={36} s={5} />
	</Illustration>
);
