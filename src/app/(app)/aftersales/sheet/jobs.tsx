import React, { useEffect, useState } from 'react';
import { Alert, Pressable, View } from 'react-native';
import { router, type Href } from 'expo-router';
import { Download, RefreshCw, Upload } from 'lucide-react-native';
import { usePrivilege } from '@/contexts/PrivilegeContext';
import { useApiError } from '@/hooks/useApiError';
import { useAppSelector } from '@/store/store';
import { useGetAfterSalesOptionsQuery, useGetJobsQuery, useGetSheetConflictsQuery, useGetSheetStatusQuery, useResolveSheetConflictMutation, useSyncSheetMutation, useUpdateJobMutation, type Job, type JobColumn, type JobInput, type JobStatus, type SheetConflict } from '@/store/services/aftersalesApi';
import { apiErrorMessage, toastError, toastSuccess } from '@/lib/toast';
import { shareDownload } from '@/lib/exportSheet';
import { apiBaseUrl } from '@/utils/apiBase';
import { useTheme } from '@/theme/ThemeContext';
import Page, { PageHeading } from '@/components/shell/Page';
import { AccessRestricted } from '@/components/ui/StatePanel';
import { EmptyState, SearchBox, Segmented } from '@/components/ui/kit';
import Button from '@/components/ui/Button';
import Sheet from '@/components/ui/Sheet';
import Skeleton from '@/components/ui/Skeleton';
import Text from '@/components/ui/Text';
import SpreadsheetGrid, { SheetTabs, type CellEditorSpec, type GridCell } from '@/components/ui/SpreadsheetGrid';
import { when } from '@/components/features/aftersales/AfterSalesUi';
import { ImportJobsSheet, SheetSyncSheet } from '@/components/features/aftersales/SheetTools';

const PAGE = 100;
// Sheet tabs along the bottom, as on the web: every job, or one status group.
const TABS: { value: string; label: string; status?: JobStatus[] }[] = [
	{ value: 'all', label: 'All jobs' },
	{ value: 'new', label: 'New', status: ['new', 'assigned'] },
	{ value: 'progress', label: 'In progress', status: ['accepted', 'in_progress', 'pending_review'] },
	{ value: 'pending', label: 'Pending', status: ['pending', 'awaiting_customer', 'awaiting_payment', 'rework'] },
	{ value: 'done', label: 'Completed', status: ['completed', 'closed'] },
	{ value: 'cancelled', label: 'Cancelled', status: ['cancelled'] },
];
const pad = (n: number) => String(n).padStart(2, '0');

