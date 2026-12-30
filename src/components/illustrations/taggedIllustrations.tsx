import React from 'react';
import { Circle, Path } from './svg';
import { Illustration, IllustrationProps, ink, Sparkle } from './Illustration';

/*
 * Tagged (app/tagged): tickets someone was tagged on with @, in the house
 * style (illustrations.tsx): chunky charcoal outlines, a white main object,
 * one or two orange focal points.
 */

const S = 'var(--ill-surface)';
const A = 'var(--ill-accent)';
const AS = 'var(--ill-accent-soft)';
const M = 'var(--ill-muted)';
const K = 'var(--ill-ink)';

/** Nothing waiting for your reply: a speech bubble with an orange @, answered by a smaller bubble with a tick. */
export const TaggedIllustration: React.FC<IllustrationProps> = (p) => (
	<Illustration {...p}>
		{/* the ask */}
		<Path d="M46 40h76a8 8 0 0 1 8 8v40a8 8 0 0 1-8 8H74l-14 14v-14H46a8 8 0 0 1-8-8V48a8 8 0 0 1 8-8z" fill={S} {...ink} />
		<Circle cx="64" cy="68" r="13" fill={A} {...ink} />
		<Circle cx="63" cy="68" r="3.5" stroke={S} strokeWidth="2.4" />
		<Path d="M66.5 64.5v5a2.5 2.5 0 0 0 5 0V68a8.5 8.5 0 1 0-3.4 6.8" stroke={S} strokeWidth="2.4" />
		<Path d="M84 60h32M84 70h26M84 80h18" stroke={M} strokeWidth="4" />
		{/* the reply */}
		<Path d="M118 92h38a7 7 0 0 1 7 7v20a7 7 0 0 1-7 7h-6v12l-12-12h-20a7 7 0 0 1-7-7V99a7 7 0 0 1 7-7z" fill={AS} {...ink} />
		<Path d="M126 109l7 7 13-14" stroke={K} strokeWidth="3.5" />
		<Sparkle x={150} y={40} s={5} />
	</Illustration>
);
