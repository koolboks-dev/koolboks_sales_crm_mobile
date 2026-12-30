import React from 'react';
import { Circle, Path, Rect } from './svg';
import { Illustration, IllustrationProps, ink, Sparkle } from './Illustration';

/*
 * KoolSpace customer orders (app/koolspace/customer-orders, app/sales/koolspace-orders,
 * the agent's order page), in the house style: chunky charcoal outlines, a white
 * main object, one or two orange focal points.
 */

const S = 'var(--ill-surface)';
const A = 'var(--ill-accent)';
const AS = 'var(--ill-accent-soft)';
const M = 'var(--ill-muted)';
const K = 'var(--ill-ink)';

/** No orders yet: an invoice with a zigzag foot and an orange total, a stock box with a tape strip beside it. */
export const KsOrdersIllustration: React.FC<IllustrationProps> = (p) => (
	<Illustration {...p}>
		<Path d="M44 26h64v96l-8-6-8 6-8-6-8 6-8-6-8 6-8-6-8 6z" fill={S} {...ink} />
		<Path d="M56 42h28" stroke={K} strokeWidth="3" />
		<Path d="M56 58h40M56 70h32M56 82h36" stroke={M} strokeWidth="4" strokeDasharray="2 7" />
		<Rect x="70" y="92" width="28" height="12" rx="4" fill={A} {...ink} strokeWidth="2.5" />
		{/* stock box */}
		<Path d="M112 84l26-10 26 10v32l-26 10-26-10z" fill={AS} {...ink} />
		<Path d="M112 84l26 10 26-10M138 94v32" {...ink} />
		<Path d="M125 79l26 10" stroke={A} strokeWidth="5" />
		<Sparkle x={150} y={50} s={6} />
		<Sparkle x={34} y={110} s={4} />
	</Illustration>
);

/** All orders delivered: a delivery truck with an orange tick on its side, motion lines behind it. */
export const KsOrdersDeliveredIllustration: React.FC<IllustrationProps> = (p) => (
	<Illustration {...p}>
		<Path d="M22 72h18M16 86h22M24 100h14" stroke={M} strokeWidth="4" />
		<Rect x="46" y="58" width="74" height="52" rx="6" fill={S} {...ink} />
		<Path d="M120 74h22l16 18v18h-38z" fill={AS} {...ink} />
		<Path d="M128 80h12l9 11h-21z" fill={S} {...ink} strokeWidth="2.5" />
		<Circle cx="70" cy="114" r="10" fill={M} {...ink} />
		<Circle cx="138" cy="114" r="10" fill={M} {...ink} />
		<Circle cx="83" cy="84" r="14" fill={A} {...ink} />
		<Path d="M76 84l5 5 9-10" stroke={S} strokeWidth="3.5" />
		<Sparkle x={150} y={50} s={6} />
	</Illustration>
);
