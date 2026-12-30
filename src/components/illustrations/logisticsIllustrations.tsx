import React from 'react';
import { Circle, Path, Rect } from './svg';
import { Illustration, IllustrationProps, ink } from './Illustration';

/*
 * Logistics (app/logistics): deliveries, in the house style (illustrations.tsx):
 * chunky charcoal outlines, a white main object, one or two orange focal points.
 */

const S = 'var(--ill-surface)';
const A = 'var(--ill-accent)';
const AS = 'var(--ill-accent-soft)';
const M = 'var(--ill-muted)';

/** Nothing in delivery: a delivery van parked, its orange box door open and empty. */
export const LogisticsVanIllustration: React.FC<IllustrationProps> = (p) => (
	<Illustration {...p}>
		<Rect x="30" y="58" width="92" height="62" rx="6" fill={S} {...ink} />
		<Path d="M122 76h26l20 22v22h-46z" fill={S} {...ink} />
		<Path d="M130 82h16l12 14h-28z" fill={AS} {...ink} strokeWidth="2.5" />
		<Rect x="44" y="70" width="40" height="36" rx="3" fill={A} {...ink} />
		<Path d="M64 70v36" {...ink} strokeWidth="2.5" />
		<Circle cx="58" cy="124" r="12" fill={M} {...ink} />
		<Circle cx="146" cy="124" r="12" fill={M} {...ink} />
		<Circle cx="58" cy="124" r="4" fill={S} {...ink} strokeWidth="2" />
		<Circle cx="146" cy="124" r="4" fill={S} {...ink} strokeWidth="2" />
	</Illustration>
);

/** Nothing delivered yet: a freezer box on a doorstep, an orange tick waiting above it. */
export const LogisticsDeliveredIllustration: React.FC<IllustrationProps> = (p) => (
	<Illustration {...p}>
		<Path d="M30 132h140" {...ink} />
		<Rect x="118" y="36" width="44" height="96" rx="4" fill={M} opacity="0.5" {...ink} />
		<Circle cx="152" cy="86" r="3" fill="var(--ill-ink)" />
		<Rect x="52" y="76" width="56" height="56" rx="5" fill={S} {...ink} />
		<Path d="M52 92h56M80 76v16" {...ink} strokeWidth="2.5" />
		<Circle cx="80" cy="48" r="16" fill={A} {...ink} />
		<Path d="M72 48l6 6 11-12" {...ink} strokeWidth="3" />
	</Illustration>
);
