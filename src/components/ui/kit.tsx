import React, { useMemo, useState } from 'react';
import { Pressable, ScrollView, TextInput, View, type ViewStyle } from 'react-native';
import Svg, { Polygon, Polyline } from 'react-native-svg';
import {
	Activity,
	Award,
	BookOpen,
	Briefcase,
	Building,
	CalendarCheck,
	CalendarDays,
	ChartColumn,
	Check,
	ChevronDown,
	ChevronRight,
	ClipboardList,
	Clock,
	Coins,
	FileSpreadsheet,
	GraduationCap,
	LayoutDashboard,
	ListChecks,
	Map as MapIcon,
	MapPinned,
	Megaphone,
	MessageCircle,
	Network,
	Package,
	PackageOpen,
	PhoneCall,
	Plane,
	Recycle,
	Search as SearchIcon,
	Sheet as SheetIcon,
	ShoppingCart,
	Store,
	Target,
	Trophy,
	UserCheck,
	UserRound,
	Users,
	Wallet,
	Wrench,
	X,
	type LucideIcon,
} from 'lucide-react-native';
import { illustrations, type IllustrationName } from '@/components/illustrations';
import { useTheme } from '@/theme/ThemeContext';
import { FONT, RADIUS } from '@/theme/tokens';
import Text from './Text';
import Sheet, { SheetRow } from './Sheet';
import { Image as ImageView } from 'expo-image';

// The web's shared building blocks (components/features/activity/ActivityUi.tsx,
// components/features/dashboard/StatCard.tsx, components/ui/EmptyState, Dropdown,
// Search, ProgressBar), drawn natively with the same colours and sizes.

