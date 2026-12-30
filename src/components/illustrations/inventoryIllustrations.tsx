import React from 'react';
import { Circle, G, Path, Rect, SvgText } from './svg';
import { Illustration, IllustrationProps, ink } from './Illustration';

/*
 * Inventory (app/inventory): repossessed items received into the warehouse,
 * cleaned, tested and stocked, in the house style (illustrations.tsx): chunky
 * charcoal outlines, a white main object, one or two orange focal points.
 */

const S = 'var(--ill-surface)';
const A = 'var(--ill-accent)';
const AS = 'var(--ill-accent-soft)';
const M = 'var(--ill-muted)';
const K = 'var(--ill-ink)';

/** A small freezer drawn at (x, y): body, lid line and handle. */
const Freezer = ({ x, y, w = 40, h = 50, fill = S }: { x: number; y: number; w?: number; h?: number; fill?: string }) => (
	<G>
		<Rect x={x} y={y} width={w} height={h} rx="6" fill={fill} {...ink} />
		<Path d={`M${x} ${y + h * 0.28}h${w}`} {...ink} />
		<Rect x={x + 7} y={y + h * 0.1} width={w * 0.36} height="5" rx="2.5" fill={AS} {...ink} strokeWidth="2" />
	</G>
);

/** Inventory home: warehouse shelving with a freezer and boxes stocked, an orange tag on one. */
export const InventoryIllustration: React.FC<IllustrationProps> = (p) => (
	<Illustration {...p}>
		{/* the racking */}
		<Path d="M38 132V40M162 132V40" {...ink} strokeWidth="4" />
		<Path d="M38 86h124M38 132h124" {...ink} />
		{/* top shelf: boxes */}
		<Rect x="48" y="56" width="30" height="30" rx="3" fill={S} {...ink} />
		<Path d="M48 66h30M63 56v10" {...ink} strokeWidth="2.5" />
		<Rect x="84" y="64" width="26" height="22" rx="3" fill={M} opacity="0.55" {...ink} />
		<Rect x="116" y="50" width="36" height="36" rx="3" fill={S} {...ink} />
		<Path d="M116 62h36M134 50v12" {...ink} strokeWidth="2.5" />
		{/* bottom shelf: a freezer with its tag */}
		<Freezer x={52} y={92} w={44} h={40} />
		<Path d="M96 104c6 0 10 4 10 9" {...ink} strokeWidth="2" />
		<Path d="M100 113h20v16h-20l-5-8z" fill={A} {...ink} />
		<Circle cx="102" cy="121" r="2" fill={S} />
		<Rect x="128" y="104" width="26" height="28" rx="3" fill={S} {...ink} />
	</Illustration>
);

/** Nothing received: the warehouse gate open, a clipboard (the GRN) waiting with no lines filled. */
export const InvReceivedIllustration: React.FC<IllustrationProps> = (p) => (
	<Illustration {...p}>
		{/* gate posts and an open bar */}
		<Rect x="34" y="60" width="12" height="72" rx="3" fill={M} {...ink} />
		<Path d="M46 70l50-26" stroke={A} strokeWidth="7" />
		<Path d="M46 70l50-26" {...ink} strokeWidth="2" />
		<Path d="M60 63l6-3M76 55l6-3" stroke={S} strokeWidth="3" />
		{/* the GRN clipboard */}
		<Rect x="104" y="46" width="62" height="82" rx="8" fill={S} {...ink} />
		<Rect x="120" y="38" width="30" height="13" rx="5" fill={AS} {...ink} />
		<Path d="M116 66h38" {...ink} strokeWidth="3" />
		<Path d="M116 80h38M116 92h38M116 104h24" stroke={M} strokeWidth="4" strokeDasharray="2 6" />
		<SvgText x="116" y="122" fontSize="11" fontWeight="700" fill={K}>GRN</SvgText>
	</Illustration>
);

