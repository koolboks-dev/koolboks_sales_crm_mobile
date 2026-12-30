import React from 'react';
import { Circle, Ellipse, G, Path, Polygon, Rect } from './svg';
import { Illustration, IllustrationProps, ink } from './Illustration';

/*
 * KoolSpace Customers (app/koolspace-customers and the customer's own area,
 * app/my-koolspace): empty charts and lists, in the house style
 * (illustrations.tsx): chunky charcoal outlines, a white main object, one or
 * two orange focal points.
 */

const S = 'var(--ill-surface)';
const A = 'var(--ill-accent)';
const AS = 'var(--ill-accent-soft)';
const M = 'var(--ill-muted)';

/** No new customers yet: a shop front with its shutter half up and a welcome star. */
export const KsNewCustomersIllustration: React.FC<IllustrationProps> = (p) => (
	<Illustration {...p}>
		<Path d="M40 60l10-24h100l10 24z" fill={AS} {...ink} />
		<Path d="M40 60c0 8 8 12 15 12s15-4 15-12c0 8 8 12 15 12s15-4 15-12c0 8 8 12 15 12s15-4 15-12c0 8 8 12 15 12s15-4 15-12" fill={S} {...ink} />
		<Rect x="48" y="72" width="104" height="58" fill={S} {...ink} />
		<Rect x="60" y="86" width="44" height="44" fill={M} opacity="0.4" {...ink} />
		<Path d="M60 96h44M60 106h44" {...ink} strokeWidth="2.5" />
		<Rect x="114" y="86" width="26" height="22" rx="3" fill={S} {...ink} strokeWidth="2.5" />
		<Circle cx="150" cy="44" r="14" fill={A} {...ink} />
		<Path d="M150 36l2.5 5.5 6 .6-4.5 4 1.3 6-5.3-3-5.3 3 1.3-6-4.5-4 6-.6z" fill={S} />
	</Illustration>
);

/** No ratings yet: five stars, the first one being filled in. */
export const KsRatingsIllustration: React.FC<IllustrationProps> = (p) => {
	const star = (cx: number, cy: number, r: number) => {
		const pts = Array.from({ length: 10 }, (_, i) => {
			const a = -Math.PI / 2 + (i * Math.PI) / 5;
			const rr = i % 2 ? r * 0.45 : r;
			return `${(cx + rr * Math.cos(a)).toFixed(1)},${(cy + rr * Math.sin(a)).toFixed(1)}`;
		});
		return pts.join(' ');
	};
	return (
		<Illustration {...p}>
			<Rect x="30" y="58" width="140" height="46" rx="23" fill={S} {...ink} />
			{[0, 1, 2, 3, 4].map((i) => (
				<Polygon key={i} points={star(52 + i * 24, 81, 10)} fill={i === 0 ? A : M} opacity={i === 0 ? 1 : 0.5} {...ink} strokeWidth="2.5" />
			))}
			<Path d="M60 124h80" stroke={M} strokeWidth="4" />
			<Path d="M46 40l-6-8M100 34V24M154 40l6-8" stroke={A} strokeWidth="3.5" />
		</Illustration>
	);
};

/** No door openings: a closed freezer with a small sensor and quiet signal waves. */
export const KsDoorIllustration: React.FC<IllustrationProps> = (p) => (
	<Illustration {...p}>
		<Rect x="56" y="40" width="72" height="90" rx="8" fill={S} {...ink} />
		<Path d="M56 64h72" {...ink} />
		<Rect x="66" y="50" width="22" height="6" rx="3" fill={AS} {...ink} strokeWidth="2" />
		<Rect x="108" y="74" width="12" height="20" rx="3" fill={A} {...ink} strokeWidth="2.5" />
		<Path d="M136 74a14 14 0 0 1 0 20M146 68a24 24 0 0 1 0 32" stroke={M} strokeWidth="3.5" />
		<Path d="M66 112h30" stroke={M} strokeWidth="4" />
		<Path d="M64 130v6M120 130v6" {...ink} />
	</Illustration>
);

