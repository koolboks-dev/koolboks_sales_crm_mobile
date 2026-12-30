import React, { useMemo, useState } from 'react';
import { Alert, Pressable, ScrollView, Switch, View } from 'react-native';
import { ArrowDown, ArrowUp, Check, Plus, Settings2, Trash2, X } from 'lucide-react-native';
import { orgErrorMessage } from '@/store/services/orgApi';
import {
	useAddEscalationColumnMutation,
	useDecideEscAccessRequestMutation,
	useDeleteEscalationColumnMutation,
	useGetEscAccessRequestsQuery,
	useGetEscalationShareCandidatesQuery,
	useGetEscalationSharesQuery,
	useImportEscalationsMutation,
	useOrderEscalationColumnsMutation,
	useRemoveEscalationDuplicatesMutation,
	useShareEscalationsMutation,
	useTransferEscalationsMutation,
	useUnshareEscalationsMutation,
	useUpdateEscalationColumnMutation,
	type EscAccess,
	type EscAccessRequest,
	type EscColor,
	type EscColumn,
	type EscColumnType,
	type EscOption,
	type EscRow,
	type EscSheet,
	type SheetKey,
} from '@/store/services/escalationsApi';
import { toastError, toastSuccess } from '@/lib/toast';
import { pickSpreadsheet } from '@/lib/spreadsheetFile';
import { readBook } from '@/utils/spreadsheet/xlsx-io';
import { createEvaluator } from '@/utils/spreadsheet/formula';
import { displayValue } from '@/utils/spreadsheet/format';
import { key } from '@/utils/spreadsheet/model';
import { useTheme } from '@/theme/ThemeContext';
import { Chip, SearchBox, Select } from '@/components/ui/kit';
import Button from '@/components/ui/Button';
import Input from '@/components/ui/Input';
import Sheet from '@/components/ui/Sheet';
import Text from '@/components/ui/Text';

// The web Escalation / Maintenance sheet's admin tools on the phone (EscalationSheet, EscDialogs,
// EscAccess, TransferPreview): columns, adding rows from a file, removing duplicate rows, copying
// Escalation rows to the Maintenance sheet, and who has access (requests and shares).

const TYPES: { value: EscColumnType; label: string }[] = [
	{ value: 'text', label: 'Text' },
	{ value: 'longtext', label: 'Long text' },
	{ value: 'number', label: 'Number' },
	{ value: 'date', label: 'Date' },
	{ value: 'datetime', label: 'Date and time' },
	{ value: 'choice', label: 'Choice (dropdown)' },
	{ value: 'phone', label: 'Phone' },
	{ value: 'link', label: 'Link' },
];
const COLORS: EscColor[] = ['gray', 'green', 'amber', 'red', 'blue', 'purple', 'teal', 'pink'];
const HEX: Record<EscColor, string> = { gray: '#64748b', green: '#16a34a', amber: '#d97706', red: '#dc2626', blue: '#2563eb', purple: '#7c3aed', teal: '#0d9488', pink: '#db2777' };

/** Rows that are exact copies of an earlier one (the web counts the same way). */
export const countDuplicates = (rows: EscRow[]) => {
	const seen = new Set<string>();
	let n = 0;
	for (const r of rows) {
		const k = JSON.stringify(Object.entries(r.cells ?? {}).sort(([a], [b]) => (a < b ? -1 : 1)));
		if (seen.has(k)) n++;
		else seen.add(k);
	}
	return n;
};

type Tool = 'columns' | 'upload' | 'transfer' | 'people' | null;

