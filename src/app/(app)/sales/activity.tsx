import React, { useMemo, useState } from 'react';
import { Linking, Pressable, View } from 'react-native';
import { Activity as ActivityIcon, ChevronDown, ChevronUp, SlidersHorizontal } from 'lucide-react-native';
import { lagosToday } from '@/store/services/visitPlansApi';
import { useGetStaffListQuery } from '@/store/services/staffApi';
import { useGetListItemsQuery } from '@/store/services/listsApi';
import { useGetActivitiesQuery, useGetActivityRegionsQuery, useUploadActivityPhotoMutation, type Activity, type ActivityKind, type ActivitySummary } from '@/store/services/activitiesApi';
import { GEOFENCE_TEXT, formatDistance, formatNaira, shortDay, type GeofenceStatus } from '@/utils/fieldActivity';
import { useApiError } from '@/hooks/useApiError';
import { pickPhoto, takePhoto } from '@/lib/upload';
import { toastError, toastSuccess } from '@/lib/toast';
import { useTheme } from '@/theme/ThemeContext';
import { RADIUS } from '@/theme/tokens';
import Page, { PageHeading } from '@/components/shell/Page';
import { Card, EmptyState, Pager, Select, Tag } from '@/components/ui/kit';
import Skeleton from '@/components/ui/Skeleton';
import Text from '@/components/ui/Text';
import Button from '@/components/ui/Button';
import Sheet from '@/components/ui/Sheet';
import DatePicker from '@/components/ui/DatePicker';
import PhotoGallery, { activityPhotos } from '@/components/features/activity/PhotoGallery';

const KIND_LABEL: Record<ActivityKind, string> = { visit: 'Visit', call: 'Call', store: 'Store day', checkin: 'Team check-in', recruit: 'Recruit' };
const PAGE_SIZE = 50;
const hhmm = (iso: string) => new Date(iso).toLocaleTimeString('en-GB', { hour: '2-digit', minute: '2-digit', timeZone: 'Africa/Lagos' });
const duration = (mins: number) => (mins < 60 ? `${mins} min` : `${Math.floor(mins / 60)} h ${mins % 60} min`);

/** What these activities add up to on the dashboards, by customer category. */
function EngagementSummary({ s, onCategory }: { s: ActivitySummary; onCategory: (id: string) => void }) {
	const { colors } = useTheme();
	const gap = s.engagements - s.teamEngagements;
	return (
		<Card title="What the dashboard counts" padded>
			<Text tone="secondary" size={13}>
				<Text weight="bold">{s.engagements}</Text> customer engagement{s.engagements === 1 ? '' : 's'} from {s.activities} logged
				{gap > 0 ? ` · ${s.teamEngagements} on the team dashboard (${gap} logged by managers or leads for themselves)` : ''}
				{s.notCounted > 0 ? ` · ${s.notCounted} not counted (unanswered calls, visits without a report, team activity)` : ''}
			</Text>
			<View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginTop: 10 }}>
				{s.byCategory.map((c) => (
					<Pressable key={c.category?.id ?? 'none'} onPress={() => onCategory(c.category?.id ?? 'none')} accessibilityRole="button" style={{ paddingHorizontal: 10, paddingVertical: 6, borderRadius: RADIUS, borderWidth: 1, borderColor: colors.border }}>
						<Text weight="medium" size={12}>
							{c.category?.name ?? 'No category'}
						</Text>
						<Text tone="secondary" size={11}>
							{c.engagements} engagement{c.engagements === 1 ? '' : 's'} · {c.activities} logged{c.notCounted > 0 ? ` · ${c.notCounted} not counted` : ''}
						</Text>
					</Pressable>
				))}
			</View>
		</Card>
	);
}