/** A job's value as the cell shows it (web: JobSheetGrid's cellText). */
const cellText = (job: Job, c: JobColumn): string => {
	const v = job[c.key] as unknown;
	if (c.key === 'status') return job.statusLabel;
	if (v === null || v === undefined || v === '') return '';
	if (c.type === 'datetime') return new Intl.DateTimeFormat('en-GB', { timeZone: 'Africa/Lagos', day: '2-digit', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit' }).format(new Date(String(v)));
	if (c.type === 'date') return new Date(`${String(v).slice(0, 10)}T12:00:00Z`).toLocaleDateString('en-GB', { day: '2-digit', month: 'short', year: 'numeric' });
	if (c.type === 'bool') return v ? 'Yes' : 'No';
	if (c.key === 'testResult') return v === 'passed' ? 'Passed' : 'Failed';
	if (c.type === 'money') return `₦${Number(v).toLocaleString('en-NG')}`;
	return String(v);
};
/** The value an editor starts with. */
const editValue = (job: Job, c: JobColumn): string => {
	const v = job[c.key] as unknown;
	if (c.key === 'status') return job.statusLabel;
	if (v === null || v === undefined) return '';
	if (c.type === 'datetime') {
		// Lagos is UTC+1 all year.
		const d = new Date(new Date(String(v)).getTime() + 3600_000);
		return `${d.getUTCFullYear()}-${pad(d.getUTCMonth() + 1)}-${pad(d.getUTCDate())} ${pad(d.getUTCHours())}:${pad(d.getUTCMinutes())}`;
	}
	if (c.type === 'date') return String(v).slice(0, 10);
	if (c.type === 'bool') return v ? 'Yes' : 'No';
	if (c.key === 'testResult') return v === 'passed' ? 'Passed' : 'Failed';
	return String(v);
};
/** What the editor's text means for the API, or an error. */
const toInput = (c: JobColumn, text: string, statusCode: Record<string, string>): { value?: unknown; error?: string } => {
	const t = text.trim();
	if (c.key === 'status') return statusCode[t] ? { value: statusCode[t] } : { error: 'Pick a status' };
	if (c.type === 'datetime') {
		if (!t) return { value: null };
		const m = /^(\d{4}-\d{2}-\d{2})[ T](\d{1,2}):(\d{2})$/.exec(t);
		return m ? { value: new Date(`${m[1]}T${pad(Number(m[2]))}:${m[3]}:00+01:00`).toISOString() } : { error: 'Write it as 2026-12-16 14:30' };
	}
	if (c.type === 'date') return { value: t || null };
	if (c.type === 'money' || c.type === 'number') {
		if (!t) return { value: null };
		const n = Number(t.replace(/[₦,\s]/g, ''));
		if (!Number.isFinite(n) || n < 0) return { error: 'Enter a number' };
		if (c.key === 'customerRating' && (n < 1 || n > 5)) return { error: 'Rating is 1 to 5' };
		return { value: c.key === 'customerRating' ? Math.round(n) : n };
	}
	if (c.type === 'bool') return { value: t === '' ? (c.key === 'parFlag' ? false : null) : t === 'Yes' };
	if (c.key === 'testResult') return { value: t ? (t === 'Passed' ? 'passed' : 'failed') : null };
	return { value: t };
};
const widthOf = (c: JobColumn) => (c.type === 'longtext' ? 220 : c.type === 'datetime' ? 160 : 130);

/**
 * Maintenance jobs (live) (web: app/aftersales/sheet/jobs): every job as a spreadsheet, the Maintenance
 * Sheet's columns. Tap a cell to change it; changes go to the Google Sheet too.
 */
export default function JobsSheet() {
	const { colors } = useTheme();
	const { canAccess } = usePrivilege();
	const canView = canAccess('jobSheet', 'view');
	const canEdit = canAccess('jobSheet', 'edit');
	const token = useAppSelector((s) => (s as { auth?: { token?: string | null } }).auth?.token);
	const [search, setSearch] = useState('');
	const [query, setQuery] = useState('');
	const [sort, setSort] = useState<'newest' | 'oldest' | 'updated'>('newest');
	const [tab, setTab] = useState('all');
	const [limit, setLimit] = useState(PAGE);
	const [downloading, setDownloading] = useState<'' | 'xlsx' | 'csv'>('');
	const [showConflicts, setShowConflicts] = useState(false);
	useEffect(() => {
		const t = setTimeout(() => (setQuery(search.trim()), setLimit(PAGE)), 300);
		return () => clearTimeout(t);
	}, [search]);
	const opts = useGetAfterSalesOptionsQuery(undefined, { skip: !canView }).data?.data;
	const tabStatus = TABS.find((t) => t.value === tab)?.status;
	const { data, isLoading, isFetching, isError, error, refetch } = useGetJobsQuery({ search: query || undefined, status: tabStatus, sort, page: 1, limit }, { skip: !canView, pollingInterval: 60_000 });
	useApiError(isError, error, "Couldn't load the sheet.");
	const sheet = useGetSheetStatusQuery(undefined, { skip: !canView, pollingInterval: 60_000 }).data?.data;
	const [sync, { isLoading: syncing }] = useSyncSheetMutation();
	const [importing, setImporting] = useState(false);
	const [showSync, setShowSync] = useState(false);
	const conflicts = useGetSheetConflictsQuery(undefined, { skip: !canView, pollingInterval: 120_000 });
	const [update] = useUpdateJobMutation();
	if (!canView) return <AccessRestricted />;
	const jobs = data?.data ?? [];
	const total = data?.pagination.total ?? 0;
	const columns = opts?.columns ?? [];
	const statusCode = Object.fromEntries((opts?.statuses ?? []).map((s) => [s.label, s.value]));
	const conflictList = conflicts.data?.data ?? [];
	const live = sheet && (sheet.mode === 'account' || (sheet.configured && !sheet.keyProblem));
	const syncNow = async () => {
		try {
			const r = (await sync().unwrap()).data;
			toastSuccess(`Synced: ${r.created} new from the sheet, ${r.pulled} changed there, ${r.pushed + r.appended} rows written`);
		} catch (e) {
			toastError(apiErrorMessage(e));
		}
	};
	const download = async (format: 'xlsx' | 'csv') => {
		setDownloading(format);
		const p = new URLSearchParams({ format, sort });
		if (query) p.set('search', query);
		tabStatus?.forEach((s) => p.append('status', s));
		try {
			await shareDownload(`${apiBaseUrl()}/api/v1/aftersales/jobs/export?${p.toString()}`, token, `aftersales-jobs-${new Date().toISOString().slice(0, 10)}.${format}`);
		} catch (e) {
			toastError(e instanceof Error ? e.message : "Couldn't download the jobs");
		} finally {
			setDownloading('');
		}
	};
	const editorFor = (r: number, c: number): CellEditorSpec | null => {
		const col = columns[c];
		const job = jobs[r];
		if (!canEdit || !col || !job || col.edit === false) return null;
		const value = editValue(job, col);
		if (col.key === 'status') return { kind: 'choice', value, options: (opts?.statuses ?? []).map((s) => s.label) };
		if (col.key === 'testResult') return { kind: 'choice', value, options: ['Passed', 'Failed'] };
		if (col.type === 'bool') return { kind: 'choice', value, options: ['Yes', 'No'] };
		if (col.type === 'choice') return { kind: 'choice', value, options: col.options ?? [] };
		if (col.type === 'datetime') return { kind: 'text', value, placeholder: 'e.g. 2026-12-16 14:30' };
		if (col.type === 'money' || col.type === 'number') return { kind: 'number', value };
		if (col.type === 'date' || col.type === 'longtext') return { kind: col.type, value };
		return { kind: 'text', value };
	};
	const commit = async (r: number, c: number, text: string) => {
		const job = jobs[r];
		const col = columns[c];
		if (!job || !col) return;
		const { value, error: bad } = toInput(col, text, statusCode);
		if (bad) return toastError(bad);
		try {
			await update({ id: job.id, [col.key]: value } as { id: string } & JobInput).unwrap();
		} catch (e) {
			toastError(apiErrorMessage(e));
		}
	};
	const cell = (r: number, c: number): GridCell => {
		const job = jobs[r];
		const col = columns[c];
		return { text: job && col ? cellText(job, col) : '', style: col?.key === 'jobNumber' ? { b: true } : undefined };
	};
	const openJob = (r: number) =>
		jobs[r] &&
		Alert.alert(`${jobs[r].jobNumber}`, jobs[r].contactName ?? undefined, [
			{ text: 'Open the job', onPress: () => router.push(`/aftersales/job/${jobs[r].id}` as Href) },
			{ text: 'Cancel', style: 'cancel' },
		]);
	return (
		<Page scroll={false}>
			<PageHeading title="Maintenance jobs (live)" subtitle={canEdit ? 'Every job, like the Maintenance Sheet. Tap a cell, then tap it again to change it; changes go to the Google Sheet too.' : 'Every job, like the Maintenance Sheet.'} />
			<View style={{ flex: 1, gap: 10 }}>
				<View style={{ flexDirection: 'row', gap: 8, alignItems: 'center' }}>
					<View style={{ flex: 1 }}>
						<SearchBox value={search} onChangeText={setSearch} placeholder="Search jobs" />
					</View>
				</View>
				<View style={{ flexDirection: 'row', gap: 8, alignItems: 'center', flexWrap: 'wrap' }}>
					<Segmented label="Sort" size="sm" value={sort} onChange={(v) => (setSort(v), setLimit(PAGE))} options={[{ value: 'newest', label: 'Newest' }, { value: 'oldest', label: 'Oldest' }, { value: 'updated', label: 'Updated' }]} />
					<Button title="Excel" size="sm" variant="outline" icon={<Download size={14} color={colors.textPrimary} />} loading={downloading === 'xlsx'} onPress={() => void download('xlsx')} />
					<Button title="CSV" size="sm" variant="outline" icon={<Download size={14} color={colors.textPrimary} />} loading={downloading === 'csv'} onPress={() => void download('csv')} />
					{canEdit ? <Button title="Upload" size="sm" variant="outline" icon={<Upload size={14} color={colors.textPrimary} />} onPress={() => setImporting(true)} /> : null}
				</View>
				{sheet ? (
					<Pressable onPress={() => setShowSync(true)} accessibilityRole="button" accessibilityLabel="Google Sheets sync" style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
						<View style={{ width: 8, height: 8, borderRadius: 4, backgroundColor: live && !sheet.lastError ? colors.success : sheet.lastError ? colors.error : colors.textTertiary }} />
						<Text tone="secondary" size={12} style={{ flex: 1 }} numberOfLines={2}>
							{live ? `Google Sheet${sheet.spreadsheetName ? ` "${sheet.spreadsheetName}"` : ''} · ${sheet.lastPullAt ? `synced ${when(sheet.lastPullAt)}` : 'not synced yet'}${sheet.waitingToPush ? ` · ${sheet.waitingToPush} waiting to go` : ''}${sheet.lastError ? ` · ${sheet.lastError}` : ''}` : canEdit ? 'Not linked to a Google Sheet yet · tap to link it' : 'Not linked to a Google Sheet'}
						</Text>
						{live && canEdit ? <Button title="Sync" size="sm" variant="ghost" icon={<RefreshCw size={14} color={colors.textPrimary} />} loading={syncing} onPress={() => void syncNow()} /> : null}
					</Pressable>
				) : null}
				{conflictList.length ? (
					<View style={{ flexDirection: 'row', alignItems: 'center', gap: 8, padding: 10, borderRadius: 10, borderWidth: 1, borderColor: colors.warning }}>
						<Text size={12} style={{ flex: 1 }}>
							{conflictList.length} {conflictList.length === 1 ? 'job was' : 'jobs were'} changed in both the app and the Google Sheet. They wait out of the sync until you pick which to keep.
						</Text>
						<Button title="Review" size="sm" onPress={() => setShowConflicts(true)} />
					</View>
				) : null}
				{isError ? (
					<EmptyState title="The sheet isn't available" message="Check your connection and try again." action={<Button title="Try again" variant="outline" onPress={() => refetch()} />} />
				) : isLoading || !opts ? (
					<Skeleton style={{ flex: 1 }} />
				) : (
					<View style={{ flex: 1, opacity: isFetching && !isLoading ? 0.85 : 1 }}>
						<SpreadsheetGrid
							columns={columns.map((c) => ({ id: String(c.key), label: c.header, width: widthOf(c) }))}
							rowCount={jobs.length}
							rowKey={(r) => jobs[r].id}
							cell={cell}
							editor={editorFor}
							onCommit={commit}
							onRowPress={openJob}
							onEndReached={jobs.length < total && !isFetching ? () => setLimit(limit + PAGE) : undefined}
							footer={jobs.length < total ? <Text tone="tertiary" size={12}>{isFetching ? 'Loading more…' : `${jobs.length} of ${total} · scroll for more`}</Text> : null}
							extraData={jobs}
						/>
						<SheetTabs tabs={TABS.map((t) => ({ value: t.value, label: t.label, count: t.value === tab ? total : undefined }))} value={tab} onChange={(v) => (setTab(v), setLimit(PAGE))} />
					</View>
				)}
			</View>
			{importing ? <ImportJobsSheet onClose={() => setImporting(false)} /> : null}
			{showSync && sheet ? <SheetSyncSheet status={sheet} canEdit={canEdit} syncing={syncing} onSync={() => void syncNow()} onClose={() => setShowSync(false)} /> : null}
			{showConflicts ? <Conflicts conflicts={conflictList} canEdit={canEdit} columns={columns} onClose={() => setShowConflicts(false)} /> : null}
		</Page>
	);
}

const show = (v: unknown) => (v === null || v === undefined || v === '' ? '(empty)' : String(v));

/** Jobs changed in both the app and the Google Sheet: keep one version (web: ConflictsModal). */
function Conflicts({ conflicts, canEdit, columns, onClose }: { conflicts: SheetConflict[]; canEdit: boolean; columns: JobColumn[]; onClose: () => void }) {
	const { colors } = useTheme();
	const [resolve, { isLoading, originalArgs }] = useResolveSheetConflictMutation();
	const header = (k: string) => columns.find((c) => c.key === k)?.header ?? k;
	const pick = async (c: SheetConflict, keep: 'app' | 'sheet') => {
		try {
			await resolve({ id: c.id, keep }).unwrap();
			toastSuccess(`${c.jobNumber}: kept the ${keep === 'app' ? "app's" : "sheet's"} version`);
		} catch (e) {
			toastError(apiErrorMessage(e));
		}
	};
	return (
		<Sheet visible onClose={onClose} title="Changed in both places" maxHeight="92%">
			<View style={{ padding: 16, gap: 14 }}>
				{conflicts.length === 0 ? <Text tone="secondary">Nothing left to review.</Text> : null}
				{conflicts.map((c) => (
					<View key={c.id} style={{ borderWidth: 1, borderColor: colors.border, borderRadius: 10, padding: 12, gap: 8 }}>
						<Text weight="semibold">
							{c.jobNumber}
							{c.contactName ? ` · ${c.contactName}` : ''}
						</Text>
						{Object.entries(c.fields).map(([k, f]) => (
							<View key={k} style={{ gap: 2 }}>
								<Text tone="tertiary" size={12}>
									{header(k)}
								</Text>
								<Text size={13}>Sheet: {show(f.sheet)}</Text>
								<Text size={13}>App: {show(f.app)}</Text>
							</View>
						))}
						{canEdit ? (
							<View style={{ flexDirection: 'row', gap: 8 }}>
								<Button title="Keep the sheet's" size="sm" variant="outline" style={{ flex: 1 }} loading={isLoading && originalArgs?.id === c.id && originalArgs.keep === 'sheet'} onPress={() => void pick(c, 'sheet')} />
								<Button title="Keep the app's" size="sm" style={{ flex: 1 }} loading={isLoading && originalArgs?.id === c.id && originalArgs.keep === 'app'} onPress={() => void pick(c, 'app')} />
							</View>
						) : null}
					</View>
				))}
			</View>
		</Sheet>
	);
}
