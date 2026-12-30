import React, { useMemo, useState } from 'react';
import { Linking, Pressable, View } from 'react-native';
import { router, type Href } from 'expo-router';
import { ChevronRight, GraduationCap } from 'lucide-react-native';
import { useCan, usePrivilege } from '@/contexts/PrivilegeContext';
import { useGetMyStaffQuery } from '@/store/services/customersApi';
import { useGetStaffListQuery } from '@/store/services/staffApi';
import { orgErrorMessage } from '@/store/services/orgApi';
import { lagosToday } from '@/store/services/visitPlansApi';
import { MANAGER_POSITIONS, SESSION_KIND_LABEL, useGetSessionQuery, useGetSessionsQuery, useSetActionDoneMutation, type SessionKind } from '@/store/services/managerApi';
import { shortDay } from '@/utils/fieldActivity';
import { useApiError } from '@/hooks/useApiError';
import { toastError } from '@/lib/toast';
import { useTheme } from '@/theme/ThemeContext';
import Page, { PageHeading } from '@/components/shell/Page';
import { Card, EmptyState, Pager, Select, Tag } from '@/components/ui/kit';
import Skeleton from '@/components/ui/Skeleton';
import Text from '@/components/ui/Text';
import Button from '@/components/ui/Button';
import Sheet from '@/components/ui/Sheet';
import { ActionList, ScoreBadge } from '@/components/features/manager/ManagerUi';

const PAGE = 25;

function SessionSheet({ id, onClose }: { id: string; onClose: () => void }) {
	const { colors } = useTheme();
	const today = lagosToday();
	const s = useGetSessionQuery(id).data?.data;
	const [setDone] = useSetActionDoneMutation();
	const toggle = async (actionId: string, done: boolean) => {
		try {
			await setDone({ id: actionId, done }).unwrap();
		} catch (e) {
			toastError(orgErrorMessage(e));
		}
	};
	const facts: [string, React.ReactNode][] = s
		? [
				['Date', shortDay(s.date)],
				['Coach', s.coach.name],
				['Person', `${s.subject.name} · ${s.subject.positionLabel}`],
				['Overall', s.overallScore != null ? <ScoreBadge score={s.overallScore} /> : null],
				['Follow up', s.followUpDate ? shortDay(s.followUpDate) : null],
				['Where', s.location ? <Text tone="orange" size={13} onPress={() => void Linking.openURL(`https://www.google.com/maps/search/?api=1&query=${s.location!.lat},${s.location!.lng}`)}>Open in Maps</Text> : null],
			]
		: [];
	return (
		<Sheet visible onClose={onClose} title={s ? `${SESSION_KIND_LABEL[s.kind]}: ${s.subject.name}` : 'Session'} maxHeight="95%">
			<View style={{ padding: 16, gap: 16 }}>
				{!s ? (
					<Skeleton style={{ height: 200 }} />
				) : (
					<>
						{facts
							.filter(([, v]) => v)
							.map(([k, v]) => (
								<View key={k} style={{ flexDirection: 'row', gap: 12 }}>
									<Text tone="tertiary" size={13} style={{ width: 90 }}>
										{k}
									</Text>
									{typeof v === 'string' ? <Text size={13} style={{ flex: 1 }}>{v}</Text> : v}
								</View>
							))}
						{s.assessmentHidden ? (
							<Text tone="tertiary" size={12}>
								The quality assessment is your supervisor&apos;s report. Below are the actions you own from this session.
							</Text>
						) : null}
						{[
							['How it went', s.summary],
							['Strengths', s.strengths],
							['Gaps', s.gaps],
							['Evidence', s.evidence],
						]
							.filter(([, v]) => v)
							.map(([k, v]) => (
								<View key={k}>
									<Text weight="semibold" size={13}>
										{k}
									</Text>
									<Text tone="secondary" size={13}>
										{v}
									</Text>
								</View>
							))}
						{s.scores.length > 0 ? (
							<View style={{ gap: 8, paddingTop: 12, borderTopWidth: 1, borderTopColor: colors.border }}>
								<Text weight="semibold" size={15}>
									Scores
								</Text>
								{s.scores.map((sc) => (
									<View key={sc.criterionId ?? sc.name}>
										<View style={{ flexDirection: 'row', justifyContent: 'space-between' }}>
											<Text size={13}>{sc.name}</Text>
											<Text weight="semibold" size={13}>
												{sc.score}/5
											</Text>
										</View>
										{sc.comment ? (
											<Text tone="tertiary" size={12}>
												{sc.comment}
											</Text>
										) : null}
									</View>
								))}
							</View>
						) : null}
						<View style={{ gap: 8, paddingTop: 12, borderTopWidth: 1, borderTopColor: colors.border }}>
							<Text weight="semibold" size={15}>
								Actions agreed
							</Text>
							<ActionList actions={s.actions} today={today} onToggle={(a, done) => void toggle(a.id, done)} />
						</View>
					</>
				)}
			</View>
		</Sheet>
	);
}

