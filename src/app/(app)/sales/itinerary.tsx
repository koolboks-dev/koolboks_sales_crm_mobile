import React, { useMemo, useState } from 'react';
import { Pressable, View } from 'react-native';
import { CalendarDays, Plus } from 'lucide-react-native';
import { useCan, usePrivilege } from '@/contexts/PrivilegeContext';
import { useGetMyStaffQuery } from '@/store/services/customersApi';
import { useGetStaffListQuery } from '@/store/services/staffApi';
import { orgErrorMessage, orgFieldErrors } from '@/store/services/orgApi';
import { lagosToday } from '@/store/services/visitPlansApi';
import { ITINERARY_KIND_LABEL, MANAGER_POSITIONS, useAddItineraryEntryMutation, useGetItineraryQuery, useRemoveItineraryEntryMutation, useUpdateItineraryEntryMutation, type ItineraryEntry, type ItineraryKind } from '@/store/services/managerApi';
import { addDays, shortDay } from '@/utils/fieldActivity';
import { useApiError } from '@/hooks/useApiError';
import { toastError, toastSuccess } from '@/lib/toast';
import { useTheme } from '@/theme/ThemeContext';
import Page, { PageHeading } from '@/components/shell/Page';
import { Card, EmptyState, Select, Tag } from '@/components/ui/kit';
import Skeleton from '@/components/ui/Skeleton';
import Text from '@/components/ui/Text';
import Input from '@/components/ui/Input';
import Button from '@/components/ui/Button';
import Sheet from '@/components/ui/Sheet';
import DatePicker from '@/components/ui/DatePicker';
import PeriodStepper from '@/components/ui/PeriodStepper';

function PlanSheet({ day, onClose }: { day: string; onClose: () => void }) {
	const today = lagosToday();
	const [d, setD] = useState(day);
	const [kind, setKind] = useState<ItineraryKind>('coaching');
	const [subject, setSubject] = useState('');
	const [note, setNote] = useState('');
	const [errors, setErrors] = useState<Record<string, string>>({});
	const team = useGetStaffListQuery({ limit: 100 }).data?.data ?? [];
	const me = useGetMyStaffQuery().data?.data;
	const people = team.filter((s) => s.profile && s.id !== me?.id);
	const [add, { isLoading }] = useAddItineraryEntryMutation();
	const save = async () => {
		try {
			await add({ day: d, kind, subjectStaffId: subject || undefined, note: note.trim() || undefined }).unwrap();
			toastSuccess(`Planned for ${shortDay(d)}`);
			onClose();
		} catch (err) {
			setErrors(orgFieldErrors(err));
			toastError(orgErrorMessage(err));
		}
	};
	return (
		<Sheet visible onClose={onClose} title="Plan a day">
			<View style={{ padding: 16, gap: 16 }}>
				<DatePicker label="Day" value={d} min={addDays(today, -31)} onChange={(v) => v && setD(v)} required quickPicks={[['Today', 0], ['Tomorrow', 1], ['In a week', 7]]} />
				{errors.day ? <Text tone="error" size={12}>{errors.day}</Text> : null}
				<Select label="What" options={Object.entries(ITINERARY_KIND_LABEL).map(([value, label]) => ({ value, label }))} value={kind} onChange={(v) => setKind(v as ItineraryKind)} />
				<Select label="With" options={[{ value: '', label: 'Nobody in particular' }, ...people.map((p) => ({ value: p.id, label: `${p.name} · ${p.profile!.positionLabel}` }))]} value={subject} onChange={setSubject} />
				<Input label="Note" value={note} onChangeText={setNote} placeholder="e.g. Ride along on the Allen Avenue route" error={errors.note} />
				<View style={{ flexDirection: 'row', gap: 12 }}>
					<Button title="Cancel" variant="outline" style={{ flex: 1 }} onPress={onClose} />
					<Button title="Add to plan" style={{ flex: 1 }} loading={isLoading} onPress={save} />
				</View>
			</View>
		</Sheet>
	);
}

/**
 * Weekly itinerary (web: app/sales/itinerary): which day a BUH or RSM spends
 * with whom, doing what. Logging a coaching session or meeting ticks it off.
 */