/** No agents' customers: two agent badges with an empty slot between them. */
export const KsAgentsIllustration: React.FC<IllustrationProps> = (p) => (
	<Illustration {...p}>
		{[44, 124].map((x, i) => (
			<G key={x}>
				<Rect x={x} y="44" width="40" height="56" rx="7" fill={S} {...ink} />
				<Circle cx={x + 20} cy="64" r="9" fill={i ? AS : M} opacity={i ? 1 : 0.6} {...ink} strokeWidth="2.5" />
				<Path d={`M${x + 10} 88c2-6 6-9 10-9s8 3 10 9`} {...ink} strokeWidth="2.5" />
			</G>
		))}
		<Rect x="90" y="52" width="28" height="40" rx="6" fill="none" stroke={A} strokeWidth="3" strokeDasharray="5 5" />
		<Path d="M104 64v16M96 72h16" stroke={A} strokeWidth="3.5" />
		<Path d="M50 118h100" stroke={M} strokeWidth="4" />
	</Illustration>
);

/** Nobody at risk: a wallet with a green-style tick (the accent), everyone paying. */
export const KsAllPayingIllustration: React.FC<IllustrationProps> = (p) => (
	<Illustration {...p}>
		<Rect x="40" y="52" width="104" height="70" rx="10" fill={S} {...ink} />
		<Path d="M40 70h104" {...ink} />
		<Rect x="112" y="80" width="40" height="24" rx="6" fill={AS} {...ink} />
		<Circle cx="124" cy="92" r="4" fill={A} />
		<Path d="M54 52l46-18 10 18" fill={M} opacity="0.5" {...ink} strokeWidth="2.5" />
		<Circle cx="150" cy="46" r="14" fill={A} {...ink} />
		<Path d="M143 46l5 5 9-10" stroke={S} strokeWidth="3.5" />
	</Illustration>
);

/** No weekly payments yet: a calendar week with coins stacking on the first day. */
export const KsPaymentsIllustration: React.FC<IllustrationProps> = (p) => (
	<Illustration {...p}>
		<Rect x="36" y="40" width="128" height="86" rx="9" fill={S} {...ink} />
		<Path d="M36 60h128" {...ink} />
		<Path d="M60 32v16M140 32v16" {...ink} />
		{[0, 1, 2, 3, 4, 5].map((i) => (
			<Rect key={i} x={46 + i * 19} y="72" width="13" height="40" rx="3" fill={i === 0 ? AS : M} opacity={i === 0 ? 1 : 0.35} {...ink} strokeWidth="2" />
		))}
		<Ellipse cx="52" cy="104" rx="9" ry="4" fill={A} {...ink} strokeWidth="2" />
		<Ellipse cx="52" cy="96" rx="9" ry="4" fill={A} {...ink} strokeWidth="2" />
	</Illustration>
);

/** No freezer plan yet: a freezer with a blank plan card hanging from it. */
export const KsFreezerPlanIllustration: React.FC<IllustrationProps> = (p) => (
	<Illustration {...p}>
		<Rect x="44" y="44" width="70" height="86" rx="8" fill={S} {...ink} />
		<Path d="M44 66h70" {...ink} />
		<Rect x="54" y="52" width="20" height="6" rx="3" fill={AS} {...ink} strokeWidth="2" />
		<Path d="M114 74h14" {...ink} strokeWidth="2.5" />
		<Rect x="128" y="62" width="40" height="52" rx="6" fill={S} {...ink} />
		<Path d="M136 76h24M136 86h16" stroke={M} strokeWidth="3.5" />
		<Circle cx="148" cy="102" r="6" fill={A} {...ink} strokeWidth="2" />
		<Path d="M52 130v6M106 130v6" {...ink} />
	</Illustration>
);

/** No weeks yet: an empty ledger page with a small clock waiting on the first week. */
export const KsWeeksIllustration: React.FC<IllustrationProps> = (p) => (
	<Illustration {...p}>
		<Rect x="40" y="36" width="96" height="98" rx="8" fill={S} {...ink} />
		<Path d="M40 56h96" {...ink} />
		{[70, 84, 98, 112].map((y) => (
			<Path key={y} d={`M52 ${y}h72`} stroke={M} strokeWidth="3" strokeDasharray="6 6" />
		))}
		<Circle cx="144" cy="104" r="22" fill={AS} {...ink} />
		<Path d="M144 92v12l8 6" stroke={A} strokeWidth="3.5" strokeLinecap="round" />
	</Illustration>
);

