import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Linking, Pressable, View } from 'react-native';
import { router, useLocalSearchParams, type Href } from 'expo-router';
import { Image } from 'expo-image';
import { CircleCheck, CloudUpload, Minus, Plus, Phone } from 'lucide-react-native';
import { useAuth } from '@/contexts/AuthContext';
import { orgErrorMessage, orgFieldErrors, useGetBusinessUnitsQuery } from '@/store/services/orgApi';
import { useGetCustomerQuery, type Customer } from '@/store/services/customersApi';
import { useGetCrmLeadQuery } from '@/store/services/crmTeamspaceApi';
import { useGetListItemsQuery } from '@/store/services/listsApi';
import { useCheckInMutation, useGetActivityQuery, useGetDsaCheckinsQuery, useGetHomeQuery, useLogActivityMutation, useReportVisitMutation, useUploadActivityPhotoMutation, type Activity, type ActivityKind } from '@/store/services/activitiesApi';
import { useCreateProspectMutation, type CreateProspectInput } from '@/store/services/prospectsApi';
import { useGetFieldContactsQuery } from '@/store/services/fieldContactsApi';
import { useApiError } from '@/hooks/useApiError';
import { useGps } from '@/hooks/useGps';
import { formatNaira } from '@/utils/fieldActivity';
import { isOtherChoice } from '@/utils/otherChoice';
import { enqueue, newClientRef, sendOrQueue, type QueuedKind } from '@/lib/sendQueue';
import type { PhonePhoto } from '@/lib/upload';
import { toastError, toastSuccess } from '@/lib/toast';
import { useTheme } from '@/theme/ThemeContext';
import { RADIUS } from '@/theme/tokens';
import Page, { PageHeading } from '@/components/shell/Page';
import { Card, Chip, EmptyState, Segmented, Select, TextArea } from '@/components/ui/kit';
import Skeleton from '@/components/ui/Skeleton';
import Text from '@/components/ui/Text';
import Input from '@/components/ui/Input';
import Button from '@/components/ui/Button';
import DatePicker from '@/components/ui/DatePicker';
import PhotoPicker from '@/components/ui/PhotoPicker';
import TargetProgress from '@/components/features/activity/TargetProgress';
import { ContactChooser, CustomerPicker, EMPTY_REPORT, GeofenceNotice, GpsStrip, ReportFields, checkReport, clearDrafts, isProspecting, prospectFromForms, setDraftOwner, toReportInput, type ReportState } from '@/components/features/activity/LogParts';
import { QualityAssessment, toScores, type ScoreDraft } from '@/components/features/manager/ManagerUi';

const KINDS: ActivityKind[] = ['visit', 'call', 'store', 'checkin', 'recruit'];
const TITLES: Record<ActivityKind, { title: string; sub: string }> = {
	visit: { title: 'Visit', sub: 'Check in at a customer or business unit location, then say how it went.' },
	call: { title: 'Call', sub: 'A call you made or took, and how it went.' },
	store: { title: 'Store day', sub: 'Customers you engaged in the store. Add several at once if they came together.' },
	checkin: { title: 'Team check-in & coaching', sub: 'Check in with team members, conduct coaching, and score quality assessments.' },
	recruit: { title: 'New recruit', sub: 'Someone you signed up today.' },
};
/** What each lead recruits (same rule as the API's RECRUITS_FOR). */
const RECRUIT_NOUN: Record<string, string> = { AMB_LEAD: 'ambassador', DSA_LEAD: 'DSA' };
/** Positions that must add at least one photo to a visit. */
const PHOTO_REQUIRED_POSITIONS = ['FIELD_REP'];

const go = (href: string) => router.push(href as Href);
const asFile = (p: PhonePhoto) => ({ uri: p.uri, name: p.name, type: p.type }) as unknown as File;

/**
 * Log what I did (web: app/sales/log): a visit (GPS check-in, then the report),
 * a call, a store-day tally, a team check-in or a recruit. Opened from My day
 * with ?kind=…&customerId=… or ?activityId=… (finish a visit's report).
 */
export default function LogScreen() {
	const params = useLocalSearchParams<{ kind?: string; activityId?: string; customerId?: string; crmLeadId?: string; subjectStaffId?: string }>();
	const { user } = useAuth();
	setDraftOwner(String(user?.id ?? ''));
	const activityId = params.activityId ?? null;
	const kindParam = (params.kind ?? null) as ActivityKind | null;
	const home = useGetHomeQuery();
	const open = useGetActivityQuery(activityId ?? '', { skip: !activityId });
	useApiError(home.isError, home.error, "Couldn't load your details.");
	const flowKey = JSON.stringify(params);

	if (home.isLoading || (activityId && open.isLoading))
		return (
			<Page>
				<Skeleton style={{ height: 256 }} />
			</Page>
		);
	if (home.isError || !home.data)
		return (
			<Page>
				<EmptyState title="Logging isn't available" message={(home.error as { status?: number })?.status === 404 ? orgErrorMessage(home.error) : 'Check your connection and try again.'} action={<Button title="Try again" variant="outline" onPress={() => home.refetch()} />} />
			</Page>
		);

	const me = home.data.me;
	const kinds = me.kinds;
	const angazaUrl = home.data.settings.angazaUrl;
	const today = home.data.date;
	const photoRequired = PHOTO_REQUIRED_POSITIONS.includes(me.position);
	const goBack = () => (router.canGoBack() ? router.back() : go('/sales/home'));

	if (activityId) {
		return (
			<Page>
				<Button title="‹ Back to My day" variant="ghost" style={{ alignSelf: 'flex-start', marginBottom: 8 }} onPress={goBack} />
				{!open.data ? (
					<EmptyState title="Visit not found" message="It may have been finished already." action={<Button title="Back to My day" variant="outline" onPress={() => go('/sales/home')} />} />
				) : (
					<VisitFlow initial={open.data.data} today={today} angazaUrl={angazaUrl} photoRequired={photoRequired} onBack={goBack} position={me.position} canNameWorkedWith={me.canNameWorkedWith} />
				)}
			</Page>
		);
	}

	const kind = kindParam && KINDS.includes(kindParam) ? kindParam : kinds[0];
	if (!kind || !kinds.includes(kind)) {
		return (
			<Page>
				<PageHeading title="Log activity" />
				<Text tone="secondary" style={{ marginBottom: 16 }}>
					{kindParam === 'call' ? "Your role doesn't include logging calls. Ask your admin to turn on Log a Call in Settings → Permission." : kinds.length === 0 ? `A ${me.positionLabel} doesn't log visits or calls here.` : `That isn't something a ${me.positionLabel} logs.`}
				</Text>
				<Button title="Back to My day" variant="outline" onPress={() => go('/sales/home')} />
			</Page>
		);
	}

	return (
		<Page>
			<View style={{ gap: 20 }}>
				{kinds.length > 1 ? <Segmented label="What are you logging?" value={kind} onChange={(k) => router.setParams({ kind: k, customerId: undefined, activityId: undefined, crmLeadId: undefined, subjectStaffId: undefined })} options={kinds.map((k) => ({ value: k, label: TITLES[k].title }))} /> : null}
				{kind === 'visit' ? <VisitFlow key={flowKey} today={today} angazaUrl={angazaUrl} customerId={params.customerId} photoRequired={photoRequired} position={me.position} canNameWorkedWith={me.canNameWorkedWith} /> : null}
				{kind === 'call' ? <CallFlow key={flowKey} today={today} angazaUrl={angazaUrl} customerId={params.customerId} crmLeadId={params.crmLeadId} /> : null}
				{kind === 'store' ? <StoreFlow key={flowKey} today={today} /> : null}
				{kind === 'checkin' ? <CheckinFlow key={flowKey} subjectStaffId={params.subjectStaffId ?? null} /> : null}
				{kind === 'recruit' ? <RecruitFlow key={flowKey} noun={RECRUIT_NOUN[me.position] ?? 'recruit'} /> : null}
			</View>
		</Page>
	);
}