/** Queue clear: an empty bay on a shelf with an orange tick: nothing waiting at this stage. */
export const InvQueueClearIllustration: React.FC<IllustrationProps> = (p) => (
	<Illustration {...p}>
		<Path d="M40 128V52M160 128V52" {...ink} strokeWidth="4" />
		<Path d="M40 90h120M40 128h120" {...ink} />
		{/* top shelf: one item left, then empty bays marked out */}
		<Rect x="50" y="62" width="30" height="28" rx="3" fill={S} {...ink} />
		<Path d="M50 72h30" {...ink} strokeWidth="2.5" />
		<Rect x="88" y="62" width="30" height="28" rx="3" fill="none" stroke={M} strokeWidth="2.5" strokeDasharray="4 4" />
		<Rect x="124" y="62" width="28" height="28" rx="3" fill="none" stroke={M} strokeWidth="2.5" strokeDasharray="4 4" />
		{/* bottom shelf empty, bay labels */}
		<Path d="M54 120h20M94 120h20M132 120h16" stroke={M} strokeWidth="4" />
		{/* the tick */}
		<Circle cx="132" cy="44" r="15" fill={A} {...ink} />
		<Path d="M125 44l5 5 9-10" stroke={S} strokeWidth="3.5" />
	</Illustration>
);

/** Pending test: a shrink-wrapped freezer waiting for QC, with a clock. */
export const InvPendingTestIllustration: React.FC<IllustrationProps> = (p) => (
	<Illustration {...p}>
		<Freezer x={56} y={50} w={56} h={78} />
		{/* the shrink wrap: soft diagonal bands over the freezer */}
		<Path d="M56 74l56 22M56 92l56 22M56 110l40 16" stroke={AS} strokeWidth="5" opacity="0.9" />
		<Rect x="52" y="46" width="64" height="86" rx="9" fill="none" stroke={M} strokeWidth="2" strokeDasharray="5 5" />
		{/* the clock */}
		<Circle cx="140" cy="62" r="22" fill={S} {...ink} />
		<Path d="M140 50v12l9 6" stroke={A} strokeWidth="4" />
		<Circle cx="140" cy="62" r="2.5" fill={K} />
		<Path d="M128 40l-4-4M152 40l4-4" {...ink} strokeWidth="2.5" />
	</Illustration>
);

/** No surprise arrivals: a van at the gate with a bell that rang, and a tick: everything was announced. */
export const InvArrivalsIllustration: React.FC<IllustrationProps> = (p) => (
	<Illustration {...p}>
		{/* the van */}
		<Path d="M32 122V82a6 6 0 0 1 6-6h58v46z" fill={S} {...ink} />
		<Path d="M96 88h20l14 16v18H96z" fill={M} {...ink} />
		<Path d="M102 94h12l8 10h-20z" fill={AS} {...ink} strokeWidth="2.5" />
		<Circle cx="52" cy="124" r="9" fill={S} {...ink} />
		<Circle cx="112" cy="124" r="9" fill={S} {...ink} />
		<Path d="M44 90h36" stroke={M} strokeWidth="4" />
		{/* the bell, answered */}
		<Path d="M138 70a14 14 0 0 1 28 0v12l5 7h-38l5-7z" fill={A} {...ink} />
		<Path d="M146 92a6 6 0 0 0 12 0" {...ink} />
		<Path d="M146 66l5 5 9-10" stroke={S} strokeWidth="3.5" />
	</Illustration>
);

/** Waybills: a delivery note with a tick, a little box beside it. */
export const InvWaybillIllustration: React.FC<IllustrationProps> = (p) => (
	<Illustration {...p}>
		<Path d="M54 34h58l18 18v80H54z" fill={S} {...ink} />
		<Path d="M112 34v18h18" {...ink} />
		<Path d="M66 60h34M66 74h50M66 88h50M66 102h30" stroke={M} strokeWidth="4" />
		<Path d="M66 118c6-8 10 4 16-2s8 2 14 0" {...ink} strokeWidth="2.5" />
		{/* the box */}
		<Rect x="130" y="96" width="36" height="32" rx="3" fill={AS} {...ink} />
		<Path d="M130 106h36M148 96v10" {...ink} strokeWidth="2.5" />
		<Circle cx="140" cy="62" r="14" fill={A} {...ink} />
		<Path d="M133 62l5 5 9-10" stroke={S} strokeWidth="3.5" />
	</Illustration>
);

/** Signatures: a signing pad with a signature on the line and a pen. */
export const InvSignatureIllustration: React.FC<IllustrationProps> = (p) => (
	<Illustration {...p}>
		<Rect x="38" y="48" width="112" height="76" rx="10" fill={S} {...ink} />
		<Path d="M54 102h80" {...ink} strokeWidth="2.5" />
		<Path d="M56 94c8-20 14-20 12-4s10-14 14-6 8 4 12-2 8 2 12 0" stroke={A} strokeWidth="3.5" />
		<Path d="M54 64h40" stroke={M} strokeWidth="4" />
		{/* the pen */}
		<Path d="M150 48l14-14 10 10-14 14-14 4z" fill={M} {...ink} />
		<Path d="M160 38l10 10" {...ink} strokeWidth="2" />
	</Illustration>
);

