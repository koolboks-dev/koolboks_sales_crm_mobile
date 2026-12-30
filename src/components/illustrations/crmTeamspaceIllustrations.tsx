import React from 'react';
import { Circle, G, Path, Rect } from './svg';
import { Illustration, IllustrationProps, ink } from './Illustration';

/*
 * CRM Teamspace (app/crm-teamspace): empty charts and lists on its dashboard,
 * and the Leads, Contacts and Accounts lists (none yet, none matching), in the
 * house style (illustrations.tsx): chunky charcoal outlines, a white main
 * object, one or two orange focal points.
 */

const S = 'var(--ill-surface)';
const A = 'var(--ill-accent)';
const AS = 'var(--ill-accent-soft)';
const M = 'var(--ill-muted)';

/** No new leads: a magnet pulling in a contact card. */
export const CrmNewLeadsIllustration: React.FC<IllustrationProps> = (p) => (
	<Illustration {...p}>
		<Path d="M40 50v26a28 28 0 0 0 56 0V50H80v26a12 12 0 0 1-24 0V50z" fill={S} {...ink} />
		<Rect x="40" y="42" width="16" height="14" fill={A} {...ink} strokeWidth="2.5" />
		<Rect x="80" y="42" width="16" height="14" fill={A} {...ink} strokeWidth="2.5" />
		<Path d="M104 70h8M104 80h14M104 90h8" stroke={M} strokeWidth="3.5" />
		<Rect x="124" y="58" width="48" height="44" rx="7" fill={S} {...ink} />
		<Circle cx="140" cy="76" r="7" fill={AS} {...ink} strokeWidth="2.5" />
		<Path d="M152 72h12M152 82h8M132 92h32" stroke={M} strokeWidth="3" />
		<Path d="M54 120h92" stroke={M} strokeWidth="4" />
	</Illustration>
);

/** No lead statuses yet: a funnel with one drop at the bottom. */
export const CrmStatusIllustration: React.FC<IllustrationProps> = (p) => (
	<Illustration {...p}>
		<Path d="M44 40h112l-40 44v30l-32 14V84z" fill={S} {...ink} />
		<Path d="M58 56h84" stroke={M} strokeWidth="4" />
		<Path d="M74 72h52" stroke={AS} strokeWidth="6" />
		<Circle cx="100" cy="136" r="7" fill={A} {...ink} strokeWidth="2.5" />
		<Circle cx="70" cy="30" r="5" fill={M} opacity="0.6" />
		<Circle cx="128" cy="26" r="5" fill={A} />
		<Circle cx="100" cy="22" r="4" fill={M} opacity="0.6" />
	</Illustration>
);

/** No Facebook Page leads: a lead-form card with an empty field and a cursor. */
export const CrmPagesIllustration: React.FC<IllustrationProps> = (p) => (
	<Illustration {...p}>
		<Rect x="46" y="30" width="96" height="100" rx="10" fill={S} {...ink} />
		<Rect x="46" y="30" width="96" height="22" rx="10" fill={AS} {...ink} />
		<Circle cx="60" cy="41" r="5" fill={A} />
		<Rect x="58" y="64" width="72" height="14" rx="4" fill="none" {...ink} strokeWidth="2.5" />
		<Rect x="58" y="86" width="72" height="14" rx="4" fill="none" stroke={M} strokeWidth="2.5" strokeDasharray="5 4" />
		<Rect x="58" y="108" width="40" height="12" rx="6" fill={A} {...ink} strokeWidth="2.5" />
		<Path d="M146 92l18 8-8 3-3 8z" fill={S} {...ink} strokeWidth="2.5" />
	</Illustration>
);

/** No lead sources: three paths joining into one arrow. */
export const CrmSourcesIllustration: React.FC<IllustrationProps> = (p) => (
	<Illustration {...p}>
		<Circle cx="48" cy="44" r="12" fill={S} {...ink} />
		<Circle cx="48" cy="84" r="12" fill={AS} {...ink} />
		<Circle cx="48" cy="124" r="12" fill={S} {...ink} />
		<Path d="M60 44c30 0 30 40 60 40M60 84h60M60 124c30 0 30-40 60-40" fill="none" stroke={M} strokeWidth="4" />
		<Path d="M120 84h28" stroke={A} strokeWidth="5" />
		<Path d="M142 74l12 10-12 10" stroke={A} strokeWidth="5" fill="none" />
	</Illustration>
);

/** No lead owners: an empty chair at a desk with a name tag waiting. */
export const CrmOwnersIllustration: React.FC<IllustrationProps> = (p) => (
	<Illustration {...p}>
		<Rect x="36" y="88" width="128" height="12" rx="4" fill={S} {...ink} />
		<Path d="M48 100v30M152 100v30" {...ink} />
		<Rect x="70" y="44" width="40" height="44" rx="8" fill={M} opacity="0.45" {...ink} />
		<Path d="M76 88v20M104 88v20" {...ink} />
		<Rect x="118" y="64" width="38" height="24" rx="5" fill={AS} {...ink} />
		<Path d="M126 76h22" stroke={A} strokeWidth="3.5" />
		<Circle cx="148" cy="44" r="10" fill={A} {...ink} />
		<Path d="M148 39v10M143 44h10" stroke={S} strokeWidth="3" />
	</Illustration>
);

