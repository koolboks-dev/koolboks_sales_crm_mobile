import React from 'react';
import { Circle, G, Path, Rect } from './svg';
import { Illustration, IllustrationProps, ink, Sparkle } from './Illustration';

/*
 * The file drop box (components/ui/FileDropZone.tsx), in the house style
 * (illustrations.tsx): chunky charcoal outlines, a white main object, one or
 * two orange focal points. One drawing that follows the box: waiting for a
 * file, a file dragged over it, checking the file, the file chosen. The file
 * is a spreadsheet for imports, a receipt for expenses, else a document with a photo.
 */

const S = 'var(--ill-surface)';
const A = 'var(--ill-accent)';
const AS = 'var(--ill-accent-soft)';
const M = 'var(--ill-muted)';
const K = 'var(--ill-ink)';
const OK = '#22C55E';

export type DropState = 'idle' | 'over' | 'busy' | 'done';
export type DropKind = 'sheet' | 'file' | 'receipt';

/** The file: a page with a folded corner, top-left at 0,0 (44×54). */
const Page = ({ kind }: { kind: DropKind }) => (
	<G>
		<Path d="M0 6a6 6 0 0 1 6-6h24l14 14v34a6 6 0 0 1-6 6H6a6 6 0 0 1-6-6z" fill={S} {...ink} />
		<Path d="M30 0v8a6 6 0 0 0 6 6h8" {...ink} strokeWidth="2.5" />
		{kind === 'receipt' ? (
			<G>
				<Path d="M8 20h28M8 27h20M8 34h24" stroke={M} strokeWidth="3" />
				<Path d="M8 40.5h28" stroke={K} strokeWidth="1.6" strokeDasharray="2 2.5" />
				<Rect x="20" y="43" width="17" height="6" rx="2" fill={A} />
			</G>
		) : kind === 'sheet' ? (
			<G>
				<Rect x="7" y="20" width="30" height="7" fill={A} />
				<Path d="M7 20h30v26H7zM7 27h30M7 33.5h30M7 40h30M17 20v26M27 20v26" stroke={K} strokeWidth="1.6" />
			</G>
		) : (
			<G>
				<Rect x="7" y="18" width="30" height="18" rx="3" fill={AS} />
				<Circle cx="14" cy="24" r="2.5" fill={A} />
				<Path d="M8 35l9-8 6 5 5-4 8 7" stroke={K} strokeWidth="1.8" />
				<Path d="M8 42h22" stroke={M} strokeWidth="3" />
			</G>
		)}
	</G>
);

/** The tray the file goes into: its back (behind the file) and its front. */
const TrayBack = () => <Path d="M48 104l12-16h80l12 16z" fill={M} opacity="0.35" {...ink} />;
const TrayFront = ({ lit }: { lit: boolean }) => <Path d="M48 104h28l5 10h38l5-10h28v20a6 6 0 0 1-6 6H54a6 6 0 0 1-6-6z" fill={lit ? AS : S} {...ink} />;

export const UploadDropIllustration: React.FC<IllustrationProps & { state?: DropState; kind?: DropKind }> = ({ state = 'idle', kind = 'file', ...p }) => (
	<Illustration {...p}>
		{state === 'idle' && (
			<G>
				<TrayBack />
				<TrayFront lit={false} />
				<G transform="translate(78 28)">
					<Page kind={kind} />
				</G>
				{/* down into the tray */}
				<Circle cx="140" cy="56" r="13" fill={A} {...ink} />
				<Path d="M140 49v13m-5-5 5 5 5-5" stroke={S} strokeWidth="3" />
				<Path d="M100 88v8" stroke={M} strokeWidth="3" strokeDasharray="2 5" />
			</G>
		)}
		{state === 'over' && (
			<G>
				<TrayBack />
				<G transform="translate(78 52) rotate(-8 22 27)">
					<Page kind={kind} />
				</G>
				<TrayFront lit />
				<Path d="M66 50v-10M134 50v-10M100 40v-12" stroke={A} strokeWidth="3" strokeDasharray="3 5" />
				<Sparkle x={150} y={70} s={6} />
			</G>
		)}
		{state === 'busy' && (
			<G>
				<TrayBack />
				<G transform="translate(78 56)">
					<Page kind={kind} />
				</G>
				<TrayFront lit={false} />
				{/* checking it */}
				<Circle cx="132" cy="58" r="14" fill={S} {...ink} />
				<Circle cx="132" cy="58" r="7" fill={AS} />
				<Path d="M142 68l10 10" {...ink} strokeWidth="5" />
			</G>
		)}
		{state === 'done' && (
			<G>
				<TrayBack />
				<G transform="translate(78 56)">
					<Page kind={kind} />
				</G>
				<TrayFront lit={false} />
				<Circle cx="132" cy="58" r="13" fill={OK} {...ink} />
				<Path d="M126 58l4.5 4.5 8-9" stroke={S} strokeWidth="3.5" />
			</G>
		)}
	</Illustration>
);

/** For the illustration index: waiting for a spreadsheet, a receipt or a document. */
export const UploadSheetIllustration: React.FC<IllustrationProps> = (p) => <UploadDropIllustration {...p} kind="sheet" />;
export const UploadReceiptIllustration: React.FC<IllustrationProps> = (p) => <UploadDropIllustration {...p} kind="receipt" />;
export const UploadFileIllustration: React.FC<IllustrationProps> = (p) => <UploadDropIllustration {...p} kind="file" />;

/** No attachments yet: two blank sheets, an orange paperclip on the front one waiting for a file. */
export const NoAttachmentsIllustration: React.FC<IllustrationProps> = (p) => (
	<Illustration {...p}>
		<Path d="M66 44a6 6 0 0 1 6-6h40l18 18v62a6 6 0 0 1-6 6H72a6 6 0 0 1-6-6z" fill={AS} {...ink} transform="rotate(-8 98 80)" />
		<Path d="M80 40a6 6 0 0 1 6-6h40l18 18v66a6 6 0 0 1-6 6H86a6 6 0 0 1-6-6z" fill={S} {...ink} />
		<Path d="M126 34v12a6 6 0 0 0 6 6h12" {...ink} />
		<Path d="M94 74h36M94 86h28M94 98h32" stroke={M} strokeWidth="3" strokeLinecap="round" />
		<Path d="M100 24v36a9 9 0 0 1-18 0V30a6 6 0 0 1 12 0v28" fill="none" stroke={A} strokeWidth="4.5" strokeLinecap="round" />
		<Path d="M44 132h112" {...ink} />
		<Sparkle x={58} y={50} s={7} />
	</Illustration>
);
