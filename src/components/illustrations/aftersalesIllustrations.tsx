import React from 'react';
import { Circle, Ellipse, G, Path, Rect } from './svg';
import { Illustration, IllustrationProps, ink } from './Illustration';

/*
 * After Sales service requests (components/features/aftersales/EmptyNote.tsx):
 * a job with no RMC comment, no engineer notes, and no other visits by the
 * same customer, in the house style (illustrations.tsx): chunky charcoal
 * outlines, a white main object, one or two orange focal points.
 */

const S = 'var(--ill-surface)';
const A = 'var(--ill-accent)';
const AS = 'var(--ill-accent-soft)';
const M = 'var(--ill-muted)';

/** No RMC comment yet: an empty speech bubble with a pencil ready, and a small bubble waiting behind it. */
export const RmcCommentEmptyIllustration: React.FC<IllustrationProps> = (p) => (
	<Illustration {...p}>
		{/* the bubble behind, waiting */}
		<Path d="M114 34h38a10 10 0 0 1 10 10v20a10 10 0 0 1-10 10h-6v10l-12-10h-20a10 10 0 0 1-10-10v-20a10 10 0 0 1 10-10z" fill={AS} {...ink} />
		{[0, 1, 2].map((i) => (
			<Circle key={i} cx={122 + i * 11} cy="54" r="3" fill={A} />
		))}
		{/* the comment, not written yet */}
		<Path d="M50 56h68a12 12 0 0 1 12 12v36a12 12 0 0 1-12 12h-44l-16 14v-14h-8a12 12 0 0 1-12-12v-36a12 12 0 0 1 12-12z" fill={S} {...ink} />
		<Path d="M52 76h50M52 88h62M52 100h30" stroke={M} strokeWidth="4" />
		{/* the pencil */}
		<G transform="rotate(-45 138 92)">
			<Rect x="114" y="86" width="44" height="12" rx="2" fill={A} {...ink} />
			<Path d="M114 86l-11 6 11 6z" fill={S} {...ink} strokeWidth="2.2" />
			<Rect x="152" y="86" width="9" height="12" rx="2.5" fill={AS} {...ink} />
		</G>
	</Illustration>
);

/** No engineer notes yet: a spiral notepad with empty lines, a photo to add, and a wrench. */
export const EngineerNotesEmptyIllustration: React.FC<IllustrationProps> = (p) => (
	<Illustration {...p}>
		{/* the notepad */}
		<Rect x="52" y="34" width="76" height="96" rx="8" fill={S} {...ink} />
		<Path d="M52 50h76" {...ink} />
		{[0, 1, 2, 3].map((i) => (
			<Rect key={i} x={62 + i * 16} y="26" width="6" height="16" rx="3" fill={AS} {...ink} strokeWidth="2" />
		))}
		<Path d="M64 66h52M64 80h52M64 94h36" stroke={M} strokeWidth="4" />
		{/* a photo from the job */}
		<G transform="rotate(-10 56 112)">
			<Rect x="34" y="94" width="42" height="34" rx="4" fill={S} {...ink} />
			<Rect x="39" y="99" width="32" height="20" rx="2" fill={AS} />
			<Path d="M40 119l10-11 6 6 5-4 9 9z" fill={A} />
			<Circle cx="64" cy="105" r="3" fill={S} />
		</G>
		{/* the wrench */}
		<G transform="rotate(45 140 100)">
			<Rect x="134" y="76" width="12" height="54" rx="6" fill={A} {...ink} />
			<Circle cx="140" cy="70" r="13" fill={A} {...ink} />
			<Rect x="136" y="55" width="8" height="11" rx="1.5" fill={S} {...ink} strokeWidth="2" />
			<Circle cx="140" cy="121" r="2.5" fill={S} />
		</G>
	</Illustration>
);

/** No other visits: a folded map with one dashed trip and a single pin, the customer's only visit. */
export const OtherVisitsEmptyIllustration: React.FC<IllustrationProps> = (p) => (
	<Illustration {...p}>
		{/* the map */}
		<Path d="M40 52l36-10v80l-36 10z" fill={S} {...ink} />
		<Path d="M76 42l40 10v80l-40-10z" fill={AS} {...ink} />
		<Path d="M116 52l36-10v80l-36 10z" fill={S} {...ink} />
		{/* the one trip */}
		<Path d="M54 110c14-12 26 4 42-12s22-22 34-22" stroke={A} strokeWidth="3" strokeDasharray="4 5" />
		<Circle cx="54" cy="110" r="4.5" fill={S} {...ink} strokeWidth="2.2" />
		{/* the pin: this visit */}
		<Path d="M134 80s-15-14-15-26a15 15 0 0 1 30 0c0 12-15 26-15 26z" fill={A} {...ink} />
		<Circle cx="134" cy="54" r="5.5" fill={S} {...ink} strokeWidth="2.2" />
		<Ellipse cx="134" cy="84" rx="8" ry="2.5" fill="var(--ill-ink)" opacity="0.15" />
	</Illustration>
);
