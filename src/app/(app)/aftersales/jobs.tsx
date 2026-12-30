import React, { useEffect, useState } from 'react';
import { Pressable, ScrollView, View } from 'react-native';
import { router, useLocalSearchParams, type Href } from 'expo-router';
import { ChevronRight, ClipboardList, Download, Plus, SlidersHorizontal } from 'lucide-react-native';
import { usePrivilege } from '@/contexts/PrivilegeContext';
import { useApiError } from '@/hooks/useApiError';
import { useGetAfterSalesOptionsQuery, useGetJobsQuery, type DashboardGroup, type Job, type JobListView, type JobStatus } from '@/store/services/aftersalesApi';
import { seesServiceRequests } from '@/utils/permissionModules';
import { useTheme } from '@/theme/ThemeContext';
import Page, { PageHeading } from '@/components/shell/Page';
import { AccessRestricted } from '@/components/ui/StatePanel';
import { Card, Chip, EmptyState, Pager, SearchBox, Segmented, Select } from '@/components/ui/kit';
import Button from '@/components/ui/Button';
import DatePicker from '@/components/ui/DatePicker';
import Sheet from '@/components/ui/Sheet';
import Skeleton from '@/components/ui/Skeleton';
import Text from '@/components/ui/Text';
import JobFormSheet from '@/components/features/aftersales/JobFormSheet';
import KoolSpaceWaiting from '@/components/features/koolspace/KoolSpaceWaiting';
import { useGetKsWaitingQuery } from '@/store/services/koolspaceApi';
import { CallCommentSheet, ComponentsSheet, EngineerRatingSheet, JobReportSheet, PhotoDownloadSheet, Stars } from '@/components/features/aftersales/JobListSheets';
import { JobStatusBadge, Picks, Pill, Tick, day, when } from '@/components/features/aftersales/AfterSalesUi';

const PAGE_SIZE = 25;
// Statuses, plus the dashboard's views (overdue, on PAR). Several can be picked: jobs matching any of them show.
type ChipValue = JobStatus | JobListView;
const STATUS_CHIPS: { value: ChipValue; label: string }[] = [
	{ value: 'open', label: 'Open' },
	{ value: 'new', label: 'New' },
	{ value: 'assigned', label: 'Assigned' },
	{ value: 'accepted', label: 'Accepted' },
	{ value: 'in_progress', label: 'In progress' },
	{ value: 'pending_review', label: 'Awaiting review' },
	{ value: 'pending', label: 'Pending' },
	{ value: 'overdue', label: 'Overdue' },
	{ value: 'parOpen', label: 'On PAR' },
	{ value: 'completed', label: 'Completed' },
];
// The dashboard's sheet-style groups, opened from its tiles.
const GROUPS: Record<string, JobStatus[]> = {
	groupNew: ['new', 'assigned'],
	groupProgress: ['accepted', 'in_progress', 'pending_review'],
	groupPending: ['pending', 'awaiting_customer', 'awaiting_payment', 'rework'],
	groupDone: ['completed', 'closed'],
};
const STATUS_GROUPS: Record<string, string> = { groupNew: 'New', groupProgress: 'In progress', groupPending: 'Pending', groupDone: 'Completed' };
const GROUP_LABEL: Record<string, string> = { groupNew: 'New (sheet)', groupProgress: 'In progress (sheet)', groupPending: 'Pending (sheet)', groupDone: 'Completed (sheet)', unassigned: 'Unassigned' };
const DASHBOARD_GROUP: Record<string, string> = { open: 'Open', new: 'New', inProgress: 'In progress', pending: 'Pending', completed: 'Completed' };
const anyOfPicks = (picks: string[]) => [...new Set(picks.flatMap((p) => GROUPS[p] ?? [p as ChipValue]))];

