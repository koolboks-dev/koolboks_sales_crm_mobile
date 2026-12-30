import React, { useEffect, useMemo, useState } from 'react';
import { Pressable, View } from 'react-native';
import { Check, Clock, MapPinned, Pencil, Trash } from 'lucide-react-native';
import { useCan, usePrivilege } from '@/contexts/PrivilegeContext';
import { useApiError } from '@/hooks/useApiError';
import { toastError, toastSuccess } from '@/lib/toast';
import { orgErrorMessage } from '@/store/services/orgApi';
import { useGetAppSettingsQuery, useGetWorkSchedulesQuery, useSetWorkScheduleMutation, useUpdateAppSettingsMutation, type DayType, type WorkSchedule } from '@/store/services/fieldWorkApi';
import { useAssignShiftMutation, useCreateShiftMutation, useDeleteShiftMutation, useGetShiftPeopleQuery, useGetShiftsQuery, useUpdateShiftMutation, type Shift, type ShiftInput } from '@/store/services/shiftsApi';
import { formatTime12 } from '@/utils/time';
import { ClockInRulesSheet } from '@/components/features/attendance/TeamAttendance';
import { useTheme } from '@/theme/ThemeContext';
import Page, { PageHeading } from '@/components/shell/Page';
import { AccessRestricted } from '@/components/ui/StatePanel';
import { Card, Chip, EmptyState, Pager, SearchBox, Segmented, Select, Tag } from '@/components/ui/kit';
import Skeleton from '@/components/ui/Skeleton';
import Text from '@/components/ui/Text';
import Input from '@/components/ui/Input';
import Button from '@/components/ui/Button';
import Sheet from '@/components/ui/Sheet';

// The web's settings/FieldWork + attendance/Shifts (/sales/field-work): how
// check-ins are verified, clock-in time, shifts, and which days Merchandisers
// and Ambassadors work in the field or in their store.

export default function FieldWork() {
	const { canAccess } = usePrivilege();
	if (!canAccess('fieldWork', 'view'))
		return (
			<Page>
				<AccessRestricted message="You do not have permission to view Field work." />
			</Page>
		);
	return (
		<Page>
			<PageHeading title="Field work" subtitle="How check-ins are verified, and which days Merchandisers and Ambassadors work in the field or in their store." />
			<View style={{ gap: 14 }}>
				<ClockInPanel />
				<Shifts />
				<GeofenceRadius />
				<AngazaLink />
				<WorkDays />
			</View>
		</Page>
	);
}

function ClockInPanel() {
	const s = useGetAppSettingsQuery().data?.data;
	const [open, setOpen] = useState(false);
	return (
		<Card title="Clock-in time" padded>
			<View style={{ gap: 10 }}>
				<Text tone="secondary" size={13}>
					A clock-in after the grace period is marked Late, and their line manager and the Super Admins are told. Sundays and scheduled off days don’t count. People on a shift (below) use their shift’s times instead. Also on the Attendance page.
				</Text>
				{s ? (
					<Text size={14}>
						Clock in by <Text weight="semibold">{formatTime12(s.clockInTime)}</Text>, {s.clockInGraceMinutes} minutes’ grace{s.clockOutTime ? `, workday ends ${formatTime12(s.clockOutTime)}` : ''}.
					</Text>
				) : (
					<Skeleton style={{ height: 20 }} />
				)}
				<Button title="Clock-in rules" size="sm" variant="outline" onPress={() => setOpen(true)} />
			</View>
			{open ? <ClockInRulesSheet onClose={() => setOpen(false)} /> : null}
		</Card>
	);
}

