import React, { useEffect, useState } from 'react';
import { Alert, Linking, Pressable, ScrollView, View } from 'react-native';
import { router, type Href } from 'expo-router';
import * as WebBrowser from 'expo-web-browser';
import { ChevronRight, Download, Sheet as SheetIcon } from 'lucide-react-native';
import { useApiError } from '@/hooks/useApiError';
import { toastError, toastSuccess } from '@/lib/toast';
import { WEB_URL } from '@/config';
import { orgErrorMessage } from '@/store/services/orgApi';
import {
	useAddEscalationRowsMutation,
	useAssignInterestMutation,
	useDeleteEscalationRowsMutation,
	useGetEscalationsQuery,
	useGetInterestAssigneesQuery,
	useGetInterestTabsQuery,
	useUpdateEscalationCellsMutation,
	type EscColumn,
	type EscRow,
	type SheetKey,
} from '@/store/services/escalationsApi';
import { useTheme } from '@/theme/ThemeContext';
import Page, { PageHeading } from '@/components/shell/Page';
import { EmptyState, SearchBox, Segmented, Select, Tag, TextArea } from '@/components/ui/kit';
import DatePicker from '@/components/ui/DatePicker';
import Skeleton from '@/components/ui/Skeleton';
import Text from '@/components/ui/Text';
import Input from '@/components/ui/Input';
import Button from '@/components/ui/Button';
import Sheet from '@/components/ui/Sheet';
import SpreadsheetGrid, { SheetTabs, type CellEditorSpec, type GridCell } from '@/components/ui/SpreadsheetGrid';
import { shareSheet } from '@/lib/exportSheet';
import { SheetTools } from './SheetAdmin';

// The web's escalations/EscalationSheet (a full spreadsheet) on the phone: the
// same spreadsheet grid (tap a cell to edit it, tap a column to sort, tap a row
// number to open the row, hold it to delete), or each row as a card with its columns, search, a row opened to change
// its cells, rows added and removed, and on the Customer interests sheet a
// customer assigned to a sales agent (who gets a KoolSpace deal). Columns,
// formats, imports, sharing and the live Google Sheet stay on the web.

const PAGE = 50;
const COLORS: Record<string, string> = { gray: '#64748b', red: '#dc2626', orange: '#ea580c', amber: '#d97706', green: '#16a34a', teal: '#0d9488', blue: '#2563eb', purple: '#7c3aed', pink: '#db2777' };
const colorOf = (c?: string) => (c ? (COLORS[c] ?? c) : '#64748b');

function CellValue({ col, value }: { col: EscColumn; value: string }) {
	const { colors } = useTheme();
	if (!value) return <Text tone="tertiary" size={13}>—</Text>;
	if (col.type === 'choice') {
		const o = col.options.find((x) => x.label === value);
		const c = colorOf(o?.color);
		return (
			<Text size={12} weight="medium" style={{ alignSelf: 'flex-start', paddingHorizontal: 7, paddingVertical: 1, borderRadius: 999, overflow: 'hidden', backgroundColor: `${c}22`, color: c }}>
				{value}
			</Text>
		);
	}
	if (col.type === 'phone')
		return (
			<Pressable onPress={() => void Linking.openURL(`tel:${value.replace(/[^\d+]/g, '')}`)} accessibilityRole="link">
				<Text size={13} style={{ color: colors.brandOrangeText }}>
					{value}
				</Text>
			</Pressable>
		);
	if (col.type === 'link')
		return (
			<Pressable onPress={() => void WebBrowser.openBrowserAsync(/^https?:/i.test(value) ? value : `https://${value}`)} accessibilityRole="link">
				<Text size={13} numberOfLines={1} style={{ color: colors.brandOrangeText }}>
					{value}
				</Text>
			</Pressable>
		);
	return <Text size={13}>{value}</Text>;
}

