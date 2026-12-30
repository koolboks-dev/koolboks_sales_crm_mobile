import React, { useMemo, useState } from 'react';
import { Image, Linking, Modal, Pressable, View } from 'react-native';
import { Redirect } from 'expo-router';
import { Camera, ChevronLeft, ChevronRight, Clock, ExternalLink, MapPin, Phone, Trash, UserRound, X } from 'lucide-react-native';
import { usePrivilege } from '@/contexts/PrivilegeContext';
import { toastError, toastSuccess } from '@/lib/toast';
import { pickPhoto, photoForm, takePhoto } from '@/lib/upload';
import { useDeleteAttendancePhotoMutation, useListAttendanceQuery, useListLateAttendanceQuery, useUpdateAttendancePhotoMutation, useUploadAttendancePhotoMutation, type AttendanceRecord } from '@/store/services/attendanceApi';
import { useGetAppSettingsQuery, useUpdateAppSettingsMutation } from '@/store/services/fieldWorkApi';
import { orgErrorMessage, useGetBusinessUnitsQuery, useGetRegionsQuery } from '@/store/services/orgApi';
import { lagosToday } from '@/store/services/visitPlansApi';
import { addDays } from '@/utils/fieldActivity';
import { formatTime12 } from '@/utils/time';
import { DEPARTMENT_LABEL, type DepartmentCode } from '@/utils/permissionModules';
import { useTheme } from '@/theme/ThemeContext';
import Page, { PageHeading } from '@/components/shell/Page';
import AttendanceWidget from '@/components/features/attendance/AttendanceWidget';
import { Card, EmptyState, SearchBox, Segmented, Select, Stat, StatGrid, Tag } from '@/components/ui/kit';
import DatePicker from '@/components/ui/DatePicker';
import Skeleton from '@/components/ui/Skeleton';
import Text from '@/components/ui/Text';
import Input from '@/components/ui/Input';
import Button from '@/components/ui/Button';
import Sheet from '@/components/ui/Sheet';

// The web's app/sales/attendance (and every department's Attendance): the
// day's check-in photos, GPS and clock-in times for the caller's team, who
// hasn't checked in, who's on leave, and late clock-ins over a range.

const lateText = (mins: number, long = false) => {
	const h = Math.floor(mins / 60);
	const m = mins % 60;
	if (long) {
		const part = (n: number, unit: string) => `${n} ${unit}${n === 1 ? '' : 's'}`;
		return [h ? part(h, 'hour') : '', m || !h ? part(m, 'minute') : ''].filter(Boolean).join(' ');
	}
	return [h ? `${h} h` : '', m || !h ? `${m} min` : ''].filter(Boolean).join(' ');
};
const dayLabel = (ymd: string) => new Date(`${ymd}T12:00:00Z`).toLocaleDateString('en-NG', { weekday: 'short', day: 'numeric', month: 'short', timeZone: 'UTC' });
const formatTime = (iso?: string | null) => (iso ? new Date(iso).toLocaleTimeString('en-NG', { hour: '2-digit', minute: '2-digit', timeZone: 'Africa/Lagos' }) : '');
type Contact = { name: string; phone: string; position?: string; businessUnit?: string };
const contactOf = (r: { userName?: string | null; userPhone?: string | null; positionLabel?: string; position?: string; businessUnitName?: string | null; regionName?: string | null }): Contact => ({ name: r.userName || 'Staff Member', phone: r.userPhone!, position: r.positionLabel || r.position, businessUnit: r.businessUnitName || r.regionName || undefined });

