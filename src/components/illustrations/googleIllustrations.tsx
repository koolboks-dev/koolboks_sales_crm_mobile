import React from 'react';
import { Circle, G, Path, Rect } from './svg';
import { Illustration, IllustrationProps, ink, Sparkle } from './Illustration';

/*
 * Google Drive pages (components/features/google): one illustration per view,
 * in the house style (illustrations.tsx): chunky charcoal outlines, a white
 * main object, one or two orange focal points.
 */

const S = 'var(--ill-surface)';
const A = 'var(--ill-accent)';
const AS = 'var(--ill-accent-soft)';
const M = 'var(--ill-muted)';
const K = 'var(--ill-ink)';

/** A document sheet with a folded corner, for reuse. */
const Doc = ({ x, y, w = 44, h = 56, fill = S, lines = true }: { x: number; y: number; w?: number; h?: number; fill?: string; lines?: boolean }) => (
	<G>
		<Path d={`M${x} ${y}h${w - 12}l12 12v${h - 12}H${x}z`} fill={fill} {...ink} />
		<Path d={`M${x + w - 12} ${y}v12h12`} fill={M} {...ink} />
		{lines && <Path d={`M${x + 8} ${y + 24}h${w - 18}M${x + 8} ${y + 33}h${w - 22}M${x + 8} ${y + 42}h${w - 26}`} stroke={M} strokeWidth="3" />}
	</G>
);

/** My Drive: an open folder with files peeking out */
export const GoogleDriveIllustration: React.FC<IllustrationProps> = (p) => (
	<Illustration {...p}>
		<Doc x={70} y={36} w={42} h={50} />
		<Path d="M108 44h22l10 10v28h-32z" fill={AS} {...ink} />
		<Path d="M44 66a6 6 0 0 1 6-6h28l8 8h56a6 6 0 0 1 6 6v54a6 6 0 0 1-6 6H50a6 6 0 0 1-6-6z" fill={S} {...ink} />
		<Path d="M44 82h104v46a6 6 0 0 1-6 6H50a6 6 0 0 1-6-6z" fill={A} {...ink} />
		<Path d="M88 106h24" stroke={S} strokeWidth="4" />
	</Illustration>
);

/** Shared with me: a document passed from one person to another */
export const GoogleSharedIllustration: React.FC<IllustrationProps> = (p) => (
	<Illustration {...p}>
		<Circle cx="52" cy="70" r="12" fill={S} {...ink} />
		<Path d="M30 126c0-18 10-30 22-30s22 12 22 30z" fill={AS} {...ink} />
		<Circle cx="148" cy="70" r="12" fill={S} {...ink} />
		<Path d="M126 126c0-18 10-30 22-30s22 12 22 30z" fill={A} {...ink} />
		<Doc x={80} y={40} w={40} h={50} />
		<Path d="M72 104c14 10 42 10 56 0" stroke={A} strokeWidth="3" strokeDasharray="5 5" />
		<Path d="M122 98l7 6-9 3" stroke={A} strokeWidth="3" />
	</Illustration>
);

/** Recent: a clock in front of a stack of files */
export const GoogleRecentIllustration: React.FC<IllustrationProps> = (p) => (
	<Illustration {...p}>
		<Doc x={52} y={44} w={44} h={56} fill={M} lines={false} />
		<Doc x={62} y={52} w={44} h={60} />
		<Circle cx="120" cy="96" r="30" fill={S} {...ink} />
		<Circle cx="120" cy="96" r="22" fill={AS} />
		<Path d="M120 96V80M120 96l11 7" {...ink} strokeWidth="3.5" />
		<Circle cx="120" cy="96" r="3.5" fill={A} {...ink} strokeWidth="2" />
		<Path d="M92 72a32 32 0 0 1 10-10" stroke={A} strokeWidth="3" />
	</Illustration>
);

/** Starred: a file card with a big orange star */
export const GoogleStarredIllustration: React.FC<IllustrationProps> = (p) => (
	<Illustration {...p}>
		<Rect x="48" y="40" width="84" height="94" rx="8" fill={S} {...ink} />
		<Path d="M60 108h44M60 120h30" stroke={M} strokeWidth="3" />
		<Path
			d="M90 46l9.4 19 21 3-15.2 14.8 3.6 20.9L90 93.8l-18.8 9.9 3.6-20.9L59.6 68l21-3z"
			fill={A}
			{...ink}
		/>
		<Circle cx="146" cy="58" r="13" fill={AS} {...ink} />
		<Path d="M146 51l2.2 4.6 5 .7-3.6 3.5.9 5-4.5-2.4-4.5 2.4.9-5-3.6-3.5 5-.7z" fill={S} />
	</Illustration>
);

