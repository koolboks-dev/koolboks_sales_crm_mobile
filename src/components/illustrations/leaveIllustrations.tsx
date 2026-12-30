import React from 'react';
import { Circle, G, Path, Rect } from './svg';
import { Illustration, IllustrationProps, ink } from './Illustration';

/*
 * Leave (app/sales/leave): no leave coming up, nothing to approve, a month
 * with nobody away, and no leave types yet, in the house style
 * (illustrations.tsx): chunky charcoal outlines, a white main object, one or
 * two orange focal points.
 */

const S = 'var(--ill-surface)';
const A = 'var(--ill-accent)';
const AS = 'var(--ill-accent-soft)';
const M = 'var(--ill-muted)';

/** No leave coming up: a travel bag with a luggage tag, a sun, and a plus to ask for leave. */
export const LeaveNoneIllustration: React.FC<IllustrationProps> = (p) => (
	<Illustration {...p}>
		{/* the sun */}
		<Circle cx="146" cy="48" r="13" fill={A} {...ink} />
		<Path d="M146 26v-5M146 75v-5M124 48h-5M173 48h-5M131 33l-3-3M164 66l-3-3M161 33l3-3M128 66l3-3" stroke={A} strokeWidth="3" />
		{/* the bag */}
		<Path d="M76 58v-8a8 8 0 0 1 8-8h22a8 8 0 0 1 8 8v8" {...ink} strokeWidth="4" />
		<Rect x="52" y="58" width="86" height="64" rx="10" fill={S} {...ink} />
		<Path d="M52 80h86" {...ink} />
		<Path d="M74 58v64M116 58v64" stroke={M} strokeWidth="4" />
		<Circle cx="68" cy="126" r="4" fill={S} {...ink} />
		<Circle cx="122" cy="126" r="4" fill={S} {...ink} />
		{/* the luggage tag */}
		<Path d="M116 86l18 6-6 18-18-6z" fill={AS} {...ink} />
		<Circle cx="120" cy="92" r="2.5" fill={S} {...ink} strokeWidth="2" />
		{/* ask for leave */}
		<Circle cx="44" cy="112" r="13" fill={A} {...ink} />
		<Path d="M44 105v14M37 112h14" stroke={S} strokeWidth="3.5" />
	</Illustration>
);

/** Nothing to approve: a clipboard of requests, all ticked, with an approval stamp resting beside it. */
export const LeaveApprovalsIllustration: React.FC<IllustrationProps> = (p) => (
	<Illustration {...p}>
		{/* the clipboard */}
		<Rect x="46" y="36" width="72" height="92" rx="9" fill={S} {...ink} />
		<Rect x="66" y="28" width="32" height="14" rx="5" fill={AS} {...ink} />
		{[0, 1, 2].map((i) => (
			<G key={i}>
				<Rect x="58" y={56 + i * 22} width="13" height="13" rx="3.5" fill={i === 2 ? S : A} {...ink} strokeWidth="2" />
				{i < 2 && <Path d={`M61 ${62.5 + i * 22}l3 3 5-6`} stroke={S} strokeWidth="2.5" />}
				<Path d={`M78 ${62.5 + i * 22}h28`} stroke={M} strokeWidth="4" />
			</G>
		))}
		{/* the approval stamp */}
		<Path d="M136 74h16v18h-16z" fill={S} {...ink} />
		<Rect x="140" y="58" width="8" height="18" rx="4" fill={A} {...ink} />
		<Rect x="124" y="92" width="40" height="12" rx="4" fill={A} {...ink} />
		<Path d="M128 116h32" stroke={A} strokeWidth="3" strokeDasharray="3 5" />
	</Illustration>
);

/** Nobody on leave this month: a month page, and the whole team in, with a tick. */
export const LeaveEmptyMonthIllustration: React.FC<IllustrationProps> = (p) => (
	<Illustration {...p}>
		<Rect x="34" y="36" width="88" height="84" rx="9" fill={S} {...ink} />
		<Path d="M34 45a9 9 0 0 1 9-9h70a9 9 0 0 1 9 9v11H34z" fill={AS} {...ink} />
		<Path d="M54 28v14M102 28v14" {...ink} strokeWidth="4" />
		{[0, 1, 2, 3].map((c) =>
			[0, 1, 2].map((r) => <Rect key={`${c}${r}`} x={45 + c * 18} y={66 + r * 16} width="12" height="9" rx="2.5" fill={M} opacity="0.5" />),
		)}
		{/* the team, all in */}
		{[0, 2, 1].map((i) => (
			<G key={i}>
				<Circle cx={140 + i * 15} cy={i === 1 ? 74 : 80} r="8" fill={i === 1 ? A : S} {...ink} strokeWidth="2.2" />
				<Path d={`M${128 + i * 15} ${i === 1 ? 104 : 108}a12 12 0 0 1 24 0z`} fill={i === 1 ? A : S} {...ink} strokeWidth="2.2" />
			</G>
		))}
		<Circle cx="160" cy="122" r="10" fill={A} {...ink} />
		<Path d="M155 122l3.5 3.5 6.5-7" stroke={S} strokeWidth="3" />
	</Illustration>
);

/** No leave types: a stack of coloured tags on a ring, the top one blank, and a plus to add one. */
export const LeaveTypesIllustration: React.FC<IllustrationProps> = (p) => (
	<Illustration {...p}>
		<Circle cx="70" cy="44" r="9" fill={S} {...ink} strokeWidth="3" />
		{[2, 1, 0].map((i) => (
			<G key={i} transform={`rotate(${i * 9 - 6} 70 44)`}>
				<Path d={`M62 52h16l14 14v44a8 8 0 0 1-8 8h-28a8 8 0 0 1-8-8V66z`} transform={`translate(${i * 16} 0)`} fill={i === 0 ? S : i === 1 ? AS : A} {...ink} />
			</G>
		))}
		<Path d="M58 84h22M58 96h14" stroke={M} strokeWidth="4" />
		{/* add a type */}
		<Circle cx="146" cy="110" r="13" fill={A} {...ink} />
		<Path d="M146 103v14M139 110h14" stroke={S} strokeWidth="3.5" />
	</Illustration>
);

/** No approvers yet: a person card being dragged down into an empty, dashed approver slot. */
export const LeaveApproversIllustration: React.FC<IllustrationProps> = (p) => (
	<Illustration {...p}>
		{/* the empty slot */}
		<Rect x="46" y="94" width="108" height="34" rx="8" fill={S} stroke={M} strokeWidth="3" strokeDasharray="6 6" />
		<Path d="M92 111h16M100 103v16" stroke={M} strokeWidth="3" />
		{/* the approver being dropped in */}
		<G transform="rotate(-6 106 52)">
			<Rect x="62" y="36" width="88" height="32" rx="8" fill={S} {...ink} />
			<Circle cx="80" cy="52" r="8" fill={A} {...ink} strokeWidth="2.2" />
			<Path d="M96 47h40" stroke={M} strokeWidth="4" />
			<Path d="M96 58h26" stroke={AS} strokeWidth="4" />
		</G>
		{/* down into the slot */}
		<Path d="M100 74v12" stroke={A} strokeWidth="3.5" />
		<Path d="M94 81l6 6 6-6" stroke={A} strokeWidth="3.5" />
	</Illustration>
);
