import React, { useEffect, useState } from 'react';
import { Pressable, View } from 'react-native';
import { router, useLocalSearchParams } from 'expo-router';
import { Download, SlidersHorizontal } from 'lucide-react-native';
import { usePrivilege } from '@/contexts/PrivilegeContext';
import { useApiError } from '@/hooks/useApiError';
import { useAppSelector } from '@/store/store';
import { apiBaseUrl } from '@/utils/apiBase';
import { useGetAfterSalesOptionsQuery, useGetJobEventsQuery, useGetVisitLogQuery, type VisitLogArgs, type VisitLogRow } from '@/store/services/aftersalesApi';
import { lagosToday } from '@/store/services/visitPlansApi';
import { addDays } from '@/utils/fieldActivity';
import { shareDownload } from '@/lib/exportSheet';
import { toastError } from '@/lib/toast';
import { useTheme } from '@/theme/ThemeContext';
import Page, { PageHeading } from '@/components/shell/Page';
import { AccessRestricted } from '@/components/ui/StatePanel';
import { Card, EmptyState, ListRow, Pager, SearchBox, Segmented, Select, Stat, StatGrid, Tag, type TagTone } from '@/components/ui/kit';
import Button from '@/components/ui/Button';
import DatePicker from '@/components/ui/DatePicker';
import Sheet from '@/components/ui/Sheet';
import Skeleton from '@/components/ui/Skeleton';
import Text from '@/components/ui/Text';
import { JobStatusBadge, when } from '@/components/features/aftersales/AfterSalesUi';

const KIND_LABEL: Record<string, string> = {
	created: 'Job logged',
	edited: 'Details changed',
	assigned: 'Assigned',
	status: 'Status changed',
	troubleshoot: 'RMC call',
	accepted: 'Accepted',
	check_in: 'Check-in',
	diagnosis: 'Diagnosis',
	repair: 'Repair',
	test: 'Test',
	confirm: 'Customer sign-off',
	close: 'Report / pending',
	review: 'RMC review',
	closed: 'Closed',
	visit_check: 'Customer call',
	photo: 'Photo added',
	photo_removed: 'Photo removed',
	deleted: 'Removed',
	sheet: 'From the sheet',
};
const kindLabel = (k: string) => KIND_LABEL[k] ?? k.replace(/_/g, ' ').replace(/^\w/, (c) => c.toUpperCase());
const onSite = (m: number | null) => (m == null ? null : m < 60 ? `${m} min on site` : `${Math.floor(m / 60)} h ${m % 60} min on site`);
const hm = (iso: string | null) => (iso ? new Date(iso).toLocaleTimeString('en-GB', { hour: '2-digit', minute: '2-digit', hour12: false, timeZone: 'Africa/Lagos' }) : null);
const REVIEW = [
	{ value: '', label: 'Any review' },
	{ value: 'waiting', label: 'Waiting for review' },
	{ value: 'approved', label: 'Approved' },
	{ value: 'sent_back', label: 'Sent back / more info' },
	{ value: 'none', label: 'Not reviewed' },
];
const VERIFY = [
	{ value: '', label: 'Any verification' },
	{ value: 'to_check', label: 'Not called yet' },
	{ value: 'confirmed', label: 'Confirmed' },
	{ value: 'not_confirmed', label: 'Not confirmed' },
	{ value: 'unreachable', label: "Couldn't reach" },
	{ value: 'disputed', label: 'Disputed' },
];
const reviewTone = (s?: string): TagTone | undefined => (s === 'waiting' ? 'warn' : s === 'approved' ? 'success' : s ? 'error' : undefined);
const verifyTone = (v: VisitLogRow['verification']): TagTone | undefined => (v.dispute || v.state === 'not_confirmed' ? 'error' : v.state === 'confirmed' ? 'success' : v.state === 'unreachable' ? 'warn' : undefined);