function Heading({ kind, customer }: { kind: ActivityKind; customer?: string }) {
	return <PageHeading title={customer ? `${TITLES[kind].title}: ${customer}` : TITLES[kind].title} subtitle={TITLES[kind].sub} />;
}

/** A customer given in the URL, or picked here. */
function useCustomer(customerId: string | null | undefined) {
	const [picked, setPicked] = useState<Customer | null>(null);
	const fromUrl = useGetCustomerQuery(customerId ?? '', { skip: !customerId });
	return { customer: picked ?? fromUrl.data?.data ?? null, loading: Boolean(customerId) && fromUrl.isLoading, setCustomer: setPicked };
}

/** Saved: what was logged and how today's targets look now. */
function Saved({ activity, photoFailed, again }: { activity: Activity; photoFailed?: number; again: string }) {
	const { colors } = useTheme();
	const home = useGetHomeQuery();
	const targets = home.data?.today?.metrics ?? [];
	const totalTarget = targets.reduce((s, t) => s + (t.target || 0), 0);
	const totalActual = targets.reduce((s, t) => s + (t.actual || 0), 0);
	const pct = totalTarget > 0 ? Math.min(100, Math.round((totalActual / totalTarget) * 100)) : (targets[0]?.percent ?? 0);
	const what =
		activity.kind === 'store'
			? `${activity.quantity} customer${activity.quantity === 1 ? '' : 's'} logged`
			: activity.kind === 'checkin'
				? `Check-in with ${activity.subject?.name} saved`
				: activity.kind === 'recruit'
					? `${activity.recruit?.name ?? 'Recruit'} saved`
					: `${activity.kind === 'call' ? 'Call' : 'Visit'} with ${activity.customer?.name || activity.locationName || activity.businessUnitName || 'location'} saved`;
	return (
		<View style={{ gap: 20, paddingVertical: 12 }}>
			<View style={{ alignItems: 'center', gap: 8 }}>
				<CircleCheck size={56} color={colors.brandOrange} />
				<Text weight="bold" size={20} style={{ textAlign: 'center' }}>
					{what}
				</Text>
				<Text tone="secondary" style={{ textAlign: 'center' }}>
					{activity.followUpDate ? `Follow-up set for ${activity.followUpDate}. ` : ''}
					{activity.saleValue ? `Sale of ${formatNaira(activity.saleValue)} recorded. ` : ''}
					It counts toward today&apos;s targets.
				</Text>
				{photoFailed ? (
					<Text tone="error" size={13}>
						{photoFailed === 1 ? "1 photo didn't upload." : `${photoFailed} photos didn't upload.`}
					</Text>
				) : null}
			</View>
			{targets.length > 0 ? (
				<Card padded>
					<View style={{ gap: 12 }}>
						<Text weight="semibold" tone="tertiary" size={11} style={{ letterSpacing: 0.8 }}>
							TARGET PROGRESS
						</Text>
						<Text weight="bold" size={15}>
							{pct >= 100 ? '🎉 Daily target achieved!' : `🎯 You're now ${pct}% closer to your daily target!`}
						</Text>
						<View style={{ height: 10, borderRadius: 999, overflow: 'hidden', backgroundColor: colors.background, borderWidth: 1, borderColor: colors.border }}>
							<View style={{ width: `${Math.min(100, pct)}%`, height: '100%', backgroundColor: pct >= 100 ? colors.success : colors.brandOrange }} />
						</View>
						<Text tone="secondary" size={13}>
							{totalActual} of {totalTarget} total activities completed today
							{totalTarget > totalActual ? ` · ${totalTarget - totalActual} to go` : ''}
						</Text>
						<View style={{ gap: 12, paddingTop: 12, borderTopWidth: 1, borderTopColor: colors.border }}>
							{targets.map((m) => (
								<TargetProgress key={m.metric} m={m} />
							))}
						</View>
					</View>
				</Card>
			) : null}
			<Button title="Back to My day" onPress={() => go('/sales/home')} />
			<Button title="Log another" variant="outline" onPress={() => router.replace(again as Href)} />
		</View>
	);
}

/** Saved on this phone, to be sent when back online. */
function SavedOffline({ label, again, photoDropped }: { label: string; again: string; photoDropped?: boolean }) {
	const { colors } = useTheme();
	return (
		<View style={{ gap: 20, paddingVertical: 12, alignItems: 'center' }}>
			<CloudUpload size={56} color={colors.brandOrange} />
			<Text weight="bold" size={20} style={{ textAlign: 'center' }}>
				{label} saved on this phone
			</Text>
			<Text tone="secondary" style={{ textAlign: 'center' }}>
				You&apos;re offline. It will be sent by itself when you&apos;re back online, with the time you saved it, and then count toward your targets.
			</Text>
			{photoDropped ? (
				<Text tone="error" size={13} style={{ textAlign: 'center' }}>
					Photos aren&apos;t kept offline. Add one later from Field activity if you need it.
				</Text>
			) : null}
			<Button title="Back to My day" style={{ alignSelf: 'stretch' }} onPress={() => go('/sales/home')} />
			<Button title="Log another" variant="outline" style={{ alignSelf: 'stretch' }} onPress={() => router.replace(again as Href)} />
		</View>
	);
}