/** Turnaround: a stopwatch over three stage dots (clean, test, stock). */
export const InvTurnaroundIllustration: React.FC<IllustrationProps> = (p) => (
	<Illustration {...p}>
		<Circle cx="100" cy="74" r="38" fill={S} {...ink} />
		<Rect x="92" y="26" width="16" height="10" rx="3" fill={M} {...ink} />
		<Path d="M128 44l6-6" {...ink} />
		<Path d="M100 74V50" stroke={A} strokeWidth="4.5" />
		<Path d="M100 74l16 10" {...ink} strokeWidth="3.5" />
		<Circle cx="100" cy="74" r="4" fill={K} />
		{/* the stages */}
		<Path d="M52 130h96" stroke={M} strokeWidth="4" />
		<Circle cx="56" cy="130" r="7" fill={AS} {...ink} />
		<Circle cx="100" cy="130" r="7" fill={A} {...ink} />
		<Circle cx="144" cy="130" r="7" fill={S} {...ink} />
	</Illustration>
);

/** Unit register, empty: a freezer's dashed outline waiting on the shelf, and its tag (Product ID, barcode) under an orange scanner beam. */
export const InvUnitRegisterIllustration: React.FC<IllustrationProps> = (p) => (
	<Illustration {...p}>
		{/* the shelf and the empty place for a unit */}
		<Path d="M30 124h140" {...ink} />
		<Path d="M38 124v12M162 124v12" {...ink} />
		<Rect x="46" y="62" width="52" height="60" rx="6" fill="none" stroke={M} strokeWidth="3" strokeDasharray="5 5" />
		<Path d="M46 78h52" stroke={M} strokeWidth="3" strokeDasharray="5 5" />
		{/* the unit's tag: Product ID and barcode */}
		<Path d="M98 70c8 0 12 6 14 12" {...ink} strokeWidth="2" />
		<Rect x="108" y="78" width="54" height="40" rx="5" fill={S} {...ink} />
		<Circle cx="116" cy="86" r="2.5" fill={K} />
		<Path d="M124 86h30" stroke={M} strokeWidth="3" />
		{[0, 1, 2, 3, 4, 5, 6, 7, 8].map((i) => (
			<Path key={i} d={`M${116 + i * 4.5} 96v14`} stroke={K} strokeWidth={i % 3 === 0 ? 2.5 : 1.5} />
		))}
		{/* the scanner's beam */}
		<Path d="M110 103h56" stroke={A} strokeWidth="3" />
		<Rect x="140" y="38" width="22" height="30" rx="5" fill={A} {...ink} />
		<Path d="M146 68l-6 30M156 68l6 30" stroke={AS} strokeWidth="2" />
	</Illustration>
);

/* ---------------------------------------------------------------- the Inventory dashboard's charts, empty */

/** Stock by category, none yet: three empty boxes on a shelf, each with a coloured tag. */
export const InvCategoriesIllustration: React.FC<IllustrationProps> = (p) => (
	<Illustration {...p}>
		<Path d="M30 122h140" {...ink} />
		{[[40, A], [86, AS], [132, M]].map(([x, c]) => (
			<G key={String(x)}>
				<Rect x={Number(x)} y="76" width="36" height="44" rx="5" fill={S} {...ink} />
				<Path d={`M${Number(x)} 90h36`} {...ink} strokeWidth="2" />
				<Rect x={Number(x) + 8} y="98" width="20" height="10" rx="3" fill={String(c)} {...ink} strokeWidth="2" />
			</G>
		))}
	</Illustration>
);

/** Stock by warehouse, none yet: a warehouse with its door open and an empty bar chart beside it. */
export const InvWarehousesIllustration: React.FC<IllustrationProps> = (p) => (
	<Illustration {...p}>
		<Path d="M36 72l42-24 42 24v52H36z" fill={S} {...ink} />
		<Rect x="62" y="92" width="32" height="32" rx="2" fill={AS} {...ink} />
		<Path d="M62 102h32M62 112h32" stroke={S} strokeWidth="2" />
		<Path d="M132 124V96M146 124V84M160 124V104" stroke={M} strokeWidth="8" strokeLinecap="round" />
		<Path d="M146 84v-8" stroke={A} strokeWidth="8" strokeLinecap="round" />
		<Path d="M28 124h146" {...ink} />
	</Illustration>
);