/** No leads in the list: an inbox tray waiting for its first card. */
export const CrmInboxIllustration: React.FC<IllustrationProps> = (p) => (
	<Illustration {...p}>
		<Path d="M40 86l18-40h84l18 40v36a8 8 0 0 1-8 8H48a8 8 0 0 1-8-8z" fill={S} {...ink} />
		<Path d="M40 86h34l6 12h40l6-12h34" fill={AS} {...ink} />
		<Rect x="78" y="34" width="44" height="34" rx="5" fill={S} {...ink} strokeWidth="2.5" />
		<Path d="M86 46h28M86 56h18" stroke={M} strokeWidth="3" />
		<Path d="M100 72v12" stroke={A} strokeWidth="4" />
		<Path d="M93 78l7 7 7-7" stroke={A} strokeWidth="4" fill="none" />
	</Illustration>
);

/** No leads yet: an open inbox tray, a lead card dropping in from a Facebook lead form above it. */
export const CrmNoLeadsIllustration: React.FC<IllustrationProps> = (p) => (
	<Illustration {...p}>
		{/* the lead card, on its way in */}
		<G transform="rotate(-8 104 58)">
			<Rect x="72" y="30" width="64" height="44" rx="8" fill={S} {...ink} />
			<Circle cx="88" cy="48" r="8" fill={A} {...ink} strokeWidth="2.2" />
			<Path d="M80 66a8 8 0 0 1 16 0" fill={A} {...ink} strokeWidth="2.2" />
			<Path d="M102 44h24M102 54h18M102 64h22" stroke={M} strokeWidth="3.5" />
		</G>
		{/* motion lines */}
		<Path d="M62 30v8M58 46v6M148 40v8" stroke={A} strokeWidth="3" />
		{/* the inbox tray */}
		<Path d="M46 92l14-16h80l14 16" fill={AS} {...ink} />
		<Path d="M46 92h32l6 10h32l6-10h32v26a8 8 0 0 1-8 8H54a8 8 0 0 1-8-8z" fill={S} {...ink} />
		<Path d="M84 102h32" stroke={M} strokeWidth="3" />
		{/* where leads come from: a Facebook lead form badge */}
		<Circle cx="156" cy="70" r="13" fill={A} {...ink} />
		<Path d="M158.5 63h-2.5a3.5 3.5 0 0 0-3.5 3.5V79M150 71h8" stroke={S} strokeWidth="3" />
	</Illustration>
);

/** No leads match: a filter funnel with nothing coming out, and a magnifying glass with a cross. */
export const CrmNoMatchIllustration: React.FC<IllustrationProps> = (p) => (
	<Illustration {...p}>
		{/* the funnel */}
		<Path d="M44 40h84l-30 38v30l-24 12V78z" fill={S} {...ink} />
		<Path d="M54 52h64" stroke={M} strokeWidth="3.5" />
		<Path d="M66 66h40" stroke={M} strokeWidth="3.5" />
		{/* drops that didn't make it through */}
		<Circle cx="60" cy="28" r="4" fill={AS} {...ink} strokeWidth="2" />
		<Circle cx="84" cy="22" r="4" fill={A} {...ink} strokeWidth="2" />
		<Circle cx="110" cy="28" r="4" fill={AS} {...ink} strokeWidth="2" />
		{/* the magnifying glass, finding nothing */}
		<Circle cx="138" cy="94" r="20" fill={S} {...ink} />
		<Path d="M152 108l16 16" {...ink} strokeWidth="6" />
		<Path d="M131 87l14 14M145 87l-14 14" stroke={A} strokeWidth="4" />
	</Illustration>
);

/** No contacts yet: an open address book, a contact card standing beside it with a plus. */
export const CrmNoContactsIllustration: React.FC<IllustrationProps> = (p) => (
	<Illustration {...p}>
		{/* the address book */}
		<Rect x="40" y="36" width="76" height="92" rx="8" fill={S} {...ink} />
		<Path d="M54 36v92" {...ink} />
		<Path d="M116 52h6M116 70h6M116 88h6M116 106h6" stroke={A} strokeWidth="4" />
		<Circle cx="85" cy="68" r="11" fill={AS} {...ink} strokeWidth="2.2" />
		<Path d="M70 96a15 15 0 0 1 30 0" fill={AS} {...ink} strokeWidth="2.2" />
		<Path d="M68 110h34" stroke={M} strokeWidth="3.5" />
		{/* a contact card, about to be added */}
		<G transform="rotate(6 146 84)">
			<Rect x="122" y="62" width="50" height="40" rx="7" fill={S} {...ink} />
			<Circle cx="136" cy="78" r="6" fill={A} {...ink} strokeWidth="2" />
			<Path d="M148 76h16M148 86h12" stroke={M} strokeWidth="3" />
		</G>
		<Circle cx="166" cy="116" r="12" fill={A} {...ink} />
		<Path d="M166 110v12M160 116h12" stroke={S} strokeWidth="3" />
	</Illustration>
);