const WEEKDAYS = [
	{ day: 1, label: 'Mon' },
	{ day: 2, label: 'Tue' },
	{ day: 3, label: 'Wed' },
	{ day: 4, label: 'Thu' },
	{ day: 5, label: 'Fri' },
	{ day: 6, label: 'Sat' },
	{ day: 0, label: 'Sun' },
];
const OPENS_OPTIONS = [30, 60, 120, 180, 240].map((m) => ({ value: String(m), label: m < 60 ? `${m} minutes before` : `${m / 60} hour${m === 60 ? '' : 's'} before` }));
const DEPARTMENTS = [
	{ value: '', label: 'All departments' },
	{ value: 'SALES', label: 'Sales' },
	{ value: 'AFTER_SALES', label: 'After Sales' },
	{ value: 'CUSTOMER_SUCCESS', label: 'Customer Success' },
	{ value: 'REPOSSESSION', label: 'Repossession' },
];
const shiftHours = (s: Pick<Shift, 'startTime' | 'endTime' | 'overnight'>) => `${formatTime12(s.startTime)} – ${formatTime12(s.endTime)}${s.overnight ? ' (next day)' : ''}`;
const HHMM = /^([01]\d|2[0-3]):[0-5]\d$/;

function Shifts() {
	const { colors } = useTheme();
	const can = useCan('fieldWork');
	const { data, isLoading, isError, error } = useGetShiftsQuery();
	useApiError(isError, error, "Couldn't load the shifts.");
	const shifts = data?.data ?? [];
	const [editing, setEditing] = useState<Shift | 'new' | null>(null);
	const [deleting, setDeleting] = useState<Shift | null>(null);
	return (
		<Card title={`Shifts${data ? ` (${shifts.length})` : ''}`} aside={can.edit ? <Button title="New shift" size="sm" onPress={() => setEditing('new')} /> : undefined} padded>
			<View style={{ gap: 10 }}>
				<Text tone="secondary" size={13}>
					People on a shift clock in against it: before the start they’re early, within the grace they’re on time, after it they’re late. A night shift counts for the day it started, and they’re clocked out when it ends. Everyone not on a shift keeps the clock-in time above.
				</Text>
				{isLoading ? (
					<Skeleton style={{ height: 80 }} />
				) : isError ? null : shifts.length === 0 ? (
					<EmptyState icon={Clock} title="No shifts yet" message={can.edit ? 'Make one (for example, Telesales night, 8:00 PM to 6:00 AM), then put people on it below.' : 'Shifts made by the admin show here.'} />
				) : (
					shifts.map((s) => (
						<View key={s.id} style={{ flexDirection: 'row', alignItems: 'center', gap: 8, padding: 10, borderRadius: 10, borderWidth: 1, borderColor: colors.border, opacity: s.isActive ? 1 : 0.6 }}>
							<View style={{ flex: 1, gap: 2 }}>
								<Text weight="semibold" size={14}>
									{s.name} <Text tone="secondary" size={13}>{shiftHours(s)}</Text>
								</Text>
								<Text tone="tertiary" size={12}>
									{s.daysLabel} · {s.graceMinutes} min grace · {s.memberCount ?? 0} {s.memberCount === 1 ? 'person' : 'people'}
									{s.isActive ? '' : ' · Off'}
								</Text>
							</View>
							{can.edit ? (
								<Pressable onPress={() => setEditing(s)} accessibilityRole="button" accessibilityLabel={`Edit ${s.name}`} hitSlop={6} style={{ padding: 6 }}>
									<Pencil size={16} color={colors.textSecondary} />
								</Pressable>
							) : null}
							{can.delete ? (
								<Pressable onPress={() => setDeleting(s)} accessibilityRole="button" accessibilityLabel={`Delete ${s.name}`} hitSlop={6} style={{ padding: 6 }}>
									<Trash size={16} color={colors.error} />
								</Pressable>
							) : null}
						</View>
					))
				)}
				{shifts.length ? <ShiftPeople shifts={shifts} canEdit={can.edit} /> : null}
			</View>
			{editing ? <ShiftSheet shift={editing === 'new' ? null : editing} onClose={() => setEditing(null)} /> : null}
			{deleting ? <DeleteShiftSheet shift={deleting} onClose={() => setDeleting(null)} /> : null}
		</Card>
	);
}