/** A white card with an optional heading row (web: ActivityUi Card). */
export function Card({ title, aside, children, style, padded = false }: { title?: React.ReactNode; aside?: React.ReactNode; children: React.ReactNode; style?: ViewStyle; padded?: boolean }) {
	const { colors } = useTheme();
	return (
		<View style={[{ backgroundColor: colors.surface, borderWidth: 1, borderColor: colors.border, borderRadius: RADIUS, overflow: 'hidden' }, style]}>
			{title ? (
				<View style={{ flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', justifyContent: 'space-between', gap: 12, paddingHorizontal: 16, paddingVertical: 12, borderBottomWidth: 1, borderBottomColor: colors.border }}>
					{typeof title === 'string' ? (
						<Text weight="semibold" size={15} accessibilityRole="header" style={{ flexShrink: 1 }}>
							{title}
						</Text>
					) : (
						title
					)}
					{aside}
				</View>
			) : null}
			{padded ? <View style={{ padding: 16 }}>{children}</View> : children}
		</View>
	);
}

export type TagTone = 'ok' | 'success' | 'warn' | 'error';
/** A small label pill (web: ActivityUi Tag). */
export function Tag({ text, tone }: { text: string; tone?: TagTone }) {
	const { colors } = useTheme();
	const s = {
		ok: { bg: colors.brandOrangeSoft, fg: colors.brandOrangeText, border: 'transparent' },
		success: { bg: 'rgba(27,175,122,0.14)', fg: colors.success, border: 'transparent' },
		warn: { bg: colors.background, fg: colors.warning, border: colors.warning },
		error: { bg: colors.background, fg: colors.error, border: colors.error },
	}[tone ?? 'ok'];
	const plain = !tone;
	return (
		<View style={{ alignSelf: 'flex-start', paddingHorizontal: 8, paddingVertical: 2, borderRadius: 999, backgroundColor: plain ? colors.background : s.bg, borderWidth: 1, borderColor: plain ? colors.border : s.border }}>
			<Text weight="medium" size={11} numberOfLines={1} style={{ color: plain ? colors.textSecondary : s.fg, lineHeight: 15 }}>
				{text}
			</Text>
		</View>
	);
}

/** A big, tappable choice chip (web: ActivityUi Chip). */
export function Chip({ on, onPress, label }: { on: boolean; onPress: () => void; label: string }) {
	const { colors } = useTheme();
	return (
		<Pressable
			onPress={onPress}
			accessibilityRole="button"
			accessibilityState={{ selected: on }}
			style={{ paddingHorizontal: 16, minHeight: 40, justifyContent: 'center', borderRadius: 999, borderWidth: 1, borderColor: on ? colors.brandOrange : colors.border, backgroundColor: on ? colors.brandOrangeSoft : colors.surface }}
		>
			<Text weight="medium" size={14} tone={on ? 'primary' : 'secondary'}>
				{label}
			</Text>
		</Pressable>
	);
}

/** Joined toggle buttons (Day / Week / Month); scrolls sideways on a narrow screen (web: ActivityUi Segmented). */
export function Segmented<T extends string>({ options, value, onChange, label, size = 'md', stretch = false }: { options: { value: T; label: string }[]; value: T; onChange: (v: T) => void; label: string; size?: 'sm' | 'md'; stretch?: boolean }) {
	const { colors } = useTheme();
	return (
		<ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={stretch ? { flexGrow: 1 } : undefined} accessibilityLabel={label}>
			<View accessibilityRole="tablist" style={{ flexDirection: 'row', flexGrow: stretch ? 1 : 0, borderWidth: 1, borderColor: colors.border, borderRadius: RADIUS, overflow: 'hidden' }}>
				{options.map((o, i) => {
					const on = o.value === value;
					return (
						<Pressable
							key={o.value}
							accessibilityRole="tab"
							accessibilityState={{ selected: on }}
							onPress={() => onChange(o.value)}
							style={{
								flexGrow: stretch ? 1 : 0,
								minWidth: 64,
								minHeight: size === 'sm' ? 36 : 44,
								paddingHorizontal: size === 'sm' ? 14 : 20,
								alignItems: 'center',
								justifyContent: 'center',
								backgroundColor: on ? colors.brandOrangeSoft : colors.surface,
								borderRightWidth: i < options.length - 1 ? 1 : 0,
								borderRightColor: colors.border,
								borderBottomWidth: 3,
								borderBottomColor: on ? colors.brandOrange : 'transparent',
							}}
						>
							<Text weight="medium" size={13} numberOfLines={1} tone={on ? 'primary' : 'secondary'}>
								{o.label}
							</Text>
						</Pressable>
					);
				})}
			</View>
		</ScrollView>
	);
}

/** A tiny trend line under a stat (web: StatCard Sparkline). */
export function Sparkline({ values }: { values: number[] }) {
	const max = Math.max(...values, 1);
	const w = 100;
	const h = 24;
	const step = values.length > 1 ? w / (values.length - 1) : w;
	const pts = values.map((v, i) => `${(i * step).toFixed(1)},${(h - 2 - (v / max) * (h - 4)).toFixed(1)}`);
	return (
		<Svg viewBox={`0 0 ${w} ${h}`} preserveAspectRatio="none" style={{ width: '100%', height: 32, marginTop: 8 }}>
			<Polygon points={`0,${h} ${pts.join(' ')} ${w},${h}`} fill="rgba(245,126,22,0.12)" />
			<Polyline points={pts.join(' ')} fill="none" stroke="#F57E16" strokeWidth={1.5} />
		</Svg>
	);
}

/** A bar of progress (web: ProgressBar / the target bars). */
export function ProgressBar({ pct, color, height = 6, label }: { pct: number; color?: string; height?: number; label?: string }) {
	const { colors } = useTheme();
	const v = Math.max(0, Math.min(100, pct));
	return (
		<View accessibilityRole="progressbar" accessibilityLabel={label} accessibilityValue={{ min: 0, max: 100, now: Math.round(v) }} style={{ height, borderRadius: height, backgroundColor: colors.border, overflow: 'hidden' }}>
			<View style={{ width: `${v}%`, height: '100%', borderRadius: height, backgroundColor: color ?? (v >= 100 ? colors.success : colors.brandOrange) }} />
		</View>
	);
}

/** A dashboard number with its trend (web: dashboard/StatCard Stat). */
export function Stat({
	label,
	value,
	hint,
	tone,
	now,
	before,
	spark,
	versus = 'the period before',
	target,
	lowerIsBetter = false,
	style,
}: {
	label: string;
	value: React.ReactNode;
	hint?: string;
	tone?: 'warn';
	now?: number;
	before?: number;
	spark?: number[];
	versus?: string;
	target?: { actual: number; value: number } | null;
	lowerIsBetter?: boolean;
	style?: ViewStyle;
}) {
	const { colors } = useTheme();
	const change = now != null && before != null && before > 0 ? Math.round(((now - before) / before) * 100) : null;
	const good = change != null && change >= 0 !== lowerIsBetter;
	const pct = target && target.value > 0 ? Math.round((target.actual / target.value) * 100) : null;
	return (
		<View style={[{ padding: 16, borderRadius: RADIUS, borderWidth: 1, borderColor: colors.border, backgroundColor: colors.surface }, style]}>
			<View style={{ flexDirection: 'row', alignItems: 'flex-start', justifyContent: 'space-between', gap: 8 }}>
				<Text tone="tertiary" size={12} style={{ flexShrink: 1 }}>
					{label}
				</Text>
				{change != null ? (
					<View style={{ paddingHorizontal: 6, paddingVertical: 1, borderRadius: 999, backgroundColor: good ? 'rgba(27,175,122,0.12)' : 'rgba(227,73,72,0.12)' }}>
						<Text weight="semibold" size={10} style={{ color: good ? '#138a5f' : '#c23534', lineHeight: 14 }}>
							{change >= 0 ? '▲' : '▼'} {Math.abs(change).toLocaleString('en-NG')}%
						</Text>
					</View>
				) : null}
			</View>
			<Text weight="semibold" size={22} style={{ marginTop: 4, lineHeight: 28 }}>
				{value}
			</Text>
			{pct != null && target ? (
				<View style={{ marginTop: 4, gap: 4 }}>
					<Text weight="semibold" size={12} style={{ color: pct >= 100 ? colors.success : colors.textSecondary }}>
						{pct}% of today&apos;s target ({target.actual.toLocaleString('en-NG')} of {target.value.toLocaleString('en-NG')})
					</Text>
					<ProgressBar pct={pct} label="Today's target" />
				</View>
			) : null}
			{hint ? (
				<Text size={12} style={{ color: tone === 'warn' ? colors.warning : colors.textTertiary }}>
					{hint}
				</Text>
			) : null}
			{spark && spark.some((v) => v > 0) ? <Sparkline values={spark} /> : null}
		</View>
	);
}

/** Two stats a row (the web's grid-cols-2 on a phone). */
export function StatGrid({ children }: { children: React.ReactNode }) {
	const items = React.Children.toArray(children).filter(Boolean);
	const rows: React.ReactNode[][] = [];
	for (let i = 0; i < items.length; i += 2) rows.push(items.slice(i, i + 2));
	return (
		<View style={{ gap: 12 }}>
			{rows.map((r, i) => (
				<View key={i} style={{ flexDirection: 'row', gap: 12 }}>
					{r.map((c, j) => (
						<View key={j} style={{ flex: 1 }}>
							{c}
						</View>
					))}
					{r.length === 1 ? <View style={{ flex: 1 }} /> : null}
				</View>
			))}
		</View>
	);
}

/** Nothing to show yet (web: components/ui/EmptyState). */
/** The web's illustration for an empty state that names only an icon (the screens were ported with icons). */
const ILLUSTRATION_FOR = new Map<LucideIcon, IllustrationName>([
	[Users, 'team'],
	[Wallet, 'float'],
	[UserRound, 'customers'],
	[Store, 'customers'],
	[CalendarDays, 'schedule'],
	[CalendarCheck, 'schedule'],
	[Clock, 'schedule'],
	[Target, 'targets'],
	[Trophy, 'targets'],
	[ShoppingCart, 'ksOrders'],
	[Recycle, 's4nEvaluations'],
	[Plane, 'leaveNone'],
	[ClipboardList, 'records'],
	[Building, 'businessUnits'],
	[Award, 'scorecard'],
	[SheetIcon, 'googleSheets'],
	[FileSpreadsheet, 'records'],
	[Megaphone, 'announcements'],
	[GraduationCap, 'coaching'],
	[Wrench, 'repairs'],
	[Package, 'inventory'],
	[PackageOpen, 'inventory'],
	[Network, 'orgChart'],
	[MapPinned, 'visits'],
	[UserCheck, 'visits'],
	[MapIcon, 'map'],
	[ListChecks, 'lists'],
	[BookOpen, 'guides'],
	[Activity, 'noActivity'],
	[PhoneCall, 'keCalls'],
	[MessageCircle, 'chatEmpty'],
	[LayoutDashboard, 'reports'],
	[ChartColumn, 'reports'],
	[Coins, 'collections'],
	[Briefcase, 'pipeline'],
]);

/**
 * Nothing to show (web: components/ui/EmptyState): one of the web's Koolboks illustrations, a title,
 * a line under it and an optional action. `illustration` picks the artwork by its web name; without
 * one, it follows `icon` (no icon: the web's "no results").
 */
export function EmptyState({ title, message, icon, illustration, action }: { title: string; message?: string; icon?: LucideIcon; illustration?: IllustrationName; action?: React.ReactNode }) {
	const art = illustrations[illustration ?? (icon && ILLUSTRATION_FOR.get(icon)) ?? 'noResults'].component;
	return (
		<View style={{ alignItems: 'center', paddingVertical: 28, paddingHorizontal: 16, gap: 6 }}>
			<View style={{ marginBottom: 6 }}>{React.createElement(art, { size: 160 })}</View>
			<Text weight="semibold" size={15} style={{ textAlign: 'center' }}>
				{title}
			</Text>
			{message ? (
				<Text tone="tertiary" size={13} style={{ textAlign: 'center', maxWidth: 360 }}>
					{message}
				</Text>
			) : null}
			{action ? <View style={{ marginTop: 10 }}>{action}</View> : null}
		</View>
	);
}

/** A tappable list line: a title, lines under it, something on the right, a chevron (web: list rows + RowChevron). */
export function ListRow({ title, subtitle, meta, right, onPress, left, last = false }: { title: React.ReactNode; subtitle?: React.ReactNode; meta?: React.ReactNode; right?: React.ReactNode; onPress?: () => void; left?: React.ReactNode; last?: boolean }) {
	const { colors } = useTheme();
	const body = (
		<View style={{ flexDirection: 'row', alignItems: 'center', gap: 12, paddingHorizontal: 16, paddingVertical: 12, borderBottomWidth: last ? 0 : 1, borderBottomColor: colors.border }}>
			{left}
			<View style={{ flex: 1, minWidth: 0, gap: 2 }}>
				{typeof title === 'string' ? (
					<Text weight="semibold" size={14} numberOfLines={1}>
						{title}
					</Text>
				) : (
					title
				)}
				{typeof subtitle === 'string' ? (
					<Text tone="secondary" size={13} numberOfLines={2}>
						{subtitle}
					</Text>
				) : (
					subtitle
				)}
				{typeof meta === 'string' ? (
					<Text tone="tertiary" size={12} numberOfLines={1}>
						{meta}
					</Text>
				) : (
					meta
				)}
			</View>
			{right}
			{onPress ? <ChevronRight size={18} color={colors.textTertiary} /> : null}
		</View>
	);
	if (!onPress) return body;
	return (
		<Pressable onPress={onPress} accessibilityRole="button" style={({ pressed }) => ({ backgroundColor: pressed ? colors.background : 'transparent' })}>
			{body}
		</Pressable>
	);
}

/** A label and its value on one line (details panels). */
export function InfoRow({ label, value }: { label: string; value: React.ReactNode }) {
	return (
		<View style={{ flexDirection: 'row', gap: 12, paddingVertical: 6 }}>
			<Text tone="tertiary" size={13} style={{ width: 120 }}>
				{label}
			</Text>
			<View style={{ flex: 1 }}>{typeof value === 'string' || typeof value === 'number' ? <Text size={13}>{value === '' ? '—' : value}</Text> : (value ?? <Text size={13}>—</Text>)}</View>
		</View>
	);
}

/** The search box (web: components/ui/Search). */
export function SearchBox({ value, onChangeText, placeholder = 'Search' }: { value: string; onChangeText: (v: string) => void; placeholder?: string }) {
	const { colors } = useTheme();
	return (
		<View style={{ flexDirection: 'row', alignItems: 'center', gap: 8, borderWidth: 1, borderColor: colors.border, borderRadius: RADIUS, backgroundColor: colors.surface, paddingHorizontal: 12 }}>
			<SearchIcon size={18} color={colors.textTertiary} />
			<TextInput
				value={value}
				onChangeText={onChangeText}
				placeholder={placeholder}
				placeholderTextColor={colors.textTertiary}
				autoCorrect={false}
				returnKeyType="search"
				accessibilityLabel={placeholder}
				style={{ flex: 1, height: 44, fontFamily: FONT.regular, fontSize: 16, color: colors.textPrimary }}
			/>
			{value ? (
				<Pressable onPress={() => onChangeText('')} hitSlop={10} accessibilityRole="button" accessibilityLabel="Clear search">
					<X size={18} color={colors.textTertiary} />
				</Pressable>
			) : null}
		</View>
	);
}

export interface Option<T extends string = string> {
	value: T;
	label: string;
}

/** A dropdown (web: components/ui/Dropdown): the chosen value, tapping opens the options in a sheet (searchable when long). */
export function Select<T extends string>({ label, value, options, onChange, placeholder = 'Select', style }: { label?: string; value: T | '' | null | undefined; options: Option<T>[]; onChange: (v: T) => void; placeholder?: string; style?: ViewStyle }) {
	const { colors } = useTheme();
	const [open, setOpen] = useState(false);
	const [q, setQ] = useState('');
	const shown = useMemo(() => (q ? options.filter((o) => o.label.toLowerCase().includes(q.toLowerCase())) : options), [options, q]);
	const current = options.find((o) => o.value === value);
	return (
		<View style={[{ gap: 6 }, style]}>
			{label ? (
				<Text weight="medium" size={13} tone="secondary">
					{label}
				</Text>
			) : null}
			<Pressable
				onPress={() => setOpen(true)}
				accessibilityRole="button"
				accessibilityLabel={`${label ?? placeholder}: ${current?.label ?? 'none'}`}
				style={{ flexDirection: 'row', alignItems: 'center', gap: 8, borderWidth: 1, borderColor: colors.border, borderRadius: RADIUS, backgroundColor: colors.surface, paddingHorizontal: 12, minHeight: 44 }}
			>
				<Text size={14} numberOfLines={1} tone={current ? 'primary' : 'tertiary'} style={{ flex: 1 }}>
					{current?.label ?? placeholder}
				</Text>
				<ChevronDown size={16} color={colors.textTertiary} />
			</Pressable>
			<Sheet
				visible={open}
				onClose={() => {
					setOpen(false);
					setQ('');
				}}
				title={label ?? placeholder}
			>
				{options.length > 8 ? (
					<View style={{ paddingHorizontal: 16, paddingBottom: 8 }}>
						<SearchBox value={q} onChangeText={setQ} />
					</View>
				) : null}
				{shown.map((o) => (
					<SheetRow
						key={o.value}
						label={o.label}
						selected={o.value === value}
						right={o.value === value ? <Check size={18} color={colors.brandOrangeText} /> : null}
						onPress={() => {
							onChange(o.value);
							setOpen(false);
							setQ('');
						}}
					/>
				))}
				{shown.length === 0 ? (
					<Text tone="tertiary" style={{ padding: 16, textAlign: 'center' }}>
						No matches
					</Text>
				) : null}
			</Sheet>
		</View>
	);
}

/** A short line of red text for a failed request. */
export function ErrorText({ text }: { text?: string | null }) {
	const { colors } = useTheme();
	if (!text) return null;
	return (
		<View accessibilityLiveRegion="polite" style={{ borderRadius: RADIUS, borderWidth: 1, borderColor: colors.error, padding: 12 }}>
			<Text tone="error" size={13}>
				{text}
			</Text>
		</View>
	);
}

/** A heading between blocks of a page (web: SubPageHeading). */
export function SectionTitle({ title, aside }: { title: string; aside?: React.ReactNode }) {
	return (
		<View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginTop: 8 }}>
			<Text weight="semibold" size={16} accessibilityRole="header">
				{title}
			</Text>
			{aside}
		</View>
	);
}