/** No accounts yet: an office building, with a new-account badge and two people beside it. */
export const CrmNoAccountsIllustration: React.FC<IllustrationProps> = (p) => (
	<Illustration {...p}>
		{/* the building */}
		<Rect x="58" y="34" width="62" height="96" rx="6" fill={S} {...ink} />
		<Path d="M70 50h12M96 50h12M70 66h12M96 66h12M70 82h12M96 82h12" stroke={M} strokeWidth="5" />
		<Path d="M80 130v-24h18v24" fill={AS} {...ink} />
		<Path d="M44 130h110" {...ink} />
		{/* people at the company */}
		<Circle cx="138" cy="94" r="7" fill={A} {...ink} strokeWidth="2.2" />
		<Path d="M126 122a12 12 0 0 1 24 0" fill={A} {...ink} strokeWidth="2.2" />
		<Circle cx="156" cy="100" r="6" fill={AS} {...ink} strokeWidth="2" />
		<Path d="M147 124a9 9 0 0 1 18 0" fill={AS} {...ink} strokeWidth="2" />
		{/* the plus: add one */}
		<Circle cx="126" cy="36" r="12" fill={A} {...ink} />
		<Path d="M126 30v12M120 36h12" stroke={S} strokeWidth="3" />
	</Illustration>
);

/** No agents yet: a headset waiting on its hook beside an empty desk chair, and a plus to add someone. */
export const CrmNoAgentsIllustration: React.FC<IllustrationProps> = (p) => (
	<Illustration {...p}>
		{/* the desk */}
		<Rect x="34" y="96" width="132" height="10" rx="4" fill={S} {...ink} />
		<Path d="M46 106v24M154 106v24" {...ink} />
		{/* the empty chair, pushed back */}
		<Rect x="70" y="58" width="34" height="38" rx="8" fill={M} opacity="0.45" {...ink} />
		<Path d="M74 96v18M100 96v18" {...ink} />
		{/* the headset on its stand */}
		<Path d="M128 96V70" {...ink} />
		<Path d="M114 72a14 14 0 0 1 28 0" fill="none" {...ink} />
		<Rect x="110" y="70" width="8" height="12" rx="3" fill={A} {...ink} strokeWidth="2.5" />
		<Rect x="138" y="70" width="8" height="12" rx="3" fill={A} {...ink} strokeWidth="2.5" />
		<Path d="M142 82c0 6-4 9-10 9" fill="none" stroke={M} strokeWidth="3" />
		{/* a lead card waiting for someone */}
		<Rect x="40" y="62" width="24" height="18" rx="4" fill={AS} {...ink} strokeWidth="2.5" />
		<Path d="M45 69h14M45 74h9" stroke={M} strokeWidth="2.5" />
		{/* the plus: add an agent */}
		<Circle cx="156" cy="40" r="12" fill={A} {...ink} />
		<Path d="M156 34v12M150 40h12" stroke={S} strokeWidth="3" />
	</Illustration>
);

/** No deal yet: a briefcase with a waiting deal tag and coin outline. */
export const CrmNoDealIllustration: React.FC<IllustrationProps> = (p) => (
	<Illustration {...p}>
		{/* briefcase handle */}
		<Path d="M78 52v-8a8 8 0 0 1 8-8h28a8 8 0 0 1 8 8v8" fill="none" {...ink} />
		{/* briefcase body */}
		<Rect x="44" y="52" width="112" height="74" rx="10" fill={S} {...ink} />
		<Path d="M44 82h112" {...ink} />
		<Rect x="90" y="74" width="20" height="16" rx="4" fill={A} {...ink} strokeWidth="2.5" />
		{/* subtle detail lines */}
		<Path d="M62 104h32M62 114h20" stroke={M} strokeWidth="3.5" />
		{/* floating deal tag */}
		<G transform="rotate(10 156 46)">
			<Rect x="136" y="28" width="38" height="28" rx="6" fill={AS} {...ink} strokeWidth="2.5" />
			<Circle cx="146" cy="42" r="3.5" fill={A} />
			<Path d="M154 38h13M154 46h9" stroke={M} strokeWidth="3" />
		</G>
		{/* dashed coin placeholder */}
		<Circle cx="42" cy="42" r="10" fill="none" stroke={M} strokeWidth="2.5" strokeDasharray="4 3" />
	</Illustration>
);