function ShiftPeople({ shifts, canEdit }: { shifts: Shift[]; canEdit: boolean }) {
	const { colors } = useTheme();
	const [show, setShow] = useState('');
	const [department, setDepartment] = useState('');
	const [search, setSearch] = useState('');
	const [query, setQuery] = useState('');
	const [pickedRaw, setPicked] = useState<string[]>([]);
	const [target, setTarget] = useState('');
	const { data, isLoading } = useGetShiftPeopleQuery({ shiftId: show || undefined, department: department || undefined, search: query || undefined });
	const [assign, { isLoading: saving }] = useAssignShiftMutation();
	const people = useMemo(() => data?.data ?? [], [data]);
	const picked = pickedRaw.filter((id) => people.some((x) => x.id === id));
	useEffect(() => {
		const t = setTimeout(() => setQuery(search.trim()), 300);
		return () => clearTimeout(t);
	}, [search]);
	const allPicked = people.length > 0 && picked.length === people.length;
	const apply = async () => {
		const shiftId = target === 'none' ? null : target;
		try {
			const r = await assign({ ids: picked, shiftId }).unwrap();
			const name = shifts.find((s) => s.id === shiftId)?.name;
			toastSuccess(r.data.changed ? `${r.data.changed} ${r.data.changed === 1 ? 'person' : 'people'} ${name ? `put on ${name}` : 'taken off their shift'}. They've been emailed.` : 'Nothing changed');
			setPicked([]);
			setTarget('');
		} catch (e) {
			toastError(orgErrorMessage(e));
		}
	};
	return (
		<View style={{ gap: 10, paddingTop: 10, borderTopWidth: 1, borderTopColor: colors.border }}>
			<Text weight="semibold" size={14}>
				Who is on which shift
			</Text>
			<SearchBox value={search} onChangeText={setSearch} placeholder="Search by name or email" />
			<View style={{ flexDirection: 'row', gap: 8 }}>
				<Select style={{ flex: 1 }} label="Show" options={[{ value: '', label: 'Everyone' }, { value: 'none', label: 'On no shift' }, ...shifts.map((s) => ({ value: s.id, label: s.name }))]} value={show} onChange={setShow} />
				<Select style={{ flex: 1 }} label="Department" options={DEPARTMENTS} value={department} onChange={setDepartment} />
			</View>
			{canEdit && picked.length ? (
				<View style={{ gap: 8, padding: 10, borderRadius: 10, backgroundColor: colors.brandOrangeSoft }}>
					<Text weight="medium" size={13}>
						{picked.length} picked
					</Text>
					<Select label="Move to" placeholder="Pick a shift" options={[...shifts.filter((s) => s.isActive).map((s) => ({ value: s.id, label: `${s.name} (${shiftHours(s)})` })), { value: 'none', label: 'No shift (company clock-in time)' }]} value={target} onChange={setTarget} />
					<Button title="Apply" loading={saving} disabled={!target} onPress={apply} />
				</View>
			) : null}
			{isLoading ? (
				<Skeleton style={{ height: 120 }} />
			) : people.length === 0 ? (
				<EmptyState icon={Clock} title="No one matches" message="Try a different search or filter." />
			) : (
				<>
					{canEdit ? (
						<View style={{ flexDirection: 'row' }}>
							<Chip on={allPicked} onPress={() => setPicked(allPicked ? [] : people.map((p) => p.id))} label={`Pick all ${people.length}`} />
						</View>
					) : null}
					{people.map((p) => {
						const on = picked.includes(p.id);
						return (
							<Pressable key={p.id} disabled={!canEdit} onPress={() => setPicked((x) => (on ? x.filter((id) => id !== p.id) : [...x, p.id]))} accessibilityRole={canEdit ? 'checkbox' : undefined} accessibilityState={canEdit ? { checked: on } : undefined} style={{ flexDirection: 'row', alignItems: 'center', gap: 10, paddingVertical: 6 }}>
								{canEdit ? <View style={{ width: 20, height: 20, borderRadius: 4, borderWidth: 1.5, borderColor: on ? colors.primary : colors.borderStrong, backgroundColor: on ? colors.primary : 'transparent', alignItems: 'center', justifyContent: 'center' }}>{on ? <Check size={13} color={colors.onPrimary} strokeWidth={3} /> : null}</View> : null}
								<View style={{ flex: 1 }}>
									<Text size={13} weight="medium">
										{p.name}
									</Text>
									<Text tone="tertiary" size={12}>
										{[p.role, p.departments].filter(Boolean).join(' · ')}
									</Text>
								</View>
								<Tag text={p.shift?.name ?? 'No shift'} tone={p.shift ? 'warn' : undefined} />
							</Pressable>
						);
					})}
				</>
			)}
		</View>
	);
}