/** Units in and out, none yet: a box with an orange arrow coming in and a charcoal one going out. */
export const InvFlowIllustration: React.FC<IllustrationProps> = (p) => (
	<Illustration {...p}>
		<Rect x="74" y="58" width="52" height="56" rx="6" fill={S} {...ink} />
		<Path d="M74 74h52M100 58v16" {...ink} />
		<Path d="M30 92h34m-9-9 9 9-9 9" stroke={A} strokeWidth="4" />
		<Path d="M136 92h34m-9-9 9 9-9 9" stroke={K} strokeWidth="3" />
		<Path d="M86 96h28" stroke={M} strokeWidth="3" strokeDasharray="4 5" />
	</Illustration>
);

/** Orders by status, none yet: an order sheet with its steps, the first one ticked. */
export const InvOrdersStatusIllustration: React.FC<IllustrationProps> = (p) => (
	<Illustration {...p}>
		<Rect x="60" y="36" width="80" height="96" rx="8" fill={S} {...ink} />
		{[56, 74, 92, 110].map((y, i) => (
			<G key={y}>
				<Circle cx="76" cy={y} r="6" fill={i === 0 ? A : 'none'} stroke={i === 0 ? K : M} strokeWidth="2.5" />
				<Path d={`M90 ${y}h${i === 0 ? 36 : 28}`} stroke={M} strokeWidth="3" />
			</G>
		))}
		<Path d="M73 56l2 2 4-4" stroke={S} strokeWidth="2" />
	</Illustration>
);

/** Shipments by stage, none yet: a container ship on the water, its deck empty. */
export const InvShipmentsIllustration: React.FC<IllustrationProps> = (p) => (
	<Illustration {...p}>
		<Path d="M36 100h128l-14 22H50z" fill={S} {...ink} />
		<Rect x="58" y="80" width="26" height="20" rx="2" fill={A} {...ink} />
		<Rect x="88" y="80" width="26" height="20" rx="2" fill="none" stroke={M} strokeWidth="2.5" strokeDasharray="4 4" />
		<Rect x="118" y="70" width="18" height="30" rx="2" fill={S} {...ink} />
		<Path d="M30 130c10-5 20 5 30 0s20-5 30 0 20 5 30 0 20-5 30 0 20 5 20 0" stroke={AS} strokeWidth="3" fill="none" />
	</Illustration>
);

/** Stock levels, none set: a gauge with its minimum line in orange and the needle at rest. */
export const InvLevelsIllustration: React.FC<IllustrationProps> = (p) => (
	<Illustration {...p}>
		<Path d="M48 116a52 52 0 0 1 104 0" fill={S} {...ink} />
		<Path d="M58 112a42 42 0 0 1 22-34" stroke={A} strokeWidth="6" fill="none" />
		<Path d="M80 78a42 42 0 0 1 62 34" stroke={M} strokeWidth="6" fill="none" />
		<Path d="M100 116l-22-24" stroke={K} strokeWidth="3.5" />
		<Circle cx="100" cy="116" r="6" fill={A} {...ink} />
		<Path d="M40 124h120" {...ink} />
	</Illustration>
);

/** Work items by team, none open: a clipboard with every line ticked and two people beside it. */
export const InvWorkItemsIllustration: React.FC<IllustrationProps> = (p) => (
	<Illustration {...p}>
		<Rect x="44" y="44" width="62" height="80" rx="7" fill={S} {...ink} />
		<Rect x="62" y="38" width="26" height="12" rx="4" fill={AS} {...ink} />
		{[68, 86, 104].map((y) => (
			<G key={y}>
				<Path d={`M54 ${y}l4 4 7-8`} stroke={A} strokeWidth="3" />
				<Path d={`M72 ${y}h24`} stroke={M} strokeWidth="3" />
			</G>
		))}
		<Circle cx="134" cy="78" r="10" fill={S} {...ink} />
		<Path d="M116 122c0-16 8-26 18-26s18 10 18 26z" fill={AS} {...ink} />
		<Circle cx="160" cy="88" r="8" fill={S} {...ink} />
		<Path d="M146 122c0-12 6-20 14-20s14 8 14 20" fill={S} {...ink} />
	</Illustration>
);

