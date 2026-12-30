import React, { useEffect, useState } from 'react';
import { View } from 'react-native';
import { router, useLocalSearchParams, type Href } from 'expo-router';
import { Briefcase, Plus, SlidersHorizontal } from 'lucide-react-native';
import { usePrivilege } from '@/contexts/PrivilegeContext';
import { useAuth } from '@/contexts/AuthContext';
import { useApiError } from '@/hooks/useApiError';
import { OPEN_STATUSES, STATUS_TEXT, onJob, useGetAfterSalesOptionsQuery, useGetJobsQuery, type Job, type JobStatus } from '@/store/services/aftersalesApi';
import { useGetMyPerformanceQuery } from '@/store/services/aftersalesPerformanceApi';
import { lagosToday } from '@/store/services/visitPlansApi';
import { useTheme } from '@/theme/ThemeContext';
import Page, { PageHeading } from '@/components/shell/Page';
import { Card, Chip, EmptyState, ListRow, SearchBox, Segmented, Select, Stat, StatGrid } from '@/components/ui/kit';
import Button from '@/components/ui/Button';
import DatePicker from '@/components/ui/DatePicker';
import Sheet from '@/components/ui/Sheet';
import Skeleton from '@/components/ui/Skeleton';
import Text from '@/components/ui/Text';
import AttendanceWidget from '@/components/features/attendance/AttendanceWidget';
import AssignEngineerSheet, { ASSIGNABLE } from '@/components/features/aftersales/AssignEngineerSheet';
import JobFormSheet from '@/components/features/aftersales/JobFormSheet';
import { MyAvailability } from '@/components/features/aftersales/MyJobsExtras';
import { ReturnHomeButton } from '@/components/features/aftersales/Trips';
import { OutTodayStrip, WeatherCard } from '@/components/features/home/HomeWidgets';
import TeamHighlights from '@/components/features/home/TeamHighlights';
import { MyPayments } from '@/components/features/aftersales/Payments';
import { MyStoreRecords } from '@/components/features/aftersales/StoreRecords';
import { JobStatusBadge, Pill, day, jobLine, nextStep } from '@/components/features/aftersales/AfterSalesUi';

/** On a job they coordinate: where the engineer is, not the engineer's to-do. */
const rmcStep = (j: Job) => {
	if (!j.engineerName) return 'Waiting for you to assign an engineer';
	const names = j.engineerNames ?? j.engineerName;
	if (j.status === 'assigned') return `Waiting for ${names} to accept`;
	if (j.status === 'pending_review') return 'Report in: waiting for your review';
	return `${names}: ${nextStep(j)}`;
};

/**
 * My jobs (web: app/aftersales/my-jobs): the jobs an engineer is on (and an RMC coordinates), the open
 * ones first, each with what to do next. Opening one shows the visit to work through.
 */
