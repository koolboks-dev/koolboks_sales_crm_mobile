import React, { useEffect, useMemo } from 'react';
import { Linking, Pressable, View } from 'react-native';
import { router, type Href } from 'expo-router';
import { ArrowRight, Check, CirclePlus, ExternalLink, House, MapPin, MessageCircle, Phone, Store, UserRound, type LucideIcon } from 'lucide-react-native';
import { usePrivilege } from '@/contexts/PrivilegeContext';
import { useAuth } from '@/contexts/AuthContext';
import { useCloseFollowUpMutation, useGetDsaCheckinsQuery, useGetHomeQuery, type Activity, type ActivityKind } from '@/store/services/activitiesApi';
import { ITINERARY_KIND_LABEL, MANAGER_POSITIONS, useGetItineraryQuery, useGetMyActionsQuery, useSetActionDoneMutation, type ManagerAction } from '@/store/services/managerApi';
import { orgErrorMessage } from '@/store/services/orgApi';
import { useGetMyBirthdayQuery } from '@/store/services/birthdayApi';
import { useGetListItemsQuery } from '@/store/services/listsApi';
import { useGetMyMarketplaceLinkQuery } from '@/store/services/marketplaceApi';
import { useApiError } from '@/hooks/useApiError';
import { useGps } from '@/hooks/useGps';
import { dayTypeLabel, directionsUrl, formatDistance, nearestFirst, openProductSite, shortDay } from '@/utils/fieldActivity';
import { toastError, toastSuccess } from '@/lib/toast';
import { useTheme } from '@/theme/ThemeContext';
import { RADIUS } from '@/theme/tokens';
import Page from '@/components/shell/Page';
import { Card, EmptyState, Tag } from '@/components/ui/kit';
import Skeleton from '@/components/ui/Skeleton';
import Text from '@/components/ui/Text';
import Button from '@/components/ui/Button';
import TargetProgress from '@/components/features/activity/TargetProgress';
import AttendanceWidget from '@/components/features/attendance/AttendanceWidget';
import { BirthdayDayCard, KudosCard, MyKoolSpaceCard, OutTodayStrip, WeatherCard } from '@/components/features/home/HomeWidgets';

const ACTIONS: Record<ActivityKind, { label: string; icon: LucideIcon }> = {
	visit: { label: 'Log a visit', icon: MapPin },
	call: { label: 'Log a call', icon: Phone },
	store: { label: 'Store day', icon: House },
	checkin: { label: 'Team check-in', icon: UserRound },
	recruit: { label: 'New recruit', icon: CirclePlus },
};

const go = (href: string) => router.push(href as Href);

/** A tile in the "what I can log" grid. */
function ActionTile({ label, icon: Icon, onPress }: { label: string; icon: LucideIcon; onPress: () => void }) {
	const { colors } = useTheme();
	return (
		<Pressable
			onPress={onPress}
			accessibilityRole="button"
			style={({ pressed }) => ({ flexBasis: '48%', flexGrow: 1, minHeight: 56, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 8, paddingHorizontal: 10, borderRadius: RADIUS, borderWidth: 1, borderColor: colors.border, backgroundColor: pressed ? colors.background : colors.surface })}
		>
			<Icon size={20} color={colors.textPrimary} strokeWidth={1.7} />
			<Text weight="medium" size={13} numberOfLines={2} style={{ flexShrink: 1 }}>
				{label}
			</Text>
		</Pressable>
	);
}

/** "My actions": tick one off when it's done (web: manager/ManagerUi ActionList). */
function ActionList({ actions, today, onToggle }: { actions: ManagerAction[]; today: string; onToggle: (a: ManagerAction, done: boolean) => void }) {
	const { colors } = useTheme();
	return (
		<View style={{ gap: 10 }}>
			{actions.map((a) => {
				const late = !a.done && a.dueDate && a.dueDate < today;
				return (
					<Pressable key={a.id} onPress={() => onToggle(a, !a.done)} accessibilityRole="checkbox" accessibilityState={{ checked: a.done }} style={{ flexDirection: 'row', gap: 12, alignItems: 'flex-start' }}>
						<View style={{ width: 20, height: 20, marginTop: 1, borderRadius: 4, borderWidth: 1.5, borderColor: a.done ? colors.primary : colors.borderStrong, backgroundColor: a.done ? colors.primary : 'transparent', alignItems: 'center', justifyContent: 'center' }}>
							{a.done ? <Check size={13} color={colors.onPrimary} strokeWidth={3} /> : null}
						</View>
						<View style={{ flex: 1, opacity: a.done ? 0.6 : 1 }}>
							<Text size={14} style={{ textDecorationLine: a.done ? 'line-through' : 'none' }}>
								{a.description}
							</Text>
							<Text size={12} style={{ color: late ? colors.error : colors.textTertiary }}>
								{a.owner.name}
								{a.dueDate ? ` · by ${shortDay(a.dueDate)}` : ''}
								{late ? ' · overdue' : ''}
							</Text>
						</View>
					</Pressable>
				);
			})}
		</View>
	);
}

