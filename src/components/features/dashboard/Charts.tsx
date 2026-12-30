import React, { useState } from 'react';
import { Pressable, View } from 'react-native';
import Svg, { Circle, G, Line, Path, Polygon, Polyline, Rect } from 'react-native-svg';
import { ChartColumn, ChartLine, ChartPie, ChartArea, CircleDot } from 'lucide-react-native';
import { useTheme } from '@/theme/ThemeContext';
import { RADIUS } from '@/theme/tokens';
import Text from '@/components/ui/Text';
import Skeleton from '@/components/ui/Skeleton';

// The web's components/features/dashboard/Charts.tsx (chart.js) drawn natively
// with SVG: the same kinds, colours and props, so dashboards port as they are.

export type ChartKind = 'bar' | 'line' | 'area' | 'pie' | 'donut';

export const SERIES = {
	light: ['#2a78d6', '#eb6834', '#1baf7a', '#eda100', '#e87ba4', '#008300', '#4a3aa7', '#e34948'],
	dark: ['#3987e5', '#d95926', '#199e70', '#c98500', '#d55181', '#008300', '#9085e9', '#e66767'],
};
/** The single colour for one measure over time: Koolboks orange. */
export const BRAND = '#F57E16';

export interface Series {
	label: string;
	values: number[];
	/** Its own colour (as on the web), else the palette's. */
	color?: string;
}

const compact = (v: number) => (Math.abs(v) >= 1e6 ? `${(v / 1e6).toFixed(1).replace(/\.0$/, '')}m` : Math.abs(v) >= 1e3 ? `${(v / 1e3).toFixed(1).replace(/\.0$/, '')}k` : String(Math.round(v)));
const short = (s: string, n: number) => (s.length <= n ? s : `${s.slice(0, n - 1)}…`);

function Legend({ items }: { items: { label: string; color: string; value?: string }[] }) {
	return (
		<View style={{ flexDirection: 'row', flexWrap: 'wrap', columnGap: 14, rowGap: 6, marginTop: 10 }}>
			{items.map((it) => (
				<View key={it.label} style={{ flexDirection: 'row', alignItems: 'center', gap: 6, maxWidth: '100%' }}>
					<View style={{ width: 10, height: 10, borderRadius: 3, backgroundColor: it.color }} />
					<Text size={12} tone="secondary" numberOfLines={1} style={{ flexShrink: 1 }}>
						{it.label}
						{it.value != null ? (
							<Text size={12} weight="semibold">
								{' '}
								{it.value}
							</Text>
						) : null}
					</Text>
				</View>
			))}
		</View>
	);
}

