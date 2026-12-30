import React from 'react';
import { Circle, G, Path, Rect } from './svg';
import { Illustration, IllustrationProps, ink } from './Illustration';

/*
 * Scrap4New (app/scrap4new): an old freezer traded in for a new one, in the
 * house style (illustrations.tsx): chunky charcoal outlines, a white main
 * object, one or two orange focal points.
 */

const S = 'var(--ill-surface)';
const A = 'var(--ill-accent)';
const AS = 'var(--ill-accent-soft)';
const M = 'var(--ill-muted)';

/** Scrap4New: a worn old freezer, a swap arrow, and a shiny new one. */
export const Scrap4NewIllustration: React.FC<IllustrationProps> = (p) => (
	<Illustration {...p}>
		{/* the old freezer: muted, dented, a crack */}
		<Rect x="30" y="64" width="50" height="62" rx="7" fill={M} opacity="0.55" {...ink} />
		<Path d="M30 80h50" {...ink} />
		<Path d="M38 72h14" stroke={S} strokeWidth="3" />
		<Path d="M60 92l-6 8 7 5-5 9" stroke={S} strokeWidth="2.5" />
		{/* the swap */}
		<Path d="M88 84h22" stroke={A} strokeWidth="4" />
		<Path d="M104 77l7 7-7 7" stroke={A} strokeWidth="4" />
		<Path d="M110 106H88" stroke={M} strokeWidth="4" />
		<Path d="M94 99l-7 7 7 7" stroke={M} strokeWidth="4" />
		{/* the new freezer: white, a handle, a sparkle */}
		<Rect x="118" y="48" width="54" height="78" rx="8" fill={S} {...ink} />
		<Path d="M118 70h54" {...ink} />
		<Rect x="126" y="57" width="18" height="6" rx="3" fill={AS} {...ink} strokeWidth="2" />
		<Circle cx="160" cy="98" r="10" fill={A} {...ink} />
		<Path d="M155 98l3.5 3.5 6.5-7" stroke={S} strokeWidth="3" />
	</Illustration>
);

/** No evaluations: a clipboard with a freezer sketched on it, and a plus to start one. */
export const S4nEvaluationsIllustration: React.FC<IllustrationProps> = (p) => (
	<Illustration {...p}>
		<Rect x="50" y="34" width="76" height="96" rx="9" fill={S} {...ink} />
		<Rect x="70" y="26" width="36" height="14" rx="5" fill={AS} {...ink} />
		<Rect x="64" y="56" width="48" height="34" rx="5" fill={M} opacity="0.35" {...ink} strokeWidth="2.5" />
		<Path d="M64 66h48M70 61h10" {...ink} strokeWidth="2.5" />
		<Path d="M64 102h48M64 114h30" stroke={M} strokeWidth="4" />
		<Circle cx="144" cy="112" r="13" fill={A} {...ink} />
		<Path d="M144 105v14M137 112h14" stroke={S} strokeWidth="3.5" />
	</Illustration>
);

/** An empty pipeline: three columns of cards, the middle one waiting for its first. */
export const S4nPipelineIllustration: React.FC<IllustrationProps> = (p) => (
	<Illustration {...p}>
		{[0, 1, 2].map((i) => (
			<G key={i}>
				<Rect x={34 + i * 46} y="40" width="40" height="90" rx="7" fill={i === 1 ? AS : S} {...ink} />
				<Circle cx={44 + i * 46} cy="50" r="3.5" fill={i === 1 ? A : M} />
			</G>
		))}
		<Rect x="40" y="62" width="28" height="16" rx="4" fill={S} {...ink} strokeWidth="2.5" />
		<Rect x="40" y="84" width="28" height="16" rx="4" fill={S} {...ink} strokeWidth="2.5" />
		<Rect x="86" y="62" width="28" height="16" rx="4" fill="none" stroke={A} strokeWidth="2.5" strokeDasharray="4 4" />
		<Rect x="132" y="62" width="28" height="16" rx="4" fill={S} {...ink} strokeWidth="2.5" />
	</Illustration>
);

/** No price queries: a speech bubble with a naira sign, and a tick: nothing waiting. */
export const S4nPriceQueriesIllustration: React.FC<IllustrationProps> = (p) => (
	<Illustration {...p}>
		<Path d="M44 44a12 12 0 0 1 12-12h72a12 12 0 0 1 12 12v44a12 12 0 0 1-12 12H84l-22 18v-18h-6a12 12 0 0 1-12-12z" fill={S} {...ink} />
		<Path d="M82 82V50l24 32V50M76 62h36M76 70h36" {...ink} strokeWidth="3.5" />
		<Circle cx="146" cy="108" r="13" fill={A} {...ink} />
		<Path d="M140 108l4 4 7-8" stroke={S} strokeWidth="3.5" />
	</Illustration>
);

/** No sales orders: a receipt beside a boxed freezer. */
export const S4nOrdersIllustration: React.FC<IllustrationProps> = (p) => (
	<Illustration {...p}>
		<Path d="M40 34h52v94l-9-6-8.5 6-8.5-6-8.5 6-8.5-6-9 6z" fill={S} {...ink} />
		<Path d="M52 54h28M52 68h28M52 82h18" stroke={M} strokeWidth="4" />
		<Rect x="104" y="62" width="58" height="62" rx="6" fill={AS} {...ink} />
		<Path d="M104 80h58M126 62v18M140 62v18" {...ink} />
		<Path d="M118 100h30" stroke={A} strokeWidth="4" />
	</Illustration>
);