/** "Sheet tools": the owner's and editors' menu for the sheet. */
export function SheetTools({ sheet, data, rows, onChanged }: { sheet: SheetKey; data: EscSheet; rows: EscRow[]; onChanged: () => void }) {
	const { colors } = useTheme();
	const [tool, setTool] = useState<Tool>(null);
	const [dedupe, { isLoading: deduping }] = useRemoveEscalationDuplicatesMutation();
	const access: EscAccess = data.access;
	const canEdit = access === 'owner' || access === 'editor';
	const isOwner = access === 'owner';
	const requests = useGetEscAccessRequestsQuery(sheet, { skip: !isOwner }).data?.data ?? [];
	const duplicates = useMemo(() => countDuplicates(rows), [rows]);
	if (!canEdit) return null;
	const removeDupes = () =>
		Alert.alert(`Remove ${duplicates.toLocaleString('en-NG')} duplicate ${duplicates === 1 ? 'row' : 'rows'}?`, 'Rows that are exact copies of another are taken out (the first one stays), then the rest are numbered again.', [
			{ text: 'Cancel', style: 'cancel' },
			{
				text: 'Remove',
				style: 'destructive',
				onPress: async () => {
					try {
						const r = (await dedupe(sheet).unwrap()).data;
						onChanged();
						toastSuccess(r.removed ? `${r.removed.toLocaleString('en-NG')} duplicate ${r.removed === 1 ? 'row' : 'rows'} removed` : 'No duplicates to remove');
					} catch (e) {
						toastError(orgErrorMessage(e, "Couldn't remove the duplicates"));
					}
				},
			},
		]);
	const menu = () =>
		Alert.alert('Sheet tools', undefined, [
			{ text: 'Columns', onPress: () => setTool('columns') },
			{ text: 'Add rows from a file', onPress: () => setTool('upload') },
			...(sheet === 'escalation' && data.canTransfer ? [{ text: 'Copy rows to the Maintenance sheet', onPress: () => setTool('transfer') }] : []),
			...(isOwner && duplicates > 0 ? [{ text: `Remove ${duplicates.toLocaleString('en-NG')} duplicate${duplicates === 1 ? '' : 's'}`, onPress: removeDupes }] : []),
			...(isOwner ? [{ text: `People with access${requests.length ? ` (${requests.length} asking)` : ''}`, onPress: () => setTool('people') }] : []),
			{ text: 'Cancel', style: 'cancel' as const },
		]);
	return (
		<>
			<Button title={requests.length ? `Sheet tools · ${requests.length}` : 'Sheet tools'} size="sm" variant="ghost" icon={<Settings2 size={15} color={colors.textPrimary} />} loading={deduping} onPress={menu} />
			{tool === 'columns' ? <ColumnsSheet sheet={sheet} columns={data.columns ?? []} isOwner={isOwner} onChanged={onChanged} onClose={() => setTool(null)} /> : null}
			{tool === 'upload' ? <UploadRowsSheet sheet={sheet} onDone={onChanged} onClose={() => setTool(null)} /> : null}
			{tool === 'transfer' ? <TransferSheet rows={rows} columns={data.columns ?? []} taskTypes={data.taskTypes ?? []} onDone={onChanged} onClose={() => setTool(null)} /> : null}
			{tool === 'people' ? <PeopleSheet sheet={sheet} requests={requests} onClose={() => setTool(null)} /> : null}
		</>
	);
}

// ------------------------------------------------------------------ columns