/** One chart: the kind picked by the card; long lists fold their smallest into "N more". */
export function SmartChart({
	kind,
	labels: labelsIn,
	series: seriesIn,
	height = 220,
	format,
	horizontal = false,
	maxItems,
	sliceColors: sliceIn,
}: {
	kind: ChartKind;
	labels: string[];
	series: Series[];
	height?: number;
	format?: (v: number) => string;
	horizontal?: boolean;
	maxItems?: number;
	sliceColors?: string[];
	/** The web's empty-state picture name (the phone shows the message only). */
	emptyIllustration?: string;
}) {
	const { colors, isDarkMode } = useTheme();
	const [width, setWidth] = useState(0);
	let labels = labelsIn;
	let series = seriesIn;
	let sliceColors = sliceIn;
	if (maxItems && labels.length > maxItems && series.length) {
		const first = series[0]!;
		const order = labels.map((_, i) => i).sort((a, b) => first.values[b]! - first.values[a]!);
		const keep = order.slice(0, maxItems - 1).sort((a, b) => a - b);
		const rest = order.slice(maxItems - 1);
		const sc = sliceColors;
		labels = [...keep.map((i) => labels[i]!), `${rest.length} more`];
		series = series.map((s) => ({ ...s, values: [...keep.map((i) => s.values[i]!), rest.reduce((t, i) => t + s.values[i]!, 0)] }));
		if (sc) sliceColors = [...keep.map((i) => sc[i]!), isDarkMode ? '#5b5b57' : '#cbd5e1'];
	}
	const palette = isDarkMode ? SERIES.dark : SERIES.light;
	const fmt = format ?? ((v: number) => v.toLocaleString('en-NG'));
	const empty = series.every((s) => s.values.every((v) => !v));
	if (!labels.length || empty) {
		return (
			<View style={{ height: Math.min(height, 140), alignItems: 'center', justifyContent: 'center' }}>
				<Text tone="tertiary" size={13}>
					Nothing logged in this period yet.
				</Text>
			</View>
		);
	}
	const colorOf = (i: number) => series[i]?.color ?? ((series.length === 1 && (kind === 'line' || kind === 'area' || (kind === 'bar' && !sliceColors)) ? BRAND : palette[i % palette.length]!));

	// Pie and donut: slices of the first series, values in the legend.
	if (kind === 'pie' || kind === 'donut') {
		const values = series[0]!.values;
		const total = values.reduce((a, b) => a + b, 0) || 1;
		const size = Math.min(height, 200);
		const r = size / 2;
		const inner = kind === 'donut' ? r * 0.58 : 0;
		// Each slice's start and end angle, worked out before drawing.
		const arcs = values.reduce<{ start: number; end: number }[]>((acc, v) => {
			const start = acc.length ? acc[acc.length - 1]!.end : -Math.PI / 2;
			return [...acc, { start, end: start + (v / total) * Math.PI * 2 }];
		}, []);
		const slice = (v: number, i: number) => {
			const { start, end } = arcs[i]!;
			const a = end - start;
			const color = sliceColors?.[i] ?? palette[i % palette.length]!;
			if (a >= Math.PI * 2 - 1e-6) return <Circle key={i} cx={r} cy={r} r={(r + inner) / 2} stroke={color} strokeWidth={r - inner} fill="none" />;
			const large = a > Math.PI ? 1 : 0;
			const p = (rad: number, ang: number) => `${r + rad * Math.cos(ang)},${r + rad * Math.sin(ang)}`;
			const d = inner
				? `M${p(r, start)} A${r},${r} 0 ${large} 1 ${p(r, end)} L${p(inner, end)} A${inner},${inner} 0 ${large} 0 ${p(inner, start)} Z`
				: `M${r},${r} L${p(r, start)} A${r},${r} 0 ${large} 1 ${p(r, end)} Z`;
			return <Path key={i} d={d} fill={color} stroke={colors.surface} strokeWidth={1.5} />;
		};
		return (
			<View accessible accessibilityLabel={labels.map((l, i) => `${l}: ${fmt(values[i]!)}`).join(', ')}>
				<View style={{ alignItems: 'center' }}>
					<Svg width={size} height={size}>
						{values.map((v, i) => (v > 0 ? slice(v, i) : null))}
					</Svg>
					{kind === 'donut' ? (
						<View style={{ position: 'absolute', top: 0, bottom: 0, alignItems: 'center', justifyContent: 'center' }}>
							<Text weight="semibold" size={18}>
								{format ? format(total) : compact(total)}
							</Text>
							<Text tone="tertiary" size={11}>
								Total
							</Text>
						</View>
					) : null}
				</View>
				<Legend items={labels.map((l, i) => ({ label: l, color: sliceColors?.[i] ?? palette[i % palette.length]!, value: fmt(values[i]!) }))} />
			</View>
		);
	}

	// Sideways bars (one series): a row per item, its name and value beside the bar.
	if (kind === 'bar' && horizontal) {
		const values = series[0]!.values;
		const max = Math.max(...values, 1);
		return (
			<View style={{ gap: 10 }} accessible accessibilityLabel={labels.map((l, i) => `${l}: ${fmt(values[i]!)}`).join(', ')}>
				{labels.map((l, i) => (
					<View key={l + i} style={{ gap: 4 }}>
						<View style={{ flexDirection: 'row', justifyContent: 'space-between', gap: 8 }}>
							<Text size={12} tone="secondary" numberOfLines={1} style={{ flex: 1 }}>
								{l}
							</Text>
							<Text size={12} weight="semibold">
								{fmt(values[i]!)}
							</Text>
						</View>
						<View style={{ height: 10, borderRadius: 4, backgroundColor: colors.background, overflow: 'hidden' }}>
							<View style={{ width: `${(values[i]! / max) * 100}%`, height: '100%', borderRadius: 4, backgroundColor: sliceColors?.[i] ?? BRAND }} />
						</View>
					</View>
				))}
			</View>
		);
	}

	// Over time (or by item): line, area or upright bars, with a light grid and a few labels underneath.
	const padL = 36;
	const padB = 22;
	const padT = 8;
	const w = Math.max(0, width);
	const plotW = Math.max(1, w - padL - 4);
	const plotH = height - padB - padT;
	const max = Math.max(1, ...series.flatMap((s) => s.values));
	const x = (i: number) => padL + (labels.length === 1 ? plotW / 2 : (i * plotW) / (labels.length - 1));
	const y = (v: number) => padT + plotH - (v / max) * plotH;
	const grid = [0, 0.5, 1].map((f) => f * max);
	const every = Math.max(1, Math.ceil(labels.length / Math.max(1, Math.floor(plotW / 56))));
	const slot = plotW / labels.length;
	const barW = Math.max(2, Math.min(28, (slot * 0.7) / series.length));
	return (
		<View accessible accessibilityLabel={series.map((s) => `${s.label}: ${labels.map((l, i) => `${l} ${fmt(s.values[i]!)}`).join(', ')}`).join('. ')}>
			<View style={{ height }} onLayout={(e) => setWidth(e.nativeEvent.layout.width)}>
				{w > 0 ? (
					<Svg width={w} height={height}>
						{grid.map((g) => (
							<G key={g}>
								<Line x1={padL} x2={w - 4} y1={y(g)} y2={y(g)} stroke={colors.border} strokeWidth={1} />
							</G>
						))}
						{kind === 'bar'
							? series.map((s, si) =>
									s.values.map((v, i) => {
										const cx = padL + slot * i + slot / 2 - (barW * series.length) / 2 + si * barW;
										return <Rect key={`${si}-${i}`} x={cx} y={y(v)} width={barW - 1} height={Math.max(0, padT + plotH - y(v))} rx={3} fill={sliceColors?.[i] && series.length === 1 ? sliceColors[i] : colorOf(si)} />;
									}),
								)
							: series.map((s, si) => {
									const pts = s.values.map((v, i) => `${x(i)},${y(v)}`).join(' ');
									const c = colorOf(si);
									return (
										<G key={si}>
											{kind === 'area' ? <Polygon points={`${x(0)},${padT + plotH} ${pts} ${x(s.values.length - 1)},${padT + plotH}`} fill={c} fillOpacity={0.14} /> : null}
											<Polyline points={pts} fill="none" stroke={c} strokeWidth={2} />
											{labels.length <= 14 ? s.values.map((v, i) => <Circle key={i} cx={x(i)} cy={y(v)} r={2.5} fill={c} />) : null}
										</G>
									);
								})}
					</Svg>
				) : null}
				{w > 0
					? grid.map((g) => (
							<Text key={g} tone="tertiary" size={10} style={{ position: 'absolute', left: 0, width: padL - 6, textAlign: 'right', top: y(g) - 7 }}>
								{format && g ? compact(g) : compact(g)}
							</Text>
						))
					: null}
				{w > 0
					? labels.map((l, i) =>
							i % every === 0 ? (
								<Text key={l + i} tone="tertiary" size={10} numberOfLines={1} style={{ position: 'absolute', top: height - padB + 6, left: (kind === 'bar' ? padL + slot * i + slot / 2 : x(i)) - 28, width: 56, textAlign: 'center' }}>
									{short(l, 9)}
								</Text>
							) : null,
						)
					: null}
			</View>
			{series.length > 1 ? <Legend items={series.map((s, i) => ({ label: s.label, color: colorOf(i) }))} /> : null}
		</View>
	);
}

