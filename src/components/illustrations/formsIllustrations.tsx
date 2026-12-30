import React from 'react';
import { Circle, Path, Rect } from './svg';
import { Illustration, IllustrationProps, ink } from './Illustration';

/*
 * The Forms area's dashboards (app/forms, components/features/forms/FormDashboard,
 * app/forms/adverts): one illustration per empty card, in the house style
 * (illustrations.tsx): chunky charcoal outlines, a white main object, one or
 * two orange focal points.
 */

const S = 'var(--ill-surface)';
const A = 'var(--ill-accent)';
const AS = 'var(--ill-accent-soft)';
const M = 'var(--ill-muted)';

/** A dashboard card frame, for reuse. */
const Panel = ({ x, y, w, h, fill = S }: { x: number; y: number; w: number; h: number; fill?: string }) => <Rect x={x} y={y} width={w} height={h} rx="8" fill={fill} {...ink} />;

/** Nothing came in this period: a chart whose line lies flat, and an hourglass waiting. */
export const FormsQuietIllustration: React.FC<IllustrationProps> = (p) => (
	<Illustration {...p}>
		<Panel x={30} y={40} w={100} h={84} />
		<Path d="M42 56h30" stroke={M} strokeWidth="4" />
		<Path d="M42 108h76" stroke={M} strokeWidth="2.5" />
		<Path d="M42 100c12 0 16-2 24-2s14 2 22 2 16-2 30-2" stroke={A} strokeWidth="3.5" />
		<Circle cx="66" cy="98" r="3.5" fill={S} {...ink} strokeWidth="2.5" />
		<Circle cx="100" cy="99" r="3.5" fill={S} {...ink} strokeWidth="2.5" />
		{/* hourglass */}
		<Path d="M134 64h30M134 124h30" {...ink} strokeWidth="4" />
		<Path d="M138 64c0 18 22 18 22 30s-22 12-22 30h22c0-18-22-18-22-30s22-12 22-30z" fill={S} {...ink} />
		<Path d="M142 120c4-8 10-8 14 0z" fill={A} />
		<Path d="M144 72h10c-2 6-8 6-10 0z" fill={AS} />
		<Path d="M149 96v14" stroke={A} strokeWidth="2.5" strokeDasharray="2 4" />
	</Illustration>
);

/** No answers yet: a form on a clipboard with blank lines, and a paper plane carrying its link out. */
export const FormsNoAnswersIllustration: React.FC<IllustrationProps> = (p) => (
	<Illustration {...p}>
		<Rect x="52" y="34" width="72" height="96" rx="8" fill={AS} {...ink} />
		<Rect x="60" y="44" width="56" height="80" rx="4" fill={S} {...ink} />
		<Rect x="74" y="28" width="28" height="12" rx="4" fill={A} {...ink} />
		<Circle cx="70" cy="62" r="4" fill={S} {...ink} strokeWidth="2.5" />
		<Path d="M80 62h26" stroke={M} strokeWidth="4" />
		<Circle cx="70" cy="80" r="4" fill={S} {...ink} strokeWidth="2.5" />
		<Path d="M80 80h20" stroke={M} strokeWidth="4" />
		<Circle cx="70" cy="98" r="4" fill={S} {...ink} strokeWidth="2.5" />
		<Path d="M80 98h24" stroke={M} strokeWidth="4" />
		{/* paper plane */}
		<Path d="M128 70l44-16-14 44-10-14z" fill={S} {...ink} />
		<Path d="M148 84l24-30" {...ink} />
		<Path d="M148 84v14l-6-8" fill={A} {...ink} />
		<Path d="M118 92c-8 6-10 14-4 20" stroke={A} strokeWidth="3" strokeDasharray="4 5" />
	</Illustration>
);

/** Nobody on top yet: a podium with empty steps and a trophy waiting for a winner. */
export const FormsTopIllustration: React.FC<IllustrationProps> = (p) => (
	<Illustration {...p}>
		<Rect x="44" y="96" width="36" height="34" rx="4" fill={S} {...ink} />
		<Rect x="80" y="80" width="40" height="50" rx="4" fill={AS} {...ink} />
		<Rect x="120" y="106" width="36" height="24" rx="4" fill={S} {...ink} />
		<Path d="M96 104h8M58 112h8M134 118h8" stroke={M} strokeWidth="4" />
		{/* trophy */}
		<Path d="M86 40h28v12c0 10-6 16-14 16s-14-6-14-16z" fill={A} {...ink} />
		<Path d="M86 46h-8c0 8 4 12 10 12M114 46h8c0 8-4 12-10 12" {...ink} strokeWidth="3" />
		<Path d="M100 68v6M92 78h16" {...ink} strokeWidth="3.5" />
		<Path d="M95 48l3 3 6-6" stroke={S} strokeWidth="3" />
	</Illustration>
);

