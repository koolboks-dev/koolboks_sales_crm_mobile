import React, { useMemo, useState } from 'react';
import { Animated, Pressable, ScrollView, Text as RNText, TextInput, View } from 'react-native';
import { Check, Pencil, X } from 'lucide-react-native';
import Text from '@/components/ui/Text';
import Button from '@/components/ui/Button';
import Sheet from '@/components/ui/Sheet';
import DatePicker from '@/components/ui/DatePicker';

// An Excel / Google Sheets-style grid for the phone (the web's EscalationSheet and
// JobSheetGrid): column letters and names along the top and row numbers down the
// side stay put while the cells scroll both ways. Tap a cell to select it (its
// value shows in the formula bar); tap it again, or the bar, to edit. Like the
// web, the sheet keeps its light spreadsheet look in dark mode too.

export const SHEET = { line: '#e2e3e3', head: '#f8f9fa', headText: '#5f6368', active: '#1a73e8', activeSoft: '#e8f0fe', text: '#202124', bg: '#ffffff', link: '#1a73e8' };
const ROW_H = 34;
const LETTER_H = 24;
const NAME_H = 36;
const NUM_W = 44;

/** Column number (0-based) → A, B, …, Z, AA, like a spreadsheet. */
export const colLetter = (i: number) => {
	let n = i + 1;
	let out = '';
	while (n > 0) {
		const r = (n - 1) % 26;
		out = String.fromCharCode(65 + r) + out;
		n = Math.floor((n - 1) / 26);
	}
	return out;
};

export interface GridColumn {
	id: string;
	label: string;
	width: number;
}
export interface GridCellStyle {
	b?: boolean;
	i?: boolean;
	u?: boolean;
	s?: boolean;
	color?: string;
	bg?: string;
	h?: 'left' | 'center' | 'right';
}
export interface GridCell {
	text: string;
	style?: GridCellStyle;
	/** A choice: shown as a coloured chip. */
	chip?: string;
	link?: boolean;
}
export type EditorKind = 'text' | 'longtext' | 'number' | 'phone' | 'link' | 'date' | 'datetime' | 'choice';
export interface CellEditorSpec {
	kind: EditorKind;
	/** The value the editor starts with (and what counts as unchanged). */
	value: string;
	options?: string[];
	placeholder?: string;
}