export default function MyJobs() {
	const { canAccess, canAction } = usePrivilege();
	const { user } = useAuth();
	const me = String(user?.id ?? user?._id ?? '');
	const canView = canAccess('myJobs', 'view');
	const canTeam = canAction('myJobs', 'all_engineers');
	const canAssign = canAccess('myJobs', 'edit') || canAccess('jobs', 'edit');
	const { colors } = useTheme();
	const canLog = canAccess('jobs', 'create');
	const [logging, setLogging] = useState(false);
	const linked = useLocalSearchParams<{ store?: string }>();
	const [tab, setTab] = useState<'open' | 'done'>('open');
	const [kind, setKind] = useState<'all' | 'maintenance' | 'installation'>('all');
	const [role, setRole] = useState<'all' | 'engineer' | 'rmc'>('all');
	const [search, setSearch] = useState('');
	const [query, setQuery] = useState('');
	useEffect(() => {
		const t = setTimeout(() => setQuery(search.trim()), 300);
		return () => clearTimeout(t);
	}, [search]);
	const [whose, setWhose] = useState('mine');
	const team = canTeam && whose !== 'mine';
	const [dayMode, setDayMode] = useState<'any' | 'today' | 'date'>('any');
	const [pickedDay, setPickedDay] = useState('');
	const dayFilter = dayMode === 'today' ? lagosToday() : dayMode === 'date' && pickedDay ? pickedDay : undefined;
	const [moreOpen, setMoreOpen] = useState(false);
	const [statusPick, setStatusPick] = useState<'' | JobStatus>('');
	const [taskType, setTaskType] = useState('');
	const [region, setRegion] = useState('');
	const [assigning, setAssigning] = useState<Job | null>(null);
	const moreOn = Boolean(statusPick || taskType || region);
	const perf = useGetMyPerformanceQuery({ period: 'month' }, { skip: !canView });
	const options = useGetAfterSalesOptionsQuery(undefined, { skip: !canView }).data?.data;
	const { data, isLoading, isFetching, isError, error } = useGetJobsQuery(
		{
			...(team ? { team: true, engineerId: whose === 'all' ? undefined : whose } : { mine: true }),
			day: dayFilter,
			search: query || undefined,
			status: statusPick ? [statusPick] : tab === 'open' ? OPEN_STATUSES : ['completed', 'closed'],
			taskType: taskType || undefined,
			region: region || undefined,
			sort: tab === 'open' ? 'status' : 'updated',
			limit: 100,
		},
		{ skip: !canView, pollingInterval: 60_000 },
	);
	useApiError(isError, error, "Couldn't load your jobs.");

	const asRmc = (j: Job) => Boolean(me) && j.rmcId === me && !onJob(j, me);
	const all = data?.data ?? [];
	const coordinates = all.some(asRmc);
	const isInstall = (j: Job) => /install/i.test(j.taskType ?? '');
	const byRole = role === 'all' || !coordinates || team ? all : all.filter((j) => (role === 'rmc' ? asRmc(j) : !asRmc(j)));
	const jobs = kind === 'all' ? byRole : byRole.filter((j) => (kind === 'installation' ? isInstall(j) : !isInstall(j)));
	const kindCount = (k: 'maintenance' | 'installation') => byRole.filter((j) => (k === 'installation' ? isInstall(j) : !isInstall(j))).length;
	const month = perf.data?.data;

	return (
		<Page>
			<PageHeading title="My jobs" subtitle="The jobs you're on, open ones first. Open one to work through the visit." />
			<View style={{ gap: 14 }}>
				{canLog ? <Button title="Log a job" variant="outline" icon={<Plus size={16} color={colors.textPrimary} />} onPress={() => setLogging(true)} /> : null}
				{/* Return trip: once they've sent a job for review today (the float adds the route home). */}
				{canAccess('myJobs', 'edit') ? <ReturnHomeButton /> : null}
				<AttendanceWidget />
				<WeatherCard />
				<MyAvailability />
				<OutTodayStrip />
				<TeamHighlights />
				<MyPayments />
				{canAccess('myJobs', 'edit') ? <MyStoreRecords answer={linked.store} /> : null}
				{month ? (
					<StatGrid>
						<Stat label="Maintenance resolved" value={month.maintenance.rate != null ? `${month.maintenance.rate}%` : '—'} hint={`${month.maintenance.resolved} of ${month.maintenance.assigned} this month`} />
						<Stat label="Installations done" value={month.installation.rate != null ? `${month.installation.rate}%` : '—'} hint={`${month.installation.completed} of ${month.installation.assigned}`} />
						<Stat label="Customer rating" value={month.rating.average != null ? `${month.rating.average}/5` : '—'} hint={`${month.rating.count} rated`} />
						<Stat label="On time" value={month.punctuality.pct != null ? `${month.punctuality.pct}%` : '—'} hint={`${month.punctuality.late} late`} />
					</StatGrid>
				) : null}
				<SearchBox value={search} onChangeText={setSearch} placeholder="Search customer, phone, job number or address" />
				<Segmented label="Show" stretch value={tab} onChange={(t) => (setTab(t), setStatusPick(''))} options={[{ value: 'open', label: 'To do' }, { value: 'done', label: 'Done' }]} />
				<Segmented label="Section" size="sm" value={kind} onChange={setKind} options={[{ value: 'all', label: 'All' }, { value: 'maintenance', label: `Maintenance (${kindCount('maintenance')})` }, { value: 'installation', label: `Installation (${kindCount('installation')})` }]} />
				<View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
					<Chip label="Any day" on={dayMode === 'any'} onPress={() => setDayMode('any')} />
					<Chip label="Today" on={dayMode === 'today'} onPress={() => setDayMode('today')} />
					<Chip label={dayMode === 'date' && pickedDay ? day(pickedDay) : 'A day…'} on={dayMode === 'date'} onPress={() => setDayMode('date')} />
					<Chip label={moreOn ? 'More filters •' : 'More filters'} on={moreOn} onPress={() => setMoreOpen(true)} />
				</View>
				{dayMode === 'date' ? <DatePicker label="Day" value={pickedDay} onChange={(v) => setPickedDay(v ?? '')} /> : null}
				{canTeam ? <Select label="Whose jobs" value={whose} onChange={setWhose} options={[{ value: 'mine', label: 'Mine' }, { value: 'all', label: 'Every engineer' }, ...(options?.staff ?? []).map((s) => ({ value: s.id, label: s.name }))]} /> : null}
				{coordinates && !team ? <Segmented label="Role" size="sm" value={role} onChange={setRole} options={[{ value: 'all', label: 'All' }, { value: 'engineer', label: 'As engineer' }, { value: 'rmc', label: 'As RMC' }]} /> : null}

				{isLoading ? (
					[0, 1, 2, 3].map((i) => <Skeleton key={i} style={{ height: 76 }} />)
				) : jobs.length ? (
					<Card title={`${jobs.length} job${jobs.length === 1 ? '' : 's'}${isFetching ? ' · updating…' : ''}`}>
						{jobs.map((j, i) => (
							<ListRow
								key={j.id}
								last={i === jobs.length - 1}
								onPress={() => router.push(`/aftersales/job/${j.id}` as Href)}
								title={`${j.jobNumber} · ${j.contactName || 'No name'}`}
								subtitle={[jobLine(j), j.customerAddress].filter(Boolean).join(' · ')}
								meta={
									<View style={{ gap: 4 }}>
										<View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 6 }}>
											<JobStatusBadge status={j.status} />
											{asRmc(j) ? <Pill text="As RMC" color="#4338ca" /> : null}
											{j.deletionPending ? <Pill text="Sent for deletion" color="#b91c1c" /> : null}
										</View>
										<Text tone="secondary" size={12}>
											Next: {asRmc(j) ? rmcStep(j) : nextStep(j)}
										</Text>
									</View>
								}
								right={canAssign && asRmc(j) && ASSIGNABLE.includes(j.status) ? <Button title={j.engineerName ? 'Reassign' : 'Assign'} size="sm" variant="outline" onPress={() => setAssigning(j)} /> : undefined}
							/>
						))}
					</Card>
				) : (
					<EmptyState icon={Briefcase} title={tab === 'open' ? 'Nothing to do' : 'No finished jobs'} message={tab === 'open' ? 'New jobs show here when your RMC assigns them to you.' : 'Jobs you finish show here.'} />
				)}
			</View>
			<AssignEngineerSheet job={assigning} onClose={() => setAssigning(null)} />
			<Sheet visible={moreOpen} onClose={() => setMoreOpen(false)} title="More filters">
				<View style={{ padding: 16, gap: 12 }}>
					<Select label="Status" value={statusPick} onChange={setStatusPick} placeholder="Any" options={(Object.keys(STATUS_TEXT) as JobStatus[]).map((s) => ({ value: s, label: STATUS_TEXT[s] }))} />
					<Select label="Task type" value={taskType} onChange={setTaskType} placeholder="Any" options={(options?.taskTypes ?? []).map((t) => ({ value: t, label: t }))} />
					<Select label="Region" value={region} onChange={setRegion} placeholder="Any" options={(options?.regions ?? []).map((r) => ({ value: r, label: r }))} />
					<View style={{ flexDirection: 'row', gap: 10 }}>
						<Button title="Clear" variant="outline" icon={<SlidersHorizontal size={15} />} onPress={() => (setStatusPick(''), setTaskType(''), setRegion(''))} style={{ flex: 1 }} />
						<Button title="Done" onPress={() => setMoreOpen(false)} style={{ flex: 1 }} />
					</View>
				</View>
			</Sheet>
			{logging ? <JobFormSheet onClose={() => setLogging(false)} onSaved={(j) => router.push(`/aftersales/job/${j.id}`)} /> : null}
		</Page>
	);
}
