import React from 'react';
import { Circle, Path } from './svg';
import { Illustration, IllustrationProps, ink } from './Illustration';

/*
 * Chats (Chat Admin → Conversations, Customer Success → Live chat): the
 * conversation list in the sidebar when it's empty, or when a search finds
 * nothing, in the house style (illustrations.tsx): chunky charcoal outlines,
 * white main objects, one or two orange focal points.
 */

const S = 'var(--ill-surface)';
const A = 'var(--ill-accent)';
const AS = 'var(--ill-accent-soft)';
const M = 'var(--ill-muted)';

/** No conversations yet: two empty chat bubbles, one waiting with "…". */
export const ChatEmptyIllustration: React.FC<IllustrationProps> = (p) => (
	<Illustration {...p}>
		<Path d="M38 40h70a12 12 0 0 1 12 12v30a12 12 0 0 1-12 12H62l-16 14V94h-8a12 12 0 0 1-12-12V52a12 12 0 0 1 12-12z" fill={S} {...ink} />
		<Path d="M44 58h48M44 72h32" stroke={M} strokeWidth="4" />
		<Path d="M100 74h62a12 12 0 0 1 12 12v24a12 12 0 0 1-12 12h-6v12l-14-12h-42a12 12 0 0 1-12-12V86a12 12 0 0 1 12-12z" fill={AS} {...ink} />
		<Circle cx="116" cy="98" r="4.5" fill={A} />
		<Circle cx="131" cy="98" r="4.5" fill={A} opacity="0.7" />
		<Circle cx="146" cy="98" r="4.5" fill={A} opacity="0.45" />
		<Circle cx="150" cy="40" r="5" fill={A} />
		<Circle cx="166" cy="54" r="3.5" fill={M} opacity="0.6" />
	</Illustration>
);

/** No conversation matches: a chat bubble under a magnifying glass. */
export const ChatNoMatchIllustration: React.FC<IllustrationProps> = (p) => (
	<Illustration {...p}>
		<Path d="M42 44h72a12 12 0 0 1 12 12v30a12 12 0 0 1-12 12H66l-16 14V98h-8a12 12 0 0 1-12-12V56a12 12 0 0 1 12-12z" fill={S} {...ink} />
		<Path d="M48 62h50M48 76h30" stroke={M} strokeWidth="4" />
		<Circle cx="128" cy="96" r="22" fill={S} {...ink} />
		<Circle cx="128" cy="96" r="13" fill={AS} {...ink} strokeWidth="2.5" />
		<Path d="M144 112l18 18" {...ink} strokeWidth="7" />
		<Path d="M144 112l18 18" stroke={A} strokeWidth="3" />
		<Circle cx="58" cy="128" r="4" fill={M} opacity="0.6" />
	</Illustration>
);
