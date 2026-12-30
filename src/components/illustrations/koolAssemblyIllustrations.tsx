import React from 'react';
import { Circle, Path, Rect } from './svg';
import { Illustration, IllustrationProps, ink } from './Illustration';

/*
 * Kool Assembly (QC, Production, the Battery section, IoT fitting, the After Sales store), in the house style
 * (illustrations.tsx): chunky charcoal outlines, a white main object, one or two orange focal points.
 */

const S = 'var(--ill-surface)';
const A = 'var(--ill-accent)';
const AS = 'var(--ill-accent-soft)';
const M = 'var(--ill-muted)';

/** Kool Assembly's dashboard, nothing yet: a freezer on the workbench, a QC tick badge and a spanner beside it. */
export const KaWorkbenchIllustration: React.FC<IllustrationProps> = (p) => (
	<Illustration {...p}>
		<Path d="M30 112h140M40 112v20M160 112v20" {...ink} strokeWidth="3" />
		<Rect x="62" y="50" width="56" height="62" rx="6" fill={S} {...ink} />
		<Path d="M62 68h56" {...ink} />
		<Rect x="70" y="55" width="18" height="6" rx="3" fill={AS} {...ink} strokeWidth="2" />
		<Circle cx="132" cy="54" r="14" fill={A} {...ink} />
		<Path d="m125 54 5 5 9-10" stroke={S} strokeWidth="3.5" fill="none" strokeLinecap="round" strokeLinejoin="round" />
		<Path d="M140 92l18 18m-24-24a7 7 0 1 0 6 6" {...ink} strokeWidth="3" strokeLinecap="round" />
		<Path d="M44 100h10M44 92h6" stroke={M} strokeWidth="3" strokeLinecap="round" />
	</Illustration>
);

/** No units here: an empty bay on the workbench, a dashed outline where a unit would stand, an orange tag hanging off it. */
export const KaNoUnitsIllustration: React.FC<IllustrationProps> = (p) => (
	<Illustration {...p}>
		<Path d="M30 116h140" {...ink} strokeWidth="3" />
		<Rect x="70" y="52" width="60" height="64" rx="6" fill="none" stroke={M} strokeWidth="3" strokeDasharray="6 6" />
		<Path d="M130 62l16 10-6 10-16-10z" fill={A} {...ink} strokeWidth="2" />
		<Circle cx="134" cy="68" r="2" fill={S} />
		<Path d="M44 130h112" stroke={M} strokeWidth="3" strokeLinecap="round" opacity="0.6" />
	</Illustration>
);
