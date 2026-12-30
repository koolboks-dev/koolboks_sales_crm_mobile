import React from 'react';
import { Circle, G, Path, Rect } from './svg';
import { Illustration, IllustrationProps, ink } from './Illustration';

/*
 * IoT field workflow (Abiola's process): outlets, routes, field engineers, installation reports, the outlet's
 * booking page and the field app's sign-in, in the house style (illustrations.tsx): chunky charcoal outlines, a
 * white main object, one or two orange focal points.
 */

const S = 'var(--ill-surface)';
const A = 'var(--ill-accent)';
const AS = 'var(--ill-accent-soft)';
const M = 'var(--ill-muted)';
const K = 'var(--ill-ink)';

/** A map pin, its tip at (x, y). */
const Pin = ({ x, y, fill = S, r = 9 }: { x: number; y: number; fill?: string; r?: number }) => (
	<G>
		<Path d={`M${x} ${y}c-${r * 0.9}-${r * 1.2}-${r * 1.4}-${r * 1.9}-${r * 1.4}-${r * 2.6}a${r * 1.4} ${r * 1.4} 0 0 1 ${r * 2.8} 0c0 ${r * 0.7}-${r * 0.5} ${r * 1.4}-${r * 1.4} ${r * 2.6}z`} fill={fill} {...ink} />
		<Circle cx={x} cy={y - r * 2.6} r={r * 0.45} fill={fill === A ? S : A} stroke="none" />
	</G>
);

/** No outlets yet: a folded map with pins waiting to be dropped, one in orange. */
export const IotNoOutletsIllustration: React.FC<IllustrationProps> = (p) => (
	<Illustration {...p}>
		<Path d="M36 52l40-12 48 12 40-12v76l-40 12-48-12-40 12z" fill={S} {...ink} />
		<Path d="M76 40v76M124 52v76" {...ink} strokeWidth="2" />
		<Path d="M46 92c14-6 22 8 36 2s20-14 34-6 22 10 38 2" stroke={M} strokeWidth="3" strokeDasharray="4 5" fill="none" />
		<Pin x={60} y={86} />
		<Pin x={104} y={74} fill={A} r={11} />
		<Pin x={146} y={96} />
		<Path d="M30 140h140" {...ink} />
	</Illustration>
);

/** No routes yet: pins joined by an orange dotted path, start and finish flags. */
export const IotNoRoutesIllustration: React.FC<IllustrationProps> = (p) => (
	<Illustration {...p}>
		<Path d="M44 116c20-2 18-34 40-36s22 26 44 22 16-40 32-46" stroke={A} strokeWidth="4" strokeDasharray="2 8" strokeLinecap="round" fill="none" />
		<Circle cx="44" cy="116" r="7" fill={AS} {...ink} />
		<Pin x={84} y={80} />
		<Pin x={128} y={102} />
		<Path d="M160 56V28" {...ink} />
		<Path d="M160 28h18l-5 6 5 6h-18" fill={A} {...ink} strokeWidth="2" />
		<Path d="M28 136h144" {...ink} />
	</Illustration>
);

/** No field engineers yet: a hard hat beside a phone with a registration form. */
export const IotNoFieldEngineersIllustration: React.FC<IllustrationProps> = (p) => (
	<Illustration {...p}>
		<Rect x="110" y="34" width="50" height="92" rx="9" fill={S} {...ink} />
		<Path d="M128 42h14" {...ink} strokeWidth="2" />
		<Path d="M120 64h30M120 78h22M120 92h26" stroke={M} strokeWidth="3" strokeLinecap="round" />
		<Rect x="120" y="104" width="30" height="10" rx="5" fill={A} stroke="none" />
		{/* the hard hat: its dome with a raised ridge down the middle, and the brim */}
		<Path d="M40 110a30 30 0 0 1 60 0z" fill={A} {...ink} />
		<Path d="M62 82a8 8 0 0 1 16 0v28H62z" fill={AS} {...ink} strokeWidth="2.5" />
		<Path d="M48 96c4-6 8-9 12-11M92 96c-4-6-8-9-12-11" stroke={S} strokeWidth="2.5" strokeLinecap="round" fill="none" />
		<Path d="M28 110h86a4 4 0 0 1 0 8H28a4 4 0 0 1 0-8z" fill={S} {...ink} />
		<Path d="M24 132h152" {...ink} />
	</Illustration>
);

/** No installation reports yet: an IoT device on a wall, its signal going out in orange. */
export const IotNoInstallationsIllustration: React.FC<IllustrationProps> = (p) => (
	<Illustration {...p}>
		<Path d="M40 132V40h120v92" fill={AS} stroke="none" />
		<Path d="M40 132V40h120v92" {...ink} />
		<Rect x="78" y="70" width="44" height="40" rx="7" fill={S} {...ink} />
		<Circle cx="100" cy="90" r="6" fill={A} stroke="none" />
		<Path d="M90 104h20" stroke={M} strokeWidth="3" strokeLinecap="round" />
		<Path d="M128 64a18 18 0 0 1 0 22M136 56a30 30 0 0 1 0 38" stroke={A} strokeWidth="3.5" strokeLinecap="round" fill="none" />
		<Path d="M26 132h148" {...ink} />
	</Illustration>
);

/** An outlet booking its day: a calendar, the chosen day ticked in orange. */
export const IotBookingIllustration: React.FC<IllustrationProps> = (p) => (
	<Illustration {...p}>
		<Rect x="50" y="38" width="100" height="90" rx="10" fill={S} {...ink} />
		<Path d="M50 60h100" {...ink} />
		<Path d="M50 38h100v22H50z" fill={AS} stroke="none" />
		<Path d="M50 48a10 10 0 0 1 10-10h80a10 10 0 0 1 10 10v12H50z" fill="none" {...ink} />
		<Path d="M74 30v16M126 30v16" {...ink} />
		{[0, 1, 2, 3].map((c) => [0, 1, 2].map((r) => (c === 2 && r === 1 ? null : <Rect key={`${c}-${r}`} x={62 + c * 20} y={70 + r * 18} width="12" height="10" rx="2" fill={M} stroke="none" opacity="0.6" />)))}
		<Circle cx="108" cy="93" r="11" fill={A} {...ink} strokeWidth="2" />
		<Path d="M103 93l4 4 7-8" stroke={S} strokeWidth="3" fill="none" strokeLinecap="round" />
	</Illustration>
);

/** The field app's sign-in: a phone with a PIN being typed, the last dot in orange. */
export const IotFieldSignInIllustration: React.FC<IllustrationProps> = (p) => (
	<Illustration {...p}>
		<Rect x="70" y="26" width="60" height="110" rx="11" fill={S} {...ink} />
		<Path d="M92 36h16" {...ink} strokeWidth="2" />
		<Rect x="80" y="56" width="40" height="16" rx="4" fill={AS} {...ink} strokeWidth="2" />
		{[0, 1, 2, 3, 4, 5].map((i) => (
			<Circle key={i} cx={84 + i * 6.4} cy="64" r="2.2" fill={i === 5 ? A : K} />
		))}
		{[0, 1, 2].map((r) => [0, 1, 2].map((c) => <Circle key={`${r}-${c}`} cx={86 + c * 14} cy={88 + r * 13} r="4.5" fill="none" stroke={M} strokeWidth="2" />))}
		<Path d="M44 136h112" {...ink} />
	</Illustration>
);
