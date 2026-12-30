import React, { useEffect, useState } from 'react';
import { Alert, Pressable, TextInput, View } from 'react-native';
import { Image } from 'expo-image';
import { Camera, CircleCheck, Clock, MapPin, RefreshCw, UserRound, X } from 'lucide-react-native';
import { usePrivilege } from '@/contexts/PrivilegeContext';
import { useCheckInAttendanceMutation, useClockOutAttendanceMutation, useGetTodayAttendanceQuery, useUploadAttendancePhotoMutation, type TodayShift } from '@/store/services/attendanceApi';
import { useGetAppSettingsQuery } from '@/store/services/fieldWorkApi';
import { lagosToday } from '@/store/services/visitPlansApi';
import { useGps } from '@/hooks/useGps';
import { reverseGeocode } from '@/utils/reverseGeocode';
import { formatTime12 } from '@/utils/time';
import { getString, setString } from '@/lib/storage';
import { photoForm, takePhoto, type PhonePhoto } from '@/lib/upload';
import { toastError, toastSuccess, toastWarning } from '@/lib/toast';
import { useTheme } from '@/theme/ThemeContext';
import { FONT, RADIUS } from '@/theme/tokens';
import Text from '@/components/ui/Text';
import Button from '@/components/ui/Button';
import Sheet from '@/components/ui/Sheet';

// The web's components/features/attendance/AttendanceWidget.tsx and
// AttendanceCheckinModal.tsx: the morning clock-in, with a photo and where you are.

type ClockTone = 'early' | 'soon' | 'late';

/** Minutes since midnight, and whether it's Sunday, in Lagos. */
const lagosNow = () => {
	const parts = Object.fromEntries(
		new Intl.DateTimeFormat('en-GB', { timeZone: 'Africa/Lagos', hour: '2-digit', minute: '2-digit', weekday: 'short', hourCycle: 'h23' })
			.formatToParts(new Date())
			.map((x) => [x.type, x.value]),
	);
	return { mins: Number(parts.hour) * 60 + Number(parts.minute), sunday: parts.weekday === 'Sun', at: Date.now() };
};
const toMins = (hhmm: string) => {
	const [h = 0, m = 0] = hhmm.split(':').map(Number);
	return h * 60 + m;
};
const inMins = (n: number) => (n >= 60 ? `${Math.floor(n / 60)} h${n % 60 ? ` ${n % 60} min` : ''}` : `${n} min`);

/** Where you are against the clock-in time: early, soon (yellow) or late (red); checked every 30 s. */
const useClockTone = (enabled: boolean, shift?: TodayShift | null): { tone: ClockTone; note: string | null } => {
	const settings = useGetAppSettingsQuery(undefined, { skip: !enabled }).data?.data;
	const [now, setNow] = useState(lagosNow);
	useEffect(() => {
		if (!enabled) return;
		const t = setInterval(() => setNow(lagosNow()), 30000);
		return () => clearInterval(t);
	}, [enabled]);
	if (enabled && shift) {
		const at = formatTime12(shift.startTime);
		if (!shift.open || !shift.start) return { tone: 'early', note: `Your ${shift.name} shift starts at ${at}.` };
		const lead = settings?.clockInReminderLeadMinutes || 15;
		const diff = Math.floor((now.at - new Date(shift.start).getTime()) / 60000);
		if (diff > shift.graceMinutes) return { tone: 'late', note: `You're ${inMins(diff)} late for your ${shift.name} shift. Clock in now.` };
		if (diff >= 0) return { tone: 'soon', note: `Your ${shift.name} shift has started (${at}). ${shift.graceMinutes - diff} min before it counts as late.` };
		if (diff >= -lead) return { tone: 'soon', note: `Your ${shift.name} shift starts at ${at}, in ${-diff} min.` };
		return { tone: 'early', note: `Your ${shift.name} shift starts at ${at}. Clocking in now counts as early.` };
	}
	if (!enabled || !settings || now.sunday) return { tone: 'early', note: null };
	const start = toMins(settings.clockInTime);
	const grace = settings.clockInGraceMinutes;
	const lead = settings.clockInReminderLeadMinutes || 15;
	const at = formatTime12(settings.clockInTime);
	if (settings.clockOutTime && now.mins >= toMins(settings.clockOutTime)) return { tone: 'early', note: null };
	if (now.mins > start + grace) return { tone: 'late', note: `You're ${inMins(now.mins - start)} late. Clock in now.` };
	if (now.mins >= start) return { tone: 'soon', note: `It's clock-in time (${at}). ${start + grace - now.mins} min before it counts as late.` };
	if (now.mins >= start - lead) return { tone: 'soon', note: `Clock-in is at ${at}, in ${start - now.mins} min.` };
	return { tone: 'early', note: null };
};