function ColumnsSheet({ sheet, columns: initial, isOwner, onChanged, onClose }: { sheet: SheetKey; columns: EscColumn[]; isOwner: boolean; onChanged: () => void; onClose: () => void }) {
	const { colors } = useTheme();
	const [columns, setColumns] = useState(() => [...initial].sort((a, b) => a.position - b.position));
	const [editing, setEditing] = useState<EscColumn | 'new' | null>(null);
	const [order] = useOrderEscalationColumnsMutation();
	const [update] = useUpdateEscalationColumnMutation();
	const [remove] = useDeleteEscalationColumnMutation();
	const move = async (i: number, by: number) => {
		const j = i + by;
		if (j < 0 || j >= columns.length) return;
		const next = [...columns];
		[next[i], next[j]] = [next[j]!, next[i]!];
		const before = columns;
		setColumns(next);
		try {
			await order({ sheet, ids: next.map((c) => c.id) }).unwrap();
			onChanged();
		} catch (e) {
			setColumns(before);
			toastError(orgErrorMessage(e, "Couldn't move the column"));
		}
	};
	const hide = async (c: EscColumn, hidden: boolean) => {
		setColumns((l) => l.map((x) => (x.id === c.id ? { ...x, hidden } : x)));
		try {
			await update({ sheet, id: c.id, hidden }).unwrap();
			onChanged();
		} catch (e) {
			setColumns((l) => l.map((x) => (x.id === c.id ? c : x)));
			toastError(orgErrorMessage(e));
		}
	};
	const del = (c: EscColumn) =>
		Alert.alert(`Delete the column “${c.name}”?`, 'What every row has in it goes too.', [
			{ text: 'Cancel', style: 'cancel' },
			{
				text: 'Delete',
				style: 'destructive',
				onPress: async () => {
					try {
						await remove({ sheet, id: c.id }).unwrap();
						setColumns((l) => l.filter((x) => x.id !== c.id));
						onChanged();
						toastSuccess(`“${c.name}” deleted`);
					} catch (e) {
						toastError(orgErrorMessage(e, "That column can't be deleted"));
					}
				},
			},
		]);
	if (editing)
		return (
			<ColumnEditor
				sheet={sheet}
				column={editing === 'new' ? null : editing}
				afterId={columns[columns.length - 1]?.id}
				onSaved={(c) => {
					setColumns((l) => (l.some((x) => x.id === c.id) ? l.map((x) => (x.id === c.id ? c : x)) : [...l, c]));
					onChanged();
					setEditing(null);
				}}
				onClose={() => setEditing(null)}
			/>
		);
	return (
		<Sheet visible onClose={onClose} title="Columns" maxHeight="92%">
			<ScrollView contentContainerStyle={{ padding: 16, gap: 4 }}>
				<Text tone="tertiary" size={12} style={{ marginBottom: 6 }}>
					Tap a column to rename it or change its type and choices. Hidden columns keep their data.
				</Text>
				{columns.map((c, i) => (
					<View key={c.id} style={{ flexDirection: 'row', alignItems: 'center', gap: 4, paddingVertical: 6, borderBottomWidth: 1, borderBottomColor: colors.border }}>
						<Pressable onPress={() => setEditing(c)} accessibilityRole="button" style={{ flex: 1 }}>
							<Text size={14} weight="medium" numberOfLines={1} style={{ opacity: c.hidden ? 0.5 : 1 }}>
								{c.name}
							</Text>
							<Text tone="tertiary" size={12}>
								{TYPES.find((t) => t.value === c.type)?.label ?? c.type}
								{c.key ? ' · built in' : ''}
								{c.hidden ? ' · hidden' : ''}
							</Text>
						</Pressable>
						<Switch value={!c.hidden} onValueChange={(v) => void hide(c, !v)} accessibilityLabel={`Show ${c.name}`} trackColor={{ true: colors.primary, false: colors.border }} />
						<Pressable onPress={() => void move(i, -1)} disabled={i === 0} accessibilityLabel={`Move ${c.name} left`} hitSlop={6} style={{ padding: 6, opacity: i === 0 ? 0.3 : 1 }}>
							<ArrowUp size={16} color={colors.textSecondary} />
						</Pressable>
						<Pressable onPress={() => void move(i, 1)} disabled={i === columns.length - 1} accessibilityLabel={`Move ${c.name} right`} hitSlop={6} style={{ padding: 6, opacity: i === columns.length - 1 ? 0.3 : 1 }}>
							<ArrowDown size={16} color={colors.textSecondary} />
						</Pressable>
						{isOwner && !c.key ? (
							<Pressable onPress={() => del(c)} accessibilityLabel={`Delete ${c.name}`} hitSlop={6} style={{ padding: 6 }}>
								<Trash2 size={16} color={colors.error} />
							</Pressable>
						) : (
							<View style={{ width: 28 }} />
						)}
					</View>
				))}
				<Button title="Add a column" variant="outline" icon={<Plus size={16} color={colors.textPrimary} />} onPress={() => setEditing('new')} style={{ marginTop: 10 }} />
			</ScrollView>
		</Sheet>
	);
}