const useSubmitErrors = () => {
	const [errors, setErrors] = useState<Record<string, string>>({});
	const fail = (error: unknown) => {
		const fe = orgFieldErrors(error);
		if (Object.keys(fe).length) setErrors(fe);
		toastError(orgErrorMessage(error));
	};
	return { errors, setErrors, fail };
};

/** Keep a submit on the phone (signed-in person's queue). */
const useQueue = () => {
	const { user } = useAuth();
	const userId = String(user?.id ?? '');
	return (kind: QueuedKind, path: string, clientRef: string, body: Record<string, unknown>, label: string) => Boolean(userId) && enqueue({ id: clientRef, userId, kind, path, body, label });
};

/** Upload a saved report's photos one by one (the first becomes its main photo); returns how many didn't go. */
const usePhotoUpload = () => {
	const [uploadPhoto, { isLoading }] = useUploadActivityPhotoMutation();
	const uploadAll = async (id: string, files: PhonePhoto[]) => {
		let failed = 0;
		for (const f of files) {
			try {
				await uploadPhoto({ id, file: asFile(f) }).unwrap();
			} catch {
				failed += 1;
			}
		}
		return failed;
	};
	return { uploadAll, uploading: isLoading };
};

/** Sends the submitted prospect forms to Sales Support (or keeps them on the phone). False if it couldn't go. */
const useSendProspect = () => {
	const [createProspect] = useCreateProspectMutation();
	const queueIt = useQueue();
	const ref = useRef(newClientRef());
	return async (report: ReportState, draftKey: string, fallback: Parameters<typeof prospectFromForms>[1], extra: Partial<CreateProspectInput> = {}) => {
		const body: CreateProspectInput = { ...prospectFromForms(report.prospectForms ?? {}, fallback), ...extra, clientRef: ref.current };
		try {
			const sent = await sendOrQueue(
				() => createProspect(body).unwrap(),
				() => queueIt('prospect', 'api/v1/prospects', ref.current, body as unknown as Record<string, unknown>, `Prospect: ${body.customerName}`),
			);
			toastSuccess(sent ? 'Prospect sent to Sales Support' : "Prospect saved on this phone. It goes to Sales Support when you're back online.");
			clearDrafts(draftKey);
			return true;
		} catch (err) {
			toastError(orgErrorMessage(err, "Couldn't send the prospect to Sales Support. Check the forms and try again."));
			return false;
		}
	};
};

const lagosTime = (iso: string) => new Date(iso).toLocaleTimeString('en-GB', { hour: '2-digit', minute: '2-digit', timeZone: 'Africa/Lagos' });

/** "Checked in at 10:05 · 25 min so far", with the check-in photo. */
function CheckedInStrip({ at, photo }: { at: string | null; photo: string | null }) {
	const { colors } = useTheme();
	const [now, setNow] = useState(() => Date.now());
	useEffect(() => {
		const t = setInterval(() => setNow(Date.now()), 60000);
		return () => clearInterval(t);
	}, []);
	if (!at) return null;
	const mins = Math.max(0, Math.round((now - new Date(at).getTime()) / 60000));
	return (
		<View style={{ flexDirection: 'row', alignItems: 'center', gap: 12, padding: 12, borderRadius: RADIUS, borderWidth: 1, borderColor: colors.border, backgroundColor: colors.surface }}>
			{photo ? <Image source={{ uri: photo }} style={{ width: 48, height: 48, borderRadius: 8 }} contentFit="cover" accessibilityLabel="Check-in photo" /> : null}
			<Text size={14}>
				Checked in at <Text weight="bold">{lagosTime(at)}</Text>
				<Text tone="tertiary"> · {mins} min so far</Text>
			</Text>
		</View>
	);
}

function CustomerCard({ customer, onChange }: { customer: Customer; onChange?: () => void }) {
	return (
		<Card padded>
			<View style={{ gap: 4 }}>
				<Text weight="medium" size={15}>
					{customer.name}
				</Text>
				<Text tone="tertiary" size={13}>
					{[customer.category?.name, customer.address].filter(Boolean).join(' · ')}
				</Text>
				{onChange ? (
					<Pressable onPress={onChange} accessibilityRole="button" style={{ marginTop: 4 }}>
						<Text tone="orange" weight="medium" size={13}>
							Pick another customer
						</Text>
					</Pressable>
				) : null}
			</View>
		</Card>
	);
}

// ------------------------------------------------------------------ visit