/** The engineer's newest visit note, else their latest update line (web: commentOf). */
const commentOf = (j: Job) => {
	const notes: { text: string | null | undefined; at: string | null | undefined }[] = [
		{ text: j.workSummary, at: j.submittedAt ?? j.checkedOutAt },
		{ text: j.testNotes, at: j.testedAt },
		{ text: j.repairNotes, at: j.repairedAt },
		{ text: j.diagnosis, at: j.diagnosedAt },
		{ text: j.visitForm?.visitNotes, at: j.checkedInAt },
		...Object.values(j.customSteps ?? {})
			.filter((s) => !s.by || !j.engineerId || s.by === j.engineerId)
			.map((s) => ({ text: s.notes, at: s.at })),
	];
	const newest = notes.filter((n) => n.text?.trim()).sort((a, b) => new Date(b.at ?? 0).getTime() - new Date(a.at ?? 0).getTime())[0];
	if (newest?.text) return newest.text.trim();
	const name = j.engineerName?.trim().toLowerCase();
	if (!name) return null;
	const mine = (j.updates ?? '')
		.split('\n')
		.map((l) => l.trim())
		.filter((l) => l.toLowerCase().includes(` ${name}:`))
		.pop();
	return mine ? mine.slice(mine.toLowerCase().indexOf(` ${name}:`) + name.length + 2).trim() || null : null;
};
const CALL_OUTCOME: Record<string, string> = { resolved_remotely: 'Resolved on the phone', visit_required: 'Visit needed', awaiting_customer: 'Waiting for the customer', awaiting_payment: 'Waiting for payment', escalated: 'Escalated' };
const callCommentOf = (j: Job) => (j.troubleshoot ? [CALL_OUTCOME[j.troubleshoot.outcome] ?? j.troubleshoot.outcome, j.troubleshoot.notes].filter(Boolean).join(': ') : null);
const param = (v: string | string[] | undefined) => (Array.isArray(v) ? (v[0] ?? '') : (v ?? ''));

/**
 * Service requests (web: app/aftersales/jobs): every service request, from logging and assignment to
 * closure, with the web's filters, comments, ratings, components needed and downloads. The dashboard's
 * tiles open it narrowed (status, view, region, rmcId, from / to, group, par).
 */