function ColumnEditor({ sheet, column, afterId, onSaved, onClose }: { sheet: SheetKey; column: EscColumn | null; afterId?: string; onSaved: (c: EscColumn) => void; onClose: () => void }) {
	const { colors } = useTheme();
	const [name, setName] = useState(column?.name ?? '');
	const [type, setType] = useState<EscColumnType>(column?.type ?? 'text');
	const [options, setOptions] = useState<EscOption[]>(column?.options?.length ? column.options : [{ label: '', color: 'gray' }]);
	const [add, { isLoading: adding }] = useAddEscalationColumnMutation();
	const [update, { isLoading: saving }] = useUpdateEscalationColumnMutation();
	const save = async () => {
		if (!name.trim()) return toastError('Give the column a name');
		const opts = type === 'choice' ? options.map((o) => ({ ...o, label: o.label.trim() })).filter((o) => o.label) : undefined;
		try {
			const r = column ? await update({ sheet, id: column.id, name: name.trim(), type, ...(opts ? { options: opts } : {}) }).unwrap() : await add({ sheet, name: name.trim(), type, ...(opts ? { options: opts } : {}), afterId }).unwrap();
			toastSuccess(column ? 'Column saved' : `“${r.data.name}” added`);
			onSaved(r.data);
		} catch (e) {
			toastError(orgErrorMessage(e));
		}
	};
	return (
		<Sheet visible onClose={onClose} title={column ? `Column “${column.name}”` : 'New column'} maxHeight="92%">
			<ScrollView contentContainerStyle={{ padding: 16, gap: 12 }} keyboardShouldPersistTaps="handled">
				<Input label="Name" required value={name} onChangeText={setName} />
				{column?.key ? (
					<Text tone="tertiary" size={12}>
						A built-in column: its type stays {TYPES.find((t) => t.value === column.type)?.label.toLowerCase()}.
					</Text>
				) : (
					<Select label="Type" options={TYPES} value={type} onChange={setType} />
				)}
				{type === 'choice' ? (
					<View style={{ gap: 8 }}>
						<Text weight="medium" size={13}>
							Choices
						</Text>
						{options.map((o, i) => (
							<View key={i} style={{ gap: 6, paddingBottom: 8, borderBottomWidth: 1, borderBottomColor: colors.border }}>
								<View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
									<View style={{ flex: 1 }}>
										<Input value={o.label} onChangeText={(v) => setOptions((l) => l.map((x, j) => (j === i ? { ...x, label: v } : x)))} placeholder={`Choice ${i + 1}`} accessibilityLabel={`Choice ${i + 1}`} />
									</View>
									<Pressable onPress={() => setOptions((l) => l.filter((_, j) => j !== i))} disabled={options.length <= 1} accessibilityLabel={`Remove choice ${i + 1}`} hitSlop={6} style={{ padding: 6, opacity: options.length <= 1 ? 0.3 : 1 }}>
										<X size={16} color={colors.textSecondary} />
									</Pressable>
								</View>
								<View style={{ flexDirection: 'row', gap: 8 }}>
									{COLORS.map((c) => (
										<Pressable key={c} onPress={() => setOptions((l) => l.map((x, j) => (j === i ? { ...x, color: c } : x)))} accessibilityRole="radio" accessibilityState={{ checked: o.color === c }} accessibilityLabel={c} style={{ width: 24, height: 24, borderRadius: 12, backgroundColor: HEX[c], alignItems: 'center', justifyContent: 'center', borderWidth: o.color === c ? 2 : 0, borderColor: colors.textPrimary }}>
											{o.color === c ? <Check size={12} color="#fff" strokeWidth={3} /> : null}
										</Pressable>
									))}
								</View>
							</View>
						))}
						<Button title="Add a choice" size="sm" variant="ghost" onPress={() => setOptions((l) => [...l, { label: '', color: 'gray' }])} style={{ alignSelf: 'flex-start' }} />
					</View>
				) : null}
				<Button title={column ? 'Save' : 'Add the column'} onPress={() => void save()} loading={adding || saving} />
			</ScrollView>
		</Sheet>
	);
}

// ------------------------------------------------------------------- upload