/** "Previous / Page 2 of 9 / Next" under a long list (web: Pagination). */
export function Pager({ page, pages, onChange }: { page: number; pages: number; onChange: (p: number) => void }) {
	const { colors } = useTheme();
	if (pages <= 1) return null;
	const btn = (label: string, to: number, disabled: boolean) => (
		<Pressable disabled={disabled} onPress={() => onChange(to)} accessibilityRole="button" style={{ paddingHorizontal: 14, paddingVertical: 8, borderRadius: RADIUS, borderWidth: 1, borderColor: colors.border, opacity: disabled ? 0.4 : 1 }}>
			<Text size={13} weight="medium">
				{label}
			</Text>
		</Pressable>
	);
	return (
		<View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingVertical: 12 }}>
			{btn('Previous', page - 1, page <= 1)}
			<Text tone="tertiary" size={13}>
				Page {page} of {pages}
			</Text>
			{btn('Next', page + 1, page >= pages)}
		</View>
	);
}

/** A multi-line text field with a label, a counter and an error (web: components/ui/Textarea). */
export function TextArea({ label, value, onChangeText, placeholder, error, max, rows = 3 }: { label?: string; value: string; onChangeText: (v: string) => void; placeholder?: string; error?: string | null; max?: number; rows?: number }) {
	const { colors } = useTheme();
	return (
		<View style={{ gap: 6 }}>
			{label ? (
				<Text weight="medium" size={13} tone="secondary">
					{label}
				</Text>
			) : null}
			<TextInput
				value={value}
				onChangeText={(v) => onChangeText(max ? v.slice(0, max) : v)}
				multiline
				placeholder={placeholder}
				placeholderTextColor={colors.textTertiary}
				accessibilityLabel={label ?? placeholder}
				style={{ minHeight: rows * 24 + 24, textAlignVertical: 'top', borderWidth: 1, borderColor: error ? colors.error : colors.border, borderRadius: RADIUS, padding: 12, fontFamily: FONT.regular, fontSize: 15, color: colors.textPrimary, backgroundColor: colors.surface }}
			/>
			<View style={{ flexDirection: 'row', justifyContent: 'space-between' }}>
				{error ? (
					<Text tone="error" size={12} style={{ flex: 1 }}>
						{error}
					</Text>
				) : (
					<View />
				)}
				{max ? (
					<Text tone="tertiary" size={11}>
						{value.length}/{max}
					</Text>
				) : null}
			</View>
		</View>
	);
}

/** Initials in an orange circle, or the photo (web: team/TeamUi Avatar). */
export function PersonAvatar({ name, uri, size = 32 }: { name: string; uri?: string | null; size?: number }) {
	const { colors } = useTheme();
	const initials = name
		.split(/\s+/)
		.filter(Boolean)
		.slice(0, 2)
		.map((w) => w[0]!.toUpperCase())
		.join('');
	if (uri) return <ImageView source={{ uri }} style={{ width: size, height: size, borderRadius: size / 2 }} />;
	return (
		<View style={{ width: size, height: size, borderRadius: size / 2, backgroundColor: colors.brandOrangeSoft, alignItems: 'center', justifyContent: 'center' }}>
			<Text weight="semibold" size={Math.round(size * 0.38)} style={{ color: colors.brandOrangeText, lineHeight: Math.round(size * 0.5) }}>
				{initials || '?'}
			</Text>
		</View>
	);
}