/** A question card with no answers to chart yet: empty bars and a speech bubble with a "?". */
export const FormsQuestionIllustration: React.FC<IllustrationProps> = (p) => (
	<Illustration {...p}>
		<Panel x={40} y={46} w={96} h={80} />
		<Path d="M52 62h40" stroke={M} strokeWidth="4" />
		<Rect x="54" y="86" width="14" height="28" rx="3" fill={S} {...ink} strokeDasharray="4 4" strokeWidth="2.5" />
		<Rect x="76" y="76" width="14" height="38" rx="3" fill={S} {...ink} strokeDasharray="4 4" strokeWidth="2.5" />
		<Rect x="98" y="94" width="14" height="20" rx="3" fill={S} {...ink} strokeDasharray="4 4" strokeWidth="2.5" />
		<Path d="M50 114h76" {...ink} strokeWidth="2.5" />
		{/* bubble */}
		<Path d="M128 34h34a8 8 0 0 1 8 8v22a8 8 0 0 1-8 8h-18l-10 10v-10h-6a8 8 0 0 1-8-8V42a8 8 0 0 1 8-8z" fill={A} {...ink} />
		<Path d="M140 46c0-4 3-6 7-6s7 2 7 6c0 5-7 5-7 10" stroke={S} strokeWidth="3.5" />
		<Circle cx="147" cy="63" r="2.2" fill={S} />
	</Illustration>
);

/** No cards on the dashboard: an empty grid of dashed spaces, one with a plus to add a card. */
export const FormsNoCardsIllustration: React.FC<IllustrationProps> = (p) => (
	<Illustration {...p}>
		<Rect x="38" y="36" width="124" height="96" rx="10" fill={S} {...ink} />
		<Rect x="48" y="46" width="104" height="22" rx="5" fill={M} opacity="0.5" />
		<Rect x="48" y="76" width="49" height="46" rx="5" stroke={M} strokeWidth="2.5" strokeDasharray="5 4" />
		<Rect x="103" y="76" width="49" height="46" rx="5" fill={AS} {...ink} strokeWidth="2.5" />
		<Circle cx="127.5" cy="99" r="11" fill={A} {...ink} strokeWidth="2.5" />
		<Path d="M127.5 93v12M121.5 99h12" stroke={S} strokeWidth="3" />
		<Path d="M56 57h28" stroke={S} strokeWidth="4" />
	</Illustration>
);

/** No meetings coming up: a calendar page with an empty slot, and a clock. */
export const FormsNoMeetingsIllustration: React.FC<IllustrationProps> = (p) => (
	<Illustration {...p}>
		<Rect x="42" y="42" width="88" height="84" rx="8" fill={S} {...ink} />
		<Path d="M42 50a8 8 0 0 1 8-8h72a8 8 0 0 1 8 8v12H42z" fill={A} {...ink} />
		<Path d="M62 34v14M110 34v14" {...ink} strokeWidth="4" />
		<Path d="M54 76h12M74 76h12M94 76h12M54 92h12M74 92h12M54 108h12" stroke={M} strokeWidth="4" />
		<Rect x="92" y="86" width="28" height="28" rx="5" fill={AS} stroke={A} strokeWidth="2.5" strokeDasharray="4 4" />
		{/* clock */}
		<Circle cx="146" cy="108" r="20" fill={S} {...ink} />
		<Path d="M146 108V96M146 108l8 5" {...ink} strokeWidth="3.5" />
		<Circle cx="146" cy="108" r="3" fill={A} />
	</Illustration>
);

/** No adverts yet: a screen with a picture card popping out of it, and a megaphone. */
export const FormsAdvertsIllustration: React.FC<IllustrationProps> = (p) => (
	<Illustration {...p}>
		<Rect x="34" y="42" width="96" height="70" rx="8" fill={S} {...ink} />
		<Path d="M34 54h96" {...ink} strokeWidth="2.5" />
		<Circle cx="42" cy="48" r="2" fill={A} />
		<Path d="M44 66h40M44 78h52M44 90h30" stroke={M} strokeWidth="4" />
		<Path d="M70 112l-8 16h40l-8-16" fill={S} {...ink} />
		{/* the advert card */}
		<Rect x="96" y="58" width="52" height="56" rx="7" fill={S} {...ink} />
		<Rect x="102" y="64" width="40" height="24" rx="4" fill={AS} />
		<Path d="M104 86l10-12 7 7 5-5 12 10z" fill={A} />
		<Rect x="102" y="96" width="22" height="9" rx="4.5" fill={A} {...ink} strokeWidth="2" />
		{/* megaphone */}
		<Path d="M150 38l18-10v34l-18-10z" fill={A} {...ink} />
		<Rect x="140" y="40" width="10" height="12" rx="3" fill={S} {...ink} />
		<Path d="M174 38c4 2 4 10 0 12M178 33c7 4 7 18 0 22" stroke={A} strokeWidth="3" />
	</Illustration>
);