function ShiftSheet({ shift, onClose }: { shift: Shift | null; onClose: () => void }) {
	const { colors } = useTheme();
	const [form, setForm] = useState<ShiftInput>(shift ? { name: shift.name, startTime: shift.startTime, endTime: shift.endTime, graceMinutes: shift.graceMinutes, opensBeforeMinutes: shift.opensBeforeMinutes, days: shift.days } : { name: '', startTime: '', endTime: '', graceMinutes: 15, opensBeforeMinutes: 120, days: [1, 2, 3, 4, 5, 6] });
	const [grace, setGrace] = useState(String(form.graceMinutes));
	const [errors, setErrors] = useState<Record<string, string>>({});
	const [create, { isLoading: creating }] = useCreateShiftMutation();
	const [update, { isLoading: updating }] = useUpdateShiftMutation();
	const set = <K extends keyof ShiftInput>(k: K, v: ShiftInput[K]) => setForm((f) => ({ ...f, [k]: v }));
	const overnight = HHMM.test(form.startTime) && HHMM.test(form.endTime) && form.endTime <= form.startTime;
	const submit = async () => {
		const e: Record<string, string> = {};
		const g = Number(grace);
		if (!form.name.trim()) e.name = 'Give the shift a name';
		if (!HHMM.test(form.startTime)) e.startTime = 'Pick the start (like 20:00)';
		if (!HHMM.test(form.endTime)) e.endTime = 'Pick the end (like 06:00)';
		else if (form.endTime === form.startTime) e.endTime = "Can't be the same as the start";
		if (!Number.isInteger(g) || g < 0 || g > 240) e.grace = '0 to 240 minutes';
		if (!form.days.length) e.days = 'Pick at least one day';
		setErrors(e);
		if (Object.keys(e).length) return;
		try {
			const body = { ...form, name: form.name.trim(), graceMinutes: g };
			if (shift) await update({ id: shift.id, ...body }).unwrap();
			else await create(body).unwrap();
			toastSuccess(shift ? `${body.name} saved${shift.memberCount ? '. Its people have been emailed' : ''}` : `${body.name} made. Now put people on it.`);
			onClose();
		} catch (err) {
			toastError(orgErrorMessage(err));
		}
	};
	return (
		<Sheet visible onClose={onClose} title={shift ? `Edit ${shift.name}` : 'New shift'} maxHeight="95%">
			<View style={{ padding: 16, gap: 14 }}>
				<Input label="Name" required value={form.name} onChangeText={(v) => set('name', v)} placeholder="Telesales night" error={errors.name} />
				<View style={{ flexDirection: 'row', gap: 12 }}>
					<View style={{ flex: 1 }}>
						<Input label="Starts (HH:MM)" required value={form.startTime} onChangeText={(v) => set('startTime', v)} placeholder="20:00" error={errors.startTime} />
					</View>
					<View style={{ flex: 1 }}>
						<Input label="Ends (HH:MM)" required value={form.endTime} onChangeText={(v) => set('endTime', v)} placeholder="06:00" error={errors.endTime} />
					</View>
				</View>
				{overnight ? (
					<Text size={12} style={{ color: colors.brandOrangeText }}>
						Runs past midnight: ends {formatTime12(form.endTime)} the next day, and counts for the day it starts.
					</Text>
				) : null}
				<Input label="Grace (minutes)" keyboardType="numeric" value={grace} onChangeText={setGrace} error={errors.grace} />
				<Select label="Clock-in opens" options={OPENS_OPTIONS} value={String(form.opensBeforeMinutes)} onChange={(v) => set('opensBeforeMinutes', Number(v))} />
				<Text weight="medium" size={13}>
					Days it runs
				</Text>
				<View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
					{WEEKDAYS.map((d) => (
						<Chip key={d.day} label={d.label} on={form.days.includes(d.day)} onPress={() => set('days', form.days.includes(d.day) ? form.days.filter((x) => x !== d.day) : [...form.days, d.day])} />
					))}
				</View>
				{errors.days ? <Text tone="error" size={12}>{errors.days}</Text> : null}
				<Button title={shift ? 'Save' : 'Make shift'} loading={creating || updating} onPress={submit} />
			</View>
		</Sheet>
	);
}