/** Coaching (web: app/sales/coaching): sessions managers had with their team; agents see the ones about them. */
export default function CoachingScreen() {
	const { colors } = useTheme();
	const { isSuperAdmin } = usePrivilege();
	const me = useGetMyStaffQuery(undefined, { skip: isSuperAdmin }).data?.data;
	const canCreate = useCan('coaching').create;
	const canLog = canCreate && Boolean(me?.profile && MANAGER_POSITIONS.includes(me.profile.position));
	const [kind, setKind] = useState('');
	const [person, setPerson] = useState('');
	const [page, setPage] = useState(1);
	const [open, setOpen] = useState<string | null>(null);
	const staffData = useGetStaffListQuery({ limit: 100 }, { skip: !canLog && !isSuperAdmin }).data;
	const people = useMemo(() => (staffData?.data ?? []).filter((s) => s.profile && s.id !== me?.id), [staffData, me?.id]);
	const { data, isLoading, isFetching, isError, error, refetch } = useGetSessionsQuery({ kind: (kind || undefined) as SessionKind | undefined, subjectId: person || undefined, page, limit: PAGE });
	useApiError(isError, error, "Couldn't load coaching sessions.");
	const rows = data?.data ?? [];
	return (
		<Page>
			<PageHeading title="Coaching" subtitle="Sessions with the team: scores against each position's checklist, gaps, and the actions agreed." />
			<View style={{ gap: 12, marginBottom: 16 }}>
				<View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
					{canLog ? <Button title="Log a session" size="sm" onPress={() => router.push('/sales/coaching/new' as Href)} /> : null}
					<Button title="Telesales KPIs & Assessments" size="sm" variant="outline" onPress={() => router.push('/sales/telesales' as Href)} />
				</View>
				<Select label="Kind" options={[{ value: '', label: 'Every kind' }, ...Object.entries(SESSION_KIND_LABEL).map(([value, label]) => ({ value, label }))]} value={kind} onChange={(v) => (setKind(v), setPage(1))} />
				{people.length > 0 ? <Select label="Person coached" options={[{ value: '', label: 'Everyone' }, ...people.map((p) => ({ value: p.id, label: p.name }))]} value={person} onChange={(v) => (setPerson(v), setPage(1))} /> : null}
			</View>
			{isError ? (
				<EmptyState icon={GraduationCap} title="Coaching isn't available" message="Check your connection and try again." action={<Button title="Try again" variant="outline" onPress={() => refetch()} />} />
			) : isLoading ? (
				<View style={{ gap: 12 }}>
					{[0, 1, 2].map((i) => (
						<Skeleton key={i} style={{ height: 72 }} />
					))}
				</View>
			) : rows.length === 0 ? (
				<EmptyState icon={GraduationCap} title="No sessions yet" message={canLog ? 'Log a session after you work with someone in the field, assess a call or review a call plan.' : 'Sessions appear here once managers log them.'} />
			) : (
				<Card title={`${data!.pagination.total} session${data!.pagination.total === 1 ? '' : 's'}`} style={{ opacity: isFetching ? 0.7 : 1 }}>
					{rows.map((s, i) => (
						<Pressable key={s.id} onPress={() => setOpen(s.id)} accessibilityRole="button" style={({ pressed }) => ({ flexDirection: 'row', alignItems: 'center', gap: 8, padding: 14, borderTopWidth: i ? 1 : 0, borderTopColor: colors.border, backgroundColor: pressed ? colors.background : 'transparent' })}>
							<View style={{ flex: 1, gap: 4 }}>
								<View style={{ flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', gap: 6 }}>
									<Text weight="semibold" size={14}>
										{s.subject.name}
									</Text>
									<Tag text={SESSION_KIND_LABEL[s.kind]} />
									<ScoreBadge score={s.overallScore} />
								</View>
								<Text tone="tertiary" size={12}>
									{shortDay(s.date)} · {s.coach.name} · {s.subject.positionLabel}
									{s.followUpDate ? ` · follow up ${shortDay(s.followUpDate)}` : ''}
								</Text>
								{s.summary || s.gaps ? (
									<Text tone="secondary" size={13} numberOfLines={2}>
										{s.summary || `Gaps: ${s.gaps}`}
									</Text>
								) : null}
							</View>
							<ChevronRight size={18} color={colors.textTertiary} />
						</Pressable>
					))}
				</Card>
			)}
			<Pager page={page} pages={data?.pagination.totalPages ?? 1} onChange={setPage} />
			{open ? <SessionSheet id={open} onClose={() => setOpen(null)} /> : null}
		</Page>
	);
}