const KIND_ICON = { bar: ChartColumn, line: ChartLine, area: ChartArea, pie: ChartPie, donut: CircleDot } as const;
const KIND_LABEL = { bar: 'Bar', line: 'Line', area: 'Area', pie: 'Pie', donut: 'Donut' } as const;

/** A chart's card: title, subtitle, the kinds you can switch between, extra controls (web: ChartCard). */
export function ChartCard({ title, subtitle, kinds, kind, onKind, controls, children }: { title: string; subtitle?: string; kinds: ChartKind[]; kind: ChartKind; onKind: (k: ChartKind) => void; controls?: React.ReactNode; height?: number; children: React.ReactNode }) {
	const { colors } = useTheme();
	return (
		<View accessibilityLabel={title} style={{ padding: 16, gap: 12, borderRadius: RADIUS, borderWidth: 1, borderColor: colors.border, backgroundColor: colors.surface }}>
			<View style={{ flexDirection: 'row', alignItems: 'flex-start', gap: 8 }}>
				<View style={{ flex: 1 }}>
					<Text weight="semibold" size={15} accessibilityRole="header">
						{title}
					</Text>
					{subtitle ? (
						<Text tone="tertiary" size={12}>
							{subtitle}
						</Text>
					) : null}
				</View>
				<View style={{ flexDirection: 'row', borderWidth: 1, borderColor: colors.border, borderRadius: 8, overflow: 'hidden' }} accessibilityRole="tablist">
					{kinds.map((k) => {
						const Icon = KIND_ICON[k];
						const on = k === kind;
						return (
							<Pressable key={k} onPress={() => onKind(k)} accessibilityRole="tab" accessibilityState={{ selected: on }} accessibilityLabel={`${KIND_LABEL[k]} chart`} style={{ width: 34, height: 32, alignItems: 'center', justifyContent: 'center', backgroundColor: on ? colors.brandOrangeSoft : 'transparent' }}>
								<Icon size={16} color={on ? colors.brandOrangeText : colors.textTertiary} />
							</Pressable>
						);
					})}
				</View>
			</View>
			{controls}
			{children}
		</View>
	);
}

/** A chart still loading. */
export function ChartSkeleton({ kind = 'area' }: { kind?: 'area' | 'donut' }) {
	return kind === 'donut' ? <Skeleton style={{ width: 160, height: 160, borderRadius: 80, alignSelf: 'center' }} /> : <Skeleton style={{ height: 200 }} />;
}