export default function SheetCards({ initialSheet = 'koolspace_interests', title, subtitle, interests = false, webPath = '/sales/customer-interests', actions }: { initialSheet?: SheetKey; title: string; subtitle: string; interests?: boolean; /** The sheet's page on the web. */ webPath?: string; /** Buttons beside the sheet's own (e.g. Assign jobs on the Maintenance sheet). */ actions?: React.ReactNode }) {
	const { colors } = useTheme();
	const [sheet, setSheet] = useState<SheetKey>(initialSheet);
	// As on the web, the sheet is a spreadsheet; Cards shows each row as a card, easier to read on a phone.
	const [view, setView] = useState<'sheet' | 'cards'>('sheet');
	const [q, setQ] = useState('');
	const [search, setSearch] = useState('');
	const [limit, setLimit] = useState(PAGE);
	const [open, setOpen] = useState<EscRow | 'new' | null>(null);
	const [sort, setSort] = useState<{ col: string; dir: 1 | -1 } | null>(null);
	useEffect(() => {
		const t = setTimeout(() => (setSearch(q.trim()), setLimit(PAGE)), 300);
		return () => clearTimeout(t);
	}, [q]);
	const tabs = useGetInterestTabsQuery(undefined, { skip: !interests });
	const { data, isLoading, isFetching, isError, error, refetch } = useGetEscalationsQuery({ sheet, limit, search: search || undefined }, { pollingInterval: 60_000 });
	useApiError(isError, error, "Couldn't load the sheet.");
	const [update] = useUpdateEscalationCellsMutation();
	const [remove] = useDeleteEscalationRowsMutation();
	const s = data?.data;
	const columns = (s?.columns ?? []).filter((c) => !c.hidden).sort((a, b) => a.position - b.position);
	const loaded = (s?.rows ?? []).filter((r) => !r.deleted);
	// Sorted here, on the rows loaded (tap a column's name).
	const rows = sort ? [...loaded].sort((x, y) => sort.dir * (x.cells[sort.col] ?? '').localeCompare(y.cells[sort.col] ?? '', undefined, { numeric: true })) : loaded;
	const canEdit = s?.access === 'owner' || s?.access === 'editor';
	const [titleCol, ...rest] = columns;
	const webSheet = () => (WEB_URL ? void WebBrowser.openBrowserAsync(`${WEB_URL}${webPath}`) : toastError('Set EXPO_PUBLIC_WEB_URL to open the web app.'));
	const tabList = interests ? [{ sheet: 'koolspace_interests' as SheetKey, name: 'Interests' }, ...(tabs.data?.data.tabs ?? [])] : [];
	const asSheet = view === 'sheet';
	const download = () => void shareSheet(title, ['Row', ...columns.map((c) => c.name)], rows.map((r) => [r.rowNo, ...columns.map((c) => r.cells[c.id] ?? '')]));
	const sortBy = (c: number) => {
		const col = columns[c];
		if (!col) return;
		Alert.alert(col.name, 'Sort the rows loaded by this column', [
			{ text: 'A → Z', onPress: () => setSort({ col: col.id, dir: 1 }) },
			{ text: 'Z → A', onPress: () => setSort({ col: col.id, dir: -1 }) },
			...(sort ? [{ text: 'Sheet order', onPress: () => setSort(null) }] : []),
			{ text: 'Cancel', style: 'cancel' as const },
		]);
	};
	const rowMenu = (r: EscRow) =>
		Alert.alert(`Row ${r.rowNo}`, undefined, [
			{ text: canEdit ? 'Open and edit' : 'Open', onPress: () => setOpen(r) },
			...(canEdit
				? [
						{
							text: 'Delete row',
							style: 'destructive' as const,
							onPress: () =>
								void remove({ sheet, ids: [r.id] })
									.unwrap()
									.then(() => toastSuccess(`Row ${r.rowNo} deleted`))
									.catch((e: unknown) => toastError(orgErrorMessage(e))),
						},
					]
				: []),
			{ text: 'Cancel', style: 'cancel' as const },
		]);
	const editorFor = (ri: number, ci: number): CellEditorSpec | null => {
		const col = columns[ci];
		const row = rows[ri];
		if (!canEdit || !col || !row) return null;
		const value = row.cells[col.id] ?? '';
		if (col.type === 'choice') return { kind: 'choice', value, options: col.options.map((o) => o.label) };
		if (col.type === 'datetime') return { kind: 'text', value, placeholder: 'e.g. 2026-12-16 14:30' };
		return { kind: col.type, value };
	};
	const commit = async (ri: number, ci: number, value: string) => {
		const row = rows[ri];
		const col = columns[ci];
		if (!row || !col) return;
		try {
			await update({ sheet, changes: [{ rowId: row.id, columnId: col.id, value }] }).unwrap();
		} catch (e) {
			toastError(orgErrorMessage(e, "Couldn't save the cell."));
		}
	};
	const cellOf = (ri: number, ci: number): GridCell => {
		const col = columns[ci];
		const row = rows[ri];
		const text = (row && col && row.cells[col.id]) || '';
		const st = row?.styles?.[col?.id ?? ''];
		return {
			text,
			style: st ? { b: st.b, i: st.i, u: st.u, s: st.s, color: st.color, bg: st.bg, h: st.h } : undefined,
			chip: col?.type === 'choice' ? colorOf(col.options.find((o) => o.label === text)?.color) : undefined,
			link: col?.type === 'link' || col?.type === 'phone',
		};
	};
	const more = s?.hasMore ? <Button title="Show more rows" size="sm" variant="outline" loading={isFetching} onPress={() => setLimit(limit + PAGE)} /> : null;
	const body = isError ? (
		<EmptyState icon={SheetIcon} title="The sheet isn't available" message="Check your connection and try again." action={<Button title="Try again" variant="outline" onPress={() => refetch()} />} />
	) : isLoading || !s ? (
		[0, 1, 2].map((i) => <Skeleton key={i} style={{ height: 110 }} />)
	) : s.blocked || s.access === 'none' ? (
		<EmptyState icon={SheetIcon} title="This sheet isn't shared with you" message="Ask its owner to share it, or ask your admin for access." />
	) : rows.length === 0 && !asSheet ? (
		<EmptyState icon={SheetIcon} title={search ? 'No rows match' : 'No rows yet'} message={search ? 'Try another word.' : 'Rows appear here as they come in.'} />
	) : asSheet ? (
		<View style={{ flex: 1, opacity: isFetching && !isLoading ? 0.85 : 1 }}>
			<SpreadsheetGrid
				columns={columns.map((c) => ({ id: c.id, label: c.name, width: Math.max(90, Math.min(320, c.width || 140)) }))}
				rowCount={rows.length}
				rowKey={(i) => rows[i].id}
				rowLabel={(i) => String(rows[i].rowNo)}
				cell={cellOf}
				editor={editorFor}
				onCommit={commit}
				onRowPress={(i) => setOpen(rows[i])}
				onRowLongPress={(i) => rowMenu(rows[i])}
				onHeaderPress={sortBy}
				onEndReached={s.hasMore && !isFetching ? () => setLimit(limit + PAGE) : undefined}
				footer={more}
				extraData={rows}
			/>
			{tabList.length > 1 ? <SheetTabs tabs={tabList.map((t) => ({ value: t.sheet, label: t.name }))} value={sheet} onChange={(v) => (setSheet(v), setLimit(PAGE), setSort(null))} /> : null}
		</View>
	) : (
		<>
			{rows.map((r) => (
				<Pressable key={r.id} onPress={() => setOpen(r)} accessibilityRole="button" style={{ padding: 12, borderRadius: 12, borderWidth: 1, borderColor: colors.border, backgroundColor: colors.surface, gap: 6, opacity: isFetching && !isLoading ? 0.8 : 1 }}>
					<View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
						<Text tone="tertiary" size={12}>
							#{r.rowNo}
						</Text>
						<Text weight="semibold" size={14} numberOfLines={1} style={{ flex: 1 }}>
							{titleCol ? r.cells[titleCol.id] || '—' : '—'}
						</Text>
						<ChevronRight size={16} color={colors.textTertiary} />
					</View>
					{r.assignment ? (
						<View style={{ flexDirection: 'row' }}>
							<Tag text={`Assigned to ${r.assignment.name ?? 'an agent'}${r.assignment.dealCode ? ` · ${r.assignment.dealCode}` : ''}`} tone="ok" />
						</View>
					) : null}
					{rest
						.filter((c) => r.cells[c.id])
						.slice(0, 5)
						.map((c) => (
							<View key={c.id} style={{ flexDirection: 'row', gap: 8 }}>
								<Text tone="tertiary" size={12} style={{ width: 110 }} numberOfLines={1}>
									{c.name}
								</Text>
								<View style={{ flex: 1 }}>
									<CellValue col={c} value={r.cells[c.id] ?? ''} />
								</View>
							</View>
						))}
				</Pressable>
			))}
			{more}
		</>
	);
	return (
		<Page scroll={!asSheet}>
			<PageHeading title={title} subtitle={subtitle} right={canEdit ? <Button title="Add row" size="sm" onPress={() => setOpen('new')} /> : undefined} />
			<View style={{ gap: 10, flex: asSheet ? 1 : undefined }}>
				{!asSheet && tabList.length > 1 ? <Segmented label="Tabs" size="sm" value={sheet} onChange={(v) => (setSheet(v), setLimit(PAGE))} options={tabList.map((t) => ({ value: t.sheet, label: t.name }))} /> : null}
				<View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
					<View style={{ flex: 1 }}>
						<SearchBox value={q} onChangeText={setQ} placeholder="Search the sheet" />
					</View>
					<Segmented label="View" size="sm" value={view} onChange={setView} options={[{ value: 'sheet', label: 'Sheet' }, { value: 'cards', label: 'Cards' }]} />
				</View>
				<ScrollView horizontal showsHorizontalScrollIndicator={false} style={{ flexGrow: 0 }} contentContainerStyle={{ gap: 8, alignItems: 'center' }}>
					<Text tone="tertiary" size={12}>
						{s?.total != null ? `${s.total} row${s.total === 1 ? '' : 's'}` : ' '}
						{s?.access && s.access !== 'none' ? ` · you can ${canEdit ? 'edit' : 'view'}` : ''}
						{sort ? ' · sorted' : ''}
					</Text>
					{actions}
					{s && !s.blocked ? <SheetTools sheet={sheet} data={s} rows={loaded} onChanged={() => void refetch()} /> : null}
					{rows.length ? <Button title="Download" size="sm" variant="ghost" icon={<Download size={15} color={colors.textPrimary} />} onPress={download} /> : null}
					<Button title="Open on the web" size="sm" variant="ghost" onPress={webSheet} />
				</ScrollView>
				{body}
			</View>
			{open ? <RowSheet sheet={sheet} columns={columns} row={open === 'new' ? null : open} canEdit={canEdit} interests={interests && sheet === 'koolspace_interests'} onClose={() => setOpen(null)} /> : null}
		</Page>
	);
}

