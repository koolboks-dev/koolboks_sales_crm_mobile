import React from 'react';
import { Circle, G, Path, Rect } from './svg';
import { Illustration, IllustrationProps, ink, Sparkle } from './Illustration';

/*
 * IT Support (app/it-support): the asset register and starters and leavers,
 * in the house style (illustrations.tsx): chunky charcoal outlines, a white
 * main object, one or two orange focal points.
 */

const S = 'var(--ill-surface)';
const A = 'var(--ill-accent)';
const AS = 'var(--ill-accent-soft)';
const M = 'var(--ill-muted)';
const K = 'var(--ill-ink)';

/** IT assets: a laptop and a phone, with an orange asset tag hanging off the laptop. */
export const ItAssetsIllustration: React.FC<IllustrationProps> = (p) => (
	<Illustration {...p}>
		{/* laptop screen and base */}
		<Rect x="44" y="50" width="86" height="56" rx="6" fill={S} {...ink} />
		<Rect x="52" y="58" width="70" height="40" rx="3" fill={AS} />
		<Path d="M60 70h30M60 80h46M60 90h22" stroke={S} strokeWidth="3" />
		<Path d="M34 106h106l-6 12H40z" fill={M} {...ink} />
		{/* the asset tag on a string */}
		<Path d="M130 70c8 2 12 8 12 14" {...ink} strokeWidth="2" />
		<Path d="M134 84h22v24h-22l-6-12z" fill={A} {...ink} />
		<Circle cx="137" cy="96" r="2.5" fill={S} />
		<Path d="M142 92h9M142 100h7" stroke={S} strokeWidth="2.5" />
		{/* phone */}
		<Rect x="148" y="40" width="22" height="38" rx="5" fill={S} {...ink} />
		<Path d="M155 70h8" stroke={K} strokeWidth="2.5" />
		<Sparkle x={36} y={44} s={5} />
	</Illustration>
);

/** Starters and leavers: a person between an arrow coming in and one going out, with a checklist. */
export const StartersLeaversIllustration: React.FC<IllustrationProps> = (p) => (
	<Illustration {...p}>
		{/* the checklist behind */}
		<Rect x="112" y="40" width="48" height="62" rx="6" fill={S} {...ink} />
		{[54, 70, 86].map((y, i) => (
			<G key={y}>
				<Rect x="120" y={y - 5} width="10" height="10" rx="2" fill={i < 2 ? A : M} {...ink} strokeWidth="2" />
				<Path d={`M136 ${y}h16`} stroke={M} strokeWidth="3" />
			</G>
		))}
		{/* the person */}
		<Circle cx="84" cy="62" r="13" fill={S} {...ink} />
		<Path d="M60 124c0-22 10-36 24-36s24 14 24 36z" fill={AS} {...ink} />
		{/* in (orange) and out (charcoal) arrows */}
		<Path d="M28 82h20m-7-7 7 7-7 7" stroke={A} strokeWidth="4" />
		<Path d="M128 118h22m-7-7 7 7-7 7" stroke={K} strokeWidth="3" />
		<Sparkle x={44} y={46} s={5} />
	</Illustration>
);

/** IT report not loading: a monitor with a bar chart, its plug pulled out. */
export const ItReportIllustration: React.FC<IllustrationProps> = (p) => (
	<Illustration {...p}>
		<Rect x="40" y="34" width="104" height="70" rx="7" fill={S} {...ink} />
		<Path d="M58 88V70M76 88V58M94 88V76M112 88V64" stroke={M} strokeWidth="7" />
		<Path d="M80 104v12M66 118h28" {...ink} />
		{/* the cable, unplugged */}
		<Path d="M144 82c14 0 14 22 2 30" {...ink} strokeWidth="2.5" />
		<Rect x="138" y="110" width="14" height="12" rx="2" fill={A} {...ink} />
		<Path d="M142 122v6M148 122v6" {...ink} strokeWidth="2.5" />
		<Rect x="154" y="128" width="16" height="10" rx="2" fill={S} {...ink} />
		<Path d="M158 131h0.1M166 131h0.1" stroke={K} strokeWidth="3" />
	</Illustration>
);