/** An Excel / CSV file's tabs as text, the way each cell shows in Excel (web: EscDialogs readWorkbook). */
const readWorkbook = async (bytes: Uint8Array) => {
	const book = await readBook(bytes);
	const ev = createEvaluator(book);
	return book.sheets.map((s, si) => {
		let rows = 0;
		let cols = 0;
		for (const k of Object.keys(s.cells)) {
			const [r, c] = k.split(':').map(Number);
			rows = Math.max(rows, r! + 1);
			cols = Math.max(cols, c! + 1);
		}
		const grid: string[][] = [];
		for (let r = 0; r < rows; r++) {
			const line: string[] = [];
			for (let c = 0; c < cols; c++) {
				const cell = s.cells[key(r, c)];
				line.push(cell ? displayValue(ev.value(si, r, c), cell.style) : '');
			}
			grid.push(line);
		}
		return { name: s.name, grid };
	});
};

/** The first row with anything in it is the headings; the rows under it with anything in them are the data. */
const toUpload = (grid: string[][]) => {
	const at = grid.findIndex((r) => r.some((v) => v.trim()));
	if (at < 0) return null;
	const headers = grid[at]!.map((h) => h.trim());
	const rows = grid.slice(at + 1).filter((r) => r.some((v) => v.trim()));
	return { headers, rows };
};

/**
 * Add rows from an Excel / CSV file: the first row with anything in it is the headings; they match
 * the sheet's columns by name and a new heading becomes a new column. Rows already on the sheet are
 * updated, not added again.
 */
function UploadRowsSheet({ sheet, onDone, onClose }: { sheet: SheetKey; onDone: () => void; onClose: () => void }) {
	const { colors } = useTheme();
	const [file, setFile] = useState<{ name: string; tabs: { name: string; grid: string[][] }[] } | null>(null);
	const [tab, setTab] = useState(0);
	const [reading, setReading] = useState(false);
	const [run, { isLoading }] = useImportEscalationsMutation();
	const pick = async () => {
		setReading(true);
		try {
			const f = await pickSpreadsheet();
			if (!f) return;
			const tabs = await readWorkbook(f.bytes);
			setFile({ name: f.name, tabs });
			setTab(Math.max(0, tabs.findIndex((t) => t.grid.some((r) => r.some((v) => v.trim())))));
		} catch (e) {
			toastError(e instanceof Error && e.message.startsWith('Pick') ? e.message : "That file couldn't be read as a spreadsheet.");
		} finally {
			setReading(false);
		}
	};
	const data = file ? toUpload(file.tabs[tab]?.grid ?? []) : null;
	const go = async () => {
		if (!data) return;
		try {
			const r = (await run({ sheet, headers: data.headers, rows: data.rows }).unwrap()).data;
			const n = (x: number) => x.toLocaleString('en-NG');
			const parts = [`${n(r.added)} new ${r.added === 1 ? 'row' : 'rows'}`, r.updated ? `${n(r.updated)} updated` : '', r.unchanged ? `${n(r.unchanged)} already up to date` : ''].filter(Boolean);
			toastSuccess(`${parts.join(', ')}${r.columnsAdded.length ? `; new columns: ${r.columnsAdded.join(', ')}` : ''}`);
			onDone();
			onClose();
		} catch (e) {
			toastError(orgErrorMessage(e, "Couldn't add those rows"));
		}
	};
	return (
		<Sheet visible onClose={onClose} title="Add rows from a file" maxHeight="92%">
			<ScrollView contentContainerStyle={{ padding: 16, gap: 12 }}>
				<Text tone="secondary" size={13}>
					The first row with anything in it is the headings: they match the sheet’s columns by name, and a new heading becomes a new column. Rows already on the sheet are updated, not added again.
				</Text>
				<Button title={file ? `Change file (${file.name})` : 'Pick an Excel or CSV file'} variant="outline" loading={reading} onPress={() => void pick()} />
				{file && file.tabs.length > 1 ? (
					<View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
						{file.tabs.map((t, i) => (
							<Chip key={t.name + i} on={tab === i} onPress={() => setTab(i)} label={t.name} />
						))}
					</View>
				) : null}
				{file ? (
					data ? (
						<View style={{ gap: 6, padding: 12, borderRadius: 10, borderWidth: 1, borderColor: colors.border }}>
							<Text size={14}>
								<Text weight="semibold">{data.rows.length.toLocaleString('en-NG')}</Text> {data.rows.length === 1 ? 'row' : 'rows'} under {data.headers.filter(Boolean).length} headings
							</Text>
							<Text tone="tertiary" size={12} numberOfLines={3}>
								{data.headers.filter(Boolean).join(' · ')}
							</Text>
						</View>
					) : (
						<Text tone="tertiary" size={13}>
							This tab is empty.
						</Text>
					)
				) : null}
				<Button title={data?.rows.length ? `Add ${data.rows.length.toLocaleString('en-NG')} ${data.rows.length === 1 ? 'row' : 'rows'}` : 'Add rows'} onPress={() => void go()} loading={isLoading} disabled={!data?.rows.length} />
			</ScrollView>
		</Sheet>
	);
}