function VisitFlow({ initial, customerId, today, angazaUrl, photoRequired = false, position, canNameWorkedWith = false, onBack }: { initial?: Activity; customerId?: string | null; today: string; angazaUrl: string | null; photoRequired?: boolean; position?: string; canNameWorkedWith?: boolean; onBack?: () => void }) {
	const { colors } = useTheme();
	const isManager = position === 'BUH' || position === 'RSM';
	const buData = useGetBusinessUnitsQuery(undefined, { skip: !isManager }).data?.data;
	const businessUnits = useMemo(() => buData ?? [], [buData]);
	const [targetMode, setTargetMode] = useState<'bu' | 'customer'>(customerId ? 'customer' : isManager ? 'bu' : 'customer');
	const [pickedBuId, setSelectedBuId] = useState('');
	const selectedBuId = pickedBuId || businessUnits[0]?.id || '';
	const [locationName, setLocationName] = useState('');
	const [attachCustomer, setAttachCustomer] = useState(false);
	const team = useGetDsaCheckinsQuery(undefined, { skip: !canNameWorkedWith });
	const fieldContacts = useGetFieldContactsQuery(undefined, { skip: !canNameWorkedWith });
	const [workedWithId, setWorkedWithId] = useState(initial?.workedWith ? `${initial.workedWith.contact ? 'c:' : ''}${initial.workedWith.id}` : '');
	const [addingContact, setAddingContact] = useState(false);
	const workedWithBody = (clear: boolean) =>
		workedWithId.startsWith('c:')
			? { workedWithContactId: workedWithId.slice(2), ...(clear ? { workedWithStaffId: null } : {}) }
			: workedWithId
				? { workedWithStaffId: workedWithId, ...(clear ? { workedWithContactId: null } : {}) }
				: clear
					? { workedWithStaffId: null, workedWithContactId: null }
					: {};

	const { gps, locate, point } = useGps(!initial);
	const { customer, loading, setCustomer } = useCustomer(initial ? null : customerId);
	const [visit, setVisit] = useState<Activity | null>(initial ?? null);
	const [report, setReport] = useState<ReportState>(() => ({ ...EMPTY_REPORT, locationName: initial?.locationName ?? '', businessUnitId: initial?.businessUnitId ?? '' }));
	const [photos, setPhotos] = useState<PhonePhoto[]>([]);
	const [checkInPhoto, setCheckInPhoto] = useState<PhonePhoto[]>([]);
	const [checkOutPhoto, setCheckOutPhoto] = useState<PhonePhoto[]>([]);
	const [saved, setSaved] = useState<{ activity: Activity; photoFailed: number } | null>(null);
	const [queued, setQueued] = useState<{ photoDropped: boolean } | null>(null);
	const [offlineVisit, setOfflineVisit] = useState<{ customerId?: string; businessUnitId?: string; locationName?: string; name: string; at: string; point: typeof point } | null>(null);
	const { errors, setErrors, fail } = useSubmitErrors();
	const clientRef = useRef(newClientRef());
	const [draftId] = useState(newClientRef);
	const [checkIn, { isLoading: checking }] = useCheckInMutation();
	const [reportVisit, { isLoading: saving }] = useReportVisitMutation();
	const [uploadPhoto, { isLoading: uploading }] = useUploadActivityPhotoMutation();
	const sendProspect = useSendProspect();
	const queueIt = useQueue();

	const uploadStage = async (id: string, files: PhonePhoto[], stage: 'check_in' | 'check_out') => {
		if (!files[0]) return true;
		try {
			await uploadPhoto({ id, file: asFile(files[0]), stage }).unwrap();
			return true;
		} catch {
			return false;
		}
	};
	const afterCheckIn = async (v: Activity) => {
		setVisit(v);
		if (!(await uploadStage(v.id, checkInPhoto, 'check_in'))) toastError("The check-in photo didn't upload. You can carry on with the visit.");
	};

	if (saved) return <Saved activity={saved.activity} photoFailed={saved.photoFailed} again="/sales/log?kind=visit" />;
	if (queued) return <SavedOffline label={`Visit to ${offlineVisit?.name ?? visit?.customer?.name ?? visit?.locationName ?? 'customer'}`} again="/sales/log?kind=visit" photoDropped={queued.photoDropped} />;
	if (loading) return <Skeleton style={{ height: 256 }} />;

	const activeBuName = businessUnits.find((b) => b.id === (visit?.businessUnitId || selectedBuId))?.name;
	const prospectKey = `visit:${visit?.id ?? draftId}`;
	const name = visit?.customer?.name ?? visit?.locationName ?? visit?.businessUnitName ?? offlineVisit?.name ?? customer?.name ?? (locationName.trim() ? `${locationName.trim()}${activeBuName ? ` (${activeBuName})` : ''}` : activeBuName);

	const checkInPhotoField = (
		<PhotoPicker
			label="Check-in photo"
			files={checkInPhoto}
			onChange={(f) => {
				setCheckInPhoto(f);
				if (f.length) setErrors((e) => ({ ...e, checkInPhoto: '' }));
			}}
			max={1}
			required
			cameraOnly
			error={errors.checkInPhoto || undefined}
		/>
	);
	const busyLabel = (idle: string) => (checking ? 'Checking in…' : uploading ? 'Uploading photo…' : gps.state === 'locating' ? 'Getting your location…' : idle);
	const noGpsNote =
		gps.state === 'error' ? (
			<Text tone="tertiary" size={12} style={{ textAlign: 'center' }}>
				You can check in without a location, but the visit won&apos;t be verified.
			</Text>
		) : null;

	if (!visit && !offlineVisit) {
		return (
			<View style={{ gap: 20 }}>
				<Heading kind="visit" customer={targetMode === 'customer' ? customer?.name : locationName.trim() || activeBuName || 'Business Unit'} />
				<GpsStrip gps={gps} onRetry={locate} />
				{isManager ? (
					<Segmented
						label="Visit destination"
						value={targetMode}
						onChange={setTargetMode}
						options={[
							{ value: 'bu', label: 'Business Unit & Market / Location' },
							{ value: 'customer', label: 'Specific Customer' },
						]}
					/>
				) : null}
				{targetMode === 'bu' ? (
					<View style={{ gap: 16 }}>
						<Select label="Business Unit *" value={selectedBuId} onChange={setSelectedBuId} options={businessUnits.map((b) => ({ value: b.id, label: b.name }))} />
						{errors.businessUnitId ? (
							<Text tone="error" size={12}>
								{errors.businessUnitId}
							</Text>
						) : null}
						<Input label="Location / Market / Branch worked on" required value={locationName} onChangeText={setLocationName} placeholder="e.g. Alaba International Market, Trade Fair, etc." error={errors.locationName} />
						<Chip
							on={attachCustomer}
							onPress={() => {
								setAttachCustomer(!attachCustomer);
								if (attachCustomer) setCustomer(null);
							}}
							label="Attach a specific customer or dealer (optional)"
						/>
						{attachCustomer ? !customer ? <CustomerPicker me={gps.state === 'ok' ? { lat: gps.lat, lng: gps.lng } : null} onPick={setCustomer} /> : <CustomerCard customer={customer} onChange={() => setCustomer(null)} /> : null}
						{checkInPhotoField}
						<Button
							size="lg"
							title={busyLabel('Check in at location')}
							disabled={checking || gps.state === 'locating' || uploading}
							onPress={async () => {
								const errs: Record<string, string> = {};
								if (!selectedBuId) errs.businessUnitId = 'Select a business unit';
								if (!locationName.trim()) errs.locationName = 'Enter the location or market worked on';
								if (!checkInPhoto.length) errs.checkInPhoto = 'Take a check-in photo.';
								if (Object.keys(errs).length) {
									setErrors(errs);
									return toastError(Object.values(errs)[0]!);
								}
								const targetLabel = customer?.name || locationName.trim() || activeBuName || 'Business Unit';
								try {
									const r = await sendOrQueue(
										() => checkIn({ customerId: customer?.id, businessUnitId: selectedBuId, locationName: locationName.trim(), ...point, clientRef: clientRef.current }).unwrap(),
										() => {
											setOfflineVisit({ customerId: customer?.id, businessUnitId: selectedBuId, locationName: locationName.trim(), name: targetLabel, at: new Date().toISOString(), point });
											return true;
										},
									);
									if (r) {
										await afterCheckIn(r.data);
										setReport((prev) => ({ ...prev, locationName: locationName.trim(), businessUnitId: selectedBuId }));
									}
								} catch (e) {
									fail(e);
								}
							}}
						/>
						{noGpsNote}
					</View>
				) : !customer ? (
					<CustomerPicker me={gps.state === 'ok' ? { lat: gps.lat, lng: gps.lng } : null} onPick={setCustomer} />
				) : (
					<View style={{ gap: 16 }}>
						<CustomerCard customer={customer} onChange={customerId ? undefined : () => setCustomer(null)} />
						{checkInPhotoField}
						<Button
							size="lg"
							title={busyLabel('Check in here')}
							disabled={checking || gps.state === 'locating' || uploading}
							onPress={async () => {
								if (!checkInPhoto.length) {
									setErrors((e) => ({ ...e, checkInPhoto: 'Take a check-in photo.' }));
									return toastError('Take a check-in photo before checking in.');
								}
								try {
									const r = await sendOrQueue(
										() => checkIn({ customerId: customer.id, ...point, clientRef: clientRef.current }).unwrap(),
										() => {
											setOfflineVisit({ customerId: customer.id, name: customer.name, at: new Date().toISOString(), point });
											return true;
										},
									);
									if (r) await afterCheckIn(r.data);
								} catch (e) {
									fail(e);
								}
							}}
						/>
						{noGpsNote}
					</View>
				)}
			</View>
		);
	}

	// Photos can't be kept offline, so a visit checked in offline isn't held up waiting for one.
	const needPhoto = photoRequired && !offlineVisit;
	const save = async () => {
		const e: Record<string, string> = { ...checkReport(report, { summaryRequired: true }) };
		if (needPhoto && photos.length === 0) e.photos = 'Add at least one photo of the visit.';
		setErrors(e);
		if (Object.keys(e).length) return toastError(Object.values(e)[0]!);
		if (isProspecting(report)) {
			const cust = customer ?? visit?.customer;
			const place = report.locationName || locationName.trim();
			const sent = await sendProspect(
				report,
				prospectKey,
				{ name: cust?.name || place || undefined, phone: cust?.phone || undefined, address: cust?.address || place || undefined, businessUnitId: report.businessUnitId || selectedBuId || visit?.businessUnitId || offlineVisit?.businessUnitId || undefined },
				{ categoryId: customer?.category?.id || undefined, ...(visit?.location ? { lat: visit.location.lat, lng: visit.location.lng } : offlineVisit?.point && 'lat' in offlineVisit.point ? { lat: offlineVisit.point.lat, lng: offlineVisit.point.lng } : {}) },
			);
			if (!sent) return;
		}
		const checkedOutAt = new Date().toISOString();
		const input = { ...(toReportInput(report) as Record<string, unknown>), checkedOutAt, ...workedWithBody(false) };
		const anyPhoto = photos.length > 0 || checkInPhoto.length > 0 || checkOutPhoto.length > 0;
		if (offlineVisit) {
			const body = {
				kind: 'visit',
				...(offlineVisit.customerId ? { customerId: offlineVisit.customerId } : {}),
				...(offlineVisit.businessUnitId ? { businessUnitId: offlineVisit.businessUnitId } : {}),
				...(offlineVisit.locationName ? { locationName: offlineVisit.locationName } : {}),
				...(offlineVisit.point ?? {}),
				...input,
				clientRef: clientRef.current,
				capturedAt: offlineVisit.at,
			};
			if (queueIt('visit', 'api/v1/activities', clientRef.current, body, `Visit to ${offlineVisit.name}`)) setQueued({ photoDropped: anyPhoto });
			else toastError("This phone couldn't keep the visit. Free some space and try again.");
			return;
		}
		if (!visit) return;
		try {
			const ref = newClientRef();
			const r = await sendOrQueue(
				() =>
					reportVisit({
						id: visit.id,
						...toReportInput(report),
						locationName: report.locationName || locationName.trim() || undefined,
						businessUnitId: report.businessUnitId || selectedBuId || undefined,
						...(canNameWorkedWith ? workedWithBody(true) : {}),
					}).unwrap(),
				() => queueIt('report', `api/v1/activities/${visit.id}/report`, ref, input, `Visit to ${visit.customer?.name ?? visit.locationName ?? 'location'}`),
			);
			if (!r) return setQueued({ photoDropped: photos.length > 0 || checkOutPhoto.length > 0 });
			let photoFailed = (await uploadStage(visit.id, checkOutPhoto, 'check_out')) ? 0 : 1;
			for (const f of photos) {
				try {
					await uploadPhoto({ id: visit.id, file: asFile(f) }).unwrap();
				} catch {
					photoFailed += 1;
				}
			}
			toastSuccess('Checked out. Visit saved');
			setSaved({ activity: r.data, photoFailed });
		} catch (err) {
			fail(err);
		}
	};

	return (
		<View style={{ gap: 20 }}>
			<Heading kind="visit" customer={name} />
			<CheckedInStrip at={visit?.checkedInAt ?? offlineVisit?.at ?? null} photo={visit?.checkInPhotoUrl ?? null} />
			{visit?.geofence ? <GeofenceNotice status={visit.geofence.status} distanceM={visit.geofence.distanceM} radiusM={visit.geofence.radiusM} /> : null}
			{offlineVisit ? (
				<View accessibilityRole="summary" style={{ padding: 12, borderRadius: RADIUS, backgroundColor: colors.brandOrangeSoft }}>
					<Text size={13}>You&apos;re offline. Your check-in time{offlineVisit.point ? ' and location are' : ' is'} saved on this phone; the visit is checked against the customer&apos;s location when it&apos;s sent.</Text>
				</View>
			) : null}
			{canNameWorkedWith ? (
				<View style={{ gap: 8 }}>
					<Select
						label="Team member you worked with"
						placeholder="Nobody (I went alone)"
						options={[
							{ value: '', label: 'Nobody (I went alone)' },
							...(team.data?.data ?? []).map((m) => ({ value: m.id, label: `${m.name} · ${m.positionLabel}${m.businessUnit ? ` · ${m.businessUnit}` : ''}` })),
							...(fieldContacts.data?.data ?? []).map((c) => ({ value: `c:${c.id}`, label: `${c.name} · ${c.kindLabel} (not on the CRM)` })),
						]}
						value={workedWithId}
						onChange={setWorkedWithId}
					/>
					{(fieldContacts.data?.kinds.length ?? 0) > 0 ? (
						addingContact ? (
							<ContactChooser
								contacts={[]}
								kinds={fieldContacts.data?.kinds ?? []}
								value=""
								title="Add a DSA or ambassador who isn't on the CRM"
								startAdding
								onPick={(id) => {
									setWorkedWithId(`c:${id}`);
									setAddingContact(false);
								}}
							/>
						) : (
							<Pressable onPress={() => setAddingContact(true)} accessibilityRole="button">
								<Text tone="orange" size={13}>
									Not listed? Add someone who isn&apos;t on the CRM
								</Text>
							</Pressable>
						)
					) : null}
				</View>
			) : null}
			<ReportFields value={report} onChange={setReport} errors={errors} today={today} summaryRequired angazaUrl={angazaUrl} customerName={name} customer={customer ?? visit?.customer ?? { name }} prospectDraftKey={prospectKey} />
			<PhotoPicker label="Photos" files={photos} onChange={setPhotos} required={needPhoto} error={errors.photos} />
			<PhotoPicker label="Check-out photo" files={checkOutPhoto} onChange={setCheckOutPhoto} max={1} cameraOnly />
			<Button size="lg" title={saving ? 'Checking out…' : uploading ? 'Uploading photos…' : 'Check out & save visit'} disabled={saving || uploading} onPress={save} />
			{onBack ? <Button title="Back to My day" variant="outline" onPress={onBack} /> : null}
		</View>
	);
}

