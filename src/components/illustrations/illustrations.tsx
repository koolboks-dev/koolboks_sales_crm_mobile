import React from 'react';
import { Circle, Ellipse, G, Path, Rect, SvgText } from './svg';
import { Illustration, IllustrationProps, ink, Sparkle } from './Illustration';

/*
 * Koolboks illustration set. Every piece uses the same palette:
 *   --ill-surface  white objects        --ill-ink          charcoal outlines
 *   --ill-accent   Koolboks orange      --ill-accent-soft  pale orange fills
 *   --ill-muted    light grey details
 * Keep new artwork in this style: chunky rounded outlines (2.5px), one or two
 * orange focal points, a white main object, small sparkles from the frame.
 */

const S = 'var(--ill-surface)';
const A = 'var(--ill-accent)';
const AS = 'var(--ill-accent-soft)';
const M = 'var(--ill-muted)';
const K = 'var(--ill-ink)';

/** Customers: a shopfront with an orange awning (hotels, bars, stores) */
export const CustomersIllustration: React.FC<IllustrationProps> = (p) => (
	<Illustration {...p}>
		<Rect x="56" y="62" width="88" height="76" rx="6" fill={S} {...ink} />
		<Path d="M50 50h100l-6 20H56z" fill={S} {...ink} />
		<Path d="M56 70a11 11 0 0 0 22 0zM100 70a11 11 0 0 0 22 0z" fill={A} {...ink} />
		<Path d="M78 70a11 11 0 0 0 22 0zM122 70a11 11 0 0 0 22 0z" fill={S} {...ink} />
		<Path d="M64 50l-3 20M86 50l-2 20M114 50l2 20M136 50l3 20" {...ink} />
		<Rect x="66" y="92" width="30" height="24" rx="3" fill={AS} {...ink} />
		<Path d="M66 104h30M81 92v24" stroke={K} strokeWidth="1.5" />
		<Rect x="106" y="92" width="26" height="46" rx="3" fill={M} {...ink} />
		<Circle cx="126" cy="116" r="2" fill={K} />
		<Rect x="88" y="36" width="24" height="10" rx="5" fill={A} {...ink} />
	</Illustration>
);

/** Leads: a funnel turning prospects into a starred lead */
export const LeadsIllustration: React.FC<IllustrationProps> = (p) => (
	<Illustration {...p}>
		<Circle cx="74" cy="30" r="8" fill={S} {...ink} />
		<Circle cx="100" cy="24" r="8" fill={A} {...ink} />
		<Circle cx="126" cy="30" r="8" fill={S} {...ink} />
		<Path d="M54 50h92l-30 38v28l-32 12V88z" fill={S} {...ink} />
		<Path d="M54 50h92l-6 8H60z" fill={AS} {...ink} />
		<Path d="M76 70h48" stroke={M} strokeWidth="2.5" />
		<Circle cx="100" cy="134" r="10" fill={A} {...ink} />
		<Path d="M100 128l2 4 4 .5-3 3 .8 4-3.8-2-3.8 2 .8-4-3-3 4-.5z" fill={S} />
	</Illustration>
);

/** Visits / check-ins: a location pin with a tick over a street */
export const VisitsIllustration: React.FC<IllustrationProps> = (p) => (
	<Illustration {...p}>
		<Path d="M30 126h140" {...ink} />
		<Path d="M44 126v-26h24v26M132 126v-34h26v34" fill={S} {...ink} />
		<Path d="M52 108h8M140 102h10M140 112h10" stroke={M} strokeWidth="2.5" />
		<Ellipse cx="100" cy="126" rx="16" ry="4" fill={AS} />
		<Path d="M100 126s-30-30-30-54a30 30 0 0 1 60 0c0 24-30 54-30 54z" fill={A} {...ink} />
		<Circle cx="100" cy="72" r="16" fill={S} {...ink} />
		<Path d="M92 72l6 6 11-12" stroke={A} strokeWidth="3.5" />
	</Illustration>
);

/** Map: a folded map with a dashed route and pin */
export const MapIllustration: React.FC<IllustrationProps> = (p) => (
	<Illustration {...p}>
		<Path d="M40 46l38-12 44 12 38-12v86l-38 12-44-12-38 12z" fill={S} {...ink} />
		<Path d="M78 34v86M122 46v86" stroke={K} strokeWidth="1.5" opacity="0.5" />
		<Path d="M78 34l44 12v86l-44-12z" fill={M} opacity="0.6" />
		<Path d="M54 108c14-6 18-26 34-28s20 18 38 10 12-26 20-34" stroke={A} strokeWidth="3" strokeDasharray="1 7" />
		<Circle cx="54" cy="108" r="5" fill={S} {...ink} />
		<Path d="M146 66s-14-13-14-24a14 14 0 0 1 28 0c0 11-14 24-14 24z" fill={A} {...ink} />
		<Circle cx="146" cy="42" r="5" fill={S} />
	</Illustration>
);

/** Targets: a bullseye with an orange-flighted arrow */
export const TargetsIllustration: React.FC<IllustrationProps> = (p) => (
	<Illustration {...p}>
		<Circle cx="92" cy="84" r="46" fill={S} {...ink} />
		<Circle cx="92" cy="84" r="32" fill={AS} {...ink} />
		<Circle cx="92" cy="84" r="18" fill={S} {...ink} />
		<Circle cx="92" cy="84" r="7" fill={A} {...ink} />
		<Path d="M94 82l52-40" {...ink} strokeWidth="3" />
		<Path d="M146 42l4-14 10 6-6 6zM146 42l14 2-4 10-6-4z" fill={A} {...ink} strokeWidth="2" />
	</Illustration>
);

/** Coaching: a clipboard checklist with a gold-star badge */
export const CoachingIllustration: React.FC<IllustrationProps> = (p) => (
	<Illustration {...p}>
		<Rect x="58" y="30" width="78" height="104" rx="8" fill={S} {...ink} />
		<Rect x="80" y="24" width="34" height="14" rx="5" fill={A} {...ink} />
		{[56, 78, 100].map((y, i) => (
			<G key={y}>
				<Rect x="70" y={y} width="12" height="12" rx="3" fill={i < 2 ? AS : S} {...ink} strokeWidth="2" />
				{i < 2 && <Path d={`M72.5 ${y + 6}l3 3 5-6`} stroke={A} strokeWidth="2.5" />}
				<Path d={`M90 ${y + 6}h${i === 1 ? 26 : 34}`} stroke={M} strokeWidth="3" />
			</G>
		))}
		<Circle cx="138" cy="118" r="18" fill={A} {...ink} />
		<Path d="M138 107l3.2 6.6 7.2 1-5.2 5 1.3 7.2-6.5-3.4-6.5 3.4 1.3-7.2-5.2-5 7.2-1z" fill={S} />
		<Path d="M128 134l-4 12 8-3 4 7 2-12M148 134l4 12-8-3-4 7" fill={AS} {...ink} strokeWidth="2" />
	</Illustration>
);

/** Meetings: a calendar page with two speech bubbles */
export const MeetingsIllustration: React.FC<IllustrationProps> = (p) => (
	<Illustration {...p}>
		<Rect x="44" y="40" width="80" height="84" rx="8" fill={S} {...ink} />
		<Path d="M44 48a8 8 0 0 1 8-8h64a8 8 0 0 1 8 8v12H44z" fill={A} {...ink} />
		<Path d="M64 32v14M104 32v14" {...ink} />
		{[0, 1, 2].map((r) =>
			[0, 1, 2, 3].map((c) => (
				<Rect key={`${r}${c}`} x={54 + c * 16} y={70 + r * 16} width="10" height="9" rx="2" fill={r === 1 && c === 2 ? A : M} />
			))
		)}
		<Path d="M118 70h40a8 8 0 0 1 8 8v16a8 8 0 0 1-8 8h-22l-10 9v-9h-8a8 8 0 0 1-8-8V78a8 8 0 0 1 8-8z" fill={S} {...ink} />
		<Path d="M126 82h26M126 90h16" stroke={A} strokeWidth="3" />
		<Path d="M140 112h20a6 6 0 0 1 6 6v8a6 6 0 0 1-6 6h-4v7l-8-7h-8a6 6 0 0 1-6-6v-8a6 6 0 0 1 6-6z" fill={AS} {...ink} />
	</Illustration>
);

/** Float: a wallet with cash, coins and a receipt */
export const FloatIllustration: React.FC<IllustrationProps> = (p) => (
	<Illustration {...p}>
		<Path d="M118 28h30v52l-5-4-5 4-5-4-5 4-5-4-5 4z" fill={S} {...ink} />
		<Path d="M125 40h16M125 50h16M125 60h10" stroke={M} strokeWidth="2.5" />
		<Rect x="62" y="40" width="58" height="30" rx="4" fill={AS} {...ink} transform="rotate(-12 91 55)" />
		<Circle cx="90" cy="55" r="7" fill={S} {...ink} strokeWidth="2" />
		<Rect x="46" y="62" width="104" height="70" rx="10" fill={S} {...ink} />
		<Path d="M46 76h104" stroke={M} strokeWidth="2.5" />
		<Path d="M120 90h34v26h-34a13 13 0 0 1 0-26z" fill={A} {...ink} />
		<Circle cx="124" cy="103" r="4" fill={S} />
		<Ellipse cx="62" cy="138" rx="12" ry="5" fill={A} {...ink} strokeWidth="2" />
		<Ellipse cx="62" cy="132" rx="12" ry="5" fill={AS} {...ink} strokeWidth="2" />
	</Illustration>
);