const formatTime = (iso?: string | null) => (iso ? new Date(iso).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }) : '');

/** Take the photo, see where you are, add a note, clock in (web: AttendanceCheckinModal). */
function CheckinSheet({ open, onClose, onDone }: { open: boolean; onClose: () => void; onDone: () => void }) {
	const { colors } = useTheme();
	const { gps, locate } = useGps(open);
	const [photo, setPhoto] = useState<PhonePhoto | null>(null);
	const [notes, setNotes] = useState('');
	const [address, setAddress] = useState<{ at: string; text: string } | null>(null);
	const [busy, setBusy] = useState(false);
	const [uploadPhoto] = useUploadAttendancePhotoMutation();
	const [checkIn] = useCheckInAttendanceMutation();
	const fixKey = gps.state === 'ok' ? `${gps.lat.toFixed(5)},${gps.lng.toFixed(5)}` : null;
	useEffect(() => {
		if (gps.state !== 'ok' || !fixKey) return;
		let live = true;
		void reverseGeocode(gps.lat, gps.lng).then((text) => live && setAddress({ at: fixKey, text }));
		return () => {
			live = false;
		};
	}, [fixKey]); // eslint-disable-line react-hooks/exhaustive-deps
	const addressText = address && address.at === fixKey ? address.text : '';

	const close = () => {
		setPhoto(null);
		setNotes('');
		onClose();
	};
	const snap = async () => {
		const p = await takePhoto({ selfie: true, base64: true });
		if (p === 'denied') return toastError('Camera access unavailable or denied. Please grant camera permission.');
		if (p) setPhoto(p);
	};
	const submit = async () => {
		if (!photo) return toastError('Please take a morning check-in photo using your camera.');
		setBusy(true);
		try {
			let photoUrl = photo.dataUrl ?? '';
			try {
				const up = await uploadPhoto(photoForm('photo', photo)).unwrap();
				if (up?.data?.url) photoUrl = up.data.url;
			} catch (e) {
				if (!photoUrl) throw e;
			}
			const res = await checkIn({
				photoUrl,
				lat: gps.state === 'ok' ? gps.lat : null,
				lng: gps.state === 'ok' ? gps.lng : null,
				address: addressText.trim() || undefined,
				notes: notes.trim() || undefined,
			}).unwrap();
			const r = res.data as { timing?: string; timingMessage?: string; lateMessage?: string } | undefined;
			if (r?.timing === 'late') toastWarning(r.timingMessage ?? r.lateMessage ?? 'You clocked in late.');
			else toastSuccess(r?.timingMessage ?? 'Clock-in recorded.');
			onDone();
			close();
		} catch (err) {
			const e = err as { data?: { message?: string }; message?: string };
			toastError(e?.data?.message || e?.message || 'Check-in failed');
		} finally {
			setBusy(false);
		}
	};

	return (
		<Sheet visible={open} onClose={close} title="Morning Attendance Check-in">
			<View style={{ padding: 16, gap: 16 }}>
				{photo ? (
					<View style={{ borderRadius: RADIUS, overflow: 'hidden', aspectRatio: 3 / 4, backgroundColor: '#000' }}>
						<Image source={{ uri: photo.uri }} style={{ flex: 1 }} contentFit="cover" accessibilityLabel="Check-in preview" />
						<Pressable onPress={snap} accessibilityRole="button" accessibilityLabel="Retake photo" style={{ position: 'absolute', right: 12, bottom: 12, flexDirection: 'row', alignItems: 'center', gap: 6, paddingHorizontal: 12, paddingVertical: 8, borderRadius: 999, backgroundColor: 'rgba(0,0,0,0.6)' }}>
							<RefreshCw size={16} color="#FFFFFF" />
							<Text size={13} weight="semibold" style={{ color: '#FFFFFF' }}>
								Retake
							</Text>
						</Pressable>
					</View>
				) : (
					<Pressable onPress={snap} accessibilityRole="button" style={{ alignItems: 'center', justifyContent: 'center', gap: 8, paddingVertical: 36, borderRadius: RADIUS, borderWidth: 1.5, borderStyle: 'dashed', borderColor: colors.borderStrong, backgroundColor: colors.background }}>
						<Camera size={32} color={colors.brandOrangeText} />
						<Text tone="secondary" size={14} style={{ textAlign: 'center' }}>
							Tap to open your camera and capture check-in photo
						</Text>
					</Pressable>
				)}

				<View style={{ flexDirection: 'row', gap: 10, alignItems: 'flex-start', padding: 12, borderRadius: RADIUS, borderWidth: 1, borderColor: gps.state === 'error' ? colors.error : colors.border }}>
					<MapPin size={18} color={gps.state === 'ok' ? colors.brandOrange : colors.textTertiary} />
					<View style={{ flex: 1, gap: 2 }}>
						<Text size={13} tone="secondary">
							{gps.state === 'locating' ? 'Getting your location…' : gps.state === 'error' ? gps.message || 'No location yet.' : addressText || `${gps.lat.toFixed(5)}, ${gps.lng.toFixed(5)}`}
						</Text>
						{gps.state === 'ok' ? (
							<Text size={11} tone="tertiary">
								GPS: {gps.lat.toFixed(5)}, {gps.lng.toFixed(5)} (about {gps.accuracy} m)
							</Text>
						) : null}
					</View>
					{gps.state !== 'locating' ? (
						<Pressable onPress={() => void locate()} hitSlop={8} accessibilityRole="button">
							<Text tone="orange" weight="semibold" size={13}>
								{gps.state === 'ok' ? 'Refresh' : 'Try again'}
							</Text>
						</Pressable>
					) : null}
				</View>

				<View style={{ gap: 6 }}>
					<Text weight="medium" size={13} tone="secondary">
						Notes (optional)
					</Text>
					<TextInput
						value={notes}
						onChangeText={setNotes}
						multiline
						placeholder="Anything to add?"
						placeholderTextColor={colors.textTertiary}
						style={{ minHeight: 72, textAlignVertical: 'top', borderWidth: 1, borderColor: colors.border, borderRadius: RADIUS, padding: 12, fontFamily: FONT.regular, fontSize: 15, color: colors.textPrimary, backgroundColor: colors.surface }}
					/>
				</View>

				<Button title="Clock In" size="lg" loading={busy} disabled={!photo} onPress={submit} icon={<Camera size={18} color={colors.onPrimary} />} />
			</View>
		</Sheet>
	);
}