// ------------------------------------------------------------------- call

function CallFlow({ customerId, crmLeadId, today, angazaUrl }: { customerId?: string | null; crmLeadId?: string | null; today: string; angazaUrl: string | null }) {
	const { colors } = useTheme();
	const { customer, loading, setCustomer } = useCustomer(customerId);
	const sourceLead = useGetCrmLeadQuery(crmLeadId ?? '', { skip: !crmLeadId });
	const lead = sourceLead.data?.data;
	const returnHref = lead ? `/crm-teamspace/leads/${encodeURIComponent(lead.id)}` : null;
	const [direction, setDirection] = useState<'outbound' | 'inbound'>('outbound');
	const [connected, setConnected] = useState<boolean | null>(null);
	const [report, setReport] = useState<ReportState>(EMPTY_REPORT);
	const [saved, setSaved] = useState<Activity | null>(null);
	const [queued, setQueued] = useState(false);
	const { errors, setErrors, fail } = useSubmitErrors();
	const clientRef = useRef(newClientRef());
	const [draftId] = useState(newClientRef);
	const [logActivity, { isLoading: saving }] = useLogActivityMutation();
	const sendProspect = useSendProspect();
	const queueIt = useQueue();

	const back = returnHref ? <Button title="Back to CRM lead" variant="outline" onPress={() => go(returnHref)} /> : null;
	if (saved || queued)
		return (
			<View style={{ gap: 12 }}>
				{back}
				{saved ? <Saved activity={saved} again="/sales/log?kind=call" /> : <SavedOffline label={`Call with ${customer?.name ?? 'customer'}`} again="/sales/log?kind=call" />}
			</View>
		);
	if (loading) return <Skeleton style={{ height: 256 }} />;
	if (crmLeadId && !lead && !sourceLead.isLoading) return <EmptyState title="Lead unavailable" message="Open this call from a lead you can access in CRM Teamspace." />;
	const prospectKey = `call:${customer?.id ?? draftId}`;

	const save = async () => {
		const e = checkReport(report, { summaryRequired: connected === true });
		if (connected == null) e.connected = 'Did the call get through?';
		setErrors(e);
		if (Object.keys(e).length || !customer || connected == null) return;
		if (isProspecting(report) && !(await sendProspect(report, prospectKey, { name: customer.name, phone: customer.phone || undefined, address: customer.address || undefined }, { categoryId: customer.category?.id || undefined }))) return;
		const body = { kind: 'call' as const, customerId: customer.id, direction, connected, clientRef: clientRef.current, ...toReportInput(report) };
		try {
			const r = await sendOrQueue(
				() => logActivity(body).unwrap(),
				() => queueIt('call', 'api/v1/activities', clientRef.current, { ...body, capturedAt: new Date().toISOString() }, `Call with ${customer.name}`),
			);
			if (!r) return setQueued(true);
			toastSuccess('Call saved');
			setSaved(r.data);
		} catch (err) {
			fail(err);
		}
	};

	return (
		<View style={{ gap: 20 }}>
			<Heading kind="call" customer={customer?.name} />
			{back}
			{!customer ? (
				<CustomerPicker me={null} onPick={setCustomer} initialSearch={lead?.phone || lead?.mobile || lead?.fullName || ''} newLeadHref={lead ? `/sales/new-lead?crmLeadId=${encodeURIComponent(lead.id)}` : undefined} />
			) : (
				<>
					{customer.phone ? <Button title={`Call ${customer.phone}`} variant="outline" icon={<Phone size={16} color={colors.textPrimary} />} onPress={() => void Linking.openURL(`tel:${customer.phone}`)} /> : null}
					<View style={{ gap: 8 }}>
						<Text weight="medium" size={13} tone="secondary">
							Who called?
						</Text>
						<View style={{ flexDirection: 'row', gap: 8 }}>
							<Chip on={direction === 'outbound'} onPress={() => setDirection('outbound')} label="I called them" />
							<Chip on={direction === 'inbound'} onPress={() => setDirection('inbound')} label="They called me" />
						</View>
					</View>
					<View style={{ gap: 8 }}>
						<Text weight="medium" size={13} tone="secondary">
							Did you get through? <Text tone="error">*</Text>
						</Text>
						<View style={{ flexDirection: 'row', gap: 8 }}>
							<Chip on={connected === true} onPress={() => setConnected(true)} label="Yes, we spoke" />
							<Chip on={connected === false} onPress={() => setConnected(false)} label="No answer" />
						</View>
						{errors.connected ? (
							<Text tone="error" size={12}>
								{errors.connected}
							</Text>
						) : null}
					</View>
					{connected !== false ? <ReportFields value={report} onChange={setReport} errors={errors} today={today} summaryRequired={connected === true} angazaUrl={angazaUrl} customerName={customer.name} customer={customer} prospectDraftKey={prospectKey} /> : null}
					{connected === false ? (
						<View style={{ gap: 4 }}>
							<DatePicker
								label="Try again on"
								value={report.followUpDate}
								min={today}
								onChange={(v) => setReport((prev) => ({ ...prev, followUpDate: v ?? '' }))}
								placeholder="No reminder"
								quickPicks={[
									['Tomorrow', 1],
									['In 3 days', 3],
									['In a week', 7],
								]}
							/>
							<Text tone="tertiary" size={12}>
								Optional: a reminder on your home screen.
							</Text>
						</View>
					) : null}
					<Button size="lg" title={saving ? 'Saving…' : 'Save call'} disabled={saving} onPress={save} />
				</>
			)}
		</View>
	);
}