/** Swaps, none yet: two freezers with orange arrows going round between them. */
export const InvSwapsIllustration: React.FC<IllustrationProps> = (p) => (
	<Illustration {...p}>
		<Freezer x={38} y={72} w={38} h={50} />
		<Freezer x={124} y={72} w={38} h={50} fill={AS} />
		<Path d="M82 76c12-14 26-14 36 0m-6-8 6 8-9 2" stroke={A} strokeWidth="3.5" fill="none" />
		<Path d="M118 112c-12 14-26 14-36 0m6 8-6-8 9-2" stroke={K} strokeWidth="3" fill="none" />
	</Illustration>
);

/** Classification, none yet: a freezer with four sorting tags, one in orange. */
export const InvClassifyIllustration: React.FC<IllustrationProps> = (p) => (
	<Illustration {...p}>
		<Freezer x={46} y={56} w={50} h={66} />
		{[[110, 56, A], [110, 76, M], [110, 96, M], [110, 116, M]].map(([x, y, c]) => (
			<G key={String(y)}>
				<Path d={`M96 ${Number(y) + 4}h${Number(x) - 96}`} stroke={M} strokeWidth="2" strokeDasharray="3 4" />
				<Path d={`M${x} ${y}h36l6 6-6 6h-36z`} fill={String(c)} {...ink} strokeWidth="2" />
			</G>
		))}
	</Illustration>
);

/** Ageing, none yet: an hourglass beside a box, the sand all at the top. */
export const InvAgeingIllustration: React.FC<IllustrationProps> = (p) => (
	<Illustration {...p}>
		<Path d="M62 40h44M62 124h44" {...ink} />
		<Path d="M68 40c0 26 32 30 32 42s-32 16-32 42h32c0-26-32-30-32-42s32-16 32-42" fill={S} {...ink} />
		<Path d="M72 46h24l-12 22z" fill={A} />
		<Rect x="118" y="82" width="46" height="40" rx="5" fill={S} {...ink} />
		<Path d="M118 96h46M141 82v14" {...ink} strokeWidth="2" />
	</Illustration>
);

/** By region, nothing yet: three map pins, one orange, on a folded map. */
export const InvRegionsIllustration: React.FC<IllustrationProps> = (p) => (
	<Illustration {...p}>
		<Path d="M34 64l40-12 52 12 40-12v68l-40 12-52-12-40 12z" fill={S} {...ink} />
		<Path d="M74 52v68M126 64v68" stroke={M} strokeWidth="2.5" />
		{[[56, 88, M], [100, 74, A], [146, 96, M]].map(([x, y, c]) => (
			<G key={String(x)}>
				<Path d={`M${x} ${Number(y) + 18}c-10-12-12-16-12-22a12 12 0 0 1 24 0c0 6-2 10-12 22z`} fill={String(c)} {...ink} strokeWidth="2" />
				<Circle cx={Number(x)} cy={Number(y) - 4} r="4" fill={S} />
			</G>
		))}
	</Illustration>
);

/** No scans yet: a handheld scanner sending an orange beam across a box's label. */
export const InvNoScansIllustration: React.FC<IllustrationProps> = (p) => (
	<Illustration {...p}>
		<Rect x="98" y="62" width="70" height="62" rx="6" fill={S} {...ink} />
		<Path d="M98 78h70M133 62v16" {...ink} />
		<Rect x="112" y="90" width="42" height="22" rx="3" fill={S} stroke={M} strokeWidth="2" />
		<Path d="M118 95v12M122 95v12M127 95v12M131 95v12M136 95v12M141 95v12M147 95v12" stroke={K} strokeWidth="1.8" />
		<Path d="M64 74 108 100" stroke={A} strokeWidth="3" strokeDasharray="5 4" />
		<Path d="M64 88 108 104" stroke={AS} strokeWidth="3" />
		<Path d="M30 60h36a8 8 0 0 1 8 8v18a8 8 0 0 1-8 8H50l-6 30H30l6-30h0a6 6 0 0 1-6-6z" fill={S} {...ink} />
		<Rect x="38" y="66" width="22" height="10" rx="3" fill={A} {...ink} strokeWidth="2" />
		<Path d="M24 132h152" {...ink} />
	</Illustration>
);

