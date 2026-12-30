import React, { useState } from 'react';
import { Pressable, View } from 'react-native';
import { router, type Href } from 'expo-router';
import { ChevronRight, Users } from 'lucide-react-native';
import { useCan, usePrivilege } from '@/contexts/PrivilegeContext';
import { useGetMyStaffQuery } from '@/store/services/customersApi';
import { orgErrorMessage } from '@/store/services/orgApi';
import { lagosToday } from '@/store/services/visitPlansApi';
import { MANAGER_POSITIONS, useAttendMeetingMutation, useGetMeetingQuery, useGetMeetingsQuery, useSetActionDoneMutation, type MeetingKind } from '@/store/services/managerApi';
import { shortDay } from '@/utils/fieldActivity';
import { useApiError } from '@/hooks/useApiError';
import { toastError, toastSuccess } from '@/lib/toast';
import { useTheme } from '@/theme/ThemeContext';
import Page, { PageHeading } from '@/components/shell/Page';
import { Card, EmptyState, Pager, Segmented, Tag } from '@/components/ui/kit';
import Skeleton from '@/components/ui/Skeleton';
import Text from '@/components/ui/Text';
import Button from '@/components/ui/Button';
import Sheet from '@/components/ui/Sheet';
import { ActionList } from '@/components/features/manager/ManagerUi';

const PAGE = 25;

function MeetingSheet({ id, onClose, meId, isRsm }: { id: string; onClose: () => void; meId?: string; isRsm: boolean }) {
	const { colors } = useTheme();
	const today = lagosToday();
	const m = useGetMeetingQuery(id).data?.data;
	const [setDone] = useSetActionDoneMutation();
	const [attend, { isLoading: attending }] = useAttendMeetingMutation();
	const canAttend = Boolean(m && isRsm && m.kind === 'team_meeting' && m.host.position === 'BUH');
	const attended = Boolean(m && meId && m.attendees.some((a) => a.id === meId));
	return (
		<Sheet visible onClose={onClose} title={m ? m.title || (m.kind === 'training' ? 'Training' : 'Team meeting') : 'Meeting'} maxHeight="95%">
			<View style={{ padding: 16, gap: 16 }}>
				{!m ? (
					<Skeleton style={{ height: 200 }} />
				) : (
					<>
						<View style={{ gap: 6 }}>
							<Text size={14}>
								{shortDay(m.date)} · run by {m.host.name}
							</Text>
							<Text tone="secondary" size={13}>
								{m.attendees.length ? `Attended: ${m.attendees.map((a) => a.name).join(', ')}` : 'No attendees recorded.'}
							</Text>
							{canAttend ? (
								attended ? (
									<Tag text="You attended" tone="ok" />
								) : (
									<Button
										title={attending ? 'Saving…' : 'I attended this meeting'}
										variant="outline"
										disabled={attending}
										onPress={async () => {
											try {
												await attend(m.id).unwrap();
												toastSuccess('Marked as attended');
											} catch (e) {
												toastError(orgErrorMessage(e));
											}
										}}
									/>
								)
							) : null}
							{m.notes ? (
								<Text tone="secondary" size={13}>
									{m.notes}
								</Text>
							) : null}
						</View>
						<View style={{ gap: 8, paddingTop: 12, borderTopWidth: 1, borderTopColor: colors.border }}>
							<Text weight="semibold" size={15}>
								Agenda
							</Text>
							{m.agenda.map((a, i) => (
								<View key={i}>
									<Text weight="medium" size={13}>
										{i + 1}. {a.item}
									</Text>
									{a.notes ? (
										<Text tone="secondary" size={13}>
											{a.notes}
										</Text>
									) : null}
								</View>
							))}
						</View>
						<View style={{ gap: 8, paddingTop: 12, borderTopWidth: 1, borderTopColor: colors.border }}>
							<Text weight="semibold" size={15}>
								Actions agreed
							</Text>
							<ActionList
								actions={m.actions}
								today={today}
								onToggle={async (a, done) => {
									try {
										await setDone({ id: a.id, done }).unwrap();
									} catch (e) {
										toastError(orgErrorMessage(e));
									}
								}}
							/>
						</View>
					</>
				)}
			</View>
		</Sheet>
	);
}

/** Meetings (web: app/sales/meetings): team meetings on the standard agenda and training; attendees see theirs. */
export default function MeetingsScreen() {
	const { colors } = useTheme();
	const { isSuperAdmin } = usePrivilege();
	const me = useGetMyStaffQuery(undefined, { skip: isSuperAdmin }).data?.data;
	const canCreate = useCan('meetings').create;
	const canLog = canCreate && Boolean(me?.profile && MANAGER_POSITIONS.includes(me.profile.position));
	const [kind, setKind] = useState<'all' | MeetingKind>('all');
	const [page, setPage] = useState(1);
	const [open, setOpen] = useState<string | null>(null);
	const { data, isLoading, isFetching, isError, error, refetch } = useGetMeetingsQuery({ kind: kind === 'all' ? undefined : kind, page, limit: PAGE });
	useApiError(isError, error, "Couldn't load meetings.");
	const rows = data?.data ?? [];
	return (
		<Page>
			<PageHeading title="Meetings" subtitle="Team meetings and training: who attended and the actions agreed." right={canLog ? <Button title="Log a meeting" size="sm" onPress={() => router.push('/sales/meetings/new' as Href)} /> : undefined} />
			<View style={{ marginBottom: 16 }}>
				<Segmented label="Show" value={kind} onChange={(k) => (setKind(k), setPage(1))} stretch options={[{ value: 'all', label: 'All' }, { value: 'team_meeting', label: 'Team meetings' }, { value: 'training', label: 'Training' }]} />
			</View>
			{isError ? (
				<EmptyState icon={Users} title="Meetings aren't available" message="Check your connection and try again." action={<Button title="Try again" variant="outline" onPress={() => refetch()} />} />
			) : isLoading ? (
				<Skeleton style={{ height: 200 }} />
			) : rows.length === 0 ? (
				<EmptyState icon={Users} title="No meetings yet" message={canLog ? 'Log your weekly team meeting here; it starts from the standard agenda.' : 'Meetings you attend show up here.'} />
			) : (
				<Card title={`${data!.pagination.total} meeting${data!.pagination.total === 1 ? '' : 's'}`} style={{ opacity: isFetching ? 0.7 : 1 }}>
					{rows.map((m, i) => (
						<Pressable key={m.id} onPress={() => setOpen(m.id)} accessibilityRole="button" style={({ pressed }) => ({ flexDirection: 'row', alignItems: 'center', gap: 8, padding: 14, borderTopWidth: i ? 1 : 0, borderTopColor: colors.border, backgroundColor: pressed ? colors.background : 'transparent' })}>
							<View style={{ flex: 1, gap: 4 }}>
								<View style={{ flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', gap: 6 }}>
									<Text weight="semibold" size={14}>
										{m.title || (m.kind === 'training' ? 'Training' : 'Team meeting')}
									</Text>
									<Tag text={m.kind === 'training' ? 'Training' : 'Team meeting'} />
								</View>
								<Text tone="tertiary" size={12}>
									{shortDay(m.date)} · {m.host.name} · {m.attendeeCount} attended
								</Text>
							</View>
							<ChevronRight size={18} color={colors.textTertiary} />
						</Pressable>
					))}
				</Card>
			)}
			<Pager page={page} pages={data?.pagination.totalPages ?? 1} onChange={setPage} />
			{open ? <MeetingSheet id={open} onClose={() => setOpen(null)} meId={me?.id} isRsm={me?.profile?.position === 'RSM'} /> : null}
		</Page>
	);
}