/** Reports: a dashboard card with rising orange bars and a trend line */
export const ReportsIllustration: React.FC<IllustrationProps> = (p) => (
	<Illustration {...p}>
		<Rect x="42" y="30" width="116" height="100" rx="10" fill={S} {...ink} />
		<Circle cx="56" cy="44" r="3" fill={A} />
		<Path d="M64 44h30" stroke={M} strokeWidth="3" />
		{[
			[58, 96, 22, false],
			[80, 84, 34, true],
			[102, 74, 44, false],
			[124, 60, 58, true],
		].map(([x, y, h, orange]) => (
			<Rect key={x as number} x={x as number} y={y as number} width="16" height={h as number} rx="3" fill={orange ? A : AS} {...ink} strokeWidth="2" />
		))}
		<Path d="M54 118h92" {...ink} />
		<Path d="M60 86l24-12 22-6 28-16" stroke={K} strokeWidth="2.5" />
		<Circle cx="134" cy="52" r="5" fill={S} {...ink} strokeWidth="2" />
	</Illustration>
);

/** No results: a magnifier over an empty document */
export const NoResultsIllustration: React.FC<IllustrationProps> = (p) => (
	<Illustration {...p}>
		<Path d="M54 30h56l20 20v80H54z" fill={S} {...ink} />
		<Path d="M110 30v20h20" fill={M} {...ink} />
		<Path d="M66 64h40M66 76h30M66 88h36" stroke={M} strokeWidth="3" strokeDasharray="6 5" />
		<Circle cx="120" cy="96" r="22" fill={AS} {...ink} />
		<Circle cx="120" cy="96" r="22" fill={S} opacity="0.5" />
		<Path d="M136 112l18 18" {...ink} strokeWidth="7" />
		<Path d="M136 112l18 18" stroke={A} strokeWidth="3.5" />
		<Path d="M114 90a6 6 0 1 1 8 5.6c-2 .8-2 2.4-2 4.4" stroke={K} strokeWidth="2.5" />
		<Circle cx="120" cy="106" r="1.8" fill={K} />
	</Illustration>
);

/** Team: three people, the lead in orange */
export const TeamIllustration: React.FC<IllustrationProps> = (p) => (
	<Illustration {...p}>
		<Circle cx="62" cy="68" r="13" fill={S} {...ink} />
		<Path d="M38 124c0-18 10-30 24-30s24 12 24 30z" fill={AS} {...ink} />
		<Circle cx="138" cy="68" r="13" fill={S} {...ink} />
		<Path d="M114 124c0-18 10-30 24-30s24 12 24 30z" fill={AS} {...ink} />
		<Circle cx="100" cy="56" r="16" fill={S} {...ink} />
		<Path d="M70 132c0-24 13-40 30-40s30 16 30 40z" fill={A} {...ink} />
		<Path d="M100 92v14" stroke={S} strokeWidth="3" />
		<Sparkle x={100} y={30} s={5} />
	</Illustration>
);

/** Schedule: a clock over a calendar strip (business and shift hours) */
export const ScheduleIllustration: React.FC<IllustrationProps> = (p) => (
	<Illustration {...p}>
		<Rect x="40" y="96" width="120" height="34" rx="8" fill={S} {...ink} />
		{[0, 1, 2, 3, 4].map((i) => (
			<Rect key={i} x={50 + i * 21} y="106" width="14" height="14" rx="3" fill={i === 2 ? A : M} />
		))}
		<Circle cx="100" cy="62" r="36" fill={S} {...ink} />
		<Circle cx="100" cy="62" r="28" fill={AS} />
		{[0, 90, 180, 270].map((d) => (
			<Path key={d} d="M100 36v5" {...ink} transform={`rotate(${d} 100 62)`} />
		))}
		<Path d="M100 62V46M100 62l12 8" {...ink} strokeWidth="3.5" />
		<Circle cx="100" cy="62" r="4" fill={A} {...ink} strokeWidth="2" />
	</Illustration>
);

/** Tickets: a support ticket with a chat bubble */
export const TicketsIllustration: React.FC<IllustrationProps> = (p) => (
	<Illustration {...p}>
		<Path d="M40 60h96v14a10 10 0 0 0 0 20v14H40V94a10 10 0 0 0 0-20z" fill={S} {...ink} />
		<Path d="M108 62v44" stroke={K} strokeWidth="2" strokeDasharray="4 4" />
		<Path d="M54 76h40M54 88h28" stroke={M} strokeWidth="3" />
		<Rect x="54" y="96" width="20" height="6" rx="3" fill={A} />
		<Path d="M118 32h38a8 8 0 0 1 8 8v20a8 8 0 0 1-8 8h-8l-10 10V68h-20a8 8 0 0 1-8-8V40a8 8 0 0 1 8-8z" fill={A} {...ink} />
		<Circle cx="126" cy="50" r="3" fill={S} />
		<Circle cx="137" cy="50" r="3" fill={S} />
		<Circle cx="148" cy="50" r="3" fill={S} />
	</Illustration>
);

/** Permissions: a padlock on a shield (roles, access) */
export const PermissionsIllustration: React.FC<IllustrationProps> = (p) => (
	<Illustration {...p}>
		<Path d="M100 22l46 16v34c0 32-22 54-46 64-24-10-46-32-46-64V38z" fill={S} {...ink} />
		<Path d="M100 32l36 12v28c0 25-17 43-36 52z" fill={AS} />
		<Path d="M86 76v-10a14 14 0 0 1 28 0v10" {...ink} strokeWidth="4" />
		<Rect x="78" y="76" width="44" height="34" rx="6" fill={A} {...ink} />
		<Circle cx="100" cy="90" r="5" fill={S} />
		<Path d="M100 94v7" stroke={S} strokeWidth="3" />
	</Illustration>
);

/** Records: an archive box with files (buckets, dispositions, fields) */
export const RecordsIllustration: React.FC<IllustrationProps> = (p) => (
	<Illustration {...p}>
		<Rect x="66" y="30" width="56" height="56" rx="4" fill={S} {...ink} transform="rotate(-8 94 58)" />
		<Rect x="82" y="36" width="56" height="56" rx="4" fill={AS} {...ink} transform="rotate(6 110 64)" />
		<Path d="M92 50h30M92 60h22" stroke={A} strokeWidth="3" transform="rotate(6 110 64)" />
		<Path d="M44 76h112l-8 58H52z" fill={S} {...ink} />
		<Path d="M40 68h120v14H40z" fill={A} {...ink} />
		<Rect x="86" y="96" width="28" height="10" rx="5" fill={M} {...ink} strokeWidth="2" />
	</Illustration>
);

/** Products: a Koolboks solar freezer under the sun */
export const ProductsIllustration: React.FC<IllustrationProps> = (p) => (
	<Illustration {...p}>
		<Circle cx="146" cy="38" r="12" fill={A} {...ink} />
		{[0, 45, 90, 135, 180, 225, 270, 315].map((d) => (
			<Path key={d} d="M146 20v-5" stroke={A} strokeWidth="3" transform={`rotate(${d} 146 38)`} />
		))}
		<Path d="M48 66l20-18h50l-20 18z" fill={M} {...ink} />
		<Path d="M56 64l14-12M70 64l14-12M84 64l14-12" stroke={K} strokeWidth="1.5" />
		<Rect x="44" y="70" width="112" height="16" rx="5" fill={S} {...ink} />
		<Rect x="48" y="86" width="104" height="48" rx="6" fill={S} {...ink} />
		<Rect x="62" y="96" width="76" height="8" rx="4" fill={A} />
		<Rect x="132" y="112" width="12" height="14" rx="3" fill={AS} {...ink} strokeWidth="2" />
		<Path d="M60 140v-6M140 140v-6" {...ink} />
		<Path d="M86 116l-6 10M98 116l-6 10" stroke={M} strokeWidth="2.5" />
	</Illustration>
);

/** Empty table: a data sheet with blank rows and an orange "add" tab */
export const EmptyTableIllustration: React.FC<IllustrationProps> = (p) => (
	<Illustration {...p}>
		<Rect x="38" y="36" width="124" height="94" rx="10" fill={S} {...ink} />
		<Path d="M38 46a10 10 0 0 1 10-10h104a10 10 0 0 1 10 10v12H38z" fill={AS} {...ink} />
		<Circle cx="52" cy="47" r="3" fill={A} />
		<Path d="M62 47h24M100 47h20M132 47h16" stroke={K} strokeWidth="2.5" />
		{[72, 90, 108].map((y) => (
			<G key={y}>
				<Path d={`M38 ${y + 9}h124`} stroke={M} strokeWidth="2" />
				<Path d={`M50 ${y}h26M100 ${y}h16M132 ${y}h14`} stroke={M} strokeWidth="3" strokeDasharray="5 5" />
			</G>
		))}
		<Circle cx="156" cy="124" r="16" fill={A} {...ink} />
		<Path d="M156 117v14M149 124h14" stroke={S} strokeWidth="3.5" />
	</Illustration>
);