/** Activity (web: app/aftersales/activity): every engineer's visit, and Changes, the audit of every change on jobs. */
export default function AfterSalesActivity() {
	const params = useLocalSearchParams<{ view?: string }>();
	const { canAccess } = usePrivilege();
	const [view, setView] = useState<'visits' | 'changes'>(params.view === 'changes' ? 'changes' : 'visits');
	if (!canAccess('afterSalesActivity', 'view')) return <AccessRestricted />;
	return (
		<Page>
			<PageHeading title="Activity" subtitle={view === 'visits' ? 'Every visit the engineers logged: open one for its photos, notes, the customer’s word and the map, and review or verify it there.' : 'Everything that happened on After Sales jobs, newest first.'} />
			<View style={{ gap: 12 }}>
				<Segmented
					label="Show"
					stretch
					value={view}
					onChange={setView}
					options={[
						{ value: 'visits', label: 'Visits' },
						{ value: 'changes', label: 'Changes' },
					]}
				/>
				{view === 'visits' ? <Visits /> : <ChangesLog />}
			</View>
		</Page>
	);
}

function Visits() {
	const { colors } = useTheme();
	const token = useAppSelector((s) => (s as { auth?: { token?: string | null } }).auth?.token);
	const today = lagosToday();
	const [typed, setTyped] = useState('');
	const [search, setSearch] = useState('');
	const [engineerId, setEngineerId] = useState('');
	const [region, setRegion] = useState('');
	const [taskType, setTaskType] = useState('');
	const [review, setReview] = useState('');
	const [verify, setVerify] = useState('');
	const [from, setFrom] = useState(() => addDays(today, -6));
	const [to, setTo] = useState(today);
	const [page, setPage] = useState(1);
	const [busy, setBusy] = useState<'' | 'xlsx' | 'csv'>('');
	const [filtering, setFiltering] = useState(false);
	useEffect(() => {
		const t = setTimeout(() => (setSearch(typed.trim()), setPage(1)), 300);
		return () => clearTimeout(t);
	}, [typed]);
	const options = useGetAfterSalesOptionsQuery().data?.data;
	const args: VisitLogArgs = {
		engineerId: engineerId || undefined,
		region: region || undefined,
		taskType: taskType || undefined,
		review: (review || undefined) as VisitLogArgs['review'],
		verify: (verify || undefined) as VisitLogArgs['verify'],
		search: search || undefined,
		from: from || undefined,
		to: to || undefined,
	};
	const { data, isLoading, isFetching, isError, error } = useGetVisitLogQuery({ ...args, page, limit: 30 });
	useApiError(isError, error, "Couldn't load the visits.");
	const rows = data?.data ?? [];
	const t = data?.totals;
	const set = (fn: (v: string) => void) => (v: string) => (fn(v), setPage(1));
	const download = async (format: 'xlsx' | 'csv') => {
		setBusy(format);
		try {
			const q = new URLSearchParams(Object.entries({ format, ...args }).filter(([, v]) => v) as [string, string][]).toString();
			await shareDownload(`${apiBaseUrl()}/api/v1/aftersales/activity/visits/export?${q}`, token, `aftersales-visits-${from}-to-${to}.${format}`);
		} catch (e) {
			toastError(e instanceof Error ? e.message : "Couldn't create the export");
		} finally {
			setBusy('');
		}
	};
	const filters = [engineerId, region, taskType, review, verify].filter(Boolean).length;
	return (
		<View style={{ gap: 12 }}>
			<SearchBox value={typed} onChangeText={setTyped} placeholder="Customer, phone, job number, engineer or address" />
			<View style={{ flexDirection: 'row', gap: 8 }}>
				<Button title={filters ? `Filters (${filters})` : 'Filters'} variant="outline" size="sm" icon={<SlidersHorizontal size={16} color={colors.textPrimary} />} onPress={() => setFiltering(true)} style={{ flex: 1 }} />
				<Button title="Excel" variant="outline" size="sm" icon={<Download size={16} color={colors.textPrimary} />} loading={busy === 'xlsx'} onPress={() => download('xlsx')} />
				<Button title="CSV" variant="outline" size="sm" loading={busy === 'csv'} onPress={() => download('csv')} />
			</View>
			<View style={{ flexDirection: 'row', gap: 10 }}>
				<View style={{ flex: 1 }}>
					<DatePicker label="From" value={from} max={to || undefined} onChange={(v) => (setFrom(v ?? ''), setPage(1))} />
				</View>
				<View style={{ flex: 1 }}>
					<DatePicker label="To" value={to} min={from || undefined} max={today} onChange={(v) => (setTo(v ?? ''), setPage(1))} />
				</View>
			</View>
			<StatGrid>
				<Stat label="Visits" value={(t?.visits ?? 0).toLocaleString()} hint={t ? `${t.engineers} engineer${t.engineers === 1 ? '' : 's'}` : undefined} />
				<Stat label="Average time on site" value={t?.avgMinutesOnSite == null ? '—' : onSite(t.avgMinutesOnSite)!.replace(' on site', '')} hint="Check-in to check-out" />
				{/* Tap to show only these (again to show every visit), as on the web. */}
				<Pressable accessibilityRole="button" accessibilityState={{ selected: review === 'waiting' }} onPress={() => set(setReview)(review === 'waiting' ? '' : 'waiting')}>
					<Stat label="Waiting for review" value={(t?.waitingReview ?? 0).toLocaleString()} tone={t?.waitingReview ? 'warn' : undefined} hint={review === 'waiting' ? 'Showing these · tap for all' : 'Tap to show these'} />
				</Pressable>
				<Pressable accessibilityRole="button" accessibilityState={{ selected: verify === 'to_check' }} onPress={() => set(setVerify)(verify === 'to_check' ? '' : 'to_check')}>
					<Stat label="Not verified with the customer" value={(t?.toVerify ?? 0).toLocaleString()} hint={verify === 'to_check' ? 'Showing these · tap for all' : t?.disputed ? `${t.disputed} disputed` : 'Tap to show these'} tone={t?.disputed ? 'warn' : undefined} />
				</Pressable>
			</StatGrid>
			{isLoading ? (
				[0, 1, 2, 3].map((i) => <Skeleton key={i} style={{ height: 70 }} />)
			) : rows.length === 0 ? (
				<EmptyState title={filters || search ? 'No visits match' : 'No visits in these dates'} message={filters || search ? 'Try other filters.' : 'Visits show here once an engineer checks in at a customer.'} />
			) : (
				<Card>
					<View style={{ opacity: isFetching ? 0.7 : 1 }}>
						{rows.map((v, i) => (
							<ListRow
								key={v.id}
								last={i === rows.length - 1}
								onPress={() => router.push(`/aftersales/job/${v.id}`)}
								title={`${v.customer || 'Customer'} · ${v.jobNumber}`}
								subtitle={[v.engineer, v.taskType, v.region, v.metWith ? `met ${v.metWith}` : null].filter(Boolean).join(' · ')}
								meta={
									<View style={{ gap: 4 }}>
										<Text tone="tertiary" size={12}>
											{[`${when(v.checkedInAt)}${v.checkedOutAt ? ` – ${hm(v.checkedOutAt)}` : ''}`, onSite(v.minutesOnSite), v.photos ? `${v.photos} photo${v.photos === 1 ? '' : 's'}` : 'No photos', v.customerConfirmed ? `Signed off${v.customerRating ? ` ${v.customerRating}/5` : ''}` : null].filter(Boolean).join(' · ')}
										</Text>
										<View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 6 }}>
											{v.review ? <Tag text={v.review.label} tone={reviewTone(v.review.state)} /> : null}
											<Tag text={v.verification.dispute ? 'Disputed' : v.verification.label} tone={verifyTone(v.verification)} />
										</View>
									</View>
								}
								right={<JobStatusBadge status={v.status} />}
							/>
						))}
					</View>
				</Card>
			)}
			{(data?.pagination.totalPages ?? 1) > 1 ? <Pager page={page} pages={data!.pagination.totalPages} onChange={setPage} /> : null}
			<Text tone="tertiary" size={12}>
				Dates are the day the engineer checked in. The download has one row a visit with every detail, for the filters above.
			</Text>
			{filtering ? (
				<Sheet visible onClose={() => setFiltering(false)} title="Filter visits" maxHeight="90%">
					<View style={{ padding: 16, gap: 12 }}>
						<Select label="Engineer" value={engineerId} onChange={set(setEngineerId)} options={[{ value: '', label: 'Every engineer' }, ...(options?.staff ?? []).map((s) => ({ value: s.id, label: s.name }))]} />
						<Select label="Region" value={region} onChange={set(setRegion)} options={[{ value: '', label: 'Every region' }, ...(options?.regions ?? []).map((r) => ({ value: r, label: r }))]} />
						<Select label="Task type" value={taskType} onChange={set(setTaskType)} options={[{ value: '', label: 'Every task' }, ...(options?.taskTypes ?? []).map((r) => ({ value: r, label: r }))]} />
						<Select label="Review" value={review} onChange={set(setReview)} options={REVIEW} />
						<Select label="Verification" value={verify} onChange={set(setVerify)} options={VERIFY} />
						<View style={{ flexDirection: 'row', gap: 10 }}>
							<Button title="Clear" variant="outline" onPress={() => (setEngineerId(''), setRegion(''), setTaskType(''), setReview(''), setVerify(''), setPage(1))} style={{ flex: 1 }} />
							<Button title="Done" onPress={() => setFiltering(false)} style={{ flex: 1 }} />
						</View>
					</View>
				</Sheet>
			) : null}
		</View>
	);
}