// ----------------------------------------------------------------- transfer

/** Escalation rows → new Maintenance sheet rows, linked both ways (the built-in column mapping). */
function TransferSheet({ rows, columns, taskTypes, onDone, onClose }: { rows: EscRow[]; columns: EscColumn[]; taskTypes: string[]; onDone: () => void; onClose: () => void }) {
	const { colors } = useTheme();
	const [picked, setPicked] = useState<Set<string>>(new Set());
	const [search, setSearch] = useState('');
	const [taskType, setTaskType] = useState(taskTypes.includes('Repair Task') ? 'Repair Task' : (taskTypes[0] ?? ''));
	const [transfer, { isLoading }] = useTransferEscalationsMutation();
	const shown = [...columns].filter((c) => !c.hidden).sort((a, b) => a.position - b.position);
	const [first, second] = shown;
	const sent = (r: EscRow) => Boolean(r.transfer && !r.transfer.removed && (r.transfer.rowId || r.transfer.jobId));
	const needle = search.trim().toLowerCase();
	const list = rows.filter((r) => !needle || Object.values(r.cells).some((v) => v.toLowerCase().includes(needle)) || String(r.rowNo) === needle);
	const toggle = (id: string) =>
		setPicked((s) => {
			const n = new Set(s);
			if (n.has(id)) n.delete(id);
			else n.add(id);
			return n;
		});
	const already = rows.filter((r) => picked.has(r.id) && sent(r)).length;
	const go = async () => {
		try {
			const r = (await transfer({ ids: [...picked], taskType }).unwrap()).data;
			if (r.transferred.length) toastSuccess(`${r.transferred.length} ${r.transferred.length === 1 ? 'row' : 'rows'} copied to the Maintenance sheet: ${r.transferred.map((t) => `row ${t.rowNo} → row ${t.maintenanceRowNo}`).join(', ')}`);
			const skipped = r.skipped.filter((s) => s.reason !== 'Already transferred');
			if (skipped.length) toastError(`${skipped.length} skipped: ${skipped.map((s) => `row ${s.rowNo ?? '?'} (${s.reason})`).join(', ')}`);
			onDone();
			onClose();
		} catch (e) {
			toastError(orgErrorMessage(e));
		}
	};
	return (
		<Sheet visible onClose={onClose} title="Copy rows to the Maintenance sheet" maxHeight="92%">
			<ScrollView contentContainerStyle={{ padding: 16, gap: 10 }} keyboardShouldPersistTaps="handled">
				<Text tone="secondary" size={13}>
					Tick the rows to copy. Each becomes a new Maintenance sheet row, linked both ways; the Escalation row stays.
				</Text>
				<Select label="Task type" options={taskTypes.map((t) => ({ value: t, label: t }))} value={taskType} onChange={setTaskType} />
				<SearchBox value={search} onChangeText={setSearch} placeholder="Find rows (loaded rows only)" />
				{list.slice(0, 150).map((r) => {
					const on = picked.has(r.id);
					return (
						<Pressable key={r.id} onPress={() => toggle(r.id)} accessibilityRole="checkbox" accessibilityState={{ checked: on }} style={{ flexDirection: 'row', alignItems: 'center', gap: 10, paddingVertical: 8, borderBottomWidth: 1, borderBottomColor: colors.border }}>
							<View style={{ width: 20, height: 20, borderRadius: 4, borderWidth: 1, alignItems: 'center', justifyContent: 'center', borderColor: on ? colors.brandOrange : colors.borderStrong, backgroundColor: on ? colors.brandOrange : 'transparent' }}>{on ? <Check size={13} color="#fff" strokeWidth={3} /> : null}</View>
							<View style={{ flex: 1 }}>
								<Text size={14} numberOfLines={1}>
									#{r.rowNo} · {(first && r.cells[first.id]) || '—'}
								</Text>
								<Text tone="tertiary" size={12} numberOfLines={1}>
									{[second ? r.cells[second.id] : '', sent(r) ? `already copied${r.transfer?.rowNo ? ` (row ${r.transfer.rowNo})` : ''}` : ''].filter(Boolean).join(' · ') || ' '}
								</Text>
							</View>
						</Pressable>
					);
				})}
				{list.length > 150 ? (
					<Text tone="tertiary" size={12}>
						Showing 150 of {list.length}: search to find others.
					</Text>
				) : null}
				{already ? (
					<Text tone="tertiary" size={13}>
						{already} of the ticked {already === 1 ? 'row was' : 'rows were'} already copied and will be skipped.
					</Text>
				) : null}
				<Button title={picked.size ? `Copy ${picked.size} ${picked.size === 1 ? 'row' : 'rows'}` : 'Copy rows'} onPress={() => void go()} loading={isLoading} disabled={!picked.size || !taskType || picked.size === already} />
			</ScrollView>
		</Sheet>
	);
}