function DeleteShiftSheet({ shift, onClose }: { shift: Shift; onClose: () => void }) {
	const [remove, { isLoading }] = useDeleteShiftMutation();
	const go = async () => {
		try {
			await remove(shift.id).unwrap();
			toastSuccess(`${shift.name} deleted`);
			onClose();
		} catch (e) {
			toastError(orgErrorMessage(e));
		}
	};
	return (
		<Sheet visible onClose={onClose} title={`Delete ${shift.name}?`}>
			<View style={{ padding: 16, gap: 12 }}>
				<Text size={14}>{shift.memberCount ? `The ${shift.memberCount} ${shift.memberCount === 1 ? 'person' : 'people'} on it go back to the company clock-in time, and are emailed. Past clock-ins keep the shift's name.` : "No one is on it. Past clock-ins keep the shift's name."}</Text>
				<View style={{ flexDirection: 'row', gap: 8 }}>
					<Button title="Cancel" variant="outline" style={{ flex: 1 }} onPress={onClose} />
					<Button title="Delete" variant="danger" style={{ flex: 1 }} loading={isLoading} onPress={go} />
				</View>
			</View>
		</Sheet>
	);
}

function GeofenceRadius() {
	const canChange = useCan('fieldWork').edit;
	const { data, isLoading, isError, error } = useGetAppSettingsQuery();
	const [update, { isLoading: saving }] = useUpdateAppSettingsMutation();
	const saved = data?.data.geofenceRadiusM;
	const options = data?.data.geofenceRadiusOptions ?? [10, 20, 50, 100];
	const [picked, setChoice] = useState<number | null>(null);
	const choice = picked ?? saved ?? null;
	useApiError(isError, error, "Couldn't load the check-in radius.");
	const save = async () => {
		if (choice === null) return;
		try {
			await update({ geofenceRadiusM: choice }).unwrap();
			toastSuccess(`Check-in radius set to ${choice} m`);
			setChoice(null);
		} catch (e) {
			toastError(orgErrorMessage(e));
		}
	};
	return (
		<Card title="Check-in radius" padded>
			<View style={{ gap: 10 }}>
				<Text tone="secondary" size={13}>
					A visit is Verified when the agent checks in within this distance of the customer’s saved location. Check-ins further away are still saved, flagged Outside location for their manager to review.
				</Text>
				{isLoading ? (
					<Skeleton style={{ height: 44 }} />
				) : isError ? null : (
					<>
						<Segmented label="Check-in radius" value={String(choice ?? '')} onChange={(v) => canChange && setChoice(Number(v))} options={options.map((m) => ({ value: String(m), label: `${m} m` }))} />
						<View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
							{canChange ? <Button title="Save" size="sm" loading={saving} disabled={choice === saved} onPress={save} /> : null}
							{data?.data.isDefault ? <Tag text="Default" /> : null}
						</View>
					</>
				)}
				{!canChange ? (
					<Text tone="tertiary" size={12}>
						Your role can’t change this. Ask your admin (Settings → Permission → Field Work → Edit).
					</Text>
				) : null}
			</View>
		</Card>
	);
}

