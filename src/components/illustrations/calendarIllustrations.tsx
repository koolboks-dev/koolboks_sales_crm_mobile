import React from 'react';
import { Circle, Path, Rect } from './svg';
import { Illustration, IllustrationProps, ink } from './Illustration';

/*
 * The Sales calendar (app/sales/calendar): empty days and an empty list, in
 * the house style (illustrations.tsx): chunky charcoal outlines, a white main
 * object, one or two orange focal points.
 */

const S = 'var(--ill-surface)';
const A = 'var(--ill-accent)';
const AS = 'var(--ill-accent-soft)';
const M = 'var(--ill-muted)';

/** A free day: a tear-off day page with nothing written on it, a cup of tea, and a plus to add something. */
export const CalendarFreeDayIllustration: React.FC<IllustrationProps> = (p) => (
	<Illustration {...p}>
		{/* the day page, with the ring binding */}
		<Rect x="54" y="38" width="76" height="86" rx="9" fill={S} {...ink} />
		<Path d="M54 47a9 9 0 0 1 9-9h58a9 9 0 0 1 9 9v13H54z" fill={A} {...ink} />
		<Path d="M72 30v14M112 30v14" {...ink} strokeWidth="4" />
		<Path d="M80 80h24M92 70v22" stroke={M} strokeWidth="5" />
		<Path d="M70 108h44" stroke={M} strokeWidth="4" strokeDasharray="2 7" />
		{/* a cup of tea */}
		<Path d="M128 98h26v12a13 13 0 0 1-13 13h0a13 13 0 0 1-13-13z" fill={S} {...ink} />
		<Path d="M154 102h4a6 6 0 0 1 0 12h-3" {...ink} strokeWidth="3" />
		<Path d="M134 88c0-4 4-4 4-8M144 88c0-4 4-4 4-8" stroke={A} strokeWidth="2.5" />
		{/* add */}
		<Circle cx="54" cy="118" r="13" fill={A} {...ink} />
		<Path d="M54 111v14M47 118h14" stroke={S} strokeWidth="3.5" />
	</Illustration>
);

/** Nothing coming up: a month page with empty squares, a bell for reminders, and a clock. */
export const CalendarAheadIllustration: React.FC<IllustrationProps> = (p) => (
	<Illustration {...p}>
		<Rect x="36" y="40" width="100" height="84" rx="9" fill={S} {...ink} />
		<Path d="M36 49a9 9 0 0 1 9-9h82a9 9 0 0 1 9 9v11H36z" fill={AS} {...ink} />
		<Path d="M58 32v14M114 32v14" {...ink} strokeWidth="4" />
		{[0, 1, 2, 3].map((c) =>
			[0, 1, 2].map((r) => <Rect key={`${c}${r}`} x={48 + c * 20} y={70 + r * 16} width="12" height="9" rx="2.5" fill={c === 2 && r === 1 ? A : M} opacity={c === 2 && r === 1 ? 1 : 0.55} />),
		)}
		{/* the reminder bell */}
		<Path d="M140 92V80a14 14 0 0 1 28 0v12l5 6h-38z" fill={A} {...ink} />
		<Path d="M149 104a5 5 0 0 0 10 0" {...ink} strokeWidth="3" />
		<Path d="M176 70c3 3 3 9 0 12M132 70c-3 3-3 9 0 12" stroke={A} strokeWidth="2.5" />
	</Illustration>
);