// ------------------------------------------------------------------- people

const WANTS = { viewer: 'view', editor: 'edit' } as const;

/** Who has the sheet (share, change, remove) and who's asking for it (web: EscAccess). */
function PeopleSheet({ sheet, requests, onClose }: { sheet: SheetKey; requests: EscAccessRequest[]; onClose: () => void }) {
	const { colors } = useTheme();
	const [search, setSearch] = useState('');
	const [role, setRole] = useState<'viewer' | 'editor'>('viewer');
	const shares = useGetEscalationSharesQuery(sheet).data?.data ?? [];
	const candidates = useGetEscalationShareCandidatesQuery({ sheet, search: search.trim() }, { skip: search.trim().length < 2 }).data?.data ?? [];
	const [share, { isLoading: sharing }] = useShareEscalationsMutation();
	const [unshare] = useUnshareEscalationsMutation();
	const add = async (memberId: string, name: string, r = role) => {
		try {
			const res = await share({ sheet, memberId, role: r, notify: true }).unwrap();
			toastSuccess(`${name} can ${WANTS[r]} it${res.notified ? '. They’ve been emailed a link.' : '.'}`);
			setSearch('');
		} catch (e) {
			toastError(orgErrorMessage(e));
		}
	};
	const removePerson = (memberId: string, name: string) =>
		Alert.alert(`Remove ${name}?`, 'They lose access to this sheet.', [
			{ text: 'Cancel', style: 'cancel' },
			{
				text: 'Remove',
				style: 'destructive',
				onPress: () =>
					void unshare({ sheet, memberId })
						.unwrap()
						.then(() => toastSuccess(`${name} removed`))
						.catch((e: unknown) => toastError(orgErrorMessage(e))),
			},
		]);
	return (
		<Sheet visible onClose={onClose} title="People with access" maxHeight="92%">
			<ScrollView contentContainerStyle={{ padding: 16, gap: 12 }} keyboardShouldPersistTaps="handled">
				{requests.length ? (
					<View style={{ gap: 8 }}>
						<Text weight="semibold" size={13}>
							Asking for access ({requests.length})
						</Text>
						{requests.map((r) => (
							<RequestRow key={r.id} sheet={sheet} r={r} />
						))}
					</View>
				) : null}
				<View style={{ gap: 8 }}>
					<Text weight="semibold" size={13}>
						Add people
					</Text>
					<SearchBox value={search} onChangeText={setSearch} placeholder="Search by name or email" />
					<View style={{ flexDirection: 'row', gap: 8 }}>
						<Chip on={role === 'viewer'} onPress={() => setRole('viewer')} label="Viewer" />
						<Chip on={role === 'editor'} onPress={() => setRole('editor')} label="Editor" />
					</View>
					{candidates.map((c) => (
						<Pressable key={c.id} onPress={() => void add(c.id, c.name)} disabled={sharing} accessibilityRole="button" style={{ paddingVertical: 8, borderBottomWidth: 1, borderBottomColor: colors.border }}>
							<Text size={14}>{c.name}</Text>
							{c.email ? (
								<Text tone="tertiary" size={12}>
									{c.email}
								</Text>
							) : null}
						</Pressable>
					))}
				</View>
				<View style={{ gap: 4 }}>
					<Text weight="semibold" size={13}>
						Shared with ({shares.length})
					</Text>
					{shares.length === 0 ? (
						<Text tone="tertiary" size={13}>
							Only the sheet’s owners for now.
						</Text>
					) : (
						shares.map((p) => (
							<View key={p.memberId} style={{ flexDirection: 'row', alignItems: 'center', gap: 8, paddingVertical: 8, borderBottomWidth: 1, borderBottomColor: colors.border }}>
								<View style={{ flex: 1 }}>
									<Text size={14} numberOfLines={1}>
										{p.name}
									</Text>
									<Text tone="tertiary" size={12} numberOfLines={1}>
										{p.email ?? ''}
									</Text>
								</View>
								<Select
									style={{ width: 110 }}
									options={[
										{ value: 'viewer', label: 'Viewer' },
										{ value: 'editor', label: 'Editor' },
									]}
									value={p.role}
									onChange={(r) => r !== p.role && void add(p.memberId, p.name, r)}
								/>
								<Pressable onPress={() => removePerson(p.memberId, p.name)} accessibilityLabel={`Remove ${p.name}`} hitSlop={6} style={{ padding: 6 }}>
									<X size={16} color={colors.textSecondary} />
								</Pressable>
							</View>
						))
					)}
				</View>
			</ScrollView>
		</Sheet>
	);
}