function AngazaLink() {
	const canChange = useCan('fieldWork').edit;
	const { data, isLoading, isError } = useGetAppSettingsQuery();
	const [update, { isLoading: saving }] = useUpdateAppSettingsMutation();
	const saved = data?.data.angazaUrl ?? '';
	const [draft, setValue] = useState<string | null>(null);
	const value = draft ?? saved;
	const [error, setError] = useState('');
	const save = async () => {
		const v = value.trim();
		if (v && !/^https?:\/\/\S+$/i.test(v)) return setError('Enter a full link starting with https://');
		setError('');
		try {
			await update({ angazaUrl: v }).unwrap();
			toastSuccess(v ? 'Angaza link saved' : 'Angaza link removed');
			setValue(null);
		} catch (e) {
			toastError(orgErrorMessage(e));
		}
	};
	return (
		<Card title="Angaza hand-off" padded>
			<View style={{ gap: 10 }}>
				<Text tone="secondary" size={13}>
					Agents see a Prospect on Angaza button on their visit and call reports when this is set. It opens this page in Angaza, and the report notes the hand-off.
				</Text>
				{isLoading ? (
					<Skeleton style={{ height: 44 }} />
				) : isError ? null : canChange ? (
					<>
						<Input label="Angaza page" value={value} onChangeText={setValue} placeholder="https://" autoCapitalize="none" keyboardType="url" error={error} />
						<Button title="Save" size="sm" loading={saving} disabled={value.trim() === saved} onPress={save} />
					</>
				) : (
					<Text size={13}>{saved || 'Not set'}</Text>
				)}
			</View>
		</Card>
	);
}

const NEXT: Record<DayType, DayType> = { field: 'store', store: 'off', off: 'field' };
const DAY_TYPE_LABEL: Record<DayType, string> = { field: 'Field', store: 'Store', off: 'Off' };

function WorkDays() {
	const canChange = useCan('fieldWork').edit;
	const { colors } = useTheme();
	const [search, setSearch] = useState('');
	const [query, setQuery] = useState('');
	const [unscheduled, setUnscheduled] = useState(false);
	const [page, setPage] = useState(1);
	useEffect(() => {
		const t = setTimeout(() => (setQuery(search.trim()), setPage(1)), 300);
		return () => clearTimeout(t);
	}, [search]);
	const { data, isLoading, isError, error } = useGetWorkSchedulesQuery({ search: query || undefined, unscheduled, page, limit: 25 });
	useApiError(isError, error, "Couldn't load work days.");
	const rows = data?.data ?? [];
	return (
		<Card title={`Work days${data ? ` (${data.pagination.total})` : ''}`} padded>
			<View style={{ gap: 10 }}>
				<Text tone="secondary" size={13}>
					Merchandisers and Ambassadors have different targets on field days and store days.{canChange ? ' Tap a day to switch it between Field, Store and Off, then save.' : ''} People without a schedule count every day as a store day.
				</Text>
				<View style={{ flexDirection: 'row', gap: 12 }}>
					{(['field', 'store', 'off'] as DayType[]).map((t) => (
						<View key={t} style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
							<DayChip t={t} small />
							<Text tone="secondary" size={12}>
								{DAY_TYPE_LABEL[t]}
								{t !== 'off' ? ' day' : ''}
							</Text>
						</View>
					))}
				</View>
				<SearchBox value={search} onChangeText={setSearch} placeholder="Search by name, email or employee code" />
				<View style={{ flexDirection: 'row' }}>
					<Chip on={unscheduled} onPress={() => (setUnscheduled(!unscheduled), setPage(1))} label="Only people without a schedule" />
				</View>
				{isError ? (
					<EmptyState icon={MapPinned} title="Work days unavailable" message="They couldn't be loaded just now. Try again in a moment." />
				) : isLoading ? (
					<Skeleton style={{ height: 160 }} />
				) : rows.length === 0 ? (
					<EmptyState icon={MapPinned} title={query || unscheduled ? 'No one matches' : 'No Merchandisers or Ambassadors yet'} message={query || unscheduled ? 'Try a different search, or show everyone.' : 'Give people the Merchandiser or Ambassador position on Team Members, then set their days here.'} />
				) : (
					rows.map((row) => <ScheduleRow key={`${row.staff.id}:${row.week.map((d) => d.dayType).join('')}`} row={row} canEdit={canChange} borderColor={colors.border} />)
				)}
				<Pager page={page} pages={data?.pagination.totalPages ?? 1} onChange={setPage} />
			</View>
		</Card>
	);
}