export default function ServiceRequests() {
	const { colors } = useTheme();
	const { canAccess, canAction } = usePrivilege();
	const canView = seesServiceRequests(canAccess);
	const canCreate = canAccess('jobs', 'create');
	const canMoreFilters = canAction('jobs', 'job_filters');
	const canEditComponents = canAction('jobs', 'components_needed_edit');
	const canRate = canAction('jobs', 'rate_engineer');
	const params = useLocalSearchParams<{ status?: string; view?: string; region?: string; rmcId?: string; from?: string; to?: string; group?: string; par?: string; deal?: string }>();
	const view = param(params.view);
	const [search, setSearch] = useState('');
	const [query, setQuery] = useState('');
	const [picks, setPicks] = useState<string[]>(() => {
		const first = view === 'par' || view === 'koolspace' ? '' : view || param(params.status);
		return first ? first.split(',') : [];
	});
	// KoolSpace: deals waiting for installation (from KoolSpace), here among the service requests (no tab of their own).
	const [koolspace, setKoolspace] = useState(view === 'koolspace');
	const ksCount = useGetKsWaitingQuery('AFTER_SALES', { skip: !canView, pollingInterval: 120_000 }).data?.data.length ?? 0;
	const [region, setRegion] = useState(param(params.region));
	const [rmcId, setRmcId] = useState(param(params.rmcId));
	const [engineerId, setEngineerId] = useState('');
	const [taskType, setTaskType] = useState('');
	const [par, setPar] = useState(view === 'par' || param(params.par) === '1');
	const [from, setFrom] = useState(param(params.from));
	const [to, setTo] = useState(param(params.to));
	const [group, setGroup] = useState(DASHBOARD_GROUP[param(params.group)] ? param(params.group) : '');
	// More filters: logged between two days, the sheet's statuses and pending reasons.
	const [logged, setLogged] = useState({ from: '', to: '' });
	const [groups, setGroups] = useState<string[]>([]);
	const [reasons, setReasons] = useState<string[]>([]);
	const [components, setComponents] = useState<string[]>([]);
	const [escalatedFrom, setEscalatedFrom] = useState<string[]>([]);
	const [page, setPage] = useState(1);
	const [filters, setFilters] = useState(false);
	const [adding, setAdding] = useState(false);
	const [reporting, setReporting] = useState(false);
	const [downloading, setDownloading] = useState(false);
	const [commenting, setCommenting] = useState<Job | null>(null);
	const [ratingJob, setRatingJob] = useState<Job | null>(null);
	const [componentsJob, setComponentsJob] = useState<Job | null>(null);
	// The web's table by default (scroll sideways for every column); cards to read one job at a glance.
	const [layout, setLayout] = useState<'table' | 'cards'>('table');
	useEffect(() => {
		const t = setTimeout(() => (setQuery(search.trim()), setPage(1)), 300);
		return () => clearTimeout(t);
	}, [search]);
	const opts = useGetAfterSalesOptionsQuery(undefined, { skip: !canView }).data?.data;
	const loggedParam = logged.from ? [logged.to && logged.to !== logged.from ? `${logged.from}..${logged.to}` : logged.from] : undefined;
	const { data, isLoading, isFetching, isError, error, refetch } = useGetJobsQuery(
		{
			search: query || undefined,
			anyOf: anyOfPicks([...picks, ...(canMoreFilters ? groups : [])]) as ChipValue[],
			...(canMoreFilters ? { dates: loggedParam, pendingReason: reasons.length ? reasons : undefined } : {}),
			region: region || undefined,
			rmcId: rmcId || undefined,
			engineerId: engineerId || undefined,
			taskType: taskType || undefined,
			component: components.length ? components : undefined,
			escalatedFrom: escalatedFrom.length ? escalatedFrom : undefined,
			from: from || undefined,
			to: to || undefined,
			group: (group || undefined) as DashboardGroup | undefined,
			par: par || undefined,
			sort: 'newest',
			page,
			limit: PAGE_SIZE,
		},
		{ skip: !canView, pollingInterval: 60_000 },
	);
	useApiError(isError, error, "Couldn't load the jobs.");
	if (!canView) return <AccessRestricted />;
	const rows = data?.data ?? [];
	const total = data?.pagination.total ?? 0;
	const staff = (opts?.staff ?? []).map((s) => ({ value: s.id, label: s.name }));
	const moreOn = canMoreFilters && Boolean(logged.from || groups.length || reasons.length);
	const filtersOn = [region, rmcId, engineerId, taskType, par, components.length, escalatedFrom.length].filter(Boolean).length + (moreOn ? 1 : 0);
	const filtered = Boolean(query || picks.length || filtersOn || from || to || group);
	const reset = (fn: () => void) => (fn(), setPage(1));
	const togglePick = (v: string) => reset(() => setPicks((p) => (p.includes(v) ? p.filter((x) => x !== v) : [...p, v])));
	const shortDay = (ymd: string) => day(ymd);
	return (
		<Page>
			<PageHeading title="Service requests" subtitle="Service requests from logging and assignment to closure." right={canCreate ? <Button title="Log a job" size="sm" icon={<Plus size={15} color="#fff" />} onPress={() => setAdding(true)} /> : undefined} />
			<View style={{ gap: 10 }}>
				<View style={{ flexDirection: 'row', gap: 8 }}>
					<Button title="Download report" size="sm" variant="outline" icon={<Download size={14} color={colors.textPrimary} />} onPress={() => setReporting(true)} style={{ flex: 1 }} />
					<Button title="Download photos" size="sm" variant="outline" icon={<Download size={14} color={colors.textPrimary} />} onPress={() => setDownloading(true)} style={{ flex: 1 }} />
				</View>
				<SearchBox value={search} onChangeText={setSearch} placeholder="Search job number, customer, phone, engineer, request ID or address" />
				<View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 6 }} accessibilityLabel="Status (pick several)">
					<Chip label="All" on={!picks.length && !koolspace} onPress={() => reset(() => (setPicks([]), setKoolspace(false)))} />
					{picks
						.filter((p) => GROUP_LABEL[p])
						.map((p) => (
							<Chip key={p} label={GROUP_LABEL[p]} on onPress={() => togglePick(p)} />
						))}
					{from || to ? <Chip label={`Logged ${from ? shortDay(from) : '…'} – ${to ? shortDay(to) : '…'} ×`} on onPress={() => reset(() => (setFrom(''), setTo('')))} /> : null}
					{group ? <Chip label={`Dashboard: ${DASHBOARD_GROUP[group]} ×`} on onPress={() => reset(() => setGroup(''))} /> : null}
					{STATUS_CHIPS.map((c) => (
						<Chip key={c.value} label={c.label} on={!koolspace && picks.includes(c.value)} onPress={() => (setKoolspace(false), togglePick(c.value))} />
					))}
					{ksCount > 0 || koolspace ? <Chip label={`KoolSpace${ksCount ? ` (${ksCount})` : ''}`} on={koolspace} onPress={() => reset(() => setKoolspace((k) => !k))} /> : null}
				</View>
				{koolspace ? (
					<KoolSpaceWaiting dept="AFTER_SALES" embedded marked={param(params.deal) || null} />
				) : (
				<>
				<View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
					<Segmented label="View" size="sm" value={layout} onChange={setLayout} options={[{ value: 'table', label: 'Table' }, { value: 'cards', label: 'Cards' }]} />
					<Text weight="semibold" style={{ flex: 1 }}>
						{total.toLocaleString('en-NG')} {total === 1 ? 'job' : 'jobs'}
						{isFetching && !isLoading ? <Text tone="tertiary" size={12}> · updating…</Text> : null}
					</Text>
					<Button title={filtersOn ? `Filters (${filtersOn})` : 'Filters'} size="sm" variant={filtersOn ? 'primary' : 'outline'} icon={<SlidersHorizontal size={14} color={filtersOn ? '#fff' : colors.textPrimary} />} onPress={() => setFilters(true)} />
				</View>
				{isError ? (
					<EmptyState icon={ClipboardList} title="Jobs aren’t available" message="Check your connection and try again." action={<Button title="Try again" variant="outline" onPress={() => refetch()} />} />
				) : isLoading ? (
					[0, 1, 2, 3].map((i) => <Skeleton key={i} style={{ height: 120 }} />)
				) : rows.length === 0 ? (
					<EmptyState
						icon={ClipboardList}
						title={filtered ? 'No jobs match' : 'No jobs yet'}
						message={filtered ? 'Try a different search or clear the filters.' : 'Log the first job, upload jobs from Excel on the web, or turn on the Google Sheets sync.'}
						action={!filtered && canCreate ? <Button title="Log a job" onPress={() => setAdding(true)} /> : undefined}
					/>
				) : layout === 'table' ? (
					<JobTable
						rows={rows}
						fetching={isFetching}
						canEditComponents={canEditComponents}
						canRate={canRate}
						onOpen={(j) => router.push(`/aftersales/job/${j.id}` as Href)}
						onComment={setCommenting}
						onRate={setRatingJob}
						onComponents={setComponentsJob}
					/>
				) : (
					rows.map((j) => (
						<JobRow
							key={j.id}
							j={j}
							canEditComponents={canEditComponents}
							canRate={canRate}
							onOpen={() => router.push(`/aftersales/job/${j.id}` as Href)}
							onComment={() => setCommenting(j)}
							onRate={() => setRatingJob(j)}
							onComponents={() => setComponentsJob(j)}
						/>
					))
				)}
				{(data?.pagination.totalPages ?? 1) > 1 ? <Pager page={page} pages={data!.pagination.totalPages} onChange={setPage} /> : null}
				</>
				)}
			</View>
			<Sheet visible={filters} onClose={() => setFilters(false)} title="Filters" maxHeight="94%">
				<View style={{ padding: 16, gap: 12 }}>
					<Select label="Region" value={region} onChange={(v) => reset(() => setRegion(v))} options={[{ value: '', label: 'All regions' }, ...(opts?.regions ?? []).map((r) => ({ value: r, label: r }))]} />
					<Select label="Engineer" value={engineerId} onChange={(v) => reset(() => setEngineerId(v))} options={[{ value: '', label: 'All engineers' }, ...staff]} />
					<Select label="RMC" value={rmcId} onChange={(v) => reset(() => setRmcId(v))} options={[{ value: '', label: 'All RMCs' }, ...staff]} />
					<Select label="Task type" value={taskType} onChange={(v) => reset(() => setTaskType(v))} options={[{ value: '', label: 'All task types' }, ...(opts?.taskTypes ?? []).map((r) => ({ value: r, label: r }))]} />
					{opts?.componentsNeeded?.length ? <Picks label="Components needed" values={components} options={opts.componentsNeeded.map((c) => ({ value: c, label: c }))} onChange={(v) => reset(() => setComponents(v))} hint="All components when none is picked" /> : null}
					{opts?.escalatedFrom?.length ? <Picks label="Escalated by" values={escalatedFrom} options={opts.escalatedFrom} onChange={(v) => reset(() => setEscalatedFrom(v))} hint="All departments when none is picked" /> : null}
					{canMoreFilters ? (
						<>
							<View style={{ flexDirection: 'row', gap: 10 }}>
								<View style={{ flex: 1 }}>
									<DatePicker label="Date logged, from" value={logged.from} max={logged.to || undefined} onChange={(v) => reset(() => setLogged((l) => ({ ...l, from: v ?? '' })))} />
								</View>
								<View style={{ flex: 1 }}>
									<DatePicker label="to" value={logged.to} min={logged.from || undefined} onChange={(v) => reset(() => setLogged((l) => ({ ...l, to: v ?? '' })))} />
								</View>
							</View>
							<Picks label="Status" values={groups} options={Object.entries(STATUS_GROUPS).map(([value, label]) => ({ value, label }))} onChange={(v) => reset(() => setGroups(v))} hint="Any status when none is picked" />
							{opts?.pendingReasons.length ? <Picks label="Pending reason" values={reasons} options={opts.pendingReasons.map((r) => ({ value: r, label: r }))} onChange={(v) => reset(() => setReasons(v))} hint="Any reason when none is picked" /> : null}
							{moreOn ? <Button title="Clear date, status and reason" size="sm" variant="ghost" onPress={() => reset(() => (setLogged({ from: '', to: '' }), setGroups([]), setReasons([])))} /> : null}
						</>
					) : null}
					<Tick label="Only PAR (unresolved or owing)" value={par} onChange={(v) => reset(() => setPar(v))} />
					<Button title="Done" onPress={() => setFilters(false)} />
				</View>
			</Sheet>
			{adding ? <JobFormSheet onClose={() => setAdding(false)} onSaved={(j) => router.push(`/aftersales/job/${j.id}` as Href)} /> : null}
			{reporting ? <JobReportSheet onClose={() => setReporting(false)} opts={opts} canMoreFilters={canMoreFilters} initial={{ region, taskType, engineerId, rmcId, components }} /> : null}
			{downloading ? <PhotoDownloadSheet onClose={() => setDownloading(false)} taskTypes={opts?.taskTypes ?? []} regions={opts?.regions ?? []} initial={{ taskType, region }} /> : null}
			{commenting ? <CallCommentSheet job={commenting} onClose={() => setCommenting(null)} /> : null}
			{ratingJob ? <EngineerRatingSheet job={ratingJob} onClose={() => setRatingJob(null)} /> : null}
			{componentsJob ? <ComponentsSheet job={componentsJob} options={opts?.componentsNeeded ?? []} onClose={() => setComponentsJob(null)} /> : null}
		</Page>
	);
}