/** Pricing rules: a price tag with a naira sign and a dial. */
export const S4nPricingIllustration: React.FC<IllustrationProps> = (p) => (
	<Illustration {...p}>
		<Path d="M44 76V44a8 8 0 0 1 8-8h32l50 50a8 8 0 0 1 0 11.3L102.3 119a8 8 0 0 1-11.3 0z" fill={S} {...ink} />
		<Circle cx="64" cy="56" r="7" fill={A} {...ink} />
		<Path d="M86 100V76l16 22V76M82 84h24M82 90h24" {...ink} strokeWidth="3" />
		<Circle cx="150" cy="54" r="16" fill={AS} {...ink} />
		<Path d="M150 54l8-7" {...ink} />
	</Illustration>
);

/** Equipment brands: a stack of brand badges, the top one with a plus. */
export const S4nBrandsIllustration: React.FC<IllustrationProps> = (p) => (
	<Illustration {...p}>
		<Rect x="46" y="88" width="96" height="30" rx="15" fill={M} opacity="0.45" {...ink} />
		<Rect x="40" y="62" width="104" height="30" rx="15" fill={AS} {...ink} />
		<Rect x="52" y="36" width="92" height="30" rx="15" fill={S} {...ink} />
		<Path d="M68 51h44" stroke={M} strokeWidth="4" />
		<Circle cx="152" cy="108" r="13" fill={A} {...ink} />
		<Path d="M152 101v14M145 108h14" stroke={S} strokeWidth="3.5" />
	</Illustration>
);

/** Reports: a page with bars and a download arrow. */
export const S4nReportsIllustration: React.FC<IllustrationProps> = (p) => (
	<Illustration {...p}>
		<Rect x="52" y="30" width="78" height="100" rx="9" fill={S} {...ink} />
		<Path d="M66 50h50" stroke={M} strokeWidth="4" />
		<Rect x="68" y="88" width="10" height="26" rx="2" fill={AS} {...ink} strokeWidth="2.5" />
		<Rect x="86" y="74" width="10" height="40" rx="2" fill={A} {...ink} strokeWidth="2.5" />
		<Rect x="104" y="64" width="10" height="50" rx="2" fill={AS} {...ink} strokeWidth="2.5" />
		<Circle cx="146" cy="110" r="13" fill={A} {...ink} />
		<Path d="M146 103v12M140.5 110l5.5 5.5 5.5-5.5" stroke={S} strokeWidth="3" />
	</Illustration>
);

/** Agent performance: a podium with the winner's star. */
export const S4nAgentsIllustration: React.FC<IllustrationProps> = (p) => (
	<Illustration {...p}>
		<Rect x="44" y="92" width="36" height="34" rx="4" fill={M} opacity="0.45" {...ink} />
		<Rect x="80" y="72" width="40" height="54" rx="4" fill={AS} {...ink} />
		<Rect x="120" y="100" width="36" height="26" rx="4" fill={S} {...ink} />
		<Path d="M100 36l5.5 11.2 12.3 1.8-8.9 8.7 2.1 12.3L100 64.2 89 70l2.1-12.3-8.9-8.7 12.3-1.8z" fill={A} {...ink} />
		<Path d="M98 96h4M58 106h8M134 112h8" {...ink} />
	</Illustration>
);

/** No regional operations: a dashed route between two map pins, a flatbed truck carrying a freezer, not set off yet. */
export const S4nRegionalIllustration: React.FC<IllustrationProps> = (p) => (
	<Illustration {...p}>
		{/* the route, not driven yet */}
		<Path d="M48 58c22 0 30 10 54 10s34-12 52-12" fill="none" stroke={M} strokeWidth="3.5" strokeDasharray="6 6" />
		{/* where a unit is collected: a pin */}
		<Path d="M40 60c-9-11-14-18-14-25a14 14 0 0 1 28 0c0 7-5 14-14 25z" fill={S} {...ink} />
		<Circle cx="40" cy="35" r="5" fill={M} {...ink} strokeWidth="2" />
		{/* where it's delivered: the orange pin */}
		<Path d="M160 58c-9-11-14-18-14-25a14 14 0 0 1 28 0c0 7-5 14-14 25z" fill={A} {...ink} />
		<Circle cx="160" cy="33" r="5" fill={S} {...ink} strokeWidth="2" />
		{/* a flatbed truck with a freezer standing on the bed */}
		<Rect x="62" y="76" width="36" height="38" rx="5" fill={S} {...ink} />
		<Path d="M62 88h36" {...ink} strokeWidth="2" />
		<Rect x="68" y="80" width="12" height="4" rx="2" fill={AS} {...ink} strokeWidth="2" />
		<Rect x="50" y="114" width="66" height="10" rx="3" fill={M} {...ink} />
		<Path d="M116 98h16l12 12v14h-28z" fill={AS} {...ink} />
		<Path d="M121 103h9l7 7h-16z" fill={S} {...ink} strokeWidth="2" />
		<Circle cx="68" cy="128" r="7" fill={S} {...ink} />
		<Circle cx="130" cy="128" r="7" fill={S} {...ink} />
		<Path d="M34 136h132" stroke={M} strokeWidth="3" />
	</Illustration>
);