/** No serial numbers yet: a unit's label, its barcode in charcoal and its QR corner in orange, waiting to be stuck on. */
export const InvNoSerialsIllustration: React.FC<IllustrationProps> = (p) => (
	<Illustration {...p}>
		<Rect x="44" y="40" width="112" height="80" rx="8" fill={S} {...ink} />
		<Circle cx="58" cy="54" r="4" fill="none" {...ink} strokeWidth="2" />
		<Rect x="58" y="70" width="34" height="34" rx="3" fill={AS} {...ink} strokeWidth="2" />
		<Path d="M63 75h9v9h-9zM78 75h9v9h-9zM63 90h9v9h-9z" fill={A} stroke="none" />
		<Path d="M80 92h3v3h-3zM84 97h3v3h-3z" fill={K} stroke="none" />
		<Path d="M102 70v24M106 70v24M111 70v24M114 70v24M119 70v24M124 70v24M128 70v24M133 70v24M138 70v24M142 70v24" stroke={K} strokeWidth="2" />
		<Path d="M102 102h40" stroke={M} strokeWidth="3" strokeDasharray="3 4" />
		<Path d="M30 132h140" {...ink} />
	</Illustration>
);

/** No serial numbers match: a unit's label under a magnifier that finds nothing. */
export const InvSerialsNoMatchIllustration: React.FC<IllustrationProps> = (p) => (
	<Illustration {...p}>
		<Rect x="34" y="48" width="96" height="66" rx="8" fill={S} {...ink} />
		<Path d="M48 64v26M52 64v26M57 64v26M61 64v26M66 64v26M71 64v26M75 64v26M80 64v26" stroke={M} strokeWidth="2" />
		<Path d="M48 100h50" stroke={M} strokeWidth="3" strokeDasharray="3 4" />
		<Circle cx="128" cy="86" r="24" fill={S} {...ink} strokeWidth="3" />
		<Path d="M119 86h18" stroke={A} strokeWidth="4" strokeLinecap="round" />
		<Path d="M145 103l20 20" {...ink} strokeWidth="6" strokeLinecap="round" />
		<Path d="M26 132h148" {...ink} />
	</Illustration>
);

/** No distributors' stores yet: a small shop front with an orange awning and a box of ours on the counter. */
export const InvDistributorIllustration: React.FC<IllustrationProps> = (p) => (
	<Illustration {...p}>
		<Rect x="48" y="66" width="104" height="62" rx="4" fill={S} {...ink} />
		<Path d="M42 50h116l-6 18H48z" fill={A} {...ink} />
		<Path d="M64 50l-4 18M84 50l-2 18M104 50v18M124 50l2 18M144 50l4 18" {...ink} strokeWidth="2" />
		<Rect x="62" y="84" width="30" height="44" rx="2" fill={AS} {...ink} />
		<Rect x="106" y="88" width="34" height="26" rx="3" fill={S} {...ink} />
		<Path d="M106 96h34M123 88v8" {...ink} strokeWidth="2" />
		<Path d="M30 128h140" {...ink} />
	</Illustration>
);

/** No tasks with Inventory: a task clipboard, its items ticked, an orange arrow handing it on to a delivery truck. */
export const InvNoTasksIllustration: React.FC<IllustrationProps> = (p) => (
	<Illustration {...p}>
		<Rect x="34" y="40" width="64" height="84" rx="8" fill={S} {...ink} />
		<Rect x="52" y="32" width="28" height="14" rx="4" fill={AS} {...ink} strokeWidth="2" />
		{[62, 80, 98].map((y) => (
			<G key={y}>
				<Path d={`M46 ${y}l4 4 7-8`} stroke={A} strokeWidth="3" fill="none" strokeLinecap="round" />
				<Path d={`M64 ${y + 1}h22`} stroke={M} strokeWidth="3" strokeLinecap="round" />
			</G>
		))}
		<Path d="M106 82h22m-8-8 8 8-8 8" stroke={A} strokeWidth="4" fill="none" strokeLinecap="round" strokeLinejoin="round" />
		<Path d="M136 90h22l10 12v14h-32z" fill={S} {...ink} />
		<Path d="M136 96v20" {...ink} strokeWidth="2" />
		<Path d="M158 90v12h10" {...ink} strokeWidth="2" />
		<Circle cx="144" cy="118" r="6" fill={S} {...ink} />
		<Circle cx="162" cy="118" r="6" fill={S} {...ink} />
		<Path d="M26 132h150" {...ink} />
	</Illustration>
);