/** Org chart: a manager card linked down to three team cards (reporting lines) */
export const OrgChartIllustration: React.FC<IllustrationProps> = (p) => (
	<Illustration {...p}>
		<Path d="M100 60v14M52 74h96M52 74v14M100 74v14M148 74v14" {...ink} />
		<Rect x="74" y="28" width="52" height="32" rx="8" fill={A} {...ink} />
		<Circle cx="90" cy="44" r="6" fill={S} />
		<Path d="M101 40h16M101 48h10" stroke={S} strokeWidth="3" />
		{[30, 78, 126].map((x, i) => (
			<G key={x}>
				<Rect x={x} y="88" width="44" height="34" rx="8" fill={S} {...ink} />
				<Circle cx={x + 13} cy="105" r="5" fill={i === 1 ? A : AS} {...ink} strokeWidth="2" />
				<Path d={`M${x + 23} 101h12M${x + 23} 109h8`} stroke={M} strokeWidth="3" />
			</G>
		))}
	</Illustration>
);

/** Structure: a map split into regions, with business-unit pins */
export const StructureIllustration: React.FC<IllustrationProps> = (p) => (
	<Illustration {...p}>
		<Path d="M38 50l40-14 44 14 40-14v84l-40 14-44-14-40 14z" fill={S} {...ink} />
		<Path d="M78 36l44 14v84l-44-14z" fill={AS} />
		<Path d="M78 36v84M122 50v84" {...ink} strokeWidth="2" />
		<Path d="M38 50l40-14 44 14 40-14v84l-40 14-44-14-40 14z" {...ink} />
		{[
			[58, 80, M],
			[100, 70, A],
			[142, 92, M],
		].map(([x, y, c]) => (
			<G key={`${x}`}>
				<Path d={`M${x} ${Number(y) + 18}s-11-10-11-19a11 11 0 0 1 22 0c0 9-11 19-11 19z`} fill={c as string} {...ink} />
				<Circle cx={x} cy={y} r="4" fill={S} />
			</G>
		))}
	</Illustration>
);

/** Lists: a card of rows with tick boxes and a drag handle (editable lists) */
export const ListsIllustration: React.FC<IllustrationProps> = (p) => (
	<Illustration {...p}>
		<Rect x="50" y="30" width="100" height="104" rx="10" fill={S} {...ink} />
		{[0, 1, 2, 3].map((i) => (
			<G key={i}>
				<Rect x="62" y={44 + i * 22} width="14" height="14" rx="4" fill={i < 2 ? A : S} {...ink} strokeWidth="2" />
				{i < 2 && <Path d={`M65.5 ${51 + i * 22}l3 3 5-6`} stroke={S} strokeWidth="2.5" />}
				<Path d={`M86 ${51 + i * 22}h${i === 1 ? 30 : 44}`} stroke={i === 1 ? K : M} strokeWidth="3" />
			</G>
		))}
		<G transform="translate(150 70)">
			<Circle r="16" fill={AS} {...ink} />
			<Path d="M-6 -4h12M-6 0h12M-6 4h12" {...ink} strokeWidth="2" />
		</G>
	</Illustration>
);

/** Field work: a week strip with field days in orange and a pin on today */
export const FieldWorkIllustration: React.FC<IllustrationProps> = (p) => (
	<Illustration {...p}>
		<Rect x="34" y="54" width="132" height="70" rx="10" fill={S} {...ink} />
		<Path d="M34 74h132" {...ink} strokeWidth="2" />
		<Path d="M58 46v14M142 46v14" {...ink} />
		{[0, 1, 2, 3, 4, 5, 6].map((i) => (
			<Rect key={i} x={44 + i * 17} y="86" width="12" height="26" rx="3" fill={[0, 2, 4].includes(i) ? A : i === 6 ? S : M} {...(i === 6 ? { ...ink, strokeWidth: 1.5, strokeDasharray: '3 3' } : {})} />
		))}
		<Path d="M84 52s-14-12-14-23a14 14 0 0 1 28 0c0 11-14 23-14 23z" fill={A} {...ink} />
		<Circle cx="84" cy="29" r="5" fill={S} />
	</Illustration>
);

/** No activity: an empty chart with ghost bars and a pencil ready to log */
export const NoActivityIllustration: React.FC<IllustrationProps> = (p) => (
	<Illustration {...p}>
		<Rect x="40" y="32" width="112" height="96" rx="10" fill={S} {...ink} />
		<Circle cx="54" cy="46" r="3" fill={A} />
		<Path d="M62 46h28" stroke={M} strokeWidth="3" />
		{[
			[56, 88, 26],
			[78, 76, 38],
			[100, 92, 22],
			[122, 70, 44],
		].map(([x, y, h]) => (
			<Rect key={x} x={x} y={y} width="16" height={h} rx="3" stroke={M} strokeWidth="2" strokeDasharray="4 4" />
		))}
		<Path d="M52 114h88" {...ink} />
		<Path d="M58 113.5h76" stroke={A} strokeWidth="3" />
		<Circle cx="58" cy="114" r="4" fill={A} {...ink} strokeWidth="2" />
		<G transform="rotate(40 150 96)">
			<Rect x="142" y="62" width="14" height="46" rx="3" fill={A} {...ink} />
			<Path d="M142 108l7 14 7-14z" fill={AS} {...ink} />
			<Path d="M147 117.5l2 4.5 2-4.5z" fill={K} />
			<Rect x="142" y="56" width="14" height="8" rx="3" fill={S} {...ink} />
		</G>
	</Illustration>
);

/** Activity over time: a calendar page beside an empty, dashed trend line */
export const ActivityTrendIllustration: React.FC<IllustrationProps> = (p) => (
	<Illustration {...p}>
		<Rect x="36" y="34" width="112" height="90" rx="10" fill={S} {...ink} />
		<Path d="M48 110h88" {...ink} />
		<Path d="M48 50v60" stroke={M} strokeWidth="2" />
		<Path d="M54 98l20-10 18 6 18-14 22-8" stroke={M} strokeWidth="3" strokeDasharray="5 5" />
		{[54, 74, 92, 110, 132].map((x) => (
			<Circle key={x} cx={x} cy="110" r="2.5" fill={M} />
		))}
		<Rect x="122" y="70" width="44" height="46" rx="7" fill={S} {...ink} />
		<Path d="M122 84h44" {...ink} />
		<Path d="M122 77a7 7 0 0 1 7-7h30a7 7 0 0 1 7 7v7h-44z" fill={A} {...ink} />
		<Path d="M133 64v10M155 64v10" {...ink} strokeWidth="3" />
		<Rect x="131" y="92" width="7" height="6" rx="1.5" fill={M} />
		<Rect x="141" y="92" width="7" height="6" rx="1.5" fill={M} />
		<Rect x="151" y="92" width="7" height="6" rx="1.5" fill={AS} />
		<Rect x="131" y="102" width="7" height="6" rx="1.5" fill={M} />
		<Rect x="141" y="102" width="7" height="6" rx="1.5" fill={M} />
	</Illustration>
);

/** Customers by type: an empty dashed donut around a little shop front */
export const CustomerTypesIllustration: React.FC<IllustrationProps> = (p) => (
	<Illustration {...p}>
		<Circle cx="100" cy="80" r="46" fill={S} {...ink} />
		<Circle cx="100" cy="80" r="34" stroke={M} strokeWidth="12" strokeDasharray="14 8" />
		<Path d="M100 46a34 34 0 0 1 29 16" stroke={AS} strokeWidth="12" />
		<Rect x="86" y="80" width="28" height="18" rx="2" fill={S} {...ink} strokeWidth="2" />
		<Path d="M83 72h34l-3 9H86z" fill={A} {...ink} strokeWidth="2" />
		<Path d="M94 72l-1 9M100 72v9M106 72l1 9" stroke={K} strokeWidth="1.5" />
		<Rect x="96" y="86" width="8" height="12" rx="1" fill={AS} {...ink} strokeWidth="1.5" />
	</Illustration>
);

/** Visit location checks: a map pin inside a dashed check-in radius */
export const LocationChecksIllustration: React.FC<IllustrationProps> = (p) => (
	<Illustration {...p}>
		<Path d="M40 108l36-14 48 14 36-14v32l-36 14-48-14-36 14z" fill={S} {...ink} />
		<Path d="M76 94v32M124 108v32" stroke={M} strokeWidth="2" />
		<Ellipse cx="100" cy="112" rx="34" ry="11" stroke={A} strokeWidth="2.5" strokeDasharray="5 5" />
		<Path d="M100 112c-16-18-24-30-24-42a24 24 0 0 1 48 0c0 12-8 24-24 42z" fill={A} {...ink} />
		<Circle cx="100" cy="70" r="9" fill={S} {...ink} strokeWidth="2" />
		<Circle cx="140" cy="46" r="11" fill={S} {...ink} strokeWidth="2" />
		<Path d="M135 46l4 4 7-8" stroke={M} strokeWidth="3" />
	</Illustration>
);