function DayChip({ t, small, children }: { t: DayType; small?: boolean; children?: React.ReactNode }) {
	const { colors } = useTheme();
	const style = t === 'field' ? { backgroundColor: colors.brandOrangeSoft, borderColor: colors.brandOrange, borderStyle: 'solid' as const } : t === 'store' ? { backgroundColor: colors.surface, borderColor: colors.borderStrong, borderStyle: 'solid' as const } : { backgroundColor: colors.background, borderColor: colors.border, borderStyle: 'dashed' as const };
	return <View style={[{ borderWidth: 1, borderRadius: 8, alignItems: 'center', justifyContent: 'center' }, small ? { width: 14, height: 14, borderRadius: 4 } : { minWidth: 42, paddingVertical: 6, paddingHorizontal: 4 }, style]}>{children}</View>;
}

function ScheduleRow({ row, canEdit, borderColor }: { row: WorkSchedule; canEdit: boolean; borderColor: string }) {
	const { colors } = useTheme();
	const savedWeek = row.week.map((d) => d.dayType);
	const [week, setWeek] = useState<DayType[]>(savedWeek);
	const [setSchedule, { isLoading: saving }] = useSetWorkScheduleMutation();
	const changed = week.some((d, i) => d !== savedWeek[i]);
	const canSave = changed || !row.hasSchedule;
	const allOff = week.every((d) => d === 'off');
	const { staff } = row;
	const save = async () => {
		try {
			await setSchedule({ id: staff.id, week }).unwrap();
			toastSuccess(`Work days saved for ${staff.name}`);
		} catch (e) {
			toastError(orgErrorMessage(e));
		}
	};
	return (
		<View style={{ gap: 8, paddingTop: 10, borderTopWidth: 1, borderTopColor: borderColor }}>
			<View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
				<View style={{ flex: 1 }}>
					<Text weight="medium" size={14}>
						{staff.name}
					</Text>
					<Text tone="tertiary" size={12}>
						{[staff.positionLabel, staff.businessUnit?.name, staff.assignedStore].filter(Boolean).join(' · ')}
					</Text>
				</View>
				{!row.hasSchedule ? <Tag text="Not set" tone="warn" /> : null}
			</View>
			<View accessibilityRole="none" accessibilityLabel={`Work days for ${staff.name}`} style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 6 }}>
				{row.week.map((d, i) => {
					const t = week[i]!;
					return (
						<Pressable key={d.weekday} disabled={!canEdit} onPress={() => setWeek((w) => w.map((x, j) => (j === i ? NEXT[x] : x)))} accessibilityRole={canEdit ? 'button' : 'text'} accessibilityLabel={`${d.label}: ${DAY_TYPE_LABEL[t]}${canEdit ? '. Change' : ''}`}>
							<DayChip t={t}>
								<Text size={10} tone="tertiary">
									{d.label}
								</Text>
								<Text size={12} weight="semibold" style={{ color: t === 'field' ? colors.brandOrangeText : t === 'off' ? colors.textTertiary : colors.textPrimary }}>
									{DAY_TYPE_LABEL[t]}
								</Text>
							</DayChip>
						</Pressable>
					);
				})}
			</View>
			{canEdit && (changed || canSave) ? (
				<View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
					{allOff && changed ? (
						<Text tone="error" size={12} style={{ flex: 1 }}>
							Needs a working day
						</Text>
					) : (
						<View style={{ flex: 1 }} />
					)}
					{changed ? <Button title="Cancel" size="sm" variant="outline" disabled={saving} onPress={() => setWeek(savedWeek)} /> : null}
					{canSave ? <Button title="Save" size="sm" loading={saving} disabled={allOff} onPress={save} /> : null}
				</View>
			) : null}
		</View>
	);
}