function RowSheet({ sheet, columns, row, canEdit, interests, onClose }: { sheet: SheetKey; columns: EscColumn[]; row: EscRow | null; canEdit: boolean; interests: boolean; onClose: () => void }) {
	const [values, setValues] = useState<Record<string, string>>(() => ({ ...(row?.cells ?? {}) }));
	const [update, { isLoading: saving }] = useUpdateEscalationCellsMutation();
	const [add, { isLoading: adding }] = useAddEscalationRowsMutation();
	const [remove] = useDeleteEscalationRowsMutation();
	const assignees = useGetInterestAssigneesQuery(undefined, { skip: !interests || !canEdit || !row || Boolean(row.assignment) });
	const [assign, { isLoading: assigning }] = useAssignInterestMutation();
	const [agent, setAgent] = useState('');
	const set = (id: string) => (v: string) => setValues((s) => ({ ...s, [id]: v }));
	const changes = row ? columns.filter((c) => (values[c.id] ?? '') !== (row.cells[c.id] ?? '')).map((c) => ({ rowId: row.id, columnId: c.id, value: values[c.id] ?? '' })) : [];
	const save = async () => {
		try {
			if (row) {
				if (!changes.length) return onClose();
				await update({ sheet, changes }).unwrap();
				toastSuccess('Saved');
			} else {
				const cells = Object.fromEntries(Object.entries(values).filter(([, v]) => v.trim()));
				if (!Object.keys(cells).length) return toastError('Fill in at least one column');
				await add({ sheet, rows: [{ cells }] }).unwrap();
				toastSuccess('Row added');
			}
			onClose();
		} catch (e) {
			toastError(orgErrorMessage(e, "Couldn't save the row."));
		}
	};
	const drop = () =>
		row &&
		Alert.alert('Delete row', `Delete row ${row.rowNo}? It goes for everyone who uses this sheet.`, [
			{ text: 'Keep', style: 'cancel' },
			{
				text: 'Delete',
				style: 'destructive',
				onPress: () =>
					void remove({ sheet, ids: [row.id] })
						.unwrap()
						.then(() => (toastSuccess('Row deleted'), onClose()))
						.catch((e: unknown) => toastError(orgErrorMessage(e))),
			},
		]);
	const doAssign = async () => {
		if (!row || !agent) return;
		try {
			const r = (await assign({ rowId: row.id, memberId: agent }).unwrap()).data;
			toastSuccess(`Assigned to ${r.agent.name}: KoolSpace deal ${r.deal.code} opened`);
			onClose();
		} catch (e) {
			toastError(orgErrorMessage(e, "Couldn't assign the customer."));
		}
	};
	return (
		<Sheet visible onClose={onClose} title={row ? `Row ${row.rowNo}` : 'Add row'} maxHeight="95%">
			<View style={{ padding: 16, gap: 12 }}>
				{row?.assignment ? (
					<View style={{ gap: 6 }}>
						<Tag text={`Assigned to ${row.assignment.name ?? 'an agent'}`} tone="ok" />
						{row.assignment.dealId ? <Button title={`Open deal ${row.assignment.dealCode ?? ''}`} size="sm" variant="outline" onPress={() => (onClose(), router.push(`/sales/koolspace-deals/${row.assignment!.dealId}` as Href))} /> : null}
					</View>
				) : null}
				{interests && row && !row.assignment && canEdit ? (
					<View style={{ gap: 8 }}>
						<Select label="Assign to a sales agent" placeholder="Pick an agent" options={(assignees.data?.data ?? []).map((a) => ({ value: a.id, label: a.name }))} value={agent} onChange={setAgent} />
						<Button title="Assign" size="sm" loading={assigning} disabled={!agent} onPress={doAssign} />
						<Text tone="tertiary" size={12}>
							The agent gets the customer and a KoolSpace deal is opened for them.
						</Text>
					</View>
				) : null}
				{columns.map((c) => {
					const v = values[c.id] ?? '';
					if (!canEdit)
						return (
							<View key={c.id} style={{ gap: 2 }}>
								<Text tone="tertiary" size={12}>
									{c.name}
								</Text>
								<CellValue col={c} value={v} />
							</View>
						);
					if (c.type === 'choice') return <Select key={c.id} label={c.name} options={[{ value: '', label: '—' }, ...c.options.map((o) => ({ value: o.label, label: o.label }))]} value={v} onChange={set(c.id)} />;
					if (c.type === 'date') return <DatePicker key={c.id} label={c.name} value={v.slice(0, 10)} onChange={(x) => set(c.id)(x ?? '')} />;
					if (c.type === 'longtext') return <TextArea key={c.id} label={c.name} value={v} onChangeText={set(c.id)} />;
					return <Input key={c.id} label={c.name} value={v} onChangeText={set(c.id)} keyboardType={c.type === 'number' ? 'numeric' : c.type === 'phone' ? 'phone-pad' : 'default'} autoCapitalize={c.type === 'link' ? 'none' : 'sentences'} />;
				})}
				{canEdit ? <Button title={row ? 'Save' : 'Add row'} loading={saving || adding} disabled={Boolean(row) && !changes.length} onPress={save} /> : null}
				{canEdit && row ? <Button title="Delete row" variant="ghost" onPress={drop} /> : null}
			</View>
		</Sheet>
	);
}