/** The whole day's targets in one bar, above each target. */
function OverallProgress({ targets }: { targets: { target: number | null; actual: number; percent?: number | null }[] }) {
	const { colors } = useTheme();
	const totalTarget = targets.reduce((s, t) => s + (t.target || 0), 0);
	const totalActual = targets.reduce((s, t) => s + (t.actual || 0), 0);
	const pct = totalTarget > 0 ? Math.min(100, Math.round((totalActual / totalTarget) * 100)) : (targets[0]?.percent ?? 0);
	const done = pct >= 100;
	return (
		<View style={{ padding: 16, gap: 10, borderRadius: RADIUS, borderWidth: 1, borderColor: colors.border, backgroundColor: colors.background }}>
			<View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 12 }}>
				<View style={{ flex: 1 }}>
					<Text weight="semibold" tone="tertiary" size={11} style={{ letterSpacing: 0.8 }}>
						TODAY&apos;S TARGET PROGRESS
					</Text>
					<Text weight="bold" size={14}>
						{done ? '🎉 Daily target achieved!' : `🎯 You're ${pct}% closer to your daily target`}
					</Text>
				</View>
				<View style={{ paddingHorizontal: 10, paddingVertical: 3, borderRadius: 999, borderWidth: 1, borderColor: done ? colors.success : 'rgba(245,126,22,0.25)', backgroundColor: done ? 'rgba(108,139,125,0.15)' : colors.brandOrangeSoft }}>
					<Text weight="bold" size={12} style={{ color: done ? colors.success : colors.brandOrangeText }}>
						{pct}% Done
					</Text>
				</View>
			</View>
			<View accessibilityRole="progressbar" accessibilityValue={{ min: 0, max: totalTarget, now: totalActual }} style={{ height: 8, borderRadius: 999, overflow: 'hidden', backgroundColor: colors.border }}>
				<View style={{ width: `${Math.min(100, pct)}%`, height: '100%', borderRadius: 999, backgroundColor: done ? colors.success : colors.brandOrange }} />
			</View>
			<View style={{ flexDirection: 'row', justifyContent: 'space-between' }}>
				<Text tone="secondary" size={12}>
					{totalActual} of {totalTarget} activities logged
				</Text>
				{totalTarget > totalActual ? (
					<Text tone="tertiary" size={12}>
						{totalTarget - totalActual} to go
					</Text>
				) : null}
			</View>
		</View>
	);
}

/**
 * My day (web: app/sales/home): today's targets and progress, the visit and call
 * list (nearest first), follow-ups due and overdue, visits still waiting for a
 * report, and buttons to log what I do.
 */