function ChangesLog() {
	const { colors } = useTheme();
	const [search, setSearch] = useState('');
	const [query, setQuery] = useState('');
	const [actorId, setActorId] = useState('');
	const [kind, setKind] = useState('');
	const [from, setFrom] = useState('');
	const [to, setTo] = useState('');
	const [page, setPage] = useState(1);
	useEffect(() => {
		const t = setTimeout(() => (setQuery(search.trim()), setPage(1)), 300);
		return () => clearTimeout(t);
	}, [search]);
	const staff = useGetAfterSalesOptionsQuery().data?.data.staff ?? [];
	const { data, isLoading, isFetching, isError, error } = useGetJobEventsQuery({ search: query || undefined, actorId: actorId || undefined, kind: kind || undefined, from: from || undefined, to: to || undefined, page, limit: 30 });
	useApiError(isError, error, "Couldn't load the activity.");
	const rows = data?.data ?? [];
	const filtered = Boolean(query || actorId || kind || from || to);
	const reset = (fn: () => void) => (fn(), setPage(1));
	return (
		<View style={{ gap: 12 }}>
			<SearchBox value={search} onChangeText={setSearch} placeholder="Search job number, customer, person or words" />
			<Select label="Person" value={actorId} onChange={(v) => reset(() => setActorId(v))} options={[{ value: '', label: 'Everyone' }, ...staff.map((s) => ({ value: s.id, label: s.name }))]} />
			<Select label="What" value={kind} onChange={(v) => reset(() => setKind(v))} options={[{ value: '', label: 'Everything' }, ...(data?.kinds ?? []).map((k) => ({ value: k, label: kindLabel(k) }))]} />
			<View style={{ flexDirection: 'row', gap: 10 }}>
				<View style={{ flex: 1 }}>
					<DatePicker label="From" value={from} max={to || undefined} onChange={(v) => reset(() => setFrom(v ?? ''))} />
				</View>
				<View style={{ flex: 1 }}>
					<DatePicker label="To" value={to} min={from || undefined} onChange={(v) => reset(() => setTo(v ?? ''))} />
				</View>
			</View>
			{filtered ? <Button title="Clear filters" variant="ghost" size="sm" onPress={() => reset(() => (setSearch(''), setActorId(''), setKind(''), setFrom(''), setTo('')))} /> : null}
			{isError ? (
				<EmptyState title="Activity isn't available" message="Check your connection and try again." />
			) : isLoading ? (
				[0, 1, 2, 3].map((i) => <Skeleton key={i} style={{ height: 50 }} />)
			) : rows.length === 0 ? (
				<EmptyState title={filtered ? 'Nothing matches' : 'Nothing has happened yet'} message={filtered ? 'Try other filters.' : 'Job changes show up here as they happen.'} />
			) : (
				<Card>
					{rows.map((e, i) => (
						<View key={e.id} style={{ paddingVertical: 10, gap: 2, borderTopWidth: i ? 1 : 0, borderColor: colors.border, opacity: isFetching ? 0.7 : 1 }}>
							<Text size={14}>
								<Text weight="semibold" tone="orange" onPress={() => router.push(`/aftersales/job/${e.jobId}`)}>
									{e.jobNumber}
								</Text>
								{e.contactName ? ` · ${e.contactName}` : ''} · {e.message}
							</Text>
							<Text tone="tertiary" size={12}>
								{[kindLabel(e.kind), e.actorName, when(e.createdAt)].filter(Boolean).join(' · ')}
							</Text>
						</View>
					))}
				</Card>
			)}
			{(data?.pagination.totalPages ?? 1) > 1 ? <Pager page={page} pages={data!.pagination.totalPages} onChange={setPage} /> : null}
		</View>
	);
}