/** One job as the web's table row shows it, as a card. Its actions don't open the job. */
function JobRow({ j, canEditComponents, canRate, onOpen, onComment, onRate, onComponents }: { j: Job; canEditComponents: boolean; canRate: boolean; onOpen: () => void; onComment: () => void; onRate: () => void; onComponents: () => void }) {
	const { colors } = useTheme();
	const del = Boolean(j.deletionPending);
	const call = callCommentOf(j);
	const note = commentOf(j);
	const seesRmc = 'rmcComment' in j;
	const rateable = canRate && Boolean(j.engineerId || j.engineerName);
	const action = (label: string, onPress: () => void) => (
		<Text size={12} weight="medium" style={{ color: colors.brandOrangeText }} onPress={onPress} accessibilityRole="button">
			{label}
		</Text>
	);
	const line = (label: string, children: React.ReactNode) => (
		<View style={{ flexDirection: 'row', gap: 8 }}>
			<Text tone="tertiary" size={12} style={{ width: 92 }}>
				{label}
			</Text>
			<View style={{ flex: 1, gap: 2 }}>{children}</View>
		</View>
	);
	return (
		<Pressable onPress={onOpen} accessibilityRole="button" style={{ padding: 12, gap: 8, borderRadius: 12, borderWidth: 1, borderColor: del ? colors.error : colors.border, backgroundColor: colors.surface }}>
			<View style={{ flexDirection: 'row', alignItems: 'flex-start', gap: 8 }}>
				<View style={{ flex: 1 }}>
					<Text weight="semibold" size={15} style={del ? { textDecorationLine: 'line-through', color: colors.textTertiary } : undefined}>
						{j.jobNumber} · {j.contactName || 'No name'}
					</Text>
					<Text tone="tertiary" size={12}>
						{[j.requestCode, j.customerPhone, `logged ${day(j.createdAt)}`].filter(Boolean).join(' · ')}
					</Text>
				</View>
				<View style={{ alignItems: 'flex-end', gap: 4 }}>
					{del ? <Pill text="Sent for deletion" color="#b91c1c" /> : <JobStatusBadge status={j.status} />}
					{j.parFlag ? <Pill text="PAR" color="#b45309" /> : null}
				</View>
			</View>
			{j.status === 'pending' && j.reasonIncomplete ? (
				<Text size={12} style={{ color: colors.warning }}>
					{j.reasonIncomplete}
				</Text>
			) : null}
			{line(
				'Issue',
				<Text tone="secondary" size={13}>
					{[j.productIssue, j.issueType].filter(Boolean).join(' · ') || '—'}
					{j.taskType ? <Text tone="tertiary" size={12}>{` · ${j.taskType}`}</Text> : null}
				</Text>,
			)}
			{line(
				'Engineer',
				<>
					{j.engineerName ? (
						<Text tone="secondary" size={13}>
							{j.engineerNames ?? j.engineerName}
						</Text>
					) : j.rmcName ? (
						<Text tone="secondary" size={13}>
							RMC: {j.rmcName} <Text size={12} style={{ color: colors.warning }}>· waiting for an engineer</Text>
						</Text>
					) : (
						<Text size={13} style={{ color: colors.warning }}>
							Not assigned
						</Text>
					)}
					{j.reassignment ? (
						<Text tone="tertiary" size={12}>
							{j.reassignment.kind === 'rmc' ? 'RMC was' : 'Was'} {j.reassignment.from}
						</Text>
					) : null}
				</>,
			)}
			{line('Region', <Text tone="secondary" size={13}>{j.regionShown ?? j.region ?? '—'}</Text>)}
			{j.raisedBy ? line('Raised by', <Text tone="secondary" size={13}>{j.raisedBy}</Text>) : null}
			{line(
				'Components',
				<>
					<Text tone="secondary" size={13} numberOfLines={2}>
						{(j.componentsNeeded ?? []).join(', ') || '—'}
					</Text>
					{j.componentsText ? (
						<Text tone="tertiary" size={12} numberOfLines={1}>
							Engineer: {j.componentsText}
						</Text>
					) : null}
					{canEditComponents ? action((j.componentsNeeded ?? []).length ? 'Change' : 'Pick components', onComponents) : null}
				</>,
			)}
			{line(
				'RMC comments',
				<>
					{j.rmcComment?.text ? (
						<Text size={13} numberOfLines={2}>
							RMC: {j.rmcComment.text}
						</Text>
					) : seesRmc ? (
						<Text tone="tertiary" size={12}>
							No RMC comment yet
						</Text>
					) : null}
					{call ? (
						<Text tone="secondary" size={12} numberOfLines={2}>
							Call: {call}
						</Text>
					) : null}
					<Text tone="tertiary" size={12} numberOfLines={2}>
						{note ? `Engineer: ${note}` : 'No engineer note yet'}
					</Text>
				</>,
			)}
			{j.callComment?.text || j.canWriteRmcComment
				? line(
						'Call comment',
						<>
							{j.callComment?.text ? (
								<Text size={13} numberOfLines={2}>
									{j.callComment.text}
									{j.callComment.by ? <Text tone="tertiary" size={12}>{` · ${j.callComment.by.name}${j.callComment.at ? `, ${when(j.callComment.at)}` : ''}`}</Text> : null}
								</Text>
							) : null}
							{j.canWriteRmcComment ? action(j.callComment?.text ? 'Edit comment' : 'Add comment', onComment) : null}
						</>,
					)
				: null}
			{j.engineerRating || rateable
				? line(
						'Rating',
						<View style={{ flexDirection: 'row', alignItems: 'center', gap: 10 }}>
							{j.engineerRating ? <Stars value={j.engineerRating.value} /> : null}
							{rateable ? action(j.engineerRating ? 'Change' : 'Add rating', onRate) : null}
						</View>,
					)
				: null}
		</Pressable>
	);
}