function Row({ a, first }: { a: Activity; first: boolean }) {
	const { colors } = useTheme();
	const [expanded, setExpanded] = useState(false);
	const [upload, { isLoading: uploading }] = useUploadActivityPhotoMutation();
	const photos = activityPhotos(a);
	const at = a.checkedInAt ?? a.reportedAt ?? a.createdAt;
	const who = a.kind === 'checkin' ? `${a.subject?.name ?? ''}${a.subject?.contact ? ' (not on the CRM)' : ''}` : a.kind === 'recruit' ? a.recruit?.name : a.kind === 'store' ? `${a.quantity} × ${a.category?.name ?? 'customer'}` : a.customer?.name;
	const fence = a.geofence ? GEOFENCE_TEXT[a.geofence.status] : null;
	const addPhoto = async (from: 'camera' | 'library') => {
		const p = from === 'camera' ? await takePhoto() : await pickPhoto();
		if (p === 'denied') return toastError('Camera access unavailable or denied. Please grant camera permission.');
		if (!p) return;
		try {
			await upload({ id: a.id, file: { uri: p.uri, name: p.name, type: p.type } as unknown as File }).unwrap();
			toastSuccess('Photo attached to activity');
		} catch {
			toastError("Couldn't upload photo to this activity");
		}
	};
	return (
		<View style={{ padding: 14, gap: 8, borderTopWidth: first ? 0 : 1, borderTopColor: colors.border }}>
			<View style={{ flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', gap: 6 }}>
				<Text weight="semibold" size={14}>
					{who}
				</Text>
				<Tag text={KIND_LABEL[a.kind]} />
				{a.kind === 'call' ? <Tag text={a.connected ? (a.direction === 'inbound' ? 'Inbound' : 'Outbound') : 'No answer'} /> : null}
				{fence ? <Tag text={fence.label + (a.geofence?.distanceM != null && a.geofence.status === 'outside' ? ` · ${formatDistance(a.geofence.distanceM)}` : '')} tone={fence.tone === 'warn' ? 'warn' : fence.tone === 'ok' ? 'ok' : undefined} /> : null}
				{a.status === 'open' ? <Tag text="Report pending" tone="warn" /> : null}
				{a.kind !== 'store' && (a.kind === 'visit' || a.kind === 'call' || a.category) ? <Tag text={a.category ? `${a.category.name}${a.category.other ? `: ${a.category.other}` : ''}` : 'No category'} tone={a.category ? undefined : 'warn'} /> : null}
				{(a.kind === 'visit' || a.kind === 'call' || a.kind === 'store') && a.status !== 'open' ? !a.engagement.counts ? <Tag text="Not counted as an engagement" tone="warn" /> : !a.engagement.onTeamDashboard ? <Tag text="Not on the team dashboard" /> : null : null}
				{a.outcome ? <Tag text={a.outcome.name} /> : null}
				{a.isLead ? <Tag text="Lead" /> : null}
				{a.saleValue != null && a.saleValue > 0 ? <Tag text={`Sale ${formatNaira(a.saleValue)}`} tone="ok" /> : null}
				{photos.length > 0 ? <Tag text={`${photos.length} photo${photos.length === 1 ? '' : 's'}`} tone="ok" /> : null}
			</View>
			<Text tone="tertiary" size={12}>
				{a.agent.name}
				{a.workedWith ? ` with ${a.workedWith.name}${a.workedWith.positionLabel ? ` (${a.workedWith.positionLabel})` : ''}` : ''} · {shortDay(a.date)} {hhmm(at)}
				{a.followUpDate ? ` · follow up ${shortDay(a.followUpDate)}` : ''}
			</Text>
			{a.kind === 'visit' && a.checkedInAt ? (
				<Text tone="secondary" size={12}>
					In <Text weight="bold" size={12}>{hhmm(a.checkedInAt)}</Text> · Out <Text weight="bold" size={12}>{a.checkedOutAt ? hhmm(a.checkedOutAt) : a.status === 'open' ? 'still there' : '—'}</Text>
					{a.timeSpentMinutes != null ? ` · ${duration(a.timeSpentMinutes)}` : ''}
				</Text>
			) : null}
			{(a.summary || a.nextStep) ? (
				<Text tone="secondary" size={13} numberOfLines={expanded ? undefined : 2}>
					{a.summary}
					{a.nextStep ? `${a.summary ? ' · ' : ''}Next: ${a.nextStep}` : ''}
				</Text>
			) : null}
			<Pressable onPress={() => setExpanded((e) => !e)} accessibilityRole="button" accessibilityState={{ expanded }} style={{ flexDirection: 'row', alignItems: 'center', gap: 4, alignSelf: 'flex-start', paddingHorizontal: 10, paddingVertical: 4, borderRadius: 999, borderWidth: 1, borderColor: expanded ? colors.brandOrange : colors.border, backgroundColor: expanded ? colors.brandOrangeSoft : 'transparent' }}>
				<Text size={12} style={{ color: expanded ? colors.brandOrangeText : colors.textSecondary }}>
					{expanded ? 'Less info' : 'More info'}
				</Text>
				{expanded ? <ChevronUp size={14} color={colors.brandOrangeText} /> : <ChevronDown size={14} color={colors.textSecondary} />}
			</Pressable>
			{expanded ? (
				<View style={{ gap: 12, padding: 12, borderRadius: RADIUS, borderWidth: 1, borderColor: colors.border, backgroundColor: colors.background }}>
					<View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }}>
						<Text weight="semibold" size={13}>
							Pictures taken in the field{photos.length ? ` (${photos.length})` : ''}
						</Text>
						<View style={{ flexDirection: 'row', gap: 12 }}>
							<Text tone="orange" size={13} onPress={uploading ? undefined : () => void addPhoto('camera')}>
								{uploading ? 'Uploading…' : 'Take photo'}
							</Text>
							{!uploading ? (
								<Text tone="orange" size={13} onPress={() => void addPhoto('library')}>
									Gallery
								</Text>
							) : null}
						</View>
					</View>
					{photos.length > 0 ? (
						<PhotoGallery photos={photos} size={68} />
					) : (
						<Text tone="tertiary" size={12}>
							No pictures were uploaded for this log. You can add one using the buttons above.
						</Text>
					)}
					{a.location || a.locationName || a.customer?.address ? (
						<View>
							<Text tone="tertiary" size={11}>
								Location & GPS
							</Text>
							<Text size={13}>{a.locationName || a.customer?.address || 'Customer location'}</Text>
							{a.location ? (
								<Text tone="orange" size={12} onPress={() => void Linking.openURL(`https://www.google.com/maps/search/?api=1&query=${a.location!.lat},${a.location!.lng}`)}>
									Coordinates: {a.location.lat.toFixed(6)}, {a.location.lng.toFixed(6)}
									{a.location.accuracyM != null ? ` (±${a.location.accuracyM}m)` : ''}
								</Text>
							) : null}
						</View>
					) : null}
					{a.customer?.phone || a.subject?.phone ? (
						<View>
							<Text tone="tertiary" size={11}>
								Contact Phone
							</Text>
							<Text tone="orange" size={13} onPress={() => void Linking.openURL(`tel:${a.customer?.phone ?? a.subject?.phone}`)}>
								{a.customer?.phone ?? a.subject?.phone}
							</Text>
						</View>
					) : null}
				</View>
			) : null}
		</View>
	);
}

