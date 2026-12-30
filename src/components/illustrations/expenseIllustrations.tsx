import React from 'react';
import { Circle, G, Path, Rect } from './svg';
import { Illustration, IllustrationProps, ink, Sparkle } from './Illustration';

/*
 * Expenses (app/finance/expenses, app/repossession/expenses), in the house
 * style (illustrations.tsx): chunky charcoal outlines, a white main object,
 * one or two orange focal points.
 */

const S = 'var(--ill-surface)';
const A = 'var(--ill-accent)';
const AS = 'var(--ill-accent-soft)';
const M = 'var(--ill-muted)';
const K = 'var(--ill-ink)';

/** The naira sign, drawn (no font): centre x, y, height h. */
const Naira = ({ x, y, h, color = S, w = 2.6 }: { x: number; y: number; h: number; color?: string; w?: number }) => (
	<Path d={`M${x - h * 0.28} ${y + h / 2}V${y - h / 2}L${x + h * 0.28} ${y + h / 2}V${y - h / 2}M${x - h * 0.45} ${y - h * 0.1}h${h * 0.9}M${x - h * 0.45} ${y + h * 0.12}h${h * 0.9}`} stroke={color} strokeWidth={w} />
);

/** No expenses in the period: a blank receipt with a zigzag edge, an orange naira coin resting on it. */
export const ExpensesEmptyIllustration: React.FC<IllustrationProps> = (p) => (
	<Illustration {...p}>
		<Path d="M62 30h66v92l-8.25-6-8.25 6-8.25-6-8.25 6-8.25-6-8.25 6-8.25-6-8.25 6z" fill={S} {...ink} />
		<Path d="M74 46h42" stroke={K} strokeWidth="3" />
		<Path d="M74 60h30M74 72h36M74 84h24" stroke={M} strokeWidth="4" strokeDasharray="2 7" />
		<Path d="M74 100h42" stroke={M} strokeWidth="3" />
		<Circle cx="136" cy="104" r="18" fill={A} {...ink} />
		<Naira x={136} y={104} h={16} />
		<Sparkle x={48} y={60} s={5} />
	</Illustration>
);

/** Expenses can't load: a receipt behind a cloud with an orange X. */
export const ExpensesUnavailableIllustration: React.FC<IllustrationProps> = (p) => (
	<Illustration {...p}>
		<Path d="M50 40h56v76l-7-5-7 5-7-5-7 5-7-5-7 5-7-5-7 5z" fill={S} {...ink} />
		<Path d="M60 54h36M60 66h28M60 78h32" stroke={M} strokeWidth="4" />
		<Path d="M104 118a16 16 0 0 1 2-31.8 22 22 0 0 1 42.6 3.8A14 14 0 0 1 148 118z" fill={S} {...ink} />
		<Circle cx="128" cy="104" r="11" fill={A} {...ink} />
		<Path d="M123.5 99.5l9 9M132.5 99.5l-9 9" stroke={S} strokeWidth="3" />
	</Illustration>
);

/** No claims yet: a clipboard claim form with a fuel pump, a road toll ticket and a naira tag. */
export const ExpenseClaimsIllustration: React.FC<IllustrationProps> = (p) => (
	<Illustration {...p}>
		<Rect x="56" y="34" width="70" height="92" rx="8" fill={S} {...ink} />
		<Rect x="76" y="28" width="30" height="14" rx="4" fill={M} {...ink} />
		{[60, 80, 100].map((y, i) => (
			<G key={y}>
				<Rect x="66" y={y - 6} width="12" height="12" rx="3" fill="none" stroke={M} strokeWidth="2.5" strokeDasharray="3 3" />
				<Path d={`M86 ${y}h${i === 1 ? 22 : 28}`} stroke={M} strokeWidth="4" />
			</G>
		))}
		{/* fuel pump */}
		<Rect x="130" y="70" width="24" height="40" rx="4" fill={AS} {...ink} />
		<Rect x="135" y="76" width="14" height="10" rx="2" fill={S} {...ink} strokeWidth="2" />
		<Path d="M154 80h6v20a4 4 0 0 1-8 0" {...ink} strokeWidth="2.5" />
		<Path d="M126 112h32" {...ink} />
		{/* naira tag */}
		<Path d="M30 92h20l8 9-8 9H30z" fill={A} {...ink} />
		<Naira x={40} y={101} h={11} w={2.2} />
		<Sparkle x={150} y={46} s={5} />
	</Illustration>
);