// ------------------------------------------------------------------ store

function StoreFlow({ today }: { today: string }) {
	const { colors } = useTheme();
	const categories = useGetListItemsQuery({ list: 'customer-categories' }).data?.data ?? [];
	const [categoryId, setCategoryId] = useState('');
	const [categoryOther, setCategoryOther] = useState('');
	const picked = categories.find((c) => c.id === categoryId);
	const otherPicked = isOtherChoice(picked);
	const [quantity, setQuantity] = useState(1);
	const [report, setReport] = useState<ReportState>(EMPTY_REPORT);
	const [photos, setPhotos] = useState<PhonePhoto[]>([]);
	const [saved, setSaved] = useState<{ activity: Activity; photoFailed: number } | null>(null);
	const [queued, setQueued] = useState(false);
	const { errors, setErrors, fail } = useSubmitErrors();
	const clientRef = useRef(newClientRef());
	const [logActivity, { isLoading: saving }] = useLogActivityMutation();
	const { uploadAll, uploading } = usePhotoUpload();
	const queueIt = useQueue();
	if (saved) return <Saved activity={saved.activity} photoFailed={saved.photoFailed} again="/sales/log?kind=store" />;
	if (queued) return <SavedOffline label={`${quantity} store customer${quantity === 1 ? '' : 's'}`} again="/sales/log?kind=store" photoDropped={photos.length > 0} />;
	const save = async () => {
		const e = checkReport(report, { summaryRequired: false });
		if (!categoryId) e.categoryId = "Pick the customers' category";
		else if (otherPicked && !categoryOther.trim()) e.categoryOther = 'Say what type of customer it is';
		setErrors(e);
		if (Object.keys(e).length) return;
		const r = toReportInput(report);
		const body = { kind: 'store' as const, categoryId, ...(otherPicked ? { categoryOther: categoryOther.trim() } : {}), quantity, clientRef: clientRef.current, summary: r.summary, productLineIds: r.productLineIds, sharedItems: r.sharedItems };
		try {
			const res = await sendOrQueue(
				() => logActivity(body).unwrap(),
				() => queueIt('store', 'api/v1/activities', clientRef.current, { ...body, capturedAt: new Date().toISOString() }, `${quantity} store customer${quantity === 1 ? '' : 's'}`),
			);
			if (!res) return setQueued(true);
			const photoFailed = await uploadAll(res.data.id, photos);
			toastSuccess('Saved');
			setSaved({ activity: res.data, photoFailed });
		} catch (err) {
			fail(err);
		}
	};
	const stepBtn = (Icon: typeof Plus, label: string, onPress: () => void, disabled = false) => (
		<Pressable onPress={onPress} disabled={disabled} accessibilityRole="button" accessibilityLabel={label} style={{ width: 52, height: 52, borderRadius: RADIUS, borderWidth: 1, borderColor: colors.border, alignItems: 'center', justifyContent: 'center', opacity: disabled ? 0.4 : 1, backgroundColor: colors.surface }}>
			<Icon size={22} color={colors.textPrimary} />
		</Pressable>
	);
	return (
		<View style={{ gap: 20 }}>
			<Heading kind="store" />
			<View style={{ gap: 8 }}>
				<Text weight="medium" size={13} tone="secondary">
					Customer category <Text tone="error">*</Text>
				</Text>
				<View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
					{categories.map((c) => (
						<Chip key={c.id} on={categoryId === c.id} onPress={() => setCategoryId(c.id)} label={c.name} />
					))}
				</View>
				{errors.categoryId ? (
					<Text tone="error" size={12}>
						{errors.categoryId}
					</Text>
				) : null}
				{otherPicked ? <Input label="What type of customer is it?" value={categoryOther} onChangeText={setCategoryOther} error={errors.categoryOther} /> : null}
			</View>
			<View style={{ gap: 8 }}>
				<Text weight="medium" size={13} tone="secondary">
					How many customers?
				</Text>
				<View style={{ flexDirection: 'row', alignItems: 'center', gap: 16 }}>
					{stepBtn(Minus, 'Fewer', () => setQuantity((q) => Math.max(1, q - 1)), quantity <= 1)}
					<Text weight="semibold" size={28} style={{ minWidth: 48, textAlign: 'center' }}>
						{quantity}
					</Text>
					{stepBtn(Plus, 'More', () => setQuantity((q) => Math.min(200, q + 1)))}
				</View>
			</View>
			<ReportFields value={report} onChange={setReport} errors={errors} today={today} summaryRequired={false} compact />
			<PhotoPicker files={photos} onChange={setPhotos} />
			<Text tone="secondary" size={13}>
				A customer who wants to be contacted again?{' '}
				<Text tone="orange" weight="medium" size={13} onPress={() => go('/sales/new-lead')}>
					Add them as a new lead
				</Text>
			</Text>
			<Button size="lg" title={saving ? 'Saving…' : uploading ? 'Uploading photos…' : `Save ${quantity} customer${quantity === 1 ? '' : 's'}`} disabled={saving || uploading} onPress={save} />
		</View>
	);
}