/** Assets by type, none yet: an empty shelf with dashed outlines of a laptop, a phone and a monitor. */
export const ItByTypeIllustration: React.FC<IllustrationProps> = (p) => (
	<Illustration {...p}>
		<Path d="M28 112h144" {...ink} />
		<Path d="M36 112v14M164 112v14" {...ink} />
		<Rect x="40" y="78" width="46" height="30" rx="4" fill="none" stroke={M} strokeWidth="3" strokeDasharray="5 5" />
		<Rect x="96" y="70" width="18" height="38" rx="4" fill="none" stroke={M} strokeWidth="3" strokeDasharray="5 5" />
		<Rect x="124" y="64" width="40" height="30" rx="4" fill="none" stroke={M} strokeWidth="3" strokeDasharray="5 5" />
		<Path d="M144 94v14" stroke={M} strokeWidth="3" strokeDasharray="5 5" />
		{/* the first tag, waiting */}
		<Path d="M88 34h28v20H88l-7-10z" fill={A} {...ink} />
		<Circle cx="90" cy="44" r="2.5" fill={S} />
		<Path d="M96 41h14M96 47h10" stroke={S} strokeWidth="2.5" />
		<Sparkle x={150} y={42} s={5} />
	</Illustration>
);

/** Assets by status, none yet: an asset tag with three status lights, all off but one ring. */
export const ItByStatusIllustration: React.FC<IllustrationProps> = (p) => (
	<Illustration {...p}>
		<Path d="M56 46h88a8 8 0 0 1 8 8v52a8 8 0 0 1-8 8H56l-22-34z" fill={S} {...ink} />
		<Circle cx="58" cy="80" r="5" fill={AS} {...ink} strokeWidth="2" />
		{[0, 1, 2].map((i) => (
			<Circle key={i} cx={88 + i * 22} cy="66" r="7" fill={i === 0 ? A : M} {...ink} strokeWidth="2" />
		))}
		<Path d="M82 92h52M82 102h34" stroke={M} strokeWidth="4" />
	</Illustration>
);

/** Assets by location, none yet: an office building with a map pin over it. */
export const ItByLocationIllustration: React.FC<IllustrationProps> = (p) => (
	<Illustration {...p}>
		<Rect x="48" y="58" width="60" height="68" rx="4" fill={S} {...ink} />
		{[0, 1, 2].map((r) =>
			[0, 1, 2].map((c) => <Rect key={`${r}${c}`} x={56 + c * 17} y={66 + r * 16} width="10" height="9" rx="1.5" fill={M} />),
		)}
		<Rect x="70" y="108" width="16" height="18" rx="2" fill={AS} {...ink} strokeWidth="2" />
		<Path d="M108 126h50V90h-50" fill={S} {...ink} />
		<Path d="M118 100h10M138 100h10M118 112h10M138 112h10" stroke={M} strokeWidth="4" />
		<Path d="M34 126h134" {...ink} />
		{/* the pin */}
		<Path d="M136 74c-10-12-16-20-16-28a16 16 0 0 1 32 0c0 8-6 16-16 28z" fill={A} {...ink} />
		<Circle cx="136" cy="46" r="6" fill={S} {...ink} strokeWidth="2" />
	</Illustration>
);