const DISMISS_KEY = 'kb-attendance-card-closed';

/**
 * The morning clock-in card on My day (web: AttendanceWidget): coloured by the
 * clock (yellow near clock-in time, red when late). Once clocked in it shows the
 * photo, time and place; closing it hides it for the rest of the day.
 */
export default function AttendanceWidget() {
	const { colors } = useTheme();
	const [open, setOpen] = useState(false);
	const [closedOn, setClosedOn] = useState<string | null>(null);
	const today = lagosToday();
	useEffect(() => {
		void getString(DISMISS_KEY).then(setClosedOn);
	}, []);
	const { isSuperAdmin, isLoading: privilegesLoading, departmentsReady, userPrivileges, departments } = usePrivilege();
	const isCreditManagerRole = (name?: string | null) => (name ?? '').trim().toLowerCase().replace(/[_-]+/g, ' ') === 'credit manager';
	const isCreditManager = isCreditManagerRole(userPrivileges?.role?.roleName) || departments.some((d) => isCreditManagerRole(d.roleName));
	// The Super Admin and Credit Manager don't clock in.
	const skip = privilegesLoading || !departmentsReady || isSuperAdmin || isCreditManager;
	const { data, isLoading, refetch } = useGetTodayAttendanceQuery(undefined, { skip });
	const [clockOut, { isLoading: clockingOut }] = useClockOutAttendanceMutation();
	// Where they are when they clock out (asked once they're clocked in; clocking out never waits on it).
	const { point: here } = useGps(Boolean(data?.data?.hasCheckedIn) && !data?.data?.isClockedOut);
	const confirmClockOut = () =>
		Alert.alert('Clock out', 'This ends your workday.', [
			{ text: 'Cancel', style: 'cancel' },
			{
				text: 'Clock out',
				style: 'destructive',
				onPress: async () => {
					try {
						const address = here.lat != null && here.lng != null ? await reverseGeocode(here.lat, here.lng).catch(() => '') : '';
						await clockOut({ lat: here.lat ?? null, lng: here.lng ?? null, address: address || null }).unwrap();
						toastSuccess("You've clocked out. See you tomorrow.");
						void refetch();
					} catch (e) {
						toastError((e as { data?: { message?: string } })?.data?.message ?? "Couldn't clock you out.");
					}
				},
			},
		]);
	const record = data?.data?.checkin;
	const hasCheckedIn = Boolean(data?.data?.hasCheckedIn);
	const { tone, note } = useClockTone(!skip && !isLoading && !hasCheckedIn, data?.data?.shift);

	if (skip) return null;
	if (isLoading) return <View style={{ height: 96, borderRadius: RADIUS, borderWidth: 1, borderColor: colors.border, backgroundColor: colors.surface }} />;
	if (hasCheckedIn && closedOn === today) return null;

	const toneStyle = {
		early: { backgroundColor: colors.surface, borderColor: colors.border },
		soon: { backgroundColor: 'rgba(245,180,0,0.12)', borderColor: 'rgba(214,158,0,0.6)' },
		late: { backgroundColor: 'rgba(220,38,38,0.08)', borderColor: 'rgba(220,38,38,0.5)' },
	}[hasCheckedIn ? 'early' : tone];
	const toneText = { early: colors.textSecondary, soon: '#a16207', late: '#b91c1c' }[tone];
	const clockedOut = Boolean(record?.clockOutTime || data?.data?.isClockedOut);

	return (
		<>
			<View style={[{ padding: 16, borderRadius: RADIUS, borderWidth: 1, gap: 12 }, toneStyle]}>
				{hasCheckedIn ? (
					<Pressable
						onPress={() => {
							setClosedOn(today);
							void setString(DISMISS_KEY, today);
						}}
						accessibilityRole="button"
						accessibilityLabel="Close for today"
						hitSlop={8}
						style={{ position: 'absolute', top: 8, right: 8, width: 32, height: 32, alignItems: 'center', justifyContent: 'center', zIndex: 1 }}
					>
						<X size={16} color={colors.textTertiary} />
					</Pressable>
				) : null}
				<View style={{ flexDirection: 'row', alignItems: 'center', gap: 12, paddingRight: hasCheckedIn ? 28 : 0 }}>
					{hasCheckedIn ? (
						<View style={{ width: 48, height: 48, borderRadius: RADIUS, overflow: 'hidden', borderWidth: 2, borderColor: colors.success, alignItems: 'center', justifyContent: 'center', backgroundColor: colors.background }}>
							{record?.photoUrl ? <Image source={{ uri: record.photoUrl }} style={{ width: '100%', height: '100%' }} contentFit="cover" accessibilityLabel="Morning check-in" /> : <UserRound size={24} color={colors.textTertiary} />}
							<View style={{ position: 'absolute', right: 0, bottom: 0, padding: 1, borderTopLeftRadius: 4, backgroundColor: colors.success }}>
								<CircleCheck size={12} color="#FFFFFF" />
							</View>
						</View>
					) : (
						<View style={{ width: 40, height: 40, borderRadius: RADIUS, backgroundColor: colors.brandOrangeSoft, alignItems: 'center', justifyContent: 'center' }}>
							<Camera size={20} color={colors.brandOrangeText} />
						</View>
					)}
					<View style={{ flex: 1, gap: 2 }}>
						<View style={{ flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', gap: 6 }}>
							<Text weight="bold" size={14}>
								{hasCheckedIn ? 'Morning Attendance Checked In' : 'Morning Attendance Check-in'}
							</Text>
							{hasCheckedIn ? (
								<View style={{ paddingHorizontal: 8, paddingVertical: 1, borderRadius: 999, borderWidth: 1, borderColor: clockedOut ? colors.border : colors.success, backgroundColor: clockedOut ? 'rgba(100,116,139,0.15)' : 'rgba(108,139,125,0.15)' }}>
									<Text weight="semibold" size={11} style={{ color: clockedOut ? colors.textSecondary : colors.success, lineHeight: 15 }}>
										{clockedOut ? (record?.autoClockedOut ? 'Clocked Out (Day End)' : 'Clocked Out') : 'Present'}
									</Text>
								</View>
							) : null}
						</View>
						{hasCheckedIn ? (
							<View style={{ flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', gap: 8 }}>
								<View style={{ flexDirection: 'row', alignItems: 'center', gap: 4 }}>
									<Clock size={13} color={colors.success} />
									<Text weight="medium" size={12} style={{ color: colors.success }}>
										In: {formatTime(record?.checkInTime)}
									</Text>
								</View>
								{record?.clockOutTime ? (
									<Text tone="tertiary" size={12}>
										• Out: {formatTime(record.clockOutTime)}
									</Text>
								) : null}
								{record?.lat && record?.lng ? (
									<View style={{ flexDirection: 'row', alignItems: 'center', gap: 2, flexShrink: 1 }}>
										<MapPin size={12} color={colors.brandOrange} />
										<Text tone="tertiary" size={11} numberOfLines={1} style={{ flexShrink: 1 }}>
											{record.address || 'GPS verified'}
										</Text>
									</View>
								) : null}
							</View>
						) : (
							<Text size={12} weight={note ? 'semibold' : 'regular'} style={{ color: note ? toneText : colors.textSecondary }} accessibilityLiveRegion="polite">
								{note ?? 'Take a picture early in the morning to confirm your attendance at work today.'}
							</Text>
						)}
					</View>
				</View>
				{!hasCheckedIn ? <Button title="Check In at Work" size="lg" onPress={() => setOpen(true)} icon={<Camera size={18} color={colors.onPrimary} />} /> : null}
				{hasCheckedIn && !clockedOut ? <Button title="Clock Out" variant="outline" size="lg" loading={clockingOut} onPress={confirmClockOut} icon={<Clock size={18} color={colors.textPrimary} />} /> : null}
			</View>
			<CheckinSheet open={open} onClose={() => setOpen(false)} onDone={() => void refetch()} />
		</>
	);
}

/** "Later" holds for this app session and day: reopening the app asks again (web: session storage). */
const promptLater = new Set<string>();

/**
 * After Sales' engineers and RMCs (My jobs) are asked to clock in on the After Sales page they land on,
 * until they have for the day (web: ClockInPrompt). "Clock in now" opens the same photo clock-in.
 */
export function ClockInPrompt() {
	const { canAccess, isSuperAdmin, isLoading: privilegesLoading } = usePrivilege();
	const fieldStaff = !privilegesLoading && !isSuperAdmin && canAccess('myJobs', 'view');
	const { data, isLoading, refetch } = useGetTodayAttendanceQuery(undefined, { skip: !fieldStaff });
	const key = lagosToday();
	const [later, setLater] = useState(() => promptLater.has(key));
	const [checkingIn, setCheckingIn] = useState(false);
	const due = fieldStaff && !isLoading && Boolean(data?.data) && !data?.data?.hasCheckedIn;
	const dismiss = () => {
		promptLater.add(key);
		setLater(true);
	};
	if (!due) return null;
	return (
		<>
			<Sheet visible={!later && !checkingIn} onClose={dismiss} title="Clock in for today">
				<View style={{ padding: 16, gap: 14 }}>
					<Text tone="secondary" size={14}>
						You haven’t clocked in yet today. Take your attendance picture at work to start the day; your RMC and the team see you as present.
					</Text>
					<View style={{ flexDirection: 'row', gap: 10 }}>
						<Button title="Later" variant="outline" onPress={dismiss} style={{ flex: 1 }} />
						<Button title="Clock in now" icon={<Camera size={16} color="#fff" />} onPress={() => setCheckingIn(true)} style={{ flex: 1 }} />
					</View>
				</View>
			</Sheet>
			<CheckinSheet
				open={checkingIn}
				onClose={() => (setCheckingIn(false), dismiss())}
				onDone={() => {
					setCheckingIn(false);
					void refetch();
				}}
			/>
		</>
	);
}