/** The web's columns, in its order, with the width each gets on the phone (the table scrolls sideways). */
const COLUMNS = [
	{ key: 'job', label: 'Job', width: 110 },
	{ key: 'customer', label: 'Customer', width: 160 },
	{ key: 'issue', label: 'Issue', width: 180 },
	{ key: 'raisedBy', label: 'Raised by', width: 130 },
	{ key: 'engineer', label: 'Engineer', width: 170 },
	{ key: 'region', label: 'Region', width: 110 },
	{ key: 'status', label: 'Status', width: 150 },
	{ key: 'components', label: 'Components needed', width: 200 },
	{ key: 'rmc', label: "RMC's comments", width: 240 },
	{ key: 'call', label: 'Call comments', width: 220 },
	{ key: 'rating', label: 'Rating', width: 120 },
	{ key: 'logged', label: 'Logged', width: 100 },
] as const;
type ColumnKey = (typeof COLUMNS)[number]['key'];

/**
 * The web's Service requests table (app/aftersales/jobs): one row a job, the same twelve columns.
 * On a phone it scrolls sideways; tap a row to open the job. Its actions (components, comment,
 * rating) open their sheets without opening the job.
 */
function JobTable({
	rows,
	fetching,
	canEditComponents,
	canRate,
	onOpen,
	onComment,
	onRate,
	onComponents,
}: {
	rows: Job[];
	fetching: boolean;
	canEditComponents: boolean;
	canRate: boolean;
	onOpen: (j: Job) => void;
	onComment: (j: Job) => void;
	onRate: (j: Job) => void;
	onComponents: (j: Job) => void;
}) {
	const { colors } = useTheme();
	const action = (label: string, onPress: () => void) => (
		<Text size={12} weight="medium" style={{ color: colors.brandOrangeText }} onPress={onPress} accessibilityRole="button">
			{label}
		</Text>
	);
	const none = (
		<Text tone="tertiary" size={12}>
			—
		</Text>
	);
	const cell = (j: Job, key: ColumnKey): React.ReactNode => {
		const del = Boolean(j.deletionPending);
		switch (key) {
			case 'job':
				return (
					<>
						<Text size={14} weight="medium" style={del ? { textDecorationLine: 'line-through', color: colors.textTertiary } : undefined}>
							{j.jobNumber}
						</Text>
						{del ? <Pill text="Sent for deletion" color="#b91c1c" /> : null}
						{j.requestCode ? (
							<Text tone="tertiary" size={12}>
								{j.requestCode}
							</Text>
						) : null}
					</>
				);
			case 'customer':
				return (
					<>
						<Text size={14}>{j.contactName || '—'}</Text>
						{j.customerPhone ? (
							<Text tone="tertiary" size={12}>
								{j.customerPhone}
							</Text>
						) : null}
					</>
				);
			case 'issue':
				return (
					<>
						<Text tone="secondary" size={13} numberOfLines={3}>
							{[j.productIssue, j.issueType].filter(Boolean).join(' · ') || '—'}
						</Text>
						{j.taskType ? (
							<Text tone="tertiary" size={12}>
								{j.taskType}
							</Text>
						) : null}
					</>
				);
			case 'raisedBy':
				return (
					<Text tone="secondary" size={13}>
						{j.raisedBy || '—'}
					</Text>
				);
			case 'engineer':
				return (
					<>
						{j.engineerName ? (
							<Text tone="secondary" size={13}>
								{j.engineerNames ?? j.engineerName}
							</Text>
						) : j.rmcName ? (
							<>
								<Text tone="secondary" size={13}>{`RMC: ${j.rmcName}`}</Text>
								<Text size={12} style={{ color: colors.warning }}>
									Waiting for an engineer
								</Text>
							</>
						) : (
							<Text size={13} style={{ color: colors.warning }}>
								Not assigned
							</Text>
						)}
						{j.reassignment ? (
							<Text tone="tertiary" size={12}>
								{`${j.reassignment.kind === 'rmc' ? 'RMC was' : 'Was'} ${j.reassignment.from}`}
							</Text>
						) : null}
					</>
				);
			case 'region':
				return (
					<Text tone="secondary" size={13}>
						{j.regionShown ?? j.region ?? '—'}
					</Text>
				);
			case 'status':
				return (
					<>
						<View style={{ flexDirection: 'row', alignItems: 'center', gap: 6, flexWrap: 'wrap' }}>
							<JobStatusBadge status={j.status} />
							{j.parFlag ? (
								<Text size={11} weight="semibold" style={{ color: colors.warning }}>
									PAR
								</Text>
							) : null}
						</View>
						{j.status === 'pending' && j.reasonIncomplete ? (
							<Text size={12} style={{ color: colors.warning }} numberOfLines={2}>
								{j.reasonIncomplete}
							</Text>
						) : null}
					</>
				);
			case 'components':
				return (
					<>
						<Text tone="secondary" size={13} numberOfLines={3}>
							{(j.componentsNeeded ?? []).join(', ') || '—'}
						</Text>
						{j.componentsText ? (
							<Text tone="tertiary" size={12} numberOfLines={2}>
								{`Engineer: ${j.componentsText}`}
							</Text>
						) : null}
						{canEditComponents ? action((j.componentsNeeded ?? []).length ? 'Change' : 'Pick components', () => onComponents(j)) : null}
					</>
				);
			case 'rmc': {
				const call = callCommentOf(j);
				const note = commentOf(j);
				return (
					<>
						{j.rmcComment?.text ? (
							<Text size={13} numberOfLines={2}>{`RMC: ${j.rmcComment.text}`}</Text>
						) : 'rmcComment' in j ? (
							<Text tone="tertiary" size={12}>
								No RMC comment yet
							</Text>
						) : null}
						{call ? (
							<Text tone="secondary" size={12} numberOfLines={2}>{`Call: ${call}`}</Text>
						) : null}
						<Text tone="tertiary" size={12} numberOfLines={2}>
							{note ? `Engineer: ${note}` : 'No engineer note yet'}
						</Text>
					</>
				);
			}
			case 'call':
				return (
					<>
						{j.callComment?.text ? (
							<Text size={13} numberOfLines={3}>
								{j.callComment.text}
							</Text>
						) : (
							none
						)}
						{j.callComment?.text && j.callComment.by ? <Text tone="tertiary" size={12}>{`${j.callComment.by.name}${j.callComment.at ? `, ${when(j.callComment.at)}` : ''}`}</Text> : null}
						{j.canWriteRmcComment ? action(j.callComment?.text ? 'Edit comment' : 'Add comment', () => onComment(j)) : null}
					</>
				);
			case 'rating': {
				const rateable = canRate && Boolean(j.engineerId || j.engineerName);
				return (
					<>
						{j.engineerRating ? <Stars value={j.engineerRating.value} /> : none}
						{rateable ? action(j.engineerRating ? 'Change' : 'Add rating', () => onRate(j)) : null}
					</>
				);
			}
			case 'logged':
				return (
					<Text tone="tertiary" size={13}>
						{day(j.createdAt)}
					</Text>
				);
		}
	};
	return (
		<Card>
			<ScrollView horizontal showsHorizontalScrollIndicator style={{ opacity: fetching ? 0.7 : 1 }}>
				<View>
					<View style={{ flexDirection: 'row', backgroundColor: colors.background }}>
						{COLUMNS.map((c) => (
							<View key={c.key} style={{ width: c.width, paddingHorizontal: 12, paddingVertical: 8 }}>
								<Text size={12} weight="semibold" tone="tertiary">
									{c.label}
								</Text>
							</View>
						))}
						<View style={{ width: 32 }} />
					</View>
					{rows.map((j) => (
						<Pressable
							key={j.id}
							onPress={() => onOpen(j)}
							accessibilityRole="button"
							accessibilityLabel={`${j.jobNumber}, ${j.contactName || 'no name'}`}
							style={({ pressed }) => ({ flexDirection: 'row', borderTopWidth: 1, borderColor: colors.border, backgroundColor: j.deletionPending ? 'rgba(220,53,69,0.06)' : pressed ? colors.background : undefined })}
						>
							{COLUMNS.map((c) => (
								<View key={c.key} style={{ width: c.width, paddingHorizontal: 12, paddingVertical: 10, gap: 2 }}>
									{cell(j, c.key)}
								</View>
							))}
							<View style={{ width: 32, justifyContent: 'center' }}>
								<ChevronRight size={16} color={colors.textTertiary} />
							</View>
						</Pressable>
					))}
				</View>
			</ScrollView>
		</Card>
	);
}