function RequestRow({ sheet, r }: { sheet: SheetKey; r: EscAccessRequest }) {
	const { colors } = useTheme();
	const [role, setRole] = useState<'viewer' | 'editor'>(r.role);
	const [decide, { isLoading }] = useDecideEscAccessRequestMutation();
	const [busy, setBusy] = useState<'approve' | 'decline' | null>(null);
	const name = r.name || r.email || 'Someone';
	const act = async (approve: boolean) => {
		setBusy(approve ? 'approve' : 'decline');
		try {
			await decide({ sheet, id: r.id, approve, role: approve ? role : undefined }).unwrap();
			toastSuccess(approve ? `${name} can now ${WANTS[role]} it. They've been told.` : `Declined. ${name} has been told.`);
		} catch (e) {
			toastError(orgErrorMessage(e, "That didn't go through. Try again."));
		} finally {
			setBusy(null);
		}
	};
	return (
		<View style={{ gap: 8, padding: 12, borderRadius: 10, borderWidth: 1, borderColor: colors.border }}>
			<Text size={14}>
				<Text weight="semibold" size={14}>
					{name}
				</Text>{' '}
				wants to {WANTS[r.role]}
			</Text>
			{r.email ? (
				<Text tone="tertiary" size={12}>
					{r.email}
				</Text>
			) : null}
			{r.message ? (
				<Text tone="secondary" size={13}>
					“{r.message}”
				</Text>
			) : null}
			<View style={{ flexDirection: 'row', gap: 8 }}>
				<Chip on={role === 'viewer'} onPress={() => setRole('viewer')} label="as Viewer" />
				<Chip on={role === 'editor'} onPress={() => setRole('editor')} label="as Editor" />
			</View>
			<View style={{ flexDirection: 'row', gap: 8 }}>
				<Button title="Decline" size="sm" variant="outline" loading={busy === 'decline'} disabled={isLoading} onPress={() => void act(false)} style={{ flex: 1 }} />
				<Button title="Approve" size="sm" loading={busy === 'approve'} disabled={isLoading} onPress={() => void act(true)} style={{ flex: 1 }} />
			</View>
		</View>
	);
}