/** Spam: an envelope behind a warning shield */
export const GoogleSpamIllustration: React.FC<IllustrationProps> = (p) => (
	<Illustration {...p}>
		<Rect x="40" y="52" width="88" height="62" rx="8" fill={S} {...ink} />
		<Path d="M42 56l42 30 42-30" fill="none" {...ink} />
		<Path d="M128 56l30 10v22c0 20-14 34-30 40-16-6-30-20-30-40V66z" fill={A} {...ink} />
		<Path d="M128 74v20" stroke={S} strokeWidth="5" />
		<Circle cx="128" cy="104" r="3.2" fill={S} />
	</Illustration>
);

/** Trash: a bin with a crumpled file going in */
export const GoogleTrashIllustration: React.FC<IllustrationProps> = (p) => (
	<Illustration {...p}>
		<Path d="M66 64h68l-6 70H72z" fill={S} {...ink} />
		<Path d="M86 78v42M100 78v42M114 78v42" stroke={M} strokeWidth="3.5" />
		<Rect x="58" y="52" width="84" height="12" rx="4" fill={A} {...ink} />
		<Path d="M88 52v-6a4 4 0 0 1 4-4h16a4 4 0 0 1 4 4v6" {...ink} />
		<Path d="M120 22l14 6-4 14-14-4z" fill={AS} {...ink} transform="rotate(12 125 32)" />
		<Path d="M132 44c4 4 4 8 2 12" stroke={A} strokeWidth="2.5" strokeDasharray="3 4" />
	</Illustration>
);

/** Team documents: a shared drive (a folder) with the team in front */
export const GoogleTeamIllustration: React.FC<IllustrationProps> = (p) => (
	<Illustration {...p}>
		<Path d="M46 46a6 6 0 0 1 6-6h26l8 8h62a6 6 0 0 1 6 6v54a6 6 0 0 1-6 6H52a6 6 0 0 1-6-6z" fill={AS} {...ink} />
		<Path d="M46 62h108" stroke={K} strokeWidth="2" opacity="0.25" />
		<Circle cx="76" cy="92" r="10" fill={S} {...ink} />
		<Path d="M58 134c0-15 8-24 18-24s18 9 18 24z" fill={S} {...ink} />
		<Circle cx="124" cy="92" r="10" fill={S} {...ink} />
		<Path d="M106 134c0-15 8-24 18-24s18 9 18 24z" fill={S} {...ink} />
		<Circle cx="100" cy="84" r="12" fill={S} {...ink} />
		<Path d="M78 136c0-19 10-30 22-30s22 11 22 30z" fill={A} {...ink} />
	</Illustration>
);

/** Sheets: a spreadsheet with a highlighted column and a small chart */
export const GoogleSheetsIllustration: React.FC<IllustrationProps> = (p) => (
	<Illustration {...p}>
		<Rect x="42" y="36" width="100" height="96" rx="8" fill={S} {...ink} />
		<Path d="M42 54h100" {...ink} />
		<Rect x="74" y="54" width="22" height="78" fill={AS} />
		{[70, 86, 102, 118].map((y) => (
			<Path key={y} d={`M42 ${y}h100`} stroke={M} strokeWidth="2.5" />
		))}
		<Path d="M74 36v96M96 36v96M118 36v96" stroke={M} strokeWidth="2.5" />
		<Path d="M42 54h100M74 36v96" {...ink} strokeWidth="2" />
		<Rect x="42" y="36" width="100" height="96" rx="8" fill="none" {...ink} />
		<Rect x="122" y="80" width="42" height="40" rx="8" fill={A} {...ink} />
		<Path d="M132 110v-8M141 110v-16M150 110v-11" stroke={S} strokeWidth="4" />
	</Illustration>
);

/** Computers: a laptop syncing with the cloud */
export const GoogleComputersIllustration: React.FC<IllustrationProps> = (p) => (
	<Illustration {...p}>
		<Rect x="52" y="66" width="96" height="58" rx="6" fill={S} {...ink} />
		<Rect x="60" y="74" width="80" height="42" rx="3" fill={AS} />
		<Path d="M40 124h120l-8 10H48z" fill={M} {...ink} />
		<Path d="M84 50a14 14 0 0 1 26-6 11 11 0 1 1 6 21H86a10 10 0 0 1-2-15z" fill={A} {...ink} />
		<Path d="M100 84v20M93 97l7 7 7-7" stroke={A} strokeWidth="3" />
	</Illustration>
);

/** A view that lists nothing because of a search or filter. Kept here so the Google pages read as one set. */
export const GoogleNoMatchIllustration: React.FC<IllustrationProps> = (p) => (
	<Illustration {...p}>
		<Doc x={52} y={38} w={56} h={74} />
		<Circle cx="120" cy="92" r="22" fill={S} {...ink} />
		<Circle cx="120" cy="92" r="15" fill={AS} />
		<Path d="M136 108l18 18" {...ink} strokeWidth="7" />
		<Path d="M136 108l18 18" stroke={A} strokeWidth="3.5" />
		<Sparkle x={150} y={36} s={4} />
	</Illustration>
);