// ---------------------------------------------------------------- check-in

function CheckinFlow({ subjectStaffId }: { subjectStaffId: string | null }) {
	const dsas = useGetDsaCheckinsQuery();
	const [dsaId, setDsaId] = useState(subjectStaffId ?? '');
	const contacts = useGetFieldContactsQuery();
	const [contactId, setContactId] = useState('');
	const [photos, setPhotos] = useState<PhonePhoto[]>([]);
	const { uploadAll, uploading } = usePhotoUpload();
	const [channel, setChannel] = useState<'call' | 'visit'>('call');
	const [summary, setSummary] = useState('');
	const [nextStep, setNextStep] = useState('');
	const [scores, setScores] = useState<ScoreDraft>({});
	const [strengths, setStrengths] = useState('');
	const [gaps, setGaps] = useState('');
	const [saved, setSaved] = useState<{ activity: Activity; photoFailed: number } | null>(null);
	const [queued, setQueued] = useState(false);
	const { errors, setErrors, fail } = useSubmitErrors();
	const clientRef = useRef(newClientRef());
	const { point } = useGps(channel === 'visit');
	const person = dsas.data?.data.find((d) => d.id === dsaId);
	const contact = contacts.data?.data.find((c) => c.id === contactId);
	const [logActivity, { isLoading: saving }] = useLogActivityMutation();
	const queueIt = useQueue();
	const dsaName = person?.name ?? contact?.name ?? 'your team';
	if (saved) return <Saved activity={saved.activity} photoFailed={saved.photoFailed} again="/sales/log?kind=checkin" />;
	if (queued) return <SavedOffline label={`Check-in with ${dsaName}`} again="/sales/log?kind=checkin" photoDropped={photos.length > 0} />;
	const save = async () => {
		if (!dsaId && !contactId) {
			setErrors({ subjectStaffId: 'Pick who you checked in with' });
			return toastError('Pick who you checked in with');
		}
		const body = {
			kind: 'checkin' as const,
			...(contactId ? { subjectContactId: contactId } : { subjectStaffId: dsaId }),
			channel,
			summary: summary.trim() || undefined,
			nextStep: nextStep.trim() || undefined,
			...(contactId ? {} : { scores: toScores(scores), strengths: strengths.trim() || undefined, gaps: gaps.trim() || undefined }),
			clientRef: clientRef.current,
			...(channel === 'visit' ? point : {}),
		};
		try {
			const r = await sendOrQueue(
				() => logActivity(body).unwrap(),
				() => queueIt('checkin', 'api/v1/activities', clientRef.current, { ...body, capturedAt: new Date().toISOString() }, `Check-in with ${dsaName}`),
			);
			if (!r) return setQueued(true);
			const photoFailed = await uploadAll(r.data.id, photos);
			toastSuccess('Check-in saved');
			setSaved({ activity: r.data, photoFailed });
		} catch (err) {
			fail(err);
		}
	};
	return (
		<View style={{ gap: 20 }}>
			<Heading kind="checkin" />
			<View style={{ gap: 8 }}>
				<Text weight="medium" size={13} tone="secondary">
					Who did you check in with? <Text tone="error">*</Text>
				</Text>
				{dsas.data?.data.length ? (
					<View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
						{dsas.data.data.map((d) => (
							<Chip
								key={d.id}
								on={dsaId === d.id}
								onPress={() => {
									if (d.position !== person?.position) setScores({});
									setContactId('');
									setDsaId(d.id);
								}}
								label={`${d.name} · ${[d.positionLabel, d.businessUnit].filter(Boolean).join(' · ')}${d.checkins > 0 ? ' ✓' : ''}`}
							/>
						))}
					</View>
				) : (
					<Text tone="tertiary" size={13}>
						No team members on the CRM in your area yet.
					</Text>
				)}
				{(contacts.data?.kinds.length ?? 0) > 0 ? (
					<ContactChooser
						contacts={contacts.data?.data ?? []}
						kinds={contacts.data?.kinds ?? []}
						value={contactId}
						onPick={(id) => {
							setDsaId('');
							setScores({});
							setContactId(id);
						}}
					/>
				) : null}
				{errors.subjectStaffId ? (
					<Text tone="error" size={12}>
						{errors.subjectStaffId}
					</Text>
				) : null}
			</View>
			<View style={{ gap: 8 }}>
				<Text weight="medium" size={13} tone="secondary">
					How?
				</Text>
				<View style={{ flexDirection: 'row', gap: 8 }}>
					<Chip on={channel === 'call'} onPress={() => setChannel('call')} label="Phone call" />
					<Chip on={channel === 'visit'} onPress={() => setChannel('visit')} label="Visit" />
				</View>
			</View>
			<TextArea label="How are they doing?" value={summary} onChangeText={setSummary} placeholder="Sales this week, problems, stock" error={errors.summary} />
			{person ? (
				<>
					<QualityAssessment position={person.position} positionLabel={person.positionLabel} scores={scores} onChange={setScores} hint={`Optional. Score what you saw${channel === 'call' ? ' or heard' : ''} while working with ${person.name}. ${person.name} sees the actions, not the scores.`} />
					{errors.scores ? (
						<Text tone="error" size={12}>
							{errors.scores}
						</Text>
					) : null}
					<TextArea label="Strengths" value={strengths} onChangeText={setStrengths} rows={2} />
					<TextArea label="Gaps to coach" value={gaps} onChangeText={setGaps} rows={2} />
				</>
			) : null}
			<Input label="Next step" value={nextStep} onChangeText={setNextStep} error={errors.nextStep} />
			<PhotoPicker files={photos} onChange={setPhotos} />
			<Button size="lg" title={saving ? 'Saving…' : uploading ? 'Uploading photos…' : 'Save check-in'} disabled={saving || uploading} onPress={save} />
		</View>
	);
}

