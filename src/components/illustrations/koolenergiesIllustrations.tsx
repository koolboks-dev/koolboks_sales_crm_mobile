import React from 'react';
import { Circle, Path, Rect } from './svg';
import { Illustration, IllustrationProps, ink } from './Illustration';

/*
 * KoolEnergies (app/koolenergies): solar batteries, panels, inverters and
 * complete systems sold by field BDMs and telesales, in the house style
 * (illustrations.tsx): chunky charcoal outlines, a white main object, one or
 * two orange focal points.
 */

const S = 'var(--ill-surface)';
const A = 'var(--ill-accent)';
const AS = 'var(--ill-accent-soft)';
const M = 'var(--ill-muted)';

/** Solar: a tilted panel on its stand under an orange sun, a battery beside it. */
export const KeSolarIllustration: React.FC<IllustrationProps> = (p) => (
	<Illustration {...p}>
		{/* the sun */}
		<Circle cx="146" cy="44" r="14" fill={A} {...ink} />
		<Path d="M146 22v-6M146 72v-6M124 44h-6M174 44h-6M130 28l-4-4M162 28l4-4M130 60l-4 4M162 60l4 4" {...ink} strokeWidth="2" />
		{/* the panel */}
		<Path d="M36 104l22-46h74l-22 46z" fill={S} {...ink} />
		<Path d="M47 81h74M43 92h74M65 58l-11 46M84 58l-11 46M102 58l-11 46M120 58l-11 46" {...ink} strokeWidth="2" />
		<Path d="M58 58h74l-6 12H52z" fill={AS} opacity="0.6" />
		{/* the stand */}
		<Path d="M72 104v28M104 104v28M60 132h56" {...ink} />
		{/* the battery */}
		<Rect x="130" y="92" width="30" height="40" rx="5" fill={S} {...ink} />
		<Rect x="139" y="86" width="12" height="7" rx="2" fill={M} {...ink} strokeWidth="2" />
		<Path d="M147 102l-6 11h8l-6 11" stroke={A} strokeWidth="3.5" />
	</Illustration>
);

/** Calls: a phone handset ringing, with a speech bubble and a note card waiting. */
export const KeCallsIllustration: React.FC<IllustrationProps> = (p) => (
	<Illustration {...p}>
		{/* the note card */}
		<Rect x="98" y="58" width="64" height="72" rx="8" fill={S} {...ink} />
		<Path d="M110 76h40" {...ink} strokeWidth="3" />
		<Path d="M110 92h40M110 106h40M110 120h24" stroke={M} strokeWidth="4" strokeDasharray="2 6" />
		{/* the handset */}
		<Path
			d="M44 58c-6 6-6 18 4 34s24 28 36 32c8 3 14 0 18-6l-14-14c-3 3-7 4-11 1-6-4-14-14-17-20-2-4-1-8 2-10L48 60z"
			fill={A}
			{...ink}
		/>
		{/* the rings */}
		<Path d="M70 44c8 2 14 8 16 16M72 32c14 3 24 13 27 27" {...ink} strokeWidth="2.5" />
		{/* the bubble */}
		<Path d="M112 26h40a8 8 0 0 1 8 8v10a8 8 0 0 1-8 8h-26l-10 8v-8h-4a8 8 0 0 1-8-8V34a8 8 0 0 1 8-8z" fill={AS} {...ink} />
		<Circle cx="124" cy="39" r="2.5" fill={S} />
		<Circle cx="133" cy="39" r="2.5" fill={S} />
		<Circle cx="142" cy="39" r="2.5" fill={S} />
	</Illustration>
);
