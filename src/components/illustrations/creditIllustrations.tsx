import React from 'react';
import { Circle, Path, Rect } from './svg';
import { Illustration, IllustrationProps, ink } from './Illustration';

/*
 * Credit (app/credit): credit assessments and the bureau checks behind them,
 * in the house style (illustrations.tsx): chunky charcoal outlines, a white
 * main object, one or two orange focal points.
 */

const S = 'var(--ill-surface)';
const A = 'var(--ill-accent)';
const AS = 'var(--ill-accent-soft)';
const M = 'var(--ill-muted)';

/** No bureau check yet: a blank credit report with its score dial empty, a magnifier waiting over it. */
export const CreditCheckIllustration: React.FC<IllustrationProps> = (p) => (
	<Illustration {...p}>
		{/* the report */}
		<Rect x="40" y="26" width="84" height="108" rx="8" fill={S} {...ink} />
		<Path d="M52 42h44" {...ink} strokeWidth="3" />
		{/* the empty score dial */}
		<Path d="M58 84a24 24 0 0 1 48 0" fill="none" stroke={M} strokeWidth="7" strokeLinecap="round" />
		<Path d="M58 84a24 24 0 0 1 12-20.8" fill="none" stroke={AS} strokeWidth="7" strokeLinecap="round" />
		<Circle cx="82" cy="84" r="3" fill={S} {...ink} strokeWidth="2" />
		{/* lines still to fill */}
		<Path d="M52 102h60M52 114h60M52 126h36" stroke={M} strokeWidth="4" strokeDasharray="2 6" />
		{/* the magnifier */}
		<Circle cx="134" cy="88" r="22" fill={AS} fillOpacity="0.35" {...ink} />
		<Path d="M150 104l18 18" {...ink} strokeWidth="7" />
		<Path d="M150 104l18 18" stroke={A} strokeWidth="3.5" />
		<Path d="M126 80a10 10 0 0 1 10-6" {...ink} strokeWidth="2.5" />
	</Illustration>
);

/** Credit → KYC: a client's card handed across to the KYC team's ID card (a location pin on it), an orange arrow between them. */
export const CreditToKycIllustration: React.FC<IllustrationProps> = (p) => (
	<Illustration {...p}>
		{/* the client's card, from Credit */}
		<Rect x="18" y="48" width="66" height="78" rx="8" fill={S} {...ink} />
		<Circle cx="51" cy="74" r="11" fill={M} {...ink} strokeWidth="2.5" />
		<Path d="M33 108c0-18 36-18 36 0z" fill={M} {...ink} strokeWidth="2.5" />
		<Path d="M32 116h38" {...ink} strokeWidth="2.5" />
		{/* the hand-over */}
		<Path d="M92 86h22" {...ink} strokeWidth="4" />
		<Path d="M108 76l12 10-12 10z" fill={A} {...ink} strokeWidth="2.5" />
		{/* KYC's ID card with the place to visit */}
		<Rect x="124" y="40" width="62" height="88" rx="8" fill={S} {...ink} />
		<Rect x="124" y="40" width="62" height="18" rx="8" fill={AS} {...ink} strokeWidth="2.5" />
		<Path d="M155 72c-9 0-15 6-15 14 0 10 15 22 15 22s15-12 15-22c0-8-6-14-15-14z" fill={A} {...ink} strokeWidth="2.5" />
		<Circle cx="155" cy="86" r="5" fill={S} {...ink} strokeWidth="2" />
		<Path d="M138 118h34" {...ink} strokeWidth="2.5" />
	</Illustration>
);
