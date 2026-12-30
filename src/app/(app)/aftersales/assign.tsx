import React, { useEffect, useMemo, useState } from 'react';
import { Pressable, View } from 'react-native';
import { router } from 'expo-router';
import { UserCheck } from 'lucide-react-native';
import { usePrivilege } from '@/contexts/PrivilegeContext';
import { useApiError } from '@/hooks/useApiError';
import { useGetAfterSalesOptionsQuery, useGetEngineersQuery, useGetJobsQuery, useUpdateJobMutation, type Job } from '@/store/services/aftersalesApi';
import { apiErrorMessage, toastError, toastSuccess } from '@/lib/toast';
import { useTheme } from '@/theme/ThemeContext';
import Page, { PageHeading } from '@/components/shell/Page';
import { AccessRestricted } from '@/components/ui/StatePanel';
import { Card, EmptyState, ListRow, SearchBox, Select } from '@/components/ui/kit';
import Button from '@/components/ui/Button';
import Skeleton from '@/components/ui/Skeleton';
import Text from '@/components/ui/Text';
import { day, jobLine } from '@/components/features/aftersales/AfterSalesUi';
import ReassignRmcSheet, { RMC_MOVABLE } from '@/components/features/aftersales/ReassignRmcSheet';

/** Assign jobs (web: app/aftersales/assign): jobs waiting for an engineer; pick one, then the engineer best placed for it. */
export default function AssignJobs() {
	const { colors } = useTheme();
	const { canAccess, canAction } = usePrivilege();
	const canView = canAccess('assignmentCentre', 'view');
	const canAssign = canAccess('assignmentCentre', 'edit');
	const [search, setSearch] = useState('');
	const [query, setQuery] = useState('');
	const [region, setRegion] = useState('');
	const [taskType, setTaskType] = useState('');
	const [picked, setPicked] = useState<Job | null>(null);
	const [assigning, setAssigning] = useState<string | null>(null);
	const [movingRmc, setMovingRmc] = useState(false);
	useEffect(() => {
		const t = setTimeout(() => setQuery(search.trim()), 300);
		return () => clearTimeout(t);
	}, [search]);
	const opts = useGetAfterSalesOptionsQuery(undefined, { skip: !canView }).data?.data;
	const { data, isLoading, isFetching, isError, error } = useGetJobsQuery({ unassigned: true, status: ['new', 'pending', 'in_progress'], search: query || undefined, region: region || undefined, taskType: taskType || undefined, sort: 'oldest', limit: 100 }, { skip: !canView, pollingInterval: 60_000 });
	useApiError(isError, error, "Couldn't load the jobs to assign.");
	const [update] = useUpdateJobMutation();
	const jobs = useMemo(() => data?.data ?? [], [data]);
	// Ranked by the API for the picked job: available, skilled in its task type, covering its region, least busy.
	const ranked = useGetEngineersQuery(picked ? { jobId: picked.id } : undefined, { skip: !canView });
	const engineers = ranked.data?.data ?? [];
	if (!canView) return <AccessRestricted />;
	const assign = async (engineerId: string, name: string) => {
		if (!picked) return;
		setAssigning(engineerId);
		try {
			await update({ id: picked.id, engineerId }).unwrap();
			toastSuccess(`${picked.jobNumber} assigned to ${name}`);
			setPicked(null);
		} catch (e) {
			toastError(apiErrorMessage(e));
		} finally {
			setAssigning(null);
		}
	};
	return (
		<Page>
			<PageHeading title="Assign jobs" subtitle="Jobs waiting for an engineer. Pick a job, then the engineer best placed for it." />
			<View style={{ gap: 12 }}>
				<SearchBox value={search} onChangeText={setSearch} placeholder="Search customer, phone, request ID or address" />
				<View style={{ flexDirection: 'row', gap: 10 }}>
					<View style={{ flex: 1 }}>
						<Select label="Region" value={region} onChange={setRegion} options={[{ value: '', label: 'All regions' }, ...(opts?.regions ?? []).map((r) => ({ value: r, label: r }))]} />
					</View>
					<View style={{ flex: 1 }}>
						<Select label="Task type" value={taskType} onChange={setTaskType} options={[{ value: '', label: 'All task types' }, ...(opts?.taskTypes ?? []).map((r) => ({ value: r, label: r }))]} />
					</View>
				</View>
				{picked ? (
					<Card padded title={`Assign ${picked.jobNumber} to`} aside={<Button title="Back to jobs" size="sm" variant="ghost" onPress={() => setPicked(null)} />}>
						<View style={{ gap: 6 }}>
							<Text weight="semibold">
								{picked.contactName || 'No name'} · {jobLine(picked) || 'No details yet'}
							</Text>
							<View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
								<Button title="Open the job" size="sm" variant="ghost" onPress={() => router.push(`/aftersales/job/${picked.id}`)} />
								{canAction('jobs', 'reassign_rmc') && RMC_MOVABLE.includes(picked.status) ? <Button title={`Reassign RMC${picked.rmcName ? ` (now ${picked.rmcName})` : ''}`} size="sm" variant="ghost" onPress={() => setMovingRmc(true)} /> : null}
							</View>
							{ranked.isFetching && !engineers.length ? (
								<Skeleton style={{ height: 60 }} />
							) : engineers.length === 0 ? (
								<EmptyState title="No engineers yet" message="Put engineers in the After Sales department from Team Members." />
							) : (
								engineers.map((e, i) => (
									<View key={e.id} style={{ opacity: e.availability === 'on_leave' || e.availability === 'off' ? 0.6 : 1 }}>
										<ListRow
											last={i === engineers.length - 1}
											title={e.name}
											subtitle={e.reasons.join(' · ')}
											meta={
												<Text size={12} style={{ color: e.openJobs > 5 ? colors.warning : colors.textSecondary }}>
													{e.openJobs} open
												</Text>
											}
											right={<Button title="Assign" size="sm" disabled={!canAssign} loading={assigning === e.id} onPress={() => assign(e.id, e.name)} />}
										/>
									</View>
								))
							)}
						</View>
					</Card>
				) : (
					<Card title={`Waiting for an engineer${data ? ` (${data.pagination.total})` : ''}`}>
						{isLoading ? (
							[0, 1, 2].map((i) => <Skeleton key={i} style={{ height: 60, marginBottom: 8 }} />)
						) : jobs.length === 0 ? (
							<EmptyState icon={UserCheck} title="Every job has an engineer" message="New jobs without an engineer show up here to assign." />
						) : (
							<View style={{ opacity: isFetching ? 0.7 : 1 }}>
								{jobs.map((j, i) => (
									<Pressable key={j.id} onPress={() => setPicked(j)} accessibilityRole="button">
										<ListRow last={i === jobs.length - 1} title={`${j.contactName || 'No name'} · ${j.jobNumber}`} subtitle={jobLine(j) || 'No details yet'} meta={<Text tone="tertiary" size={12}>{[j.customerAddress, `logged ${day(j.createdAt)}`].filter(Boolean).join(' · ')}</Text>} />
									</Pressable>
								))}
							</View>
						)}
					</Card>
				)}
				{!picked ? (
					<Text tone="tertiary" size={12}>
						Pick a job: engineers are then ranked for it (available, skilled in the task type, covering the region, least busy).
					</Text>
				) : null}
			</View>
			{movingRmc && picked ? <ReassignRmcSheet job={picked} onClose={() => (setMovingRmc(false), setPicked(null))} /> : null}
		</Page>
	);
}