/** IT dashboard not loading: a server rack, one orange warning light, its cable cut off. */
export const ItDashboardIllustration: React.FC<IllustrationProps> = (p) => (
	<Illustration {...p}>
		<Rect x="62" y="28" width="62" height="102" rx="6" fill={S} {...ink} />
		{[0, 1, 2].map((i) => (
			<G key={i}>
				<Rect x="70" y={38 + i * 30} width="46" height="22" rx="3" fill={M} opacity="0.5" />
				<Path d={`M76 ${49 + i * 30}h20`} stroke={S} strokeWidth="3" />
				<Circle cx="108" cy={49 + i * 30} r="3.5" fill={i === 1 ? A : S} {...ink} strokeWidth="2" />
			</G>
		))}
		{/* its cable, cut off: no connection */}
		<Path d="M124 79h16" {...ink} />
		<Path d="M140 79h8" {...ink} strokeDasharray="3 5" />
		<Circle cx="160" cy="79" r="11" fill={A} {...ink} />
		<Path d="M155 74l10 10M165 74l-10 10" stroke={S} strokeWidth="3" />
	</Illustration>
);

/** Assets by status, none yet: an empty donut, one dashed slice in orange waiting, a laptop in the middle. */
export const ItStatusDonutIllustration: React.FC<IllustrationProps> = (p) => (
	<Illustration {...p}>
		<Circle cx="100" cy="80" r="46" fill={S} {...ink} />
		<Circle cx="100" cy="80" r="26" fill={AS} {...ink} />
		<Path d="M100 34a46 46 0 0 1 40 23" fill="none" stroke={A} strokeWidth="6" strokeDasharray="7 6" />
		<Path d="M100 34v20M140 57l-17 10" {...ink} strokeWidth="2" />
		{/* a little laptop in the hole */}
		<Rect x="89" y="71" width="22" height="14" rx="2" fill={S} {...ink} strokeWidth="2" />
		<Path d="M85 88h30" {...ink} strokeWidth="2.5" />
		<Sparkle x={154} y={110} s={5} />
	</Illustration>
);

/** Assets by type, none yet: a tablet, a router with its signal and a printer, waiting to be counted. */
export const ItTypeStackIllustration: React.FC<IllustrationProps> = (p) => (
	<Illustration {...p}>
		{/* tablet */}
		<Rect x="30" y="58" width="40" height="56" rx="6" fill={S} {...ink} />
		<Circle cx="50" cy="106" r="2.5" fill={K} />
		{/* router and signal */}
		<Rect x="80" y="96" width="44" height="18" rx="4" fill={AS} {...ink} />
		<Path d="M92 96V84M112 96V84" {...ink} />
		<Circle cx="92" cy="105" r="2.5" fill={A} />
		<Circle cx="102" cy="105" r="2.5" fill={M} />
		<Path d="M90 70a16 16 0 0 1 24 0M94 76a9 9 0 0 1 16 0" stroke={A} strokeWidth="3" />
		{/* printer */}
		<Rect x="134" y="80" width="40" height="34" rx="5" fill={S} {...ink} />
		<Path d="M142 80V64h24v16" fill={S} {...ink} />
		<Path d="M142 104h24" stroke={M} strokeWidth="4" />
		<Path d="M24 118h156" {...ink} />
	</Illustration>
);

/** Nobody starting or leaving soon: two weeks on a calendar, all clear, with a door left open. */
export const ItNoMoversIllustration: React.FC<IllustrationProps> = (p) => (
	<Illustration {...p}>
		<Rect x="34" y="38" width="88" height="84" rx="7" fill={S} {...ink} />
		<Path d="M34 56h88" {...ink} />
		<Path d="M54 30v14M102 30v14" {...ink} />
		{[0, 1].map((r) =>
			[0, 1, 2, 3, 4].map((c) => <Rect key={`${r}${c}`} x={42 + c * 15.5} y={66 + r * 24} width="10" height="14" rx="2" fill={M} opacity="0.45" />),
		)}
		{/* the door */}
		<Rect x="132" y="52" width="38" height="70" rx="3" fill={AS} {...ink} />
		<Path d="M132 52l18 8v70l-18-8z" fill={S} {...ink} />
		<Circle cx="145" cy="92" r="2.5" fill={A} />
		<Path d="M126 122h52" {...ink} />
	</Illustration>
);