/** Field activity (web: app/sales/activity): what the team logged, with check-ins outside the customer's location flagged. */
export default function FieldActivityScreen() {
	const { colors } = useTheme();
	const today = lagosToday();
	const [from, setFrom] = useState(today);
	const [to, setTo] = useState(today);
	const [kind, setKind] = useState('');
	const [geofence, setGeofence] = useState('');
	const [agentId, setAgentId] = useState('');
	const [regionId, setRegionId] = useState('');
	const [categoryId, setCategoryId] = useState('');
	const [page, setPage] = useState(1);
	const [filtersOpen, setFiltersOpen] = useState(false);
	const { data, isLoading, isFetching, isError, error, refetch } = useGetActivitiesQuery({ from, to, kind: (kind || undefined) as ActivityKind | undefined, geofence: (geofence || undefined) as GeofenceStatus | undefined, agentId: agentId || undefined, regionId: regionId || undefined, categoryId: categoryId || undefined, page, limit: PAGE_SIZE });
	useApiError(isError, error, "Couldn't load the activity.");
	const staff = useGetStaffListQuery({ limit: 100 }).data;
	const people = useMemo(() => (staff?.data ?? []).filter((s) => s.profile && (!regionId || s.profile.region?.id === regionId)).map((s) => ({ value: s.id, label: s.name })), [staff, regionId]);
	const regions = (useGetActivityRegionsQuery().data?.data ?? []).map((r) => ({ value: r.id, label: r.name }));
	const categories = [{ value: '', label: 'All categories' }, ...(useGetListItemsQuery({ list: 'customer-categories', includeInactive: true }).data?.data ?? []).map((c) => ({ value: c.id, label: c.name })), { value: 'none', label: 'No category' }];
	const total = data?.pagination.total ?? 0;
	const set = <T,>(fn: (v: T) => void) => (v: T) => (fn(v), setPage(1));
	const filterCount = [kind, geofence, agentId, regionId, categoryId].filter(Boolean).length;
	return (
		<Page>
			<PageHeading title="Field activity" subtitle="Visits, calls, store days, team check-ins and recruits your team logged." />
			<View style={{ gap: 12, marginBottom: 16 }}>
				<View style={{ flexDirection: 'row', gap: 12 }}>
					<View style={{ flex: 1 }}>
						<DatePicker label="From" value={from} max={to} onChange={(v) => v && set(setFrom)(v)} required quickPicks={[['Today', 0], ['Yesterday', -1], ['7 days ago', -7], ['30 days ago', -30]]} />
					</View>
					<View style={{ flex: 1 }}>
						<DatePicker label="To" value={to} min={from} max={today} onChange={(v) => v && set(setTo)(v)} required quickPicks={[['Today', 0], ['Yesterday', -1]]} />
					</View>
				</View>
				<Button title={filterCount ? `Filters (${filterCount})` : 'Filters'} variant="outline" icon={<SlidersHorizontal size={16} color={colors.textPrimary} />} onPress={() => setFiltersOpen(true)} />
			</View>
			<View style={{ gap: 16 }}>
				{data?.summary && total > 0 ? <EngagementSummary s={data.summary} onCategory={set(setCategoryId)} /> : null}
				{isError ? (
					<EmptyState icon={ActivityIcon} title="Field activity isn't available" message="Check your connection and try again." action={<Button title="Try again" variant="outline" onPress={() => refetch()} />} />
				) : isLoading ? (
					<Skeleton style={{ height: 256 }} />
				) : total === 0 ? (
					<EmptyState icon={ActivityIcon} title="Nothing logged" message="No visits, calls or check-ins match these filters." />
				) : (
					<Card title={`${total} logged`} style={{ opacity: isFetching ? 0.7 : 1 }}>
						{data!.data.map((a, i) => (
							<Row key={a.id} a={a} first={i === 0} />
						))}
					</Card>
				)}
				<Pager page={page} pages={data?.pagination.totalPages ?? 1} onChange={setPage} />
			</View>
			<Sheet visible={filtersOpen} onClose={() => setFiltersOpen(false)} title="Filters">
				<View style={{ padding: 16, gap: 14 }}>
					<Select label="Type" options={[{ value: '', label: 'Everything' }, ...Object.entries(KIND_LABEL).map(([value, label]) => ({ value, label }))]} value={kind} onChange={set(setKind)} />
					<Select label="Check-in" options={[{ value: '', label: 'Any' }, ...Object.entries(GEOFENCE_TEXT).map(([value, t]) => ({ value, label: t.label }))]} value={geofence} onChange={set(setGeofence)} />
					{regions.length > 1 ? <Select label="Region" options={[{ value: '', label: 'All regions' }, ...regions]} value={regionId} onChange={(v) => (set(setRegionId)(v), setAgentId(''))} /> : null}
					<Select label="Person" options={[{ value: '', label: 'Everyone' }, ...people]} value={agentId} onChange={set(setAgentId)} />
					<Select label="Category" options={categories} value={categoryId} onChange={set(setCategoryId)} />
					<Button title="Show results" onPress={() => setFiltersOpen(false)} />
				</View>
			</Sheet>
		</Page>
	);
}