export default function SpreadsheetGrid({
	columns,
	rowCount,
	rowKey,
	rowLabel = (r) => String(r + 1),
	cell,
	dimRow,
	editor,
	onCommit,
	onRowPress,
	onRowLongPress,
	onHeaderPress,
	onEndReached,
	footer,
	extraData,
}: {
	columns: GridColumn[];
	rowCount: number;
	rowKey: (r: number) => string;
	rowLabel?: (r: number) => string;
	cell: (r: number, c: number) => GridCell;
	dimRow?: (r: number) => boolean;
	/** How a cell is edited, or null when it can't be. */
	editor?: (r: number, c: number) => CellEditorSpec | null;
	onCommit?: (r: number, c: number, value: string) => void | Promise<void>;
	onRowPress?: (r: number) => void;
	onRowLongPress?: (r: number) => void;
	onHeaderPress?: (c: number) => void;
	onEndReached?: () => void;
	footer?: React.ReactElement | null;
	extraData?: unknown;
}) {
	const [active, setActive] = useState<{ r: number; c: number } | null>(null);
	const [editing, setEditing] = useState<{ r: number; c: number; spec: CellEditorSpec; value: string } | null>(null);
	const [height, setHeight] = useState(0);
	const [scrollY] = useState(() => new Animated.Value(0));
	const negY = useMemo(() => Animated.multiply(scrollY, -1), [scrollY]);
	const rows = useMemo(() => Array.from({ length: rowCount }, (_, i) => i), [rowCount]);
	const totalW = columns.reduce((s, c) => s + c.width, 0);
	const act = active && active.r < rowCount && active.c < columns.length ? active : null;
	const start = (r: number, c: number) => {
		const spec = editor?.(r, c);
		if (spec) setEditing({ r, c, spec, value: spec.value });
	};
	const tap = (r: number, c: number) => {
		if (act && act.r === r && act.c === c) return start(r, c);
		setEditing(null);
		setActive({ r, c });
	};
	const commit = async (value?: string) => {
		if (!editing) return;
		const e = editing;
		const v = value ?? e.value;
		setEditing(null);
		if (v === e.spec.value) return;
		await onCommit?.(e.r, e.c, v);
	};
	const activeCell = act ? cell(act.r, act.c) : null;
	const canEdit = act ? Boolean(editor?.(act.r, act.c)) : false;
	const typing = editing && !['choice', 'date'].includes(editing.spec.kind);
	const bodyH = Math.max(0, height - LETTER_H - NAME_H);

	const renderRow = ({ item: r }: { item: number }) => (
		<View style={{ flexDirection: 'row', height: ROW_H, opacity: dimRow?.(r) ? 0.45 : 1 }}>
			{columns.map((col, c) => {
				const v = cell(r, c);
				const st = v.style ?? {};
				const on = act?.r === r && act.c === c;
				return (
					<Pressable
						key={col.id}
						onPress={() => tap(r, c)}
						accessibilityLabel={`${colLetter(c)}${rowLabel(r)} ${col.label}: ${v.text || 'empty'}`}
						style={{ width: col.width, height: ROW_H, borderRightWidth: 1, borderBottomWidth: 1, borderColor: SHEET.line, backgroundColor: st.bg || (act?.r === r ? '#fbfcfe' : SHEET.bg), paddingHorizontal: 6, justifyContent: 'center', alignItems: st.h === 'center' ? 'center' : st.h === 'right' ? 'flex-end' : 'flex-start' }}
					>
						{v.chip && v.text ? (
							<RNText numberOfLines={1} style={{ fontSize: 12, fontWeight: '500', paddingHorizontal: 7, paddingVertical: 1, borderRadius: 999, overflow: 'hidden', backgroundColor: `${v.chip}22`, color: v.chip }}>
								{v.text}
							</RNText>
						) : (
							<RNText
								numberOfLines={1}
								style={{
									fontSize: 13,
									color: st.color || (v.link ? SHEET.link : SHEET.text),
									fontWeight: st.b ? '700' : '400',
									fontStyle: st.i ? 'italic' : 'normal',
									textDecorationLine: st.u && st.s ? 'underline line-through' : st.u || v.link ? 'underline' : st.s ? 'line-through' : 'none',
								}}
							>
								{v.text}
							</RNText>
						)}
						{on ? <View pointerEvents="none" style={{ position: 'absolute', left: -1, top: -1, right: 0, bottom: 0, borderWidth: 2, borderColor: SHEET.active }} /> : null}
					</Pressable>
				);
			})}
		</View>
	);

	return (
		<View style={{ flex: 1 }}>
			{/* The formula bar: the selected cell's name and value; where text is typed. */}
			<View style={{ flexDirection: 'row', alignItems: 'center', minHeight: 42, borderWidth: 1, borderColor: SHEET.line, backgroundColor: SHEET.bg, borderTopLeftRadius: 10, borderTopRightRadius: 10 }}>
				<View style={{ width: 58, alignSelf: 'stretch', alignItems: 'center', justifyContent: 'center', borderRightWidth: 1, borderColor: SHEET.line }}>
					<RNText style={{ fontSize: 13, fontWeight: '600', color: SHEET.headText }}>{act ? `${colLetter(act.c)}${rowLabel(act.r)}` : ''}</RNText>
				</View>
				<RNText style={{ fontSize: 13, fontStyle: 'italic', color: SHEET.headText, paddingHorizontal: 8 }}>fx</RNText>
				{typing && editing ? (
					<>
						<TextInput
							autoFocus
							value={editing.value}
							onChangeText={(v) => setEditing({ ...editing, value: v })}
							onSubmitEditing={editing.spec.kind === 'longtext' ? undefined : () => void commit()}
							multiline={editing.spec.kind === 'longtext'}
							placeholder={editing.spec.placeholder}
							placeholderTextColor="#9aa0a6"
							keyboardType={editing.spec.kind === 'number' ? 'decimal-pad' : editing.spec.kind === 'phone' ? 'phone-pad' : editing.spec.kind === 'link' ? 'url' : 'default'}
							autoCapitalize={editing.spec.kind === 'link' ? 'none' : 'sentences'}
							returnKeyType="done"
							style={{ flex: 1, fontSize: 14, color: SHEET.text, paddingVertical: 8, maxHeight: 110 }}
						/>
						<Pressable onPress={() => setEditing(null)} accessibilityRole="button" accessibilityLabel="Cancel" hitSlop={8} style={{ padding: 8 }}>
							<X size={18} color={SHEET.headText} />
						</Pressable>
						<Pressable onPress={() => void commit()} accessibilityRole="button" accessibilityLabel="Save the cell" hitSlop={8} style={{ padding: 8 }}>
							<Check size={18} color={SHEET.active} />
						</Pressable>
					</>
				) : (
					<Pressable onPress={() => act && start(act.r, act.c)} disabled={!canEdit} accessibilityRole="button" accessibilityLabel={canEdit ? 'Edit the cell' : undefined} style={{ flex: 1, flexDirection: 'row', alignItems: 'center', paddingVertical: 8, paddingRight: 8, gap: 6 }}>
						<RNText numberOfLines={3} style={{ flex: 1, fontSize: 14, color: act ? SHEET.text : '#9aa0a6' }}>
							{act ? activeCell?.text : 'Tap a cell; tap it again to edit'}
						</RNText>
						{canEdit ? <Pencil size={15} color={SHEET.headText} /> : null}
					</Pressable>
				)}
			</View>
			<View onLayout={(e) => setHeight(e.nativeEvent.layout.height)} style={{ flex: 1, flexDirection: 'row', borderWidth: 1, borderTopWidth: 0, borderColor: SHEET.line, backgroundColor: SHEET.bg, overflow: 'hidden' }}>
				{/* Row numbers: they follow the cells up and down. Tap to open the row, hold for more. */}
				<View style={{ width: NUM_W, borderRightWidth: 1, borderColor: SHEET.line, backgroundColor: SHEET.head }}>
					<View style={{ height: LETTER_H + NAME_H, borderBottomWidth: 1, borderColor: SHEET.line }} />
					<View style={{ flex: 1, overflow: 'hidden' }}>
						<Animated.View style={{ transform: [{ translateY: negY }] }}>
							{rows.map((r) => (
								<Pressable
									key={rowKey(r)}
									onPress={() => onRowPress?.(r)}
									onLongPress={() => onRowLongPress?.(r)}
									accessibilityRole="button"
									accessibilityLabel={`Row ${rowLabel(r)}`}
									style={{ height: ROW_H, alignItems: 'center', justifyContent: 'center', borderBottomWidth: 1, borderColor: SHEET.line, backgroundColor: act?.r === r ? SHEET.activeSoft : SHEET.head }}
								>
									<RNText style={{ fontSize: 11, color: act?.r === r ? SHEET.active : SHEET.headText, fontWeight: act?.r === r ? '700' : '400' }}>{rowLabel(r)}</RNText>
								</Pressable>
							))}
						</Animated.View>
					</View>
				</View>
				<ScrollView horizontal bounces={false} showsHorizontalScrollIndicator>
					<View style={{ width: totalW, height }}>
						<View style={{ flexDirection: 'row', height: LETTER_H }}>
							{columns.map((col, c) => (
								<View key={col.id} style={{ width: col.width, alignItems: 'center', justifyContent: 'center', borderRightWidth: 1, borderBottomWidth: 1, borderColor: SHEET.line, backgroundColor: act?.c === c ? SHEET.activeSoft : SHEET.head }}>
									<RNText style={{ fontSize: 11, color: act?.c === c ? SHEET.active : SHEET.headText, fontWeight: act?.c === c ? '700' : '400' }}>{colLetter(c)}</RNText>
								</View>
							))}
						</View>
						<View style={{ flexDirection: 'row', height: NAME_H }}>
							{columns.map((col, c) => (
								<Pressable key={col.id} onPress={() => onHeaderPress?.(c)} disabled={!onHeaderPress} accessibilityRole="button" style={{ width: col.width, paddingHorizontal: 6, justifyContent: 'center', borderRightWidth: 1, borderBottomWidth: 1, borderColor: SHEET.line, backgroundColor: SHEET.head }}>
									<RNText numberOfLines={2} style={{ fontSize: 12, fontWeight: '700', color: SHEET.text }}>
										{col.label}
									</RNText>
								</Pressable>
							))}
						</View>
						<Animated.FlatList
							style={{ height: bodyH }}
							data={rows}
							keyExtractor={(r: number) => rowKey(r)}
							renderItem={renderRow}
							getItemLayout={(_: unknown, i: number) => ({ length: ROW_H, offset: ROW_H * i, index: i })}
							onScroll={Animated.event([{ nativeEvent: { contentOffset: { y: scrollY } } }], { useNativeDriver: true })}
							scrollEventThrottle={16}
							bounces={false}
							initialNumToRender={25}
							windowSize={7}
							onEndReached={onEndReached}
							onEndReachedThreshold={0.5}
							ListFooterComponent={footer ? <View style={{ width: Math.min(totalW, 360), padding: 10 }}>{footer}</View> : undefined}
							extraData={[act, extraData]}
						/>
					</View>
				</ScrollView>
			</View>
			{editing?.spec.kind === 'choice' ? (
				<Sheet visible onClose={() => setEditing(null)} title={`${columns[editing.c]?.label ?? 'Cell'} · ${colLetter(editing.c)}${rowLabel(editing.r)}`}>
					<View style={{ padding: 8 }}>
						{['', ...(editing.spec.options ?? [])].map((o) => (
							<Pressable key={o || '—'} onPress={() => void commit(o)} accessibilityRole="radio" accessibilityState={{ checked: editing.value === o }} style={{ flexDirection: 'row', alignItems: 'center', gap: 10, paddingVertical: 13, paddingHorizontal: 12, borderRadius: 10, backgroundColor: editing.value === o ? SHEET.activeSoft : 'transparent' }}>
								<Text style={{ flex: 1 }} tone={o ? 'primary' : 'tertiary'}>
									{o || 'Clear the cell'}
								</Text>
								{editing.value === o ? <Check size={16} color={SHEET.active} /> : null}
							</Pressable>
						))}
					</View>
				</Sheet>
			) : null}
			{editing?.spec.kind === 'date' ? (
				<Sheet visible onClose={() => setEditing(null)} title={`${columns[editing.c]?.label ?? 'Date'} · ${colLetter(editing.c)}${rowLabel(editing.r)}`}>
					<View style={{ padding: 16, gap: 12 }}>
						<DatePicker label={columns[editing.c]?.label ?? 'Date'} value={editing.value.slice(0, 10)} onChange={(v) => setEditing({ ...editing, value: v ?? '' })} />
						<Button title="Save" onPress={() => void commit()} />
						{editing.spec.value ? <Button title="Clear the cell" variant="ghost" onPress={() => void commit('')} /> : null}
					</View>
				</Sheet>
			) : null}
		</View>
	);
}