export default function MyDayScreen() {
	const { colors } = useTheme();
	const { data, isLoading, isError, error, refetch } = useGetHomeQuery();
	const { canAccess, userPrivileges } = usePrivilege();
	// Without a position (HQ, admins), whoever can see the Dashboard goes there instead.
	const noPosition = isError && (error as { status?: number })?.status === 404;
	const toDashboard = noPosition && Boolean(userPrivileges) && canAccess('dashboard', 'view');
	useEffect(() => {
		if (toDashboard) router.replace('/sales/dashboard' as Href);
	}, [toDashboard]);
	const birthday = useGetMyBirthdayQuery().data?.data;
	const { user } = useAuth();
	const firstName = String(user?.firstName || user?.name || '').trim().split(/\s+/)[0];
	const siteProducts = (useGetListItemsQuery({ list: 'product-lines' }).data?.data ?? []).filter((p) => p.websiteUrl && p.isActive !== false);
	const link = useGetMyMarketplaceLinkQuery();
	const siteAgent = { linkUrl: link.data?.url ?? null, code: link.data?.code ?? null, name: user?.name ?? null };
	useApiError(isError && !noPosition, error, "Couldn't load your day.");
	const { gps } = useGps();
	const [closeFollowUp] = useCloseFollowUpMutation();
	const isDsaLead = data?.me.kinds.includes('checkin');
	const dsas = useGetDsaCheckinsQuery(undefined, { skip: !isDsaLead });
	const isManager = Boolean(data && MANAGER_POSITIONS.includes(data.me.position));
	const plan = useGetItineraryQuery({ date: data?.date }, { skip: !isManager });
	const actions = useGetMyActionsQuery({ status: 'open' }, { skip: !data });
	const [setActionDone] = useSetActionDoneMutation();

	const me = gps.state === 'ok' ? { lat: gps.lat, lng: gps.lng } : null;
	const plans = useMemo(() => nearestFirst(data?.plans ?? [], me, (p) => p.customer.location), [data, me?.lat, me?.lng]); // eslint-disable-line react-hooks/exhaustive-deps

	if (isLoading || toDashboard) {
		return (
			<Page>
				<View style={{ gap: 16 }}>
					<Skeleton style={{ height: 40, width: 192 }} />
					<Skeleton style={{ height: 128 }} />
					<Skeleton style={{ height: 192 }} />
				</View>
			</Page>
		);
	}
	if (isError || !data) {
		return (
			<Page>
				<EmptyState
					icon={MapPin}
					title="Your day isn't available"
					message={noPosition ? orgErrorMessage(error) : 'Check your connection and try again.'}
					action={<Button title="Try again" variant="outline" onPress={() => refetch()} />}
				/>
			</Page>
		);
	}

	const dayLabel = dayTypeLabel(data.me.dayType);
	const targets = data.today.metrics.filter((m) => m.target != null || m.actual > 0);
	const { overdue, dueToday } = data.followUps;
	const done = data.plans.filter((p) => p.done).length;
	const todaysPlan = (plan.data?.data ?? []).filter((e) => e.day === data.date);

	const close = async (a: Activity) => {
		try {
			await closeFollowUp(a.id).unwrap();
			toastSuccess(`Follow-up with ${a.customer?.name ?? 'the customer'} closed`);
		} catch (e) {
			toastError(orgErrorMessage(e));
		}
	};
	const row = (i: number) => ({ borderTopWidth: i ? 1 : 0, borderTopColor: colors.border });

	return (
		<Page>
			<View style={{ marginBottom: 16, gap: 6 }}>
				<Text weight="bold" size={22} accessibilityRole="header">
					My day
				</Text>
				<View style={{ flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', gap: 8 }}>
					<Text tone="secondary" size={14}>
						{shortDay(data.date)} · {data.me.positionLabel}
					</Text>
					{dayLabel ? <Tag text={dayLabel} tone={data.me.dayType === 'off' ? undefined : 'ok'} /> : null}
				</View>
			</View>

			<View style={{ gap: 20 }}>
				{birthday?.isToday ? <BirthdayDayCard name={firstName} /> : null}

				<AttendanceWidget />

				<View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
					{data.me.kinds
						.filter((k) => k !== 'store' || data.me.dayType !== 'field')
						.map((k) => (
							<ActionTile key={k} label={ACTIONS[k].label} icon={ACTIONS[k].icon} onPress={() => go(`/sales/log?kind=${k}`)} />
						))}
					{data.me.kinds.some((k) => k === 'visit' || k === 'call' || k === 'store') ? <ActionTile label="New lead" icon={CirclePlus} onPress={() => go('/sales/new-lead')} /> : null}
					{siteProducts.map((p) => (
						<ActionTile key={p.id} label={p.name} icon={/koolspace/i.test(p.name) ? Store : ExternalLink} onPress={() => openProductSite(p, true, siteAgent)} />
					))}
				</View>

				{data.openVisits.length > 0 ? (
					<Card title="Finish your report">
						{data.openVisits.map((v, i) => (
							<View key={v.id} style={[{ flexDirection: 'row', alignItems: 'center', gap: 12, paddingHorizontal: 16, paddingVertical: 12 }, row(i)]}>
								<View style={{ flex: 1 }}>
									<Text weight="medium" size={14}>
										{v.customer?.name}
									</Text>
									<Text tone="tertiary" size={12}>
										Checked in {v.checkedInAt ? new Date(v.checkedInAt).toLocaleTimeString('en-GB', { hour: '2-digit', minute: '2-digit', timeZone: 'Africa/Lagos' }) : ''}
										{v.date !== data.date ? ` on ${shortDay(v.date)}` : ''}
									</Text>
								</View>
								<Button title="Report" onPress={() => go(`/sales/log?activityId=${v.id}`)} />
							</View>
						))}
					</Card>
				) : null}

				<Card
					title="Today's targets"
					aside={
						<Pressable onPress={() => go('/sales/performance')} accessibilityRole="link" style={{ flexDirection: 'row', alignItems: 'center', gap: 4 }}>
							<Text tone="orange" weight="medium" size={13}>
								Week and month
							</Text>
							<ArrowRight size={14} color={colors.brandOrangeText} />
						</Pressable>
					}
					padded
				>
					<View style={{ gap: 20 }}>
						{data.me.dayType === 'off' ? (
							<Text tone="secondary">It&apos;s your day off.</Text>
						) : data.today.onLeave ? (
							<Text tone="secondary">You&apos;re on approved leave today, so you have no targets.</Text>
						) : targets.length === 0 ? (
							<Text tone="secondary">No targets set for today yet.</Text>
						) : (
							<>
								<OverallProgress targets={targets} />
								{targets.map((m) => (
									<TargetProgress key={m.metric} m={m} />
								))}
							</>
						)}
					</View>
				</Card>

				{overdue.length > 0 || dueToday.length > 0 ? (
					<Card title="Follow-ups" aside={overdue.length > 0 ? <Tag text={`${overdue.length} overdue`} tone="error" /> : undefined}>
						{[...overdue, ...dueToday].map((a, i) => (
							<View key={a.id} style={[{ paddingHorizontal: 16, paddingVertical: 12, gap: 8 }, row(i)]}>
								<View style={{ flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', gap: 8 }}>
									<Text weight="medium" size={14}>
										{a.customer?.name}
									</Text>
									{a.followUpDate! < data.date ? <Tag text={`Due ${shortDay(a.followUpDate!)}`} tone="error" /> : <Tag text="Due today" tone="ok" />}
								</View>
								{a.nextStep || a.summary ? (
									<Text tone="secondary" size={13}>
										{a.nextStep || a.summary}
									</Text>
								) : null}
								<View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
									{data.me.kinds.includes('visit') ? <Button title="Visit" variant="outline" icon={<MapPin size={16} color={colors.textPrimary} />} onPress={() => go(`/sales/log?kind=visit&customerId=${a.customer?.id}`)} /> : null}
									{data.me.kinds.includes('call') ? <Button title="Call" variant="outline" icon={<Phone size={16} color={colors.textPrimary} />} onPress={() => go(`/sales/log?kind=call&customerId=${a.customer?.id}`)} /> : null}
									<Button title="No longer needed" variant="ghost" icon={<Check size={16} color={colors.textPrimary} />} onPress={() => close(a)} />
								</View>
							</View>
						))}
					</Card>
				) : null}

				{isManager ? (
					<Card
						title="Today's plan"
						aside={
							<Pressable onPress={() => go('/sales/itinerary')} accessibilityRole="link">
								<Text tone="orange" weight="medium" size={13}>
									Week
								</Text>
							</Pressable>
						}
					>
						{todaysPlan.length === 0 ? (
							<Text tone="secondary" style={{ padding: 16 }}>
								Nothing planned for today.
							</Text>
						) : (
							todaysPlan.map((e, i) => (
								<View key={e.id} style={[{ flexDirection: 'row', alignItems: 'center', gap: 12, paddingHorizontal: 16, paddingVertical: 12 }, row(i)]}>
									<View style={{ flex: 1 }}>
										<Text weight="medium" size={14}>
											{ITINERARY_KIND_LABEL[e.kind]}
											{e.subject ? ` · ${e.subject.name}` : ''}
										</Text>
										{e.note ? (
											<Text tone="tertiary" size={12}>
												{e.note}
											</Text>
										) : null}
									</View>
									{e.status === 'done' ? (
										<Tag text="Done" tone="ok" />
									) : (
										<Button title="Log it" variant="outline" onPress={() => go(e.kind === 'team_meeting' || e.kind === 'training' ? '/sales/meetings/new' : '/sales/coaching/new')} />
									)}
								</View>
							))
						)}
					</Card>
				) : null}

				<MyKoolSpaceCard />

				{(actions.data?.data.length ?? 0) > 0 ? (
					<Card title="My actions" aside={<Tag text={`${actions.data!.data.length} open`} />} padded>
						<ActionList
							actions={actions.data!.data}
							today={data.date}
							onToggle={async (a, isDone) => {
								try {
									await setActionDone({ id: a.id, done: isDone }).unwrap();
									if (isDone) toastSuccess('Action done');
								} catch (e) {
									toastError(orgErrorMessage(e));
								}
							}}
						/>
					</Card>
				) : null}

				{isDsaLead ? (
					<Card title="Your team this week" aside={dsas.data ? <Tag text={`${dsas.data.data.filter((d) => d.checkins > 0).length} of ${dsas.data.data.length} checked in`} /> : undefined}>
						{dsas.isLoading ? (
							<Skeleton style={{ height: 96, margin: 16 }} />
						) : !dsas.data?.data.length ? (
							<Text tone="secondary" style={{ padding: 16 }}>
								No one in your team in this region yet.
							</Text>
						) : (
							dsas.data.data.map((d, i) => (
								<View key={d.id} style={[{ flexDirection: 'row', alignItems: 'center', gap: 12, paddingHorizontal: 16, paddingVertical: 12, minHeight: 56 }, row(i)]}>
									<View style={{ flex: 1 }}>
										<Text weight="medium" size={14}>
											{d.name}
										</Text>
										<Text tone="tertiary" size={12}>
											{[d.positionLabel, d.businessUnit, d.phone].filter(Boolean).join(' · ')}
										</Text>
									</View>
									{d.today > 0 ? <Tag text="Done today" tone="ok" /> : <Button title="Check in" variant="outline" onPress={() => go(`/sales/log?kind=checkin&subjectStaffId=${d.id}`)} />}
								</View>
							))
						)}
					</Card>
				) : null}

				{data.me.kinds.includes('visit') || data.me.kinds.includes('call') ? (
					<Card
						title="Today's list"
						aside={
							data.plans.length > 0 ? (
								<Text tone="tertiary" size={13}>
									{done} of {data.plans.length} done
								</Text>
							) : undefined
						}
					>
						{data.plans.length === 0 ? (
							<Text tone="secondary" style={{ padding: 16 }}>
								Nothing on your list today. Your manager adds customers here; you can still log any of your customers.
							</Text>
						) : (
							plans.map(({ item: p, distanceM }, i) => (
								<View key={p.id} style={[{ paddingHorizontal: 16, paddingVertical: 12, gap: 8, opacity: p.done ? 0.65 : 1 }, row(i)]}>
									<View style={{ flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', gap: 6 }}>
										<Text weight="medium" size={14} style={{ textDecorationLine: p.done ? 'line-through' : 'none' }}>
											{p.customer.name}
										</Text>
										<Tag text={p.kind === 'call' ? 'Call' : 'Visit'} />
										{p.period === 'week' ? <Tag text="This week" /> : null}
										{p.done ? <Tag text="Done" tone="ok" /> : null}
										{distanceM != null ? (
											<Text tone="tertiary" size={12}>
												{formatDistance(distanceM)} away
											</Text>
										) : null}
									</View>
									<Text tone="tertiary" size={12}>
										{[p.customer.category, p.customer.address].filter(Boolean).join(' · ')}
										{p.note ? ` · “${p.note}”` : ''}
									</Text>
									{!p.done ? (
										<View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
											{p.kind === 'visit' && data.me.kinds.includes('visit') ? (
												<Button title="Check in" icon={<MapPin size={16} color={colors.onPrimary} />} onPress={() => go(`/sales/log?kind=visit&customerId=${p.customer.id}`)} />
											) : data.me.kinds.includes('call') ? (
												<Button title="Log the call" icon={<MessageCircle size={16} color={colors.onPrimary} />} onPress={() => go(`/sales/log?kind=call&customerId=${p.customer.id}`)} />
											) : null}
											{p.customer.phone ? <Button title="Call" variant="outline" icon={<Phone size={16} color={colors.textPrimary} />} onPress={() => void Linking.openURL(`tel:${p.customer.phone}`)} /> : null}
											{p.customer.location ? <Button title="Directions" variant="outline" onPress={() => void Linking.openURL(directionsUrl(p.customer.location!))} /> : null}
										</View>
									) : null}
								</View>
							))
						)}
					</Card>
				) : null}

				<WeatherCard at={me} />
				<OutTodayStrip />
				<KudosCard />
			</View>
		</Page>
	);
}