export default function ItineraryScreen() {
	const { colors } = useTheme();
	const today = lagosToday();
	const { isSuperAdmin } = usePrivilege();
	const me = useGetMyStaffQuery(undefined, { skip: isSuperAdmin }).data?.data;
	const myPosition = me?.profile?.position;
	const isPlanner = Boolean(myPosition && MANAGER_POSITIONS.includes(myPosition));
	const can = useCan('itinerary');
	const canPlan = isPlanner && can.create;
	const [date, setDate] = useState(today);
	const [managerId, setManagerId] = useState('');
	const [planning, setPlanning] = useState<string | null>(null);
	const staffData = useGetStaffListQuery({ limit: 100 }).data;
	const managers = useMemo(() => (staffData?.data ?? []).filter((s) => s.profile && MANAGER_POSITIONS.includes(s.profile.position) && s.id !== me?.id), [staffData, me?.id]);
	const viewing = managerId || (canPlan ? '' : (managers[0]?.id ?? ''));
	const { data, isLoading, isFetching, isError, error, refetch } = useGetItineraryQuery({ date, managerId: viewing || undefined }, { skip: !canPlan && !viewing });
	useApiError(isError, error, "Couldn't load the itinerary.");
	const [update] = useUpdateItineraryEntryMutation();
	const [remove] = useRemoveItineraryEntryMutation();
	const own = !viewing || viewing === me?.id;
	const days = data ? Array.from({ length: 7 }, (_, i) => addDays(data.weekStart, i)) : [];
	const byDay = (d: string) => (data?.data ?? []).filter((e) => e.day === d);
	const setStatus = async (e: ItineraryEntry, status: 'done' | 'cancelled' | 'planned') => {
		try {
			await update({ id: e.id, status }).unwrap();
		} catch (err) {
			toastError(orgErrorMessage(err));
		}
	};
	const drop = async (e: ItineraryEntry) => {
		try {
			await remove(e.id).unwrap();
			toastSuccess('Removed from the plan');
		} catch (err) {
			toastError(orgErrorMessage(err));
		}
	};
	return (
		<Page>
			<PageHeading title="Itinerary" subtitle="Who you spend each day with, doing what. Logging a coaching session or meeting ticks it off." />
			<View style={{ gap: 12, marginBottom: 16 }}>
				{managers.length > 0 ? <Select label="Whose week" options={[...(canPlan ? [{ value: '', label: 'My week' }] : []), ...managers.map((m) => ({ value: m.id, label: `${m.name} · ${m.profile!.positionLabel}` }))]} value={viewing} onChange={setManagerId} /> : null}
				<View style={{ alignItems: 'center' }}>
					<PeriodStepper label={data ? `${shortDay(data.weekStart)} – ${shortDay(addDays(data.weekStart, 6))}` : ' '} onPrev={() => setDate(addDays(date, -7))} onNext={() => setDate(addDays(date, 7))} />
				</View>
			</View>
			{!canPlan && !viewing ? (
				<EmptyState icon={CalendarDays} title="No itineraries to show" message="Itineraries belong to BUHs, RSMs and DSA Leads. Place managers in Team Members first." />
			) : isError ? (
				<EmptyState icon={CalendarDays} title="The itinerary isn't available" message="Check your connection and try again." action={<Button title="Try again" variant="outline" onPress={() => refetch()} />} />
			) : isLoading || !data ? (
				<View style={{ gap: 12 }}>
					{Array.from({ length: 4 }, (_, i) => (
						<Skeleton key={i} style={{ height: 96 }} />
					))}
				</View>
			) : (
				<View style={{ gap: 12, opacity: isFetching ? 0.7 : 1 }}>
					{days.map((d) => (
						<Card
							key={d}
							title={
								<Text weight="semibold" size={15} style={{ color: d === today ? colors.brandOrangeText : colors.textPrimary }}>
									{shortDay(d)}
									{d === today ? ' · Today' : ''}
								</Text>
							}
							aside={
								own && canPlan ? (
									<Pressable onPress={() => setPlanning(d)} accessibilityRole="button" accessibilityLabel={`Plan ${shortDay(d)}`} hitSlop={8}>
										<Plus size={18} color={colors.brandOrangeText} />
									</Pressable>
								) : undefined
							}
						>
							{byDay(d).length === 0 ? (
								<Text tone="tertiary" size={13} style={{ padding: 16 }}>
									Nothing planned
								</Text>
							) : (
								byDay(d).map((e, i) => (
									<View key={e.id} style={{ padding: 14, gap: 6, borderTopWidth: i ? 1 : 0, borderTopColor: colors.border, opacity: e.status === 'cancelled' ? 0.6 : 1 }}>
										<View style={{ flexDirection: 'row', gap: 6 }}>
											<Tag text={ITINERARY_KIND_LABEL[e.kind]} />
											{e.status !== 'planned' ? <Tag text={e.status === 'done' ? 'Done' : 'Cancelled'} tone={e.status === 'done' ? 'ok' : undefined} /> : null}
										</View>
										{e.subject ? (
											<Text weight="medium" size={14}>
												{e.subject.name}
											</Text>
										) : null}
										{e.note ? (
											<Text tone="secondary" size={13}>
												{e.note}
											</Text>
										) : null}
										{own && isPlanner && (can.edit || can.delete) ? (
											<View style={{ flexDirection: 'row', gap: 8 }}>
												{e.status === 'planned' ? (
													<>
														{can.edit ? <Button title="Done" size="sm" variant="outline" onPress={() => void setStatus(e, 'done')} /> : null}
														{can.edit ? <Button title="Cancel" size="sm" variant="ghost" onPress={() => void setStatus(e, 'cancelled')} /> : null}
														{can.delete ? <Button title="Remove" size="sm" variant="ghost" onPress={() => void drop(e)} /> : null}
													</>
												) : e.status === 'cancelled' && can.edit ? (
													<Button title="Plan again" size="sm" variant="ghost" onPress={() => void setStatus(e, 'planned')} />
												) : null}
											</View>
										) : null}
									</View>
								))
							)}
						</Card>
					))}
				</View>
			)}
			{planning ? <PlanSheet day={planning} onClose={() => setPlanning(null)} /> : null}
		</Page>
	);
}