/** The sheet tabs along the bottom, as on the web (and Excel). */
export function SheetTabs<T extends string>({ tabs, value, onChange }: { tabs: { value: T; label: string; count?: number }[]; value: T; onChange: (v: T) => void }) {
	return (
		<ScrollView horizontal showsHorizontalScrollIndicator={false} style={{ flexGrow: 0, borderWidth: 1, borderTopWidth: 0, borderColor: SHEET.line, backgroundColor: SHEET.head, borderBottomLeftRadius: 10, borderBottomRightRadius: 10 }} contentContainerStyle={{ paddingHorizontal: 4 }}>
			{tabs.map((t) => {
				const on = t.value === value;
				return (
					<Pressable key={t.value} onPress={() => onChange(t.value)} accessibilityRole="tab" accessibilityState={{ selected: on }} style={{ paddingHorizontal: 14, paddingVertical: 10, backgroundColor: on ? SHEET.bg : 'transparent', borderBottomWidth: 2, borderColor: on ? SHEET.active : 'transparent' }}>
						<RNText style={{ fontSize: 13, fontWeight: on ? '700' : '500', color: on ? SHEET.active : SHEET.headText }}>
							{t.label}
							{t.count != null ? ` (${t.count})` : ''}
						</RNText>
					</Pressable>
				);
			})}
		</ScrollView>
	);
}