// ---------------------------------------------------------------- recruit

function RecruitFlow({ noun }: { noun: string }) {
	const [name, setName] = useState('');
	const [phone, setPhone] = useState('');
	const [summary, setSummary] = useState('');
	const [nextStep, setNextStep] = useState('');
	const [photos, setPhotos] = useState<PhonePhoto[]>([]);
	const [saved, setSaved] = useState<{ activity: Activity; photoFailed: number } | null>(null);
	const [queued, setQueued] = useState(false);
	const { uploadAll, uploading } = usePhotoUpload();
	const { errors, setErrors, fail } = useSubmitErrors();
	const clientRef = useRef(newClientRef());
	const { point } = useGps();
	const [logActivity, { isLoading: saving }] = useLogActivityMutation();
	const queueIt = useQueue();
	if (saved) return <Saved activity={saved.activity} photoFailed={saved.photoFailed} again="/sales/log?kind=recruit" />;
	if (queued) return <SavedOffline label={`Recruit: ${name.trim()}`} again="/sales/log?kind=recruit" photoDropped={photos.length > 0} />;
	const save = async () => {
		const e: Record<string, string> = {};
		if (!name.trim()) e.recruitName = `Give the ${noun}'s name`;
		if (phone.trim() && phone.trim().length < 5) e.recruitPhone = 'This phone number looks too short';
		setErrors(e);
		if (Object.keys(e).length) return;
		const body = { kind: 'recruit' as const, recruitName: name.trim(), recruitPhone: phone.trim() || undefined, summary: summary.trim() || undefined, nextStep: nextStep.trim() || undefined, clientRef: clientRef.current, ...point };
		try {
			const r = await sendOrQueue(
				() => logActivity(body).unwrap(),
				() => queueIt('recruit', 'api/v1/activities', clientRef.current, { ...body, capturedAt: new Date().toISOString() }, `Recruit: ${body.recruitName}`),
			);
			if (!r) return setQueued(true);
			const photoFailed = await uploadAll(r.data.id, photos);
			toastSuccess('Recruit saved');
			setSaved({ activity: r.data, photoFailed });
		} catch (err) {
			fail(err);
		}
	};
	return (
		<View style={{ gap: 20 }}>
			<Heading kind="recruit" />
			<Input label={`New ${noun}'s name`} required value={name} onChangeText={setName} error={errors.recruitName} />
			<Input label="Phone" keyboardType="phone-pad" value={phone} onChangeText={setPhone} error={errors.recruitPhone} />
			<Text tone="tertiary" size={12} style={{ marginTop: -12 }}>
				Optional, so your admin can set up their account.
			</Text>
			<TextArea label="Notes" value={summary} onChangeText={setSummary} placeholder="Where they'll work, when they start" error={errors.summary} />
			<Input label="Next step" value={nextStep} onChangeText={setNextStep} error={errors.nextStep} />
			<PhotoPicker files={photos} onChange={setPhotos} />
			<Button size="lg" title={saving ? 'Saving…' : uploading ? 'Uploading photos…' : 'Save recruit'} disabled={saving || uploading} onPress={save} />
		</View>
	);
}