/** No payments recorded by agents: a clipboard with an empty receipt and a coin ready. */
export const KsAgentPaymentsIllustration: React.FC<IllustrationProps> = (p) => (
	<Illustration {...p}>
		<Rect x="50" y="40" width="74" height="94" rx="8" fill={S} {...ink} />
		<Rect x="72" y="32" width="30" height="14" rx="4" fill={M} opacity="0.6" {...ink} strokeWidth="2.5" />
		<Path d="M62 64h50M62 78h36M62 92h44" stroke={M} strokeWidth="3.5" />
		<Path d="M62 112h22" stroke={A} strokeWidth="3.5" />
		<Circle cx="140" cy="96" r="20" fill={A} {...ink} />
		<Path d="M133 106V86l14 20V86M130 93h20M130 99h20" stroke={S} strokeWidth="2.5" />
	</Illustration>
);

/** No location: a folded map with a dashed pin still to land. */
export const KsLocationIllustration: React.FC<IllustrationProps> = (p) => (
	<Illustration {...p}>
		<Path d="M36 56l40-14 48 14 40-14v80l-40 14-48-14-40 14z" fill={S} {...ink} />
		<Path d="M76 42v80M124 56v80" {...ink} strokeWidth="2.5" />
		<Path d="M48 100c14-10 30 6 44-4s28 4 40-6" stroke={M} strokeWidth="3" strokeDasharray="5 5" />
		<Path d="M100 44c-11 0-19 8-19 18 0 13 19 32 19 32s19-19 19-32c0-10-8-18-19-18z" fill={A} {...ink} />
		<Circle cx="100" cy="62" r="6" fill={S} {...ink} strokeWidth="2" />
	</Illustration>
);

/** No freezer linked: a freezer and a device joined by a dashed link. */
export const KsFreezerLinkIllustration: React.FC<IllustrationProps> = (p) => (
	<Illustration {...p}>
		<Rect x="36" y="46" width="62" height="84" rx="8" fill={S} {...ink} />
		<Path d="M36 68h62" {...ink} />
		<Rect x="46" y="54" width="18" height="6" rx="3" fill={AS} {...ink} strokeWidth="2" />
		<Rect x="132" y="70" width="32" height="40" rx="6" fill={S} {...ink} />
		<Circle cx="148" cy="84" r="5" fill={A} {...ink} strokeWidth="2" />
		<Path d="M140 100h16" stroke={M} strokeWidth="3" />
		<Path d="M98 90h34" stroke={A} strokeWidth="3.5" strokeDasharray="6 5" />
		<Path d="M150 62a12 12 0 0 1 12-8M150 54a20 20 0 0 1 18-12" stroke={M} strokeWidth="3" />
	</Illustration>
);

/** No KYC: an ID card under a magnifying glass. */
export const KsKycIllustration: React.FC<IllustrationProps> = (p) => (
	<Illustration {...p}>
		<Rect x="36" y="48" width="104" height="70" rx="9" fill={S} {...ink} />
		<Circle cx="64" cy="76" r="11" fill={AS} {...ink} strokeWidth="2.5" />
		<Path d="M50 104c3-8 8-12 14-12s11 4 14 12" {...ink} strokeWidth="2.5" />
		<Path d="M88 70h38M88 82h28M88 94h34" stroke={M} strokeWidth="3.5" />
		<Circle cx="140" cy="104" r="18" fill={S} opacity="0.9" {...ink} />
		<Path d="M153 117l14 14" {...ink} strokeWidth="5" />
		<Path d="M133 104h14" stroke={A} strokeWidth="3.5" />
	</Illustration>
);

/** No signed agreement: a document with an empty signature line and a pen. */
export const KsAgreementIllustration: React.FC<IllustrationProps> = (p) => (
	<Illustration {...p}>
		<Path d="M54 34h60l22 22v78H54z" fill={S} {...ink} />
		<Path d="M114 34v22h22" {...ink} strokeWidth="2.5" />
		<Path d="M66 64h40M66 76h56M66 88h48" stroke={M} strokeWidth="3.5" />
		<Path d="M66 116h44" {...ink} strokeWidth="2.5" />
		<Path d="M68 110c6-8 10 4 16-2" stroke={A} strokeWidth="3" />
		<Path d="M150 70l12 12-34 34-14 2 2-14z" fill={A} {...ink} />
		<Path d="M144 76l12 12" {...ink} strokeWidth="2.5" />
	</Illustration>
);
