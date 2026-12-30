import React from 'react';
import { Circle, Path, Rect } from './svg';
import { Illustration, IllustrationProps, ink } from './Illustration';

/*
 * Procurement (app/procurement): purchase requests, their approval flows and
 * the vendor directory, in the house style (illustrations.tsx): chunky
 * charcoal outlines, a white main object, one or two orange focal points.
 */

const S = 'var(--ill-surface)';
const A = 'var(--ill-accent)';
const AS = 'var(--ill-accent-soft)';
const M = 'var(--ill-muted)';

/** No purchase requests: a purchase order on a clipboard, an orange naira coin beside it. */
export const ProcRequestsIllustration: React.FC<IllustrationProps> = (p) => (
	<Illustration {...p}>
		<Rect x="52" y="30" width="76" height="104" rx="8" fill={S} {...ink} />
		<Rect x="74" y="22" width="32" height="16" rx="5" fill={M} {...ink} />
		<Path d="M66 56h36M66 72h48M66 88h40M66 104h26" {...ink} strokeWidth="3" />
		<Path d="M104 116h16" {...ink} strokeWidth="3" />
		<Circle cx="140" cy="108" r="20" fill={A} {...ink} />
		<Path d="M133 98v20M147 98v20M133 98l14 20M129 105h22M129 111h22" {...ink} strokeWidth="2.5" />
	</Illustration>
);

/** Nothing waiting for your approval: a stamp lifted over a page that's already ticked. */
export const ProcApprovalsClearIllustration: React.FC<IllustrationProps> = (p) => (
	<Illustration {...p}>
		<Rect x="44" y="74" width="92" height="62" rx="8" fill={S} {...ink} />
		<Path d="M58 92h40M58 106h52M58 120h30" {...ink} strokeWidth="3" />
		<Circle cx="118" cy="114" r="12" fill={AS} {...ink} />
		<Path d="M112 114l4 5 8-9" {...ink} strokeWidth="3" />
		{/* the stamp, lifted */}
		<Rect x="132" y="22" width="20" height="26" rx="5" fill={M} {...ink} />
		<Path d="M124 48h36v10h-36z" fill={A} {...ink} />
		<Path d="M128 68h28" {...ink} strokeWidth="3" strokeDasharray="4 5" />
	</Illustration>
);

/** No vendors yet: a shop front with a striped awning and an orange door. */
export const ProcVendorsIllustration: React.FC<IllustrationProps> = (p) => (
	<Illustration {...p}>
		<Rect x="46" y="66" width="108" height="70" rx="4" fill={S} {...ink} />
		<Path d="M40 66l12-30h96l12 30z" fill={S} {...ink} />
		<Path d="M64 36l-6 30M88 36l-2 30M112 36l2 30M136 36l6 30" {...ink} strokeWidth="3" />
		<Path d="M52 36h12l-6 30H40zM88 36h24l2 30H86z" fill={AS} {...ink} strokeWidth="2.5" />
		<Rect x="62" y="84" width="34" height="26" rx="3" fill={M} opacity="0.55" {...ink} />
		<Rect x="108" y="86" width="30" height="50" rx="3" fill={A} {...ink} />
		<Circle cx="131" cy="112" r="2.5" fill="var(--ill-ink)" />
	</Illustration>
);

/** No approval flow: three cards joined by lines, the last one orange (payment). */
export const ProcFlowIllustration: React.FC<IllustrationProps> = (p) => (
	<Illustration {...p}>
		<Rect x="22" y="62" width="44" height="34" rx="7" fill={S} {...ink} />
		<Rect x="78" y="62" width="44" height="34" rx="7" fill={S} {...ink} />
		<Rect x="134" y="62" width="44" height="34" rx="7" fill={A} {...ink} />
		<Path d="M66 79h12M122 79h12" {...ink} strokeWidth="3" />
		<Circle cx="44" cy="74" r="6" fill={M} {...ink} strokeWidth="2.5" />
		<Path d="M36 88c2-5 14-5 16 0" {...ink} strokeWidth="2.5" />
		<Path d="M92 79l5 5 10-10" {...ink} strokeWidth="3" />
		<Path d="M148 72h16M148 80h16M148 88h10" {...ink} strokeWidth="2.5" />
		<Path d="M44 96v22h112V96" {...ink} strokeWidth="2.5" strokeDasharray="4 5" />
	</Illustration>
);