/** By business unit: two office blocks with empty dashed bars between */
export const BusinessUnitsIllustration: React.FC<IllustrationProps> = (p) => (
	<Illustration {...p}>
		<Rect x="42" y="56" width="34" height="72" rx="4" fill={S} {...ink} />
		<Path d="M42 64a8 8 0 0 1 8-8h18a8 8 0 0 1 8 8z" fill={A} {...ink} />
		{[72, 86, 100].map((y) => (
			<G key={y}>
				<Rect x="50" y={y} width="7" height="7" rx="1.5" fill={AS} />
				<Rect x="61" y={y} width="7" height="7" rx="1.5" fill={M} />
			</G>
		))}
		<Rect x="124" y="42" width="36" height="86" rx="4" fill={S} {...ink} />
		{[52, 66, 80, 94].map((y) => (
			<G key={y}>
				<Rect x="132" y={y} width="7" height="7" rx="1.5" fill={M} />
				<Rect x="144" y={y} width="7" height="7" rx="1.5" fill={y === 66 ? AS : M} />
			</G>
		))}
		<Rect x="137" y="112" width="10" height="16" rx="2" fill={A} {...ink} strokeWidth="2" />
		{[
			[84, 96, 32],
			[102, 82, 46],
		].map(([x, y, h]) => (
			<Rect key={x} x={x} y={y} width="12" height={h} rx="3" stroke={M} strokeWidth="2" strokeDasharray="4 4" />
		))}
		<Path d="M34 128h134" {...ink} />
	</Illustration>
);

/** By position: two staff badges over empty dashed bars */
export const PositionsIllustration: React.FC<IllustrationProps> = (p) => (
	<Illustration {...p}>
		{[
			[44, A],
			[112, AS],
		].map(([x, band]) => (
			<G key={x as number}>
				<Rect x={x as number} y="38" width="44" height="58" rx="7" fill={S} {...ink} />
				<Path d={`M${x} 52v-7a7 7 0 0 1 7-7h30a7 7 0 0 1 7 7v7z`} fill={band as string} {...ink} />
				<Circle cx={(x as number) + 22} cy="66" r="8" fill={AS} {...ink} strokeWidth="2" />
				<Path d={`M${(x as number) + 10} 88c2-7 7-10 12-10s10 3 12 10`} {...ink} strokeWidth="2" />
			</G>
		))}
		{[60, 80, 108, 128].map((x, i) => (
			<Rect key={x} x={x} y={i % 2 ? 108 : 114} width="12" height={i % 2 ? 20 : 14} rx="3" stroke={M} strokeWidth="2" strokeDasharray="4 4" />
		))}
		<Path d="M40 128h120" {...ink} />
	</Illustration>
);

/** Pipeline: an empty sales funnel with dashed stages */
export const PipelineIllustration: React.FC<IllustrationProps> = (p) => (
	<Illustration {...p}>
		<Path d="M44 38h112l-36 46v38a6 6 0 0 1-6 6h-28a6 6 0 0 1-6-6V84z" fill={S} {...ink} />
		<Path d="M58 56h84M72 74h56" stroke={M} strokeWidth="3" strokeDasharray="6 5" />
		<Path d="M44 38h112l-9 12H53z" fill={AS} {...ink} strokeWidth="2" />
		<Circle cx="100" cy="100" r="5" stroke={M} strokeWidth="2" strokeDasharray="3 3" />
		<Circle cx="146" cy="104" r="12" fill={A} {...ink} />
		<Path d="M140 104h12M146 98v12" stroke={S} strokeWidth="3" />
	</Illustration>
);

