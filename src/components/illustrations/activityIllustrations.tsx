import React from 'react';
import { Circle, Path, Rect } from './svg';
import { Illustration, IllustrationProps, ink } from './Illustration';

/*
 * Field activity (app/sales/activity): a log with no photos yet, in the house
 * style (illustrations.tsx): chunky charcoal outlines, a white main object,
 * one or two orange focal points.
 */

const S = 'var(--ill-surface)';
const A = 'var(--ill-accent)';
const AS = 'var(--ill-accent-soft)';
const M = 'var(--ill-muted)';

/** No photos on a log: an empty dashed photo frame, a camera beside it, and a plus to add one. */
export const NoPhotosIllustration: React.FC<IllustrationProps> = (p) => (
	<Illustration {...p}>
		{/* the empty photo, waiting */}
		<Rect x="40" y="40" width="72" height="62" rx="8" fill={S} {...ink} />
		<Rect x="49" y="49" width="54" height="40" rx="4" stroke={M} strokeWidth="3" strokeDasharray="5 6" />
		<Path d="M56 82l12-13 9 9 7-6 12 10" stroke={M} strokeWidth="3.5" />
		<Circle cx="86" cy="60" r="4" fill={M} />
		{/* the camera */}
		<Path d="M104 86a8 8 0 0 1 8-8h8l5-8h20l5 8h8a8 8 0 0 1 8 8v30a8 8 0 0 1-8 8h-46a8 8 0 0 1-8-8z" fill={S} {...ink} />
		<Circle cx="135" cy="101" r="13" fill={AS} {...ink} />
		<Circle cx="135" cy="101" r="5.5" fill={A} />
		<Path d="M155 87h5" {...ink} strokeWidth="3.5" />
		{/* add a photo */}
		<Circle cx="54" cy="118" r="13" fill={A} {...ink} />
		<Path d="M54 111v14M47 118h14" stroke={S} strokeWidth="3.5" />
	</Illustration>
);

/** Not clocked in yet: an alarm clock still waiting, with an orange "waiting" badge. */
export const NotClockedInIllustration: React.FC<IllustrationProps> = (p) => (
	<Illustration {...p}>
		{/* bells and legs */}
		<Path d="M62 54a15 15 0 0 1 21-21z" fill={A} {...ink} />
		<Path d="M138 54a15 15 0 0 0-21-21z" fill={A} {...ink} />
		<Path d="M80 112l-8 12M120 112l8 12" {...ink} />
		{/* the clock */}
		<Circle cx="100" cy="80" r="36" fill={S} {...ink} />
		<Circle cx="100" cy="80" r="27" fill={AS} opacity="0.5" />
		<Path d="M100 50v5M100 105v5M70 80h5M125 80h5" stroke={M} strokeWidth="3.5" />
		<Path d="M100 80V60M100 80H84" {...ink} />
		<Circle cx="100" cy="80" r="4" fill={A} />
		{/* waiting */}
		<Circle cx="136" cy="112" r="14" fill={A} {...ink} />
		<Circle cx="130" cy="112" r="2" fill={S} />
		<Circle cx="136" cy="112" r="2" fill={S} />
		<Circle cx="142" cy="112" r="2" fill={S} />
	</Illustration>
);