export default function TeamAttendance({ department }: { department: Exclude<DepartmentCode, 'SHARED'> }) {
	const { isSuperAdmin, isAdmin, userPrivileges } = usePrivilege();
	const afterSales = department !== 'SALES';
	const deptLabel = DEPARTMENT_LABEL[department];
	const { colors } = useTheme();
	const [todayStr] = useState(lagosToday);
	const [date, setDate] = useState(todayStr);
	const [view, setView] = useState<'all' | 'late'>('all');
	const lateOnly = view === 'late';
	const [lateFrom, setLateFrom] = useState(() => addDays(todayStr, -6));
	const [search, setSearch] = useState('');
	const [regionId, setRegionId] = useState('');
	const [buId, setBuId] = useState('');
	const [userId, setUserId] = useState('');
	const [preview, setPreview] = useState<AttendanceRecord | null>(null);
	const [contact, setContact] = useState<Contact | null>(null);
	const [replacing, setReplacing] = useState<AttendanceRecord | null>(null);
	const [removing, setRemoving] = useState<AttendanceRecord | null>(null);
	const [rulesOpen, setRulesOpen] = useState(false);
	const rules = useGetAppSettingsQuery().data?.data;
	const regions = useGetRegionsQuery().data?.data ?? [];
	const businessUnits = useGetBusinessUnitsQuery({ regionId: regionId || undefined }, { skip: !regionId }).data?.data ?? [];
	const { data: listData, isLoading, isFetching, isError, refetch } = useListAttendanceQuery({ date, regionId: regionId || undefined, businessUnitId: buId || undefined, department });
	const late = useListLateAttendanceQuery({ from: lateFrom, to: date, regionId: regionId || undefined, businessUnitId: buId || undefined, department }, { skip: !lateOnly || lateFrom > date });
	const lateRecords = useMemo(() => late.data?.data ?? [], [late.data]);
	const stats = listData?.stats ?? { totalStaff: 0, checkedIn: 0, notCheckedIn: 0, rate: 0, onLeave: 0 };
	const records = useMemo(() => listData?.data ?? [], [listData]);
	const absent = useMemo(() => listData?.notCheckedIn ?? [], [listData]);
	const onLeave = useMemo(() => listData?.onLeave ?? [], [listData]);
	const staffOptions = useMemo(() => {
		const map = new Map<string, string>();
		[...records, ...absent, ...lateRecords].forEach((r) => r.userId && r.userName && map.set(r.userId, r.userName));
		return [...map.entries()].map(([id, name]) => ({ value: id, label: name })).sort((a, b) => a.label.localeCompare(b.label));
	}, [records, absent, lateRecords]);
	const matches = (r: { userId: string; userName?: string | null; positionLabel?: string; position?: string; businessUnitName?: string | null; regionName?: string | null; notes?: string | null }) => {
		if (userId && r.userId !== userId) return false;
		const term = search.trim().toLowerCase();
		return !term || [r.userName, r.positionLabel || r.position, r.businessUnitName, r.regionName, r.notes].some((v) => (v || '').toLowerCase().includes(term));
	};
	const shown = records.filter(matches);
	const shownAbsent = absent.filter(matches);
	const shownLeave = onLeave.filter(matches);
	const shownLate = lateRecords.filter(matches);
	const filtered = Boolean(search || regionId || buId || userId);
	const isToday = date === todayStr;
	const refresh = () => {
		void refetch();
		if (lateOnly) void late.refetch();
	};
	// Sales' team attendance is for managers; everyone else clocks in from the card on My day.
	if (!afterSales && userPrivileges && !isAdmin && !isSuperAdmin) return <Redirect href="/sales/home" />;
	const lateRange = lateFrom === date ? date : `${lateFrom} to ${date}`;
	return (
		<Page>
			<PageHeading
				title={afterSales ? `${deptLabel} Attendance` : isSuperAdmin ? 'Sales Attendance Overview' : 'Team Attendance'}
				subtitle={afterSales ? `Daily check-in photos, GPS and clock-in times for the ${deptLabel} team` : isSuperAdmin ? 'Daily morning check-in photos, location GPS, and clock-in records across all regions' : 'Daily morning check-in photos, location GPS, and clock-in records for your direct reports and team'}
			/>
			<View style={{ gap: 14 }}>
				<View style={{ flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', gap: 8 }}>
					{rules ? <Tag text={`Clock in by ${rules.clockInTime}${rules.clockOutTime ? ` · ends ${rules.clockOutTime}` : ''}`} /> : null}
					{isSuperAdmin ? <Button title="Clock-in rules" size="sm" variant="outline" onPress={() => setRulesOpen(true)} /> : null}
					<Button title="Refresh" size="sm" variant="outline" disabled={isFetching} onPress={refresh} />
				</View>
				<AttendanceWidget />
				<StatGrid>
					<Stat label="Total Team" value={isLoading ? '—' : String(stats.totalStaff)} hint="Active team members" />
					<Stat label="Checked In" value={isLoading ? '—' : String(stats.checkedIn)} hint="Morning photo recorded" />
					<Stat label="Not Checked In" value={isLoading ? '—' : String(stats.notCheckedIn)} hint={stats.onLeave ? `Pending morning check-in · ${stats.onLeave} on leave` : 'Pending morning check-in'} />
					<Stat label="Attendance Rate" value={isLoading ? '—' : `${stats.rate}%`} hint={`Team attendance on ${date}`} />
				</StatGrid>
				<Card padded>
					<View style={{ gap: 12 }}>
						<Segmented label="Show" size="sm" value={view} onChange={setView} options={[{ value: 'all', label: 'All clock-ins' }, { value: 'late', label: 'Late clock-ins' }]} />
						<SearchBox value={search} onChangeText={setSearch} placeholder="Search team members by name, position, or notes..." />
						<View style={{ flexDirection: 'row', gap: 12 }}>
							{lateOnly ? (
								<View style={{ flex: 1 }}>
									<DatePicker label="From" value={lateFrom} min={addDays(date, -92)} max={date} onChange={(v) => v && setLateFrom(v)} />
								</View>
							) : null}
							<View style={{ flex: 1 }}>
								<DatePicker label={lateOnly ? 'To' : 'Date'} value={date} max={todayStr} quickPicks={[['Today', 0], ['Yesterday', -1]]} onChange={(v) => v && setDate(v)} />
							</View>
						</View>
						{lateOnly && lateFrom > date ? <Text tone="error" size={12}>Pick a day on or before the end date</Text> : null}
						{!afterSales && (isSuperAdmin || isAdmin) && regions.length ? <Select label="Region" options={[{ value: '', label: 'All regions' }, ...regions.map((rg) => ({ value: rg.id, label: `${rg.name} (${rg.code})` }))]} value={regionId} onChange={(v) => (setRegionId(v), setBuId(''))} /> : null}
						{!afterSales && businessUnits.length ? <Select label="Business unit" options={[{ value: '', label: 'All business units' }, ...businessUnits.map((bu) => ({ value: bu.id, label: bu.name }))]} value={buId} onChange={setBuId} /> : null}
						{staffOptions.length ? <Select label="Team member" options={[{ value: '', label: 'All team members' }, ...staffOptions]} value={userId} onChange={setUserId} /> : null}
						{filtered || !isToday || lateOnly ? (
							<Button
								title="Reset filters"
								size="sm"
								variant="ghost"
								onPress={() => {
									setRegionId('');
									setBuId('');
									setUserId('');
									setSearch('');
									setDate(todayStr);
									setView('all');
									setLateFrom(addDays(todayStr, -6));
								}}
							/>
						) : null}
					</View>
				</Card>
				{lateOnly ? (
					late.isFetching ? (
						<Skeleton style={{ height: 240 }} />
					) : late.isError ? (
						<EmptyState icon={UserRound} title="Late clock-ins aren't available" message="Check your connection and try again." action={<Button title="Try again" variant="outline" onPress={() => late.refetch()} />} />
					) : shownLate.length === 0 ? (
						<EmptyState icon={UserRound} title="No late clock-ins" message={`No one${filtered ? ' matching your filters' : ' in your team'} clocked in late on ${lateRange}.`} />
					) : (
						<Card title={`Late clock-ins, ${lateRange}`} aside={<Tag text={`${shownLate.length} late · ${new Set(shownLate.map((r) => r.userId)).size} people`} tone="warn" />}>
							{shownLate.map((r, i) => (
								<View key={r.id} style={{ padding: 14, gap: 4, borderTopWidth: i ? 1 : 0, borderTopColor: colors.border }}>
									<View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
										<Text weight="medium" size={14} style={{ flex: 1 }} numberOfLines={1}>
											{r.userName || 'Staff Member'}
										</Text>
										<Tag text={`${lateText(r.minutesLate ?? 0)} late`} tone="error" />
									</View>
									<Text tone="tertiary" size={12}>
										{[dayLabel(r.date), `in at ${formatTime(r.checkInTime)}`, r.shiftName ? `${r.shiftName} shift` : 'Clock-in time', r.positionLabel || r.position, r.businessUnitName || r.regionName].filter(Boolean).join(' · ')}
									</Text>
									{r.userPhone ? <PhoneLink phone={r.userPhone} onPress={() => setContact(contactOf(r))} /> : null}
								</View>
							))}
						</Card>
					)
				) : isLoading ? (
					[0, 1].map((i) => <Skeleton key={i} style={{ height: 320 }} />)
				) : isError ? (
					<EmptyState icon={UserRound} title="Attendance isn't available" message="Check your connection and try again." action={<Button title="Try again" variant="outline" onPress={refresh} />} />
				) : shown.length === 0 ? (
					<EmptyState icon={UserRound} title="No check-ins yet" message={`No one${filtered ? ' matching your filters' : ' in your team'} has checked in on ${date}.`} />
				) : (
					shown.map((r) => <RecordCard key={r.id} r={r} superAdmin={isSuperAdmin} onPhoto={() => setPreview(r)} onCall={() => setContact(contactOf(r))} onReplace={() => setReplacing(r)} onRemove={() => setRemoving(r)} />)
				)}
				{!lateOnly && !isLoading && !isError && shownLeave.length ? (
					<Card title="On leave" aside={<Tag text={String(shownLeave.length)} tone="ok" />}>
						{shownLeave.map((p, i) => (
							<View key={p.userId} style={{ padding: 14, gap: 2, borderTopWidth: i ? 1 : 0, borderTopColor: colors.border }}>
								<Text weight="medium" size={14}>
									{p.userName}
								</Text>
								<Text tone="tertiary" size={12}>
									{[p.positionLabel || p.position, p.businessUnitName || p.regionName, (p as { leaveType?: string }).leaveType].filter(Boolean).join(' · ')}
								</Text>
							</View>
						))}
					</Card>
				) : null}
				{!lateOnly && !isLoading && !isError && shownAbsent.length ? (
					<Card title={isToday ? 'Not checked in yet' : `Didn't check in on ${date}`} aside={<Tag text={String(shownAbsent.length)} tone="warn" />}>
						{shownAbsent.map((p, i) => (
							<View key={p.userId} style={{ padding: 14, gap: 2, borderTopWidth: i ? 1 : 0, borderTopColor: colors.border }}>
								<Text weight="medium" size={14}>
									{p.userName}
								</Text>
								<Text tone="tertiary" size={12}>
									{[p.positionLabel || p.position, p.businessUnitName || p.regionName].filter(Boolean).join(' · ')}
								</Text>
								{p.userPhone ? <PhoneLink phone={p.userPhone} onPress={() => setContact(contactOf(p))} /> : null}
							</View>
						))}
					</Card>
				) : null}
			</View>
			{preview ? <PhotoPreview r={preview} list={shown.filter((x) => x.photoUrl)} onMove={setPreview} superAdmin={isSuperAdmin} onClose={() => setPreview(null)} onCall={() => (setPreview(null), setContact(contactOf(preview)))} onReplace={() => (setPreview(null), setReplacing(preview))} onRemove={() => (setPreview(null), setRemoving(preview))} /> : null}
			{contact ? <ContactSheet c={contact} onClose={() => setContact(null)} /> : null}
			{replacing ? <ReplacePhotoSheet r={replacing} onClose={() => setReplacing(null)} /> : null}
			{removing ? <RemovePhotoSheet r={removing} onClose={() => setRemoving(null)} /> : null}
			{rulesOpen ? <ClockInRulesSheet onClose={() => setRulesOpen(false)} /> : null}
		</Page>
	);
}

function PhoneLink({ phone, onPress }: { phone: string; onPress: () => void }) {
	const { colors } = useTheme();
	return (
		<Pressable onPress={onPress} accessibilityRole="button" accessibilityLabel={`Contact ${phone}`} hitSlop={6} style={{ flexDirection: 'row', alignItems: 'center', gap: 6, alignSelf: 'flex-start' }}>
			<Phone size={14} color={colors.brandOrangeText} />
			<Text size={13} weight="medium" style={{ color: colors.brandOrangeText }}>
				{phone}
			</Text>
		</Pressable>
	);
}

function RecordCard({ r, superAdmin, onPhoto, onCall, onReplace, onRemove }: { r: AttendanceRecord; superAdmin: boolean; onPhoto: () => void; onCall: () => void; onReplace: () => void; onRemove: () => void }) {
	const { colors } = useTheme();
	const [failed, setFailed] = useState(false);
	const out = Boolean(r.clockOutTime || r.status === 'clocked_out');
	const badge = (text: string, bg: string) => (
		<View style={{ paddingHorizontal: 8, paddingVertical: 3, borderRadius: 999, backgroundColor: bg }}>
			<Text size={10} weight="semibold" style={{ color: '#fff' }}>
				{text}
			</Text>
		</View>
	);
	return (
		<View style={{ borderRadius: 12, borderWidth: 1, borderColor: colors.border, backgroundColor: colors.surface, overflow: 'hidden' }}>
			<Pressable onPress={onPhoto} accessibilityRole="imagebutton" accessibilityLabel={`${r.userName || 'Staff member'}'s check-in photo`}>
				{r.photoUrl && !failed ? (
					<Image source={{ uri: r.photoUrl }} onError={() => setFailed(true)} style={{ width: '100%', height: 220, backgroundColor: colors.background }} resizeMode="cover" />
				) : (
					<View style={{ height: 160, alignItems: 'center', justifyContent: 'center', gap: 6, backgroundColor: colors.background }}>
						<Camera size={26} color={colors.textTertiary} />
						<Text tone="tertiary" size={12}>
							No photo available
						</Text>
					</View>
				)}
				<View style={{ position: 'absolute', top: 10, left: 10, right: superAdmin ? 80 : 10, flexDirection: 'row', flexWrap: 'wrap', gap: 6 }}>
					{badge(out ? 'Clocked Out' : 'Present', out ? 'rgba(0,0,0,0.65)' : colors.success)}
					{r.isLate ? badge(`Late · ${lateText(r.minutesLate ?? 0)}`, colors.error) : null}
					{r.minutesEarly != null ? badge(`Early · ${lateText(r.minutesEarly)}`, colors.success) : null}
					{r.shiftName ? badge(r.shiftName, 'rgba(0,0,0,0.6)') : null}
					{r.autoClockedOut ? badge(r.shiftName ? 'Auto at shift end' : 'Auto 11:59 PM', 'rgba(0,0,0,0.6)') : null}
				</View>
				<View style={{ position: 'absolute', bottom: 10, right: 10, flexDirection: 'row', alignItems: 'center', gap: 4, paddingHorizontal: 8, paddingVertical: 4, borderRadius: 999, backgroundColor: 'rgba(0,0,0,0.6)' }}>
					<Clock size={12} color="#fff" />
					<Text size={11} weight="semibold" style={{ color: '#fff' }}>
						{formatTime(r.checkInTime)}
					</Text>
				</View>
			</Pressable>
			{superAdmin ? (
				<View style={{ position: 'absolute', top: 8, right: 8, flexDirection: 'row', gap: 6 }}>
					<Pressable onPress={onReplace} accessibilityRole="button" accessibilityLabel="Replace photo" style={{ padding: 8, borderRadius: 999, backgroundColor: 'rgba(0,0,0,0.6)' }}>
						<Camera size={14} color="#fff" />
					</Pressable>
					{r.photoUrl ? (
						<Pressable onPress={onRemove} accessibilityRole="button" accessibilityLabel="Remove photo" style={{ padding: 8, borderRadius: 999, backgroundColor: 'rgba(0,0,0,0.6)' }}>
							<Trash size={14} color="#fff" />
						</Pressable>
					) : null}
				</View>
			) : null}
			<View style={{ padding: 14, gap: 8 }}>
				<View style={{ flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', gap: 6 }}>
					<Text weight="bold" size={14} style={{ flexShrink: 1 }}>
						{r.userName || 'Staff Member'}
					</Text>
					<Tag text={r.positionLabel || r.position || 'Staff'} />
				</View>
				{r.regionName || r.businessUnitName ? (
					<Text tone="secondary" size={12}>
						{[r.regionName, r.businessUnitName].filter(Boolean).join(' · ')}
					</Text>
				) : null}
				<View style={{ gap: 5, paddingTop: 8, borderTopWidth: 1, borderTopColor: colors.border }}>
					<Row label="Clocked In:" value={formatTime(r.checkInTime)} />
					<Row label="Clocked Out:" value={r.clockOutTime ? `${formatTime(r.clockOutTime)}${r.autoClockedOut ? ' (auto, end of day)' : ''}` : 'Not yet (on duty)'} tone={r.clockOutTime ? undefined : colors.success} />
					{r.clockOutTime && !r.autoClockedOut && (r.clockOutAddress || r.clockOutLat != null) ? (
						<Text tone="tertiary" size={11} numberOfLines={1}>
							Out at {r.clockOutAddress || `${r.clockOutLat?.toFixed(4)}, ${r.clockOutLng?.toFixed(4)}`}
						</Text>
					) : null}
					{r.clockOutNotes ? (
						<Text tone="tertiary" size={11}>
							Note: {r.clockOutNotes}
						</Text>
					) : null}
					{r.distanceM ? (
						<Text tone="tertiary" size={11}>
							Moved {r.distanceM >= 1000 ? `${(r.distanceM / 1000).toFixed(1)} km` : `${r.distanceM} m`} while on duty
						</Text>
					) : null}
					{r.userPhone ? <PhoneLink phone={r.userPhone} onPress={onCall} /> : null}
					{r.lat && r.lng ? (
						<Pressable onPress={() => void Linking.openURL(`https://maps.google.com/?q=${r.lat},${r.lng}`)} accessibilityRole="link" style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
							<MapPin size={14} color={colors.brandOrange} />
							<Text tone="tertiary" size={11} numberOfLines={1} style={{ flex: 1 }}>
								{r.address || 'GPS'}
							</Text>
							<Text size={11} style={{ color: colors.brandOrangeText }}>
								{r.lat.toFixed(4)}, {r.lng.toFixed(4)}
							</Text>
							<ExternalLink size={11} color={colors.brandOrangeText} />
						</Pressable>
					) : null}
					{r.notes ? (
						<Text tone="secondary" size={11} style={{ fontStyle: 'italic', padding: 8, borderRadius: 6, backgroundColor: colors.background }}>
							“{r.notes}”
						</Text>
					) : null}
				</View>
			</View>
		</View>
	);
}

function Row({ label, value, tone }: { label: string; value: string; tone?: string }) {
	return (
		<View style={{ flexDirection: 'row', justifyContent: 'space-between' }}>
			<Text tone="secondary" size={12}>
				{label}
			</Text>
			<Text weight="semibold" size={12} style={tone ? { color: tone } : undefined}>
				{value}
			</Text>
		</View>
	);
}

/** One person's check-in photo; Previous / Next go through the others' photos on the list. */
function PhotoPreview({ r, list, onMove, superAdmin, onClose, onCall, onReplace, onRemove }: { r: AttendanceRecord; list: AttendanceRecord[]; onMove: (r: AttendanceRecord) => void; superAdmin: boolean; onClose: () => void; onCall: () => void; onReplace: () => void; onRemove: () => void }) {
	const at = list.findIndex((x) => x.id === r.id);
	const prev = at > 0 ? list[at - 1] : undefined;
	const next = at >= 0 && at < list.length - 1 ? list[at + 1] : undefined;
	return (
		<Modal visible transparent animationType="fade" onRequestClose={onClose}>
			<View style={{ flex: 1, backgroundColor: 'rgba(0,0,0,0.9)', padding: 16, justifyContent: 'center', gap: 12 }}>
				<Pressable onPress={onClose} accessibilityRole="button" accessibilityLabel="Close" style={{ position: 'absolute', top: 48, right: 16, padding: 8, zIndex: 2 }}>
					<X size={24} color="#fff" />
				</Pressable>
				<Text weight="semibold" size={16} style={{ color: '#fff' }}>
					{r.userName || 'Staff Member'}
				</Text>
				<Text size={12} style={{ color: '#ddd' }}>
					{[r.positionLabel || r.position, r.checkInTime ? `Checked in at ${formatTime(r.checkInTime)}` : null].filter(Boolean).join(' • ')}
				</Text>
				{r.photoUrl ? <Image source={{ uri: r.photoUrl }} resizeMode="contain" accessibilityLabel={r.userName || 'Check-in photo'} style={{ width: '100%', height: '60%' }} /> : <Text style={{ color: '#ddd' }}>No photo available</Text>}
				<View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
					{r.userPhone ? <Button title={`Call ${r.userPhone}`} size="sm" onPress={onCall} /> : null}
					{superAdmin ? <Button title="Replace photo" size="sm" variant="outline" onPress={onReplace} /> : null}
					{superAdmin && r.photoUrl ? <Button title="Remove photo" size="sm" variant="outline" onPress={onRemove} /> : null}
				</View>
				{list.length > 1 && at >= 0 ? (
					<View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginTop: 8 }}>
						<Button title="Previous" size="sm" variant="outline" icon={<ChevronLeft size={16} color="#fff" />} disabled={!prev} onPress={() => prev && onMove(prev)} />
						<Text size={14} style={{ color: '#fff' }}>
							{at + 1} / {list.length}
						</Text>
						<Button title="Next" size="sm" variant="outline" icon={<ChevronRight size={16} color="#fff" />} disabled={!next} onPress={() => next && onMove(next)} />
					</View>
				) : null}
			</View>
		</Modal>
	);
}

/** Call, WhatsApp or text a team member (web: ui/PhoneCallModal). */
export function ContactSheet({ c, onClose }: { c: Contact; onClose: () => void }) {
	const digits = c.phone.replace(/[^\d+]/g, '');
	const intl = digits.replace(/^\+/, '').replace(/^0/, '234');
	const open = (url: string) => void Linking.openURL(url).catch(() => toastError("This phone can't open that."));
	return (
		<Sheet visible onClose={onClose} title={c.name}>
			<View style={{ padding: 16, gap: 10 }}>
				<Text tone="secondary" size={13}>
					{[c.position, c.businessUnit, c.phone].filter(Boolean).join(' · ')}
				</Text>
				<Button title="Call" onPress={() => open(`tel:${digits}`)} />
				<Button title="WhatsApp" variant="outline" onPress={() => open(`https://wa.me/${intl}`)} />
				<Button title="Send a text" variant="outline" onPress={() => open(`sms:${digits}`)} />
			</View>
		</Sheet>
	);
}

function ReplacePhotoSheet({ r, onClose }: { r: AttendanceRecord; onClose: () => void }) {
	const [upload, { isLoading: uploading }] = useUploadAttendancePhotoMutation();
	const [update, { isLoading: saving }] = useUpdateAttendancePhotoMutation();
	const replace = async (from: 'camera' | 'library') => {
		const ph = from === 'camera' ? await takePhoto() : await pickPhoto();
		if (ph === 'denied') return toastError('Camera access unavailable or denied. Please grant camera permission.');
		if (!ph) return;
		try {
			const up = await upload(photoForm('photo', ph)).unwrap();
			await update({ id: r.id, photoUrl: up.data.url }).unwrap();
			toastSuccess(`Photo replaced for ${r.userName || 'the staff member'}`);
			onClose();
		} catch (e) {
			toastError(orgErrorMessage(e, "Couldn't replace the photo."));
		}
	};
	return (
		<Sheet visible onClose={onClose} title="Replace photo">
			<View style={{ padding: 16, gap: 10 }}>
				<Text tone="secondary" size={13}>
					{r.userName || 'Staff Member'} · {dayLabel(r.date)} · in at {formatTime(r.checkInTime)}. The new photo replaces the check-in photo for everyone.
				</Text>
				<Button title="Take a photo" loading={uploading || saving} onPress={() => void replace('camera')} />
				<Button title="Choose from photos" variant="outline" disabled={uploading || saving} onPress={() => void replace('library')} />
			</View>
		</Sheet>
	);
}

function RemovePhotoSheet({ r, onClose }: { r: AttendanceRecord; onClose: () => void }) {
	const [remove, { isLoading }] = useDeleteAttendancePhotoMutation();
	const go = async () => {
		try {
			await remove({ id: r.id }).unwrap();
			toastSuccess('Photo removed');
			onClose();
		} catch (e) {
			toastError(orgErrorMessage(e, "Couldn't remove the photo."));
		}
	};
	return (
		<Sheet visible onClose={onClose} title="Remove photo?">
			<View style={{ padding: 16, gap: 12 }}>
				<Text size={14}>The check-in photo of {r.userName || 'this staff member'} on {dayLabel(r.date)} will be removed. The clock-in itself stays on record.</Text>
				<View style={{ flexDirection: 'row', gap: 8 }}>
					<Button title="Keep it" variant="outline" style={{ flex: 1 }} onPress={onClose} />
					<Button title="Remove" variant="danger" style={{ flex: 1 }} loading={isLoading} onPress={go} />
				</View>
			</View>
		</Sheet>
	);
}

const HHMM = /^([01]\d|2[0-3]):[0-5]\d$/;
const toMin = (t: string) => {
	const [h, m] = t.split(':').map(Number);
	return h! * 60 + m!;
};

/** The company's clock-in rules (web: attendance/ClockInRules); Super Admin edits, others read. */
export function ClockInRulesSheet({ onClose }: { onClose: () => void }) {
	const { isSuperAdmin } = usePrivilege();
	const { data, isLoading } = useGetAppSettingsQuery();
	const [update, { isLoading: saving }] = useUpdateAppSettingsMutation();
	const s = data?.data;
	const [draft, setDraft] = useState<{ time: string; grace: string; end: string; lead: number } | null>(null);
	const v = draft ?? { time: s?.clockInTime ?? '08:00', grace: String(s?.clockInGraceMinutes ?? 15), end: s?.clockOutTime ?? '', lead: s?.clockInReminderLeadMinutes ?? 15 };
	const set = (patch: Partial<typeof v>) => setDraft({ ...v, ...patch });
	const leadOptions = s?.clockInReminderLeadOptions ?? [0, 15, 30];
	const [errors, setErrors] = useState<Record<string, string>>({});
	const save = async () => {
		const graceNum = Number(v.grace);
		const e: Record<string, string> = {};
		if (!HHMM.test(v.time)) e.time = 'Enter a time like 08:00';
		if (!Number.isInteger(graceNum) || graceNum < 0 || graceNum > 240) e.grace = '0 to 240 minutes';
		if (v.end && !HHMM.test(v.end)) e.end = 'Enter a time like 17:00';
		else if (v.end && HHMM.test(v.time) && toMin(v.end) <= toMin(v.time)) e.end = 'Must be after the clock-in time';
		setErrors(e);
		if (Object.keys(e).length) return;
		try {
			await update({ clockInTime: v.time, clockInGraceMinutes: graceNum, clockOutTime: v.end || null, clockInReminderLeadMinutes: v.lead }).unwrap();
			toastSuccess(`Clock-in ${formatTime12(v.time)}${v.end ? `, end of day ${formatTime12(v.end)}` : ''} saved`);
			onClose();
		} catch (err) {
			toastError(orgErrorMessage(err));
		}
	};
	return (
		<Sheet visible onClose={onClose} title="Clock-in rules">
			<View style={{ padding: 16, gap: 14 }}>
				{isLoading || !s ? (
					<Skeleton style={{ height: 120 }} />
				) : !isSuperAdmin ? (
					<Text size={14}>
						Clock in by {formatTime12(v.time)}, with {v.grace} minutes’ grace.
						{v.end ? ` The workday ends at ${formatTime12(v.end)}, when everyone still clocked in is clocked out.` : ''}
					</Text>
				) : (
					<>
						<Input label="Clock-in time (HH:MM)" required value={v.time} onChangeText={(x) => set({ time: x })} error={errors.time} placeholder="08:00" />
						<Input label="Grace (minutes)" keyboardType="numeric" value={v.grace} onChangeText={(x) => set({ grace: x })} error={errors.grace} />
						<Input label="End of workday (HH:MM)" value={v.end} onChangeText={(x) => set({ end: x })} error={errors.end} placeholder="17:00 (optional)" />
						<Text tone="tertiary" size={12} style={{ marginTop: -8 }}>
							Everyone still clocked in is clocked out then, and told.
						</Text>
						<Segmented label="Early reminder" value={String(v.lead)} onChange={(x) => set({ lead: Number(x) })} options={leadOptions.map((n) => ({ value: String(n), label: n ? `${n} min before` : 'At the time' }))} />
						<Button title="Save" loading={saving} onPress={save} />
					</>
				)}
			</View>
		</Sheet>
	);
}