/** Telesales Call Assessment: a scorecard checklist framed with an agent headset, call waveforms, and rating star */
export const TelesalesAssessmentIllustration: React.FC<IllustrationProps> = (p) => (
	<Illustration {...p}>
		{/* Headset arc behind the clipboard */}
		<Path d="M46 88 C 46 32, 154 32, 154 88" stroke={K} strokeWidth="3.5" strokeLinecap="round" fill="none" />
		<Path d="M72 38 C 84 32, 116 32, 128 38" stroke={A} strokeWidth="3" strokeLinecap="round" fill="none" />

		{/* Assessment Clipboard */}
		<Rect x="66" y="38" width="68" height="96" rx="7" fill={S} {...ink} />
		<Rect x="86" y="32" width="28" height="12" rx="4" fill={A} {...ink} />
		<Circle cx="100" cy="38" r="2.5" fill={S} />

		{/* Checklist criteria rows */}
		{[56, 72, 88].map((y, i) => (
			<G key={y}>
				<Rect x="76" y={y} width="12" height="12" rx="3" fill={i < 2 ? AS : S} {...ink} strokeWidth="2" />
				{i < 2 && <Path d={`M78.5 ${y + 6}l2.5 2.5 4.5-5`} stroke={A} strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round" />}
				<Path d={`M94 ${y + 6}h${i === 1 ? 26 : 30}`} stroke={M} strokeWidth="3" strokeLinecap="round" />
			</G>
		))}

		{/* Rating score bar (1-5 dots) */}
		<Rect x="76" y="106" width="48" height="14" rx="4" fill={AS} />
		{[83, 90, 97, 104, 111].map((cx, i) => (
			<Circle key={cx} cx={cx} cy="113" r="2.5" fill={i < 4 ? A : S} stroke={i >= 4 ? K : undefined} strokeWidth={i >= 4 ? 1 : undefined} />
		))}

		{/* Headset left earpiece & mic boom */}
		<Rect x="40" y="74" width="12" height="26" rx="5" fill={A} {...ink} />
		<Rect x="47" y="78" width="5" height="18" rx="2.5" fill={AS} />
		<Path d="M46 96 c 0 20, 16 34, 38 34 h 6" stroke={K} strokeWidth="2.5" fill="none" strokeLinecap="round" />
		<Rect x="88" y="126" width="14" height="8" rx="4" fill={A} {...ink} strokeWidth="2" />
		<Path d="M92 126v8M96 126v8" stroke={S} strokeWidth="1.5" />

		{/* Headset right earpiece */}
		<Rect x="148" y="74" width="12" height="26" rx="5" fill={A} {...ink} />
		<Rect x="148" y="78" width="5" height="18" rx="2.5" fill={AS} />

		{/* Sound / voice waveform ripples */}
		<Rect x="140" y="42" width="2.5" height="10" rx="1.2" fill={A} />
		<Rect x="146" y="34" width="2.5" height="20" rx="1.2" fill={A} />
		<Rect x="152" y="38" width="2.5" height="14" rx="1.2" fill={AS} stroke={K} strokeWidth="1" />
		<Rect x="158" y="44" width="2.5" height="8" rx="1.2" fill={A} />

		{/* 5-Star Quality Stamp */}
		<Circle cx="134" cy="116" r="14" fill={A} {...ink} />
		<Path d="M134 107l2.5 5 5.5.8-4 3.9 1 5.5-5-2.6-5 2.6 1-5.5-4-3.9 5.5-.8z" fill={S} />
	</Illustration>
);


/** Scorecard: a clipboard with a half-dial gauge and score bars */
export const ScorecardIllustration: React.FC<IllustrationProps> = (p) => (
	<Illustration {...p}>
		<Rect x="58" y="30" width="84" height="110" rx="8" fill={S} {...ink} />
		<Rect x="82" y="22" width="36" height="16" rx="5" fill={A} {...ink} />
		<Path d="M76 84a24 24 0 0 1 48 0" fill={AS} {...ink} />
		<Path d="M100 84l14-16" {...ink} strokeWidth="3" />
		<Circle cx="100" cy="84" r="4" fill={A} {...ink} strokeWidth="2" />
		<Rect x="72" y="98" width="56" height="7" rx="3.5" fill={M} {...ink} strokeWidth="2" />
		<Rect x="72" y="98" width="40" height="7" rx="3.5" fill={A} />
		<Rect x="72" y="114" width="56" height="7" rx="3.5" fill={M} {...ink} strokeWidth="2" />
		<Rect x="72" y="114" width="24" height="7" rx="3.5" fill={A} />
		<Sparkle x={152} y={44} s={6} />
		<Sparkle x={46} y={110} s={4} />
	</Illustration>
);

/** Collections: a wallet with coins stacked beside it */
export const CollectionsIllustration: React.FC<IllustrationProps> = (p) => (
	<Illustration {...p}>
		<Rect x="44" y="56" width="92" height="66" rx="10" fill={S} {...ink} />
		<Path d="M44 70h92" {...ink} />
		<Rect x="110" y="80" width="34" height="22" rx="6" fill={AS} {...ink} />
		<Circle cx="122" cy="91" r="4" fill={A} {...ink} strokeWidth="2" />
		<Ellipse cx="156" cy="126" rx="16" ry="6" fill={A} {...ink} />
		<Path d="M140 118v8M172 118v8" {...ink} />
		<Ellipse cx="156" cy="118" rx="16" ry="6" fill={A} {...ink} />
		<Path d="M140 110v8M172 110v8" {...ink} />
		<Ellipse cx="156" cy="110" rx="16" ry="6" fill={S} {...ink} />
		<Sparkle x={70} y={40} s={5} />
	</Illustration>
);

/** Announcements: a megaphone with sound waves and a small banner */
export const AnnouncementsIllustration: React.FC<IllustrationProps> = (p) => (
	<Illustration {...p}>
		<Path d="M58 72h16l44-24v64L74 88H58a6 6 0 0 1-6-6V78a6 6 0 0 1 6-6z" fill={S} {...ink} />
		<Rect x="114" y="44" width="12" height="72" rx="6" fill={A} {...ink} />
		<Path d="M64 88l6 26a5 5 0 0 0 5 4h6a4 4 0 0 0 4-5l-6-25" fill={AS} {...ink} />
		<Path d="M136 64q8 16 0 32M146 56q14 24 0 48" {...ink} />
		<Rect x="40" y="128" width="64" height="12" rx="6" fill={AS} {...ink} strokeWidth="2" />
		<Path d="M50 134h28" stroke={A} strokeWidth="3" />
		<Sparkle x={160} y={38} s={6} />
		<Sparkle x={42} y={52} s={4} />
	</Illustration>
);

/** Departments: a signpost with two arms (Sales, After Sales), one picked in orange */
export const DepartmentsIllustration: React.FC<IllustrationProps> = (p) => (
	<Illustration {...p}>
		<Path d="M100 40v96" {...ink} />
		<Ellipse cx="100" cy="136" rx="22" ry="5" fill={AS} />
		<Path d="M100 50h44l12 11-12 11h-44z" fill={A} {...ink} />
		<Path d="M110 61h26" stroke={S} strokeWidth="3" strokeLinecap="round" />
		<Path d="M100 82H56l-12 11 12 11h44z" fill={S} {...ink} />
		<Path d="M64 93h26" stroke={M} strokeWidth="3" strokeLinecap="round" />
		<Circle cx="100" cy="38" r="6" fill={S} {...ink} />
		<Rect x="88" y="112" width="24" height="16" rx="4" fill={S} {...ink} />
		<Path d="M95 120h10" stroke={M} strokeWidth="2.5" strokeLinecap="round" />
	</Illustration>
);

/** Nobody in the department yet: the department's screens waiting, an empty dashed seat for a person and an orange plus to add one */
export const DeptNoMembersIllustration: React.FC<IllustrationProps> = (p) => (
	<Illustration {...p}>
		{/* the department's screens */}
		<Rect x="96" y="40" width="74" height="56" rx="7" fill={S} {...ink} />
		<Path d="M96 54h74" {...ink} />
		<Circle cx="105" cy="47" r="2" fill={A} />
		<Circle cx="112" cy="47" r="2" fill={M} />
		<Rect x="104" y="62" width="24" height="12" rx="3" fill={AS} />
		<Rect x="134" y="62" width="28" height="12" rx="3" fill={M} />
		<Path d="M104 84h40" stroke={M} strokeWidth="3" strokeLinecap="round" />
		<Path d="M133 96v12M120 110h26" {...ink} />
		{/* the empty seat: a dashed person */}
		<Circle cx="62" cy="70" r="14" fill="none" stroke={M} strokeWidth="3" strokeDasharray="5 5" />
		<Path d="M34 130c0-22 12-38 28-38s28 16 28 38z" fill="none" stroke={M} strokeWidth="3" strokeDasharray="5 5" />
		{/* add a person */}
		<Circle cx="86" cy="112" r="13" fill={A} {...ink} />
		<Path d="M86 105v14M79 112h14" stroke={S} strokeWidth="3" strokeLinecap="round" />
		<Sparkle x={34} y={46} s={5} />
		<Sparkle x={168} y={118} s={4} />
	</Illustration>
);

/** No photo: an empty portrait frame with a dashed face and an orange camera to take one (a customer with no selfie on file) */
export const NoPhotoIllustration: React.FC<IllustrationProps> = (p) => (
	<Illustration {...p}>
		{/* the photo frame */}
		<Rect x="58" y="30" width="84" height="100" rx="10" fill={S} {...ink} />
		<Rect x="68" y="40" width="64" height="70" rx="6" fill={M} opacity="0.45" />
		{/* nobody in it yet: a dashed face and shoulders */}
		<Circle cx="100" cy="66" r="13" fill="none" stroke={K} strokeOpacity="0.45" strokeWidth="2.5" strokeDasharray="4 5" />
		<Path d="M78 110c0-16 10-26 22-26s22 10 22 26" fill="none" stroke={K} strokeOpacity="0.45" strokeWidth="2.5" strokeDasharray="4 5" />
		<Path d="M80 120h40" stroke={M} strokeWidth="3" />
		{/* the camera */}
		<Rect x="122" y="96" width="40" height="30" rx="7" fill={A} {...ink} />
		<Path d="M134 96l4-7h12l4 7" fill={A} {...ink} />
		<Circle cx="142" cy="111" r="8" fill={S} {...ink} />
		<Circle cx="142" cy="111" r="3" fill={AS} />
	</Illustration>
);

/** No submissions in the period: an empty clipboard (dashed lines where entries go) in front of a calendar page with the period marked in orange */
export const NoSubmissionsIllustration: React.FC<IllustrationProps> = (p) => (
	<Illustration {...p}>
		{/* the calendar behind */}
		<Rect x="104" y="40" width="62" height="58" rx="8" fill={S} {...ink} />
		<Path d="M104 56h62" {...ink} />
		<Path d="M118 34v12M152 34v12" {...ink} />
		<Rect x="114" y="64" width="12" height="10" rx="2" fill={M} />
		<Rect x="129" y="64" width="12" height="10" rx="2" fill={A} />
		<Rect x="144" y="64" width="12" height="10" rx="2" fill={M} />
		<Rect x="114" y="78" width="12" height="10" rx="2" fill={M} />
		<Rect x="129" y="78" width="12" height="10" rx="2" fill={A} />
		{/* the empty clipboard */}
		<Rect x="42" y="44" width="72" height="88" rx="8" fill={S} {...ink} />
		<Rect x="62" y="38" width="32" height="14" rx="4" fill={AS} {...ink} />
		{[70, 88, 106].map((y) => (
			<G key={y}>
				<Rect x="54" y={y - 5} width="10" height="10" rx="2" fill="none" stroke={M} strokeWidth="2.5" />
				<Path d={`M72 ${y}h30`} stroke={M} strokeWidth="3" strokeDasharray="4 6" />
			</G>
		))}
		<Sparkle x={140} y={120} s={5} />
	</Illustration>
);

/** Repairs: a Koolboks freezer with a wrench and an orange tick (After Sales jobs) */
export const RepairsIllustration: React.FC<IllustrationProps> = (p) => (
	<Illustration {...p}>
		<Rect x="52" y="70" width="80" height="62" rx="6" fill={S} {...ink} />
		<Path d="M52 84h80" {...ink} />
		<Rect x="58" y="60" width="68" height="12" rx="4" fill={AS} {...ink} />
		<Path d="M66 100h30M66 112h22" stroke={M} strokeWidth="3" strokeLinecap="round" />
		<Circle cx="112" cy="106" r="6" fill={M} {...ink} />
		<Path d="M140 46a12 12 0 0 0-16 15l-22 22 7 7 22-22a12 12 0 0 0 15-16l-7 7-6-1-1-6z" fill={S} {...ink} />
		<Circle cx="146" cy="118" r="13" fill={A} {...ink} />
		<Path d="M140 118l4 4 8-8" stroke={S} strokeWidth="3" fill="none" />
	</Illustration>
);

/** After Sales, task by month: a wall calendar with three bars (completed in orange). */
export const TaskMonthIllustration: React.FC<IllustrationProps> = (p) => (
	<Illustration {...p}>
		<Rect x="50" y="40" width="100" height="92" rx="8" fill={S} {...ink} />
		<Path d="M50 60h100" {...ink} />
		<Path d="M70 32v16M130 32v16" {...ink} />
		<Rect x="66" y="98" width="14" height="22" rx="3" fill={M} {...ink} />
		<Rect x="93" y="80" width="14" height="40" rx="3" fill={A} {...ink} />
		<Rect x="120" y="90" width="14" height="30" rx="3" fill={AS} {...ink} />
	</Illustration>
);

/** Reasons for pending: an hourglass beside a clipboard of waiting items. */
export const PendingReasonsIllustration: React.FC<IllustrationProps> = (p) => (
	<Illustration {...p}>
		<Rect x="46" y="44" width="62" height="86" rx="7" fill={S} {...ink} />
		<Rect x="62" y="38" width="30" height="12" rx="4" fill={AS} {...ink} />
		<Path d="M58 70h38M58 86h30M58 102h34" stroke={M} strokeWidth="3" strokeLinecap="round" />
		<Path d="M122 52h36M122 128h36M126 52c0 22 28 26 28 38s-28 16-28 38M154 52c0 22-28 26-28 38s28 16 28 38" fill={S} {...ink} />
		<Path d="M131 118c4-7 14-7 18 0z" fill={A} />
		<Path d="M134 66h12l-6 9z" fill={A} />
	</Illustration>
);

/** Share of pending reasons: a donut with one orange slice and a small clock. */
export const PendingShareIllustration: React.FC<IllustrationProps> = (p) => (
	<Illustration {...p}>
		<Circle cx="92" cy="86" r="42" fill={S} {...ink} />
		<Path d="M92 44a42 42 0 0 1 40 30l-40 12z" fill={A} {...ink} />
		<Path d="M92 86l-34 24a42 42 0 0 1-6-44z" fill={AS} {...ink} />
		<Circle cx="92" cy="86" r="16" fill={S} {...ink} />
		<Circle cx="146" cy="118" r="14" fill={S} {...ink} />
		<Path d="M146 110v8l5 4" {...ink} />
	</Illustration>
);

/** Task by day: a sun rising over a row of daily bars. */
export const TaskDayIllustration: React.FC<IllustrationProps> = (p) => (
	<Illustration {...p}>
		<Path d="M40 126h120" {...ink} />
		<Circle cx="100" cy="56" r="16" fill={A} {...ink} />
		<Path d="M100 30v-6M74 56h-6M126 56h6M82 38l-4-4M118 38l4-4" {...ink} />
		{[52, 72, 92, 112, 132].map((x, i) => (
			<Rect key={x} x={x} y={126 - [18, 30, 24, 38, 14][i]} width="12" height={[18, 30, 24, 38, 14][i]} rx="3" fill={i === 3 ? A : i % 2 ? AS : M} {...ink} />
		))}
	</Illustration>
);

/** Task types: an open toolbox with a screwdriver and an orange tag. */
export const TaskTypesIllustration: React.FC<IllustrationProps> = (p) => (
	<Illustration {...p}>
		<Rect x="44" y="76" width="112" height="54" rx="7" fill={S} {...ink} />
		<Path d="M44 94h112" {...ink} />
		<Path d="M80 76v-14a6 6 0 0 1 6-6h28a6 6 0 0 1 6 6v14" fill="none" {...ink} />
		<Rect x="92" y="88" width="16" height="12" rx="3" fill={A} {...ink} />
		<Path d="M60 70l18-24M74 46l8-6 4 4-6 8z" fill={AS} {...ink} />
		<Path d="M128 70l10-22 6 2-6 22" fill={M} {...ink} />
	</Illustration>
);

/** Regions: a map with three pins, the busiest in orange. */
export const RegionsIllustration: React.FC<IllustrationProps> = (p) => (
	<Illustration {...p}>
		<Path d="M38 52l38-12 48 12 38-12v86l-38 12-48-12-38 12z" fill={S} {...ink} />
		<Path d="M76 40v86M124 52v86" stroke={M} strokeWidth="2.5" />
		<Path d="M100 98s-14-14-14-26a14 14 0 0 1 28 0c0 12-14 26-14 26z" fill={A} {...ink} />
		<Circle cx="100" cy="72" r="5" fill={S} />
		<Path d="M58 104s-8-8-8-15a8 8 0 0 1 16 0c0 7-8 15-8 15z" fill={AS} {...ink} />
		<Path d="M142 92s-8-8-8-15a8 8 0 0 1 16 0c0 7-8 15-8 15z" fill={AS} {...ink} />
	</Illustration>
);

/** Latest changes: a clock with a refresh arrow over a short list. */
export const RecentChangesIllustration: React.FC<IllustrationProps> = (p) => (
	<Illustration {...p}>
		<Rect x="40" y="70" width="84" height="60" rx="7" fill={S} {...ink} />
		<Path d="M54 88h56M54 102h44M54 116h50" stroke={M} strokeWidth="3" strokeLinecap="round" />
		<Circle cx="134" cy="62" r="26" fill={S} {...ink} />
		<Path d="M134 48v14l9 6" stroke={A} strokeWidth="3" fill="none" />
		<Path d="M110 50a26 26 0 0 1 10-12" stroke={A} strokeWidth="3" fill="none" />
		<Path d="M118 34l3 5-6 1" fill="none" stroke={A} strokeWidth="2.5" />
	</Illustration>
);

/** Engineers and RMCs: an engineer in an orange hard hat with a clipboard. */
export const EngineersIllustration: React.FC<IllustrationProps> = (p) => (
	<Illustration {...p}>
		<Path d="M64 132c0-24 16-38 36-38s36 14 36 38z" fill={S} {...ink} />
		<Circle cx="100" cy="70" r="20" fill={S} {...ink} />
		<Path d="M76 66a24 24 0 0 1 48 0z" fill={A} {...ink} />
		<Path d="M72 66h56" {...ink} />
		<Rect x="118" y="100" width="28" height="34" rx="4" fill={AS} {...ink} />
		<Path d="M125 112h14M125 121h10" stroke={K} strokeWidth="2" strokeLinecap="round" />
	</Illustration>
);

export const PhotosIllustration: React.FC<IllustrationProps> = (p) => (
	<Illustration {...p}>
		<Rect x="58" y="70" width="84" height="60" rx="8" fill={S} {...ink} />
		<Path d="M82 70l6-10h24l6 10" fill={S} {...ink} />
		<Circle cx="100" cy="100" r="17" fill={AS} {...ink} />
		<Circle cx="100" cy="100" r="8" fill={A} {...ink} />
		<Path d="M128 82h6" stroke={K} strokeWidth="2" strokeLinecap="round" />
	</Illustration>
);

export const PhotoRulesIllustration: React.FC<IllustrationProps> = (p) => (
	<Illustration {...p}>
		<Rect x="62" y="56" width="76" height="88" rx="6" fill={S} {...ink} />
		<Rect x="74" y="70" width="14" height="12" rx="2" fill={AS} {...ink} />
		<Rect x="74" y="94" width="14" height="12" rx="2" fill={AS} {...ink} />
		<Rect x="74" y="118" width="14" height="12" rx="2" fill={A} {...ink} />
		<Path d="M96 76h30M96 100h30M96 124h22" stroke={K} strokeWidth="2" strokeLinecap="round" />
	</Illustration>
);

/** Surveys: a clipboard of questions with one answer picked in orange, a question bubble and a pencil */
export const SurveysIllustration: React.FC<IllustrationProps> = (p) => (
	<Illustration {...p}>
		<Rect x="58" y="42" width="74" height="94" rx="6" fill={S} {...ink} />
		<Rect x="81" y="35" width="28" height="13" rx="4" fill={AS} {...ink} />
		<Circle cx="73" cy="68" r="5" fill={S} {...ink} />
		<Circle cx="73" cy="90" r="5" fill={A} {...ink} />
		<Circle cx="73" cy="112" r="5" fill={S} {...ink} />
		<Path d="M85 68h34M85 90h28M85 112h31" stroke={M} strokeWidth="3" strokeLinecap="round" />
		<Path d="M134 28h22a6 6 0 0 1 6 6v14a6 6 0 0 1-6 6h-12l-8 8v-8h-2a6 6 0 0 1-6-6V34a6 6 0 0 1 6-6z" fill={AS} {...ink} />
		<Path d="M140 37a5 5 0 1 1 6 5v3" stroke={K} strokeWidth="2.5" strokeLinecap="round" fill="none" />
		<Circle cx="146" cy="50" r="1.5" fill={K} />
		<Path d="M152 96l8 8-26 26-10 2 2-10z" fill={A} {...ink} />
		<Path d="M146 102l8 8" {...ink} />
	</Illustration>
);

/** Survey responses: a speech bubble of result bars (top answer in orange) and the person who answered */
export const SurveyResponsesIllustration: React.FC<IllustrationProps> = (p) => (
	<Illustration {...p}>
		<Path d="M58 40h82a8 8 0 0 1 8 8v52a8 8 0 0 1-8 8H96l-16 16v-16H58a8 8 0 0 1-8-8V48a8 8 0 0 1 8-8z" fill={S} {...ink} />
		<Rect x="62" y="54" width="62" height="10" rx="5" fill={A} {...ink} strokeWidth="2" />
		<Rect x="62" y="71" width="44" height="10" rx="5" fill={AS} {...ink} strokeWidth="2" />
		<Rect x="62" y="88" width="26" height="10" rx="5" fill={M} {...ink} strokeWidth="2" />
		<Circle cx="150" cy="110" r="9" fill={AS} {...ink} />
		<Path d="M134 138a16 16 0 0 1 32 0z" fill={S} {...ink} />
	</Illustration>
);

/** Sales Resources: an orange folder holding a document and a chart */
export const SalesResourcesIllustration: React.FC<IllustrationProps> = (p) => (
	<Illustration {...p}>
		<Path d="M48 56h30l8 8h58a6 6 0 0 1 6 6v58a6 6 0 0 1-6 6H48a6 6 0 0 1-6-6V62a6 6 0 0 1 6-6z" fill={AS} {...ink} />
		<G transform="rotate(-8 80 66)">
		<Rect x="62" y="44" width="36" height="46" rx="4" fill={S} {...ink} />
		<Path d="M70 56h20M70 64h14" stroke={M} strokeWidth="3" />
		</G>
		<G transform="rotate(8 116 62)">
		<Rect x="98" y="40" width="36" height="46" rx="4" fill={S} {...ink} />
		<Rect x="106" y="64" width="5" height="12" fill={AS} />
		<Rect x="114" y="56" width="5" height="20" fill={A} />
		<Rect x="122" y="60" width="5" height="16" fill={AS} />
		</G>
		<Path d="M42 84h116l-6 46a6 6 0 0 1-6 5H54a6 6 0 0 1-6-5z" fill={A} {...ink} />
		<Path d="M88 104h24" stroke={S} strokeWidth="3" />
	</Illustration>
);

/** Pricing: a price tag with the naira sign and a stack of coins */
export const PricingIllustration: React.FC<IllustrationProps> = (p) => (
	<Illustration {...p}>
		<Path d="M66 48h52l24 32-24 32H66a6 6 0 0 1-6-6V54a6 6 0 0 1 6-6z" fill={S} {...ink} />
		<Circle cx="126" cy="80" r="5" fill={AS} {...ink} />
		<Path d="M131 78q16-8 20-26" {...ink} />
		<SvgText x="92" y="92" textAnchor="middle" fontSize="34" fontWeight="800" fill={A}>₦</SvgText>
		<Path d="M74 104h26" stroke={M} strokeWidth="3" />
		<Ellipse cx="148" cy="128" rx="14" ry="5" fill={AS} {...ink} />
		<Ellipse cx="148" cy="121" rx="14" ry="5" fill={A} {...ink} />
	</Illustration>
);

/** Brochures: a tri-fold leaflet with a Koolboks freezer on the middle panel */
export const BrochuresIllustration: React.FC<IllustrationProps> = (p) => (
	<Illustration {...p}>
		<Path d="M52 50l32 8v76l-32-8z" fill={AS} {...ink} />
		<Path d="M84 58l32-8v76l-32 8z" fill={S} {...ink} />
		<Path d="M116 50l32 8v76l-32-8z" fill={S} {...ink} />
		<Rect x="91" y="72" width="18" height="26" rx="3" fill={A} stroke={K} strokeWidth="2" />
		<Path d="M91 80h18" stroke={K} strokeWidth="2" />
		<Path d="M90 108l20-4M90 116l14-3" stroke={M} strokeWidth="3" />
		<Path d="M124 72l16 4M124 82l16 4M124 92l10 2.5" stroke={M} strokeWidth="3" />
		<Path d="M60 70l16 4M60 80l12 3" stroke={S} strokeWidth="3" />
	</Illustration>
);

/** Presentations: a slide on an easel with bars and a rising line */
export const PresentationsIllustration: React.FC<IllustrationProps> = (p) => (
	<Illustration {...p}>
		<Path d="M80 104l-12 34M120 104l12 34M100 104v28" {...ink} />
		<Rect x="52" y="42" width="96" height="62" rx="4" fill={S} {...ink} />
		<Rect x="46" y="36" width="108" height="9" rx="4.5" fill={AS} {...ink} />
		<Rect x="64" y="76" width="11" height="18" rx="1.5" fill={AS} stroke={K} strokeWidth="2" />
		<Rect x="80" y="64" width="11" height="30" rx="1.5" fill={A} stroke={K} strokeWidth="2" />
		<Rect x="96" y="70" width="11" height="24" rx="1.5" fill={AS} stroke={K} strokeWidth="2" />
		<Path d="M114 84l9-9 7 5 9-14" stroke={A} strokeWidth="3" fill="none" />
	</Illustration>
);

/** Flyers and posters: a poster pinned to the wall */
export const FlyersIllustration: React.FC<IllustrationProps> = (p) => (
	<Illustration {...p}>
		<G transform="rotate(-5 100 88)">
		<Rect x="64" y="42" width="72" height="92" rx="4" fill={S} {...ink} />
		<Rect x="72" y="52" width="56" height="28" rx="3" fill={A} {...ink} />
		<Path d="M88 66h24" stroke={S} strokeWidth="3" />
		<Path d="M74 92h44M74 102h30" stroke={M} strokeWidth="3" />
		<Rect x="74" y="114" width="34" height="12" rx="6" fill={AS} stroke={K} strokeWidth="2" />
		</G>
		<Circle cx="99" cy="42" r="5.5" fill={A} {...ink} />
	</Illustration>
);

/** Specifications: a freezer with its height marked and a spec checklist */
export const SpecificationsIllustration: React.FC<IllustrationProps> = (p) => (
	<Illustration {...p}>
		<Rect x="56" y="60" width="62" height="72" rx="6" fill={S} {...ink} />
		<Path d="M56 78h62" {...ink} />
		<Path d="M68 69h16" stroke={K} strokeWidth="3" />
		<Circle cx="104" cy="106" r="6" fill={AS} {...ink} />
		<Path d="M44 60v72M40 60h8M40 132h8" stroke={A} strokeWidth="2.5" />
		<Rect x="114" y="40" width="44" height="58" rx="4" fill={S} {...ink} />
		<Rect x="122" y="52" width="7" height="7" rx="1.5" fill={A} stroke={K} strokeWidth="1.5" />
		<Path d="M134 55.5h16" stroke={M} strokeWidth="3" />
		<Rect x="122" y="66" width="7" height="7" rx="1.5" fill={A} stroke={K} strokeWidth="1.5" />
		<Path d="M134 69.5h14" stroke={M} strokeWidth="3" />
		<Rect x="122" y="80" width="7" height="7" rx="1.5" fill={S} stroke={K} strokeWidth="1.5" />
		<Path d="M134 83.5h12" stroke={M} strokeWidth="3" />
	</Illustration>
);

/** Sales guides: an open book with an orange bookmark */
export const GuidesIllustration: React.FC<IllustrationProps> = (p) => (
	<Illustration {...p}>
		<Path d="M100 58c-14-10-34-12-50-8v76c16-4 36-2 50 8z" fill={S} {...ink} />
		<Path d="M100 58c14-10 34-12 50-8v76c-16-4-36-2-50 8z" fill={S} {...ink} />
		<Path d="M100 58v76" {...ink} />
		<Path d="M62 70q16-3 28 2M62 82q16-3 28 2M62 94q16-3 28 2M62 106q12-2 20 1" stroke={M} strokeWidth="3" />
		<Path d="M108 72q8-3 16-2M108 84q8-3 16-2M108 96q8-3 16-2M108 108q6-2 12-1" stroke={M} strokeWidth="3" />
		<Path d="M130 50v30l6-5 6 5V48" fill={A} {...ink} />
	</Illustration>
);

/** Repossession: a recovery van bringing back a Koolboks freezer, with the customer's location pinned */
export const RepossessionIllustration: React.FC<IllustrationProps> = (p) => (
	<Illustration {...p}>
		<Path d="M40 124V84a6 6 0 0 1 6-6h62v46z" fill={S} {...ink} />
		<Path d="M108 92h22l16 16v16h-38z" fill={A} {...ink} />
		<Path d="M116 98h12l9 10h-21z" fill={S} stroke={K} strokeWidth="2" />
		<Rect x="54" y="58" width="40" height="28" rx="4" fill={AS} {...ink} />
		<Path d="M54 66h40" {...ink} />
		<Path d="M62 62h12" stroke={K} strokeWidth="2.5" />
		<Circle cx="62" cy="126" r="9" fill={S} {...ink} />
		<Circle cx="62" cy="126" r="3" fill={K} />
		<Circle cx="128" cy="126" r="9" fill={S} {...ink} />
		<Circle cx="128" cy="126" r="3" fill={K} />
		<Path d="M156 34a12 12 0 0 1 12 12c0 9-12 22-12 22s-12-13-12-22a12 12 0 0 1 12-12z" fill={A} {...ink} />
		<Circle cx="156" cy="46" r="4.5" fill={S} stroke={K} strokeWidth="2" />
	</Illustration>
);

/** Repossession outcomes: a donut in three parts (repossessed, paid, unable) with a tick */
export const RepoOutcomesIllustration: React.FC<IllustrationProps> = (p) => (
	<Illustration {...p}>
		<Circle cx="100" cy="82" r="40" fill={S} {...ink} />
		<Path d="M100 42a40 40 0 0 1 38.04 27.64L119.02 75.82A20 20 0 0 0 100 62z" fill={A} {...ink} />
		<Path d="M138.04 69.64a40 40 0 0 1-48.39 50.99L94.82 101.3A20 20 0 0 0 119.02 75.82z" fill={AS} {...ink} />
		<Path d="M89.65 120.63A40 40 0 0 1 100 42v20a20 20 0 0 0-5.18 39.3z" fill={M} {...ink} />
		<Circle cx="100" cy="82" r="20" fill={S} {...ink} />
		<Path d="M92 82l6 6 10-11" stroke={A} strokeWidth="3" fill="none" />
	</Illustration>
);

/** All clear: a checklist with an orange tick, nothing waiting */
export const RepoAllClearIllustration: React.FC<IllustrationProps> = (p) => (
	<Illustration {...p}>
		<Rect x="62" y="44" width="76" height="92" rx="6" fill={S} {...ink} />
		<Rect x="84" y="37" width="32" height="13" rx="4" fill={AS} {...ink} />
		<Path d="M76 74h30M76 88h22M76 102h26" stroke={M} strokeWidth="3" />
		<Circle cx="128" cy="112" r="18" fill={A} {...ink} />
		<Path d="M120 112l6 6 11-12" stroke={S} strokeWidth="3.5" fill="none" />
	</Illustration>
);

/** Resources: a support vehicle and a traffic cone */
export const RepoResourcesIllustration: React.FC<IllustrationProps> = (p) => (
	<Illustration {...p}>
		<Path d="M36 122V92a6 6 0 0 1 6-6h52l14 16h22a6 6 0 0 1 6 6v14z" fill={S} {...ink} />
		<Path d="M60 86l8-14h28l10 14" fill={AS} {...ink} />
		<Path d="M76 72v14" {...ink} />
		<Rect x="44" y="96" width="14" height="10" rx="2" fill={A} stroke={K} strokeWidth="2" />
		<Circle cx="58" cy="124" r="9" fill={S} {...ink} />
		<Circle cx="58" cy="124" r="3" fill={K} />
		<Circle cx="116" cy="124" r="9" fill={S} {...ink} />
		<Circle cx="116" cy="124" r="3" fill={K} />
		<Path d="M150 132l10-46 10 46z" fill={A} {...ink} />
		<Path d="M154 114h12M152 124h16" stroke={S} strokeWidth="3" />
		<Path d="M144 133h32" {...ink} />
	</Illustration>
);

/** Follow ups: a calendar page with a tick and a phone ringing beside it (calling customers back after a fix) */
export const FollowUpsIllustration: React.FC<IllustrationProps> = (p) => (
	<Illustration {...p}>
		<Rect x="44" y="40" width="74" height="78" rx="8" fill={S} {...ink} />
		<Path d="M44 48a8 8 0 0 1 8-8h58a8 8 0 0 1 8 8v12H44z" fill={A} {...ink} />
		<Path d="M60 32v16M102 32v16" {...ink} strokeWidth="4" />
		<Path d="M56 74h12M76 74h12M96 74h8M56 90h12M76 90h12" stroke={M} strokeWidth="4" />
		<Circle cx="98" cy="96" r="12" fill={AS} {...ink} />
		<Path d="M92 96l4 4 8-8" {...ink} strokeWidth="3" />
		<Path d="M132 58c4 0 8 3 9 7l3 9c1 3-1 6-4 7l-5 2c3 7 8 12 15 15l2-5c1-3 4-5 7-4l9 3c4 1 7 5 7 9v6c0 5-4 8-9 8-26-2-46-22-48-48 0-5 4-9 9-9z" fill={A} {...ink} />
		<Path d="M150 44c8 2 14 8 16 16M150 34c13 3 23 13 26 26" {...ink} strokeWidth="2.5" />
	</Illustration>
);

/** Investigations: a ticket under a magnifying glass, with a test flask (finding the cause) */
export const InvestigationsIllustration: React.FC<IllustrationProps> = (p) => (
	<Illustration {...p}>
		<Rect x="40" y="34" width="70" height="88" rx="6" fill={S} {...ink} />
		<Path d="M52 50h46M52 62h36M52 74h42M52 86h24" stroke={M} strokeWidth="4" />
		<Rect x="52" y="98" width="22" height="8" rx="4" fill={AS} />
		<Circle cx="104" cy="82" r="24" fill={AS} fillOpacity=".55" {...ink} strokeWidth="4" />
		<Path d="M92 76a14 14 0 0 1 14-10" stroke={S} strokeWidth="4" />
		<Path d="M121 99l18 18" {...ink} strokeWidth="9" />
		<Path d="M121 99l18 18" stroke={A} strokeWidth="5" />
		<Path d="M146 38h16M150 38v18l-10 22a6 6 0 0 0 5 8h18a6 6 0 0 0 5-8l-10-22V38" fill={S} {...ink} />
		<Path d="M143 72h26l3 6a3 3 0 0 1-3 4h-26a3 3 0 0 1-3-4z" fill={A} />
		<Circle cx="152" cy="64" r="2.5" fill={A} />
		<Circle cx="160" cy="56" r="2" fill={A} />
	</Illustration>
);

/** Tickets over time: a line chart climbing past a support ticket (new vs resolved by day) */
export const TicketTrendIllustration: React.FC<IllustrationProps> = (p) => (
	<Illustration {...p}>
		<Rect x="38" y="34" width="124" height="90" rx="8" fill={S} {...ink} />
		<Path d="M52 108h96M52 90h96M52 72h96M52 54h96" stroke={M} strokeWidth="2" />
		<Path d="M54 104l22-14 18 8 22-24 30-18" {...ink} strokeWidth="3.5" />
		<Path d="M54 104l22-14 18 8 22-24 30-18" stroke={A} strokeWidth="3.5" />
		<Path d="M54 110l22-6 18 2 22-10 30-6" stroke={K} strokeWidth="2.5" strokeDasharray="4 5" opacity=".45" />
		<Circle cx="116" cy="74" r="4.5" fill={S} {...ink} />
		<Circle cx="146" cy="56" r="4.5" fill={A} {...ink} />
		<Path d="M128 18h30v8a5 5 0 0 0 0 10v8h-30v-8a5 5 0 0 0 0-10z" fill={AS} {...ink} />
		<Path d="M146 20v22" stroke={K} strokeWidth="2" strokeDasharray="3 3" />
	</Illustration>
);

/** Tickets by status: a donut with labelled status chips (open, investigating, resolved) */
export const TicketStatusIllustration: React.FC<IllustrationProps> = (p) => (
	<Illustration {...p}>
		<Circle cx="80" cy="78" r="38" fill={S} {...ink} />
		<Path d="M80 40a38 38 0 0 1 36.1 26.2L99 72A20 20 0 0 0 80 58z" fill={A} {...ink} />
		<Path d="M116.1 66.2A38 38 0 0 1 92 114.1L86 97A20 20 0 0 0 99 72z" fill={AS} {...ink} />
		<Path d="M92 114.1A38 38 0 0 1 44 92l17-6a20 20 0 0 0 25 11z" fill={M} {...ink} />
		<Circle cx="80" cy="78" r="20" fill={S} {...ink} />
		<Rect x="126" y="44" width="42" height="14" rx="7" fill={S} {...ink} strokeWidth="2" />
		<Circle cx="135" cy="51" r="3.5" fill={A} />
		<Path d="M143 51h18" stroke={M} strokeWidth="3" />
		<Rect x="126" y="68" width="42" height="14" rx="7" fill={S} {...ink} strokeWidth="2" />
		<Circle cx="135" cy="75" r="3.5" fill={AS} stroke={K} strokeWidth="1.2" />
		<Path d="M143 75h14" stroke={M} strokeWidth="3" />
		<Rect x="126" y="92" width="42" height="14" rx="7" fill={S} {...ink} strokeWidth="2" />
		<Path d="M131.5 99l2.5 2.5 4.5-5" stroke={K} strokeWidth="2" />
		<Path d="M143 99h16" stroke={M} strokeWidth="3" />
	</Illustration>
);

/** Top issues: ranked bars led by a freezer with a warning badge (what customers report most) */
export const TopIssuesIllustration: React.FC<IllustrationProps> = (p) => (
	<Illustration {...p}>
		<Rect x="40" y="44" width="40" height="78" rx="6" fill={S} {...ink} />
		<Path d="M40 70h40" {...ink} />
		<Path d="M48 54v8M48 80v12" {...ink} strokeWidth="3.5" />
		<Path d="M62 32l14 24H48z" fill={A} {...ink} />
		<Path d="M62 41v7" stroke={S} strokeWidth="3" />
		<Circle cx="62" cy="52" r="1.6" fill={S} />
		<Rect x="92" y="50" width="68" height="14" rx="7" fill={A} {...ink} />
		<Rect x="92" y="74" width="50" height="14" rx="7" fill={AS} {...ink} />
		<Rect x="92" y="98" width="32" height="14" rx="7" fill={M} {...ink} />
		<Circle cx="150" cy="81" r="3" fill={K} opacity=".25" />
	</Illustration>
);

/** Where tickets come from: phone, email, chat and walk-in arrows flowing into one inbox */
export const TicketChannelsIllustration: React.FC<IllustrationProps> = (p) => (
	<Illustration {...p}>
		<Path d="M70 96h60l10 26H60z" fill={S} {...ink} />
		<Path d="M60 122h80v8a4 4 0 0 1-4 4H64a4 4 0 0 1-4-4z" fill={A} {...ink} />
		<Path d="M84 110h32" stroke={M} strokeWidth="3" />
		<Path d="M52 66q20 4 34 28M100 56v36M148 66q-20 4-34 28" {...ink} strokeWidth="2" strokeDasharray="4 5" />
		<Circle cx="44" cy="58" r="14" fill={A} {...ink} />
		<Path d="M39 52c1.6 0 2.4.8 2.8 2l.8 2.4c.3.9-.2 1.7-1 2l-1 .5a9 9 0 0 0 4 4l.5-1c.4-.8 1.2-1.3 2-1l2.4.8c1.2.4 2 1.4 2 2.8v.5c0 1.4-1.2 2.4-2.6 2.3A12 12 0 0 1 36.7 55 2.4 2.4 0 0 1 39 52z" fill={S} />
		<Rect x="86" y="30" width="28" height="20" rx="3" fill={S} {...ink} />
		<Path d="M86 33l14 10 14-10" {...ink} strokeWidth="2" />
		<Path d="M144 44h24a6 6 0 0 1 6 6v10a6 6 0 0 1-6 6h-14l-8 6v-6h-2a6 6 0 0 1-6-6V50a6 6 0 0 1 6-6z" fill={AS} {...ink} />
		<Circle cx="151" cy="55" r="2" fill={K} />
		<Circle cx="158" cy="55" r="2" fill={K} />
		<Circle cx="165" cy="55" r="2" fill={K} />
	</Illustration>
);

/** Access restricted: a closed door with a padlock and a no-entry sign (a page your role or department can't open) */
export const AccessRestrictedIllustration: React.FC<IllustrationProps> = (p) => (
	<Illustration {...p}>
		<Path d="M58 136V40a6 6 0 0 1 6-6h60a6 6 0 0 1 6 6v96" fill={M} {...ink} />
		<Rect x="68" y="44" width="52" height="92" rx="3" fill={S} {...ink} />
		<Rect x="76" y="54" width="36" height="28" rx="3" fill={M} />
		<Rect x="76" y="92" width="36" height="34" rx="3" fill={M} />
		<Path d="M48 136h92" {...ink} />
		<Path d="M100 98v-8a8 8 0 0 1 16 0v8" {...ink} strokeWidth="3.5" />
		<Rect x="94" y="96" width="28" height="22" rx="4" fill={A} {...ink} />
		<Circle cx="108" cy="105" r="3" fill={S} />
		<Path d="M108 107v5" stroke={S} strokeWidth="2.5" />
		<Circle cx="148" cy="46" r="18" fill={A} {...ink} />
		<Rect x="137" y="42" width="22" height="8" rx="2" fill={S} />
		<Path d="M148 64v20" {...ink} strokeWidth="3" />
		<Circle cx="40" cy="128" r="5" fill={AS} {...ink} strokeWidth="2" />
		<Path d="M45 128h12M53 128v4M57 128v3" {...ink} strokeWidth="2" />
	</Illustration>
);