/** Nothing waiting for approval: a neat stack of claims with an orange "approved" stamp. */
export const ExpenseApprovalsClearIllustration: React.FC<IllustrationProps> = (p) => (
	<Illustration {...p}>
		<Rect x="54" y="56" width="74" height="60" rx="6" fill={M} {...ink} transform="rotate(-6 91 86)" />
		<Rect x="58" y="48" width="74" height="64" rx="6" fill={S} {...ink} />
		<Path d="M70 62h40M70 74h30M70 86h36" stroke={M} strokeWidth="4" />
		{/* stamp */}
		<Circle cx="128" cy="100" r="20" fill={AS} stroke={A} strokeWidth="3" />
		<Circle cx="128" cy="100" r="14" fill="none" stroke={A} strokeWidth="2" strokeDasharray="3 3" />
		<Path d="M120 100l6 6 11-12" stroke={A} strokeWidth="4" />
		<Sparkle x={44} y={46} s={5} />
	</Illustration>
);

/** Expense app home, no trips yet: a suitcase with an orange luggage tag, a plane's dashed trail above. */
export const ExpenseNoTripsIllustration: React.FC<IllustrationProps> = (p) => (
	<Illustration {...p}>
		{/* the plane and its trail */}
		<Path d="M40 56c20-18 52-24 80-14" stroke={M} strokeWidth="3" strokeDasharray="5 6" />
		<G transform="rotate(-18 130 42)">
			<Path d="M126 44l-8 13h7l12-13z" fill={M} {...ink} strokeWidth="2.5" />
			<Path d="M112 39h32a5 5 0 0 1 0 10h-32l-4-5z" fill={S} {...ink} strokeWidth="2.5" />
			<Path d="M114 39l-5-9h6l7 9z" fill={A} {...ink} strokeWidth="2.5" />
			<Path d="M126 41l-6-9h6l10 9z" fill={M} {...ink} strokeWidth="2.5" />
		</G>
		{/* the suitcase */}
		<Path d="M84 64v-8a6 6 0 0 1 6-6h20a6 6 0 0 1 6 6v8" {...ink} />
		<Rect x="62" y="64" width="76" height="60" rx="9" fill={S} {...ink} />
		<Path d="M82 64v60M118 64v60" stroke={M} strokeWidth="4" />
		<Circle cx="72" cy="128" r="4" fill={K} />
		<Circle cx="128" cy="128" r="4" fill={K} />
		{/* the luggage tag */}
		<Path d="M138 78c8 0 12 4 12 10" {...ink} strokeWidth="2" />
		<Path d="M142 88h20v26h-20l-4-4V92z" fill={A} {...ink} />
		<Circle cx="152" cy="94" r="2.5" fill={S} />
		<Path d="M146 102h12M146 108h8" stroke={S} strokeWidth="2.5" />
		<Sparkle x={150} y={60} s={4} />
	</Illustration>
);

/** Expense app home, nothing waiting: an empty in-tray with an orange tick badge. */
export const ExpenseNothingWaitingIllustration: React.FC<IllustrationProps> = (p) => (
	<Illustration {...p}>
		{/* a sheet lifted out, done */}
		<Rect x="74" y="34" width="52" height="56" rx="5" fill={S} {...ink} transform="rotate(-6 100 62)" />
		<Path d="M84 50h30M84 60h24M84 70h28" stroke={M} strokeWidth="4" transform="rotate(-6 100 62)" />
		{/* the tray */}
		<Path d="M46 92h30l6 12h36l6-12h30v26a6 6 0 0 1-6 6H52a6 6 0 0 1-6-6z" fill={AS} {...ink} />
		<Path d="M46 92l14-20h80l14 20" {...ink} />
		{/* tick badge */}
		<Circle cx="142" cy="50" r="15" fill={A} {...ink} />
		<Path d="M135 50l5 5 9-10" stroke={S} strokeWidth="3.5" />
	</Illustration>
);
