import React, { useMemo, useState } from 'react';
import { Linking, Pressable, View } from 'react-native';
import { router, type Href } from 'expo-router';
import { Image } from 'expo-image';
import * as Location from 'expo-location';
import { MapPin, Pencil, Phone, TriangleAlert } from 'lucide-react-native';
import { useCan, usePrivilege } from '@/contexts/PrivilegeContext';
import { orgErrorMessage, orgFieldErrors, useGetBusinessUnitsQuery, useGetRegionsQuery, type OrgApiError } from '@/store/services/orgApi';
import { useGetListItemsQuery } from '@/store/services/listsApi';
import { useGetStaffListQuery, type StaffMember } from '@/store/services/staffApi';
import { useBatchAssignCustomersMutation, useCreateCustomerMutation, useGetCustomerDuplicatesQuery, useGetCustomerQuery, useGetMyStaffQuery, useGetPlacementHistoryQuery, useGetStatusHistoryQuery, useSetCustomerActiveMutation, useSetLeadStatusMutation, useUpdateCustomerMutation, type Customer, type CustomerInput, type StatusChange } from '@/store/services/customersApi';
import { useGetActivitiesQuery } from '@/store/services/activitiesApi';
import { lagosToday, useAddVisitPlansMutation, type PlanKind, type PlanPeriod } from '@/store/services/visitPlansApi';
import { GEOFENCE_TEXT, formatNaira, shortDay } from '@/utils/fieldActivity';
import { isOtherChoice } from '@/utils/otherChoice';
import { toastError, toastSuccess } from '@/lib/toast';
import { useTheme } from '@/theme/ThemeContext';
import { RADIUS } from '@/theme/tokens';
import Text from '@/components/ui/Text';
import Input from '@/components/ui/Input';
import Button from '@/components/ui/Button';
import Sheet from '@/components/ui/Sheet';
import DatePicker from '@/components/ui/DatePicker';
import { Chip, Segmented, Select, TextArea } from '@/components/ui/kit';
import CustomerPayments from '@/components/features/payments/CustomerPayments';

// The web's components/features/customers: CustomerDetailModal, CustomerFormModal,
// CustomerDuplicatesModal, AddToListModal and the "Assign selected" part of
// CustomerAllocationModal.

const SOURCE_LABEL: Record<StatusChange['source'], string> = { manual: '', upload: 'from a sheet upload', visit: 'from a visit report', lead: 'added from the field' };
const fmt = (iso: string) => new Date(iso).toLocaleString('en-GB', { day: 'numeric', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit' });
const go = (href: string) => router.push(href as Href);

function Section({ title, children }: { title: string; children: React.ReactNode }) {
	const { colors } = useTheme();
	return (
		<View style={{ gap: 10, paddingTop: 16, borderTopWidth: 1, borderTopColor: colors.border }}>
			<Text weight="semibold" size={15} accessibilityRole="header">
				{title}
			</Text>
			{children}
		</View>
	);
}

/** A customer's status pill: lead status, coloured by stage. */
export function StatusPill({ customer }: { customer: Pick<Customer, 'leadStatus'> }) {
	const { colors } = useTheme();
	const s = customer.leadStatus;
	if (!s) return null;
	const won = s.stage === 'won';
	const lost = s.stage === 'lost';
	return (
		<View style={{ paddingHorizontal: 8, paddingVertical: 1, borderRadius: 999, backgroundColor: won ? colors.brandOrangeSoft : lost ? colors.border : colors.background, borderWidth: 1, borderColor: won ? colors.brandOrange : colors.border }}>
			<Text weight="medium" size={11} style={{ color: won ? colors.brandOrangeText : colors.textSecondary, lineHeight: 15 }}>
				{s.name}
			</Text>
		</View>
	);
}

/** A customer at a glance: details, payments, the pipeline, visits and calls, region moves, status history. */
export function CustomerDetailSheet({ customer: initial, canEdit, isAgent = !canEdit, onEdit, onClose }: { customer: Customer; canEdit: boolean; isAgent?: boolean; onEdit: () => void; onClose: () => void }) {
	const { colors } = useTheme();
	const canLogCall = useCan('logCall').create;
	const customer = useGetCustomerQuery(initial.id).data?.data ?? initial;
	const statuses = useGetListItemsQuery({ list: 'lead-statuses' }).data?.data ?? [];
	const history = useGetStatusHistoryQuery(initial.id);
	const moves = useGetPlacementHistoryQuery(initial.id);
	const activity = useGetActivitiesQuery({ customerId: initial.id, limit: 10 });
	const [target, setTarget] = useState<string | null>(null);
	const [note, setNote] = useState('');
	const [setStatus, { isLoading }] = useSetLeadStatusMutation();
	const [showDuplicates, setShowDuplicates] = useState(false);
	const duplicateCount = useGetCustomerDuplicatesQuery(customer.id).data?.data?.duplicates?.length ?? 0;
	const move = async () => {
		if (!target) return;
		try {
			const r = await setStatus({ id: customer.id, leadStatusId: target, note: note.trim() || undefined }).unwrap();
			toastSuccess(`${r.data.name} is now ${r.data.leadStatus?.name}`);
			setTarget(null);
			setNote('');
		} catch (e) {
			toastError(orgErrorMessage(e));
		}
	};
	const facts: [string, React.ReactNode][] = [
		['Category', customer.category?.name],
		['Contact', customer.contactPerson],
		['Phone', customer.phone],
		['Email', customer.email],
		['Address', customer.address],
		['State', customer.state],
		['LGA', customer.lga],
		['City / town', customer.city],
		['Region', customer.region?.name ?? 'No region yet'],
		['Business unit', customer.businessUnit?.name],
		['Responsible manager', customer.responsibleManager ? `${customer.responsibleManager.name} (${customer.responsibleManager.positionLabel})` : 'Not assigned yet'],
		['Lead source', customer.leadSource],
		['Date added', customer.addedOn],
		['Customer ID', customer.code],
		['Agent', customer.assignedAgent?.name ?? 'Unassigned'],
		['Lead status', customer.leadStatus?.name],
		['Interested in', customer.productLines?.length ? customer.productLines.map((p) => p.name).join(', ') : customer.productLine?.name],
		['Notes', customer.notes],
	];
	const photos = customer.photoUrls?.length ? customer.photoUrls : customer.photoUrl ? [customer.photoUrl] : [];
	return (
		<Sheet visible onClose={onClose} title={customer.name} maxHeight="95%">
			<View style={{ padding: 16, gap: 16 }}>
				<View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
					{isAgent && customer.isActive ? <Button title="Log a visit" size="sm" icon={<MapPin size={14} color={colors.onPrimary} />} onPress={() => (onClose(), go(`/sales/log?kind=visit&customerId=${customer.id}`))} /> : null}
					{isAgent && customer.isActive && canLogCall ? <Button title="Log a call" size="sm" variant="outline" onPress={() => (onClose(), go(`/sales/log?kind=call&customerId=${customer.id}`))} /> : null}
					{customer.phone ? <Button title="Call" size="sm" variant="outline" icon={<Phone size={14} color={colors.textPrimary} />} onPress={() => void Linking.openURL(`tel:${customer.phone}`)} /> : null}
					{customer.location ? <Button title="Open in Maps" size="sm" variant="outline" onPress={() => void Linking.openURL(`https://www.google.com/maps/search/?api=1&query=${customer.location!.lat},${customer.location!.lng}`)} /> : null}
					{canEdit ? <Button title="Edit details" size="sm" variant="outline" icon={<Pencil size={14} color={colors.textPrimary} />} onPress={onEdit} /> : null}
				</View>
				{duplicateCount > 0 ? (
					<View style={{ gap: 8, padding: 12, borderRadius: RADIUS, borderWidth: 1, borderColor: 'rgba(234,179,8,0.4)', backgroundColor: 'rgba(234,179,8,0.1)' }}>
						<View style={{ flexDirection: 'row', gap: 8 }}>
							<TriangleAlert size={18} color="#a16207" />
							<View style={{ flex: 1 }}>
								<Text weight="semibold" size={14}>
									Duplicate Document / Record Detected
								</Text>
								<Text tone="secondary" size={12}>
									This customer shares a phone number or ID with {duplicateCount} other record{duplicateCount > 1 ? 's' : ''}.
								</Text>
							</View>
						</View>
						<Button title="Compare & Resolve Duplicates" size="sm" variant="outline" onPress={() => setShowDuplicates(true)} />
					</View>
				) : null}
				{photos.length ? (
					<View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
						{photos.map((url) => (
							<Pressable key={url} onPress={() => void Linking.openURL(url)}>
								<Image source={{ uri: url }} style={{ width: 96, height: 96, borderRadius: RADIUS }} contentFit="cover" accessibilityLabel="Customer photo" />
							</Pressable>
						))}
					</View>
				) : null}
				<Section title="Customer information">
					{facts
						.filter(([, v]) => v)
						.map(([k, v]) => (
							<View key={k} style={{ flexDirection: 'row', gap: 12 }}>
								<Text tone="tertiary" size={13} style={{ width: 130 }}>
									{k}
								</Text>
								<Text size={13} style={{ flex: 1 }}>
									{v}
								</Text>
							</View>
						))}
				</Section>
				<Section title="Payments">
					<CustomerPayments customerId={customer.id} assignedAgentId={customer.assignedAgent?.id ?? null} />
				</Section>
				<Section title="Move along the pipeline">
					<View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
						{statuses.map((s) => {
							const current = customer.leadStatus?.id === s.id;
							return <Chip key={s.id} on={current || target === s.id} onPress={() => customer.isActive && setTarget(current ? null : s.id)} label={`${s.name}${current ? ' (now)' : ''}`} />;
						})}
					</View>
					{target ? (
						<View style={{ gap: 10 }}>
							<Input label="Note (optional)" value={note} onChangeText={setNote} placeholder="What happened?" />
							<Button title={isLoading ? 'Saving…' : `Move to ${statuses.find((s) => s.id === target)?.name}`} loading={isLoading} onPress={move} />
						</View>
					) : null}
				</Section>
				<Section title="Visits and calls">
					{activity.isLoading ? (
						<Text tone="tertiary" size={13}>
							Loading…
						</Text>
					) : (activity.data?.data.length ?? 0) === 0 ? (
						<Text tone="tertiary" size={13}>
							None logged yet.
						</Text>
					) : (
						activity.data!.data.map((a) => (
							<View key={a.id} style={{ gap: 4 }}>
								<Text size={13}>
									<Text weight="bold" size={13}>
										{a.kind === 'call' ? (a.connected ? 'Call' : 'Call, no answer') : 'Visit'}
									</Text>{' '}
									· {shortDay(a.date)} · {a.agent.name}
									{a.geofence && a.geofence.status !== 'verified' ? ` · ${GEOFENCE_TEXT[a.geofence.status].label}` : ''}
									{a.status === 'open' ? ' · report pending' : ''}
								</Text>
								{a.summary || a.nextStep || a.saleValue ? (
									<Text tone="secondary" size={12}>
										{[a.summary, a.nextStep && `Next: ${a.nextStep}`, a.saleValue ? `Sale ${formatNaira(a.saleValue)}` : null].filter(Boolean).join(' · ')}
									</Text>
								) : null}
								{a.photoUrl ? <Image source={{ uri: a.photoUrl }} style={{ width: 44, height: 44, borderRadius: 6 }} /> : null}
							</View>
						))
					)}
				</Section>
				<Section title="Region moves">
					{(moves.data?.data.length ?? 0) === 0 ? (
						<Text tone="tertiary" size={13}>
							{moves.isLoading ? 'Loading…' : 'Not moved since they were added.'}
						</Text>
					) : (
						moves.data!.data.map((m, i) => {
							const where = (x: { region: string | null; businessUnit: string | null }) => [x.region, x.businessUnit].filter(Boolean).join(' › ') || 'No region';
							return (
								<View key={i}>
									<Text size={13}>
										{where(m.from)} → <Text weight="bold">{where(m.to)}</Text>
									</Text>
									<Text tone="tertiary" size={12}>
										{fmt(m.at)}
										{m.by?.name ? ` · ${m.by.name}` : ''}
										{` · ${m.source === 'manual' ? 'by hand' : m.source === 'bulk' ? 'Lead Allocation' : 'by their location'}`}
										{m.againstLocation ? ' · against their location' : ''}
									</Text>
									{m.reason ? (
										<Text tone="secondary" size={12}>
											“{m.reason}”
										</Text>
									) : null}
								</View>
							);
						})
					)}
				</Section>
				<Section title="Status history">
					{(history.data?.data.length ?? 0) === 0 ? (
						<Text tone="tertiary" size={13}>
							{history.isLoading ? 'Loading…' : 'No status changes yet.'}
						</Text>
					) : (
						history.data!.data.map((h, i) => (
							<View key={i}>
								<Text size={13}>
									{h.from ? `${h.from.name} → ` : ''}
									<Text weight="bold">{h.to.name}</Text>
								</Text>
								<Text tone="tertiary" size={12}>
									{fmt(h.at)}
									{h.by?.name ? ` · ${h.by.name}` : ''}
									{SOURCE_LABEL[h.source] ? ` · ${SOURCE_LABEL[h.source]}` : ''}
								</Text>
								{h.note ? (
									<Text tone="secondary" size={12}>
										“{h.note}”
									</Text>
								) : null}
							</View>
						))
					)}
				</Section>
			</View>
			{showDuplicates ? <DuplicatesSheet customerId={customer.id} onClose={() => setShowDuplicates(false)} /> : null}
		</Sheet>
	);
}

/** The records sharing this customer's phone or ID: compare them, deactivate the wrong ones. */
export function DuplicatesSheet({ customerId, onClose }: { customerId: string; onClose: () => void }) {
	const { colors } = useTheme();
	const { data, isLoading } = useGetCustomerDuplicatesQuery(customerId);
	const [setActive, { isLoading: toggling }] = useSetCustomerActiveMutation();
	const d = data?.data;
	const all = d ? [d.customer, ...d.duplicates] : [];
	const flip = async (c: Customer) => {
		try {
			await setActive({ id: c.id, active: !c.isActive }).unwrap();
			toastSuccess(`${c.name} is now ${!c.isActive ? 'active' : 'deactivated'}`);
		} catch (err) {
			toastError(orgErrorMessage(err, `Couldn't ${!c.isActive ? 'activate' : 'deactivate'} customer`));
		}
	};
	return (
		<Sheet visible onClose={onClose} title="Compare duplicates">
			<View style={{ padding: 16, gap: 12 }}>
				<Text tone="secondary" size={13}>
					These records share a phone number or ID. Keep the right one active and deactivate the others.
				</Text>
				{isLoading ? (
					<Text tone="tertiary">Loading…</Text>
				) : (
					all.map((c, i) => (
						<View key={c.id} style={{ gap: 4, padding: 12, borderRadius: RADIUS, borderWidth: 1, borderColor: i === 0 ? colors.brandOrange : colors.border, opacity: c.isActive ? 1 : 0.6 }}>
							<Text weight="semibold" size={14}>
								{c.name}
								{i === 0 ? ' (this one)' : ''}
							</Text>
							<Text tone="secondary" size={12}>
								{[c.code, c.phone, c.address, c.assignedAgent?.name ?? 'Unassigned', c.leadStatus?.name].filter(Boolean).join(' · ')}
							</Text>
							<Text tone="tertiary" size={12}>
								{c.isActive ? 'Active' : 'Deactivated'}
								{c.addedOn ? ` · added ${c.addedOn}` : ''}
							</Text>
							<Button title={c.isActive ? 'Deactivate' : 'Reactivate'} size="sm" variant="outline" disabled={toggling} onPress={() => void flip(c)} style={{ alignSelf: 'flex-start' }} />
						</View>
					))
				)}
			</View>
		</Sheet>
	);
}

const ASSIGNABLE_POSITIONS = ['RSM', 'BUH', 'FIELD_REP', 'MERCHANDISER', 'AMBASSADOR', 'TELESALES', 'DSA', 'DSA_LEAD', 'MERCH_LEAD', 'AMB_LEAD', 'TELESALES_LEAD'];
const STATES = ['Abia', 'Adamawa', 'Akwa Ibom', 'Anambra', 'Bauchi', 'Bayelsa', 'Benue', 'Borno', 'Cross River', 'Delta', 'Ebonyi', 'Edo', 'Ekiti', 'Enugu', 'FCT - Abuja', 'Gombe', 'Imo', 'Jigawa', 'Kaduna', 'Kano', 'Katsina', 'Kebbi', 'Kogi', 'Kwara', 'Lagos', 'Nasarawa', 'Niger', 'Ogun', 'Ondo', 'Osun', 'Oyo', 'Plateau', 'Rivers', 'Sokoto', 'Taraba', 'Yobe', 'Zamfara'];

/** Add or edit a customer. The business unit decides the region; the API's field errors show under the fields. */
export function CustomerFormSheet({ customer, onClose }: { customer?: Customer; onClose: () => void }) {
	const { colors } = useTheme();
	const [values, setValues] = useState({
		name: customer?.name ?? '',
		code: customer?.code ?? '',
		categoryId: customer?.category?.id ?? '',
		categoryOther: customer?.categoryOther ?? '',
		leadStatusId: customer?.leadStatus?.id ?? '',
		productLineId: customer?.productLine?.id ?? '',
		contactPerson: customer?.contactPerson ?? '',
		phone: customer?.phone ?? '',
		email: customer?.email ?? '',
		address: customer?.address ?? '',
		state: customer?.state ?? '',
		lga: customer?.lga ?? '',
		city: customer?.city ?? '',
		regionId: customer?.region?.id ?? '',
		businessUnitId: customer?.businessUnit?.id ?? '',
		assignedAgentId: customer?.assignedAgent?.id ?? '',
		lat: customer?.location ? String(customer.location.lat) : '',
		lng: customer?.location ? String(customer.location.lng) : '',
		notes: customer?.notes ?? '',
	});
	const [errors, setErrors] = useState<Record<string, string>>({});
	const [locating, setLocating] = useState(false);
	const set = (key: keyof typeof values) => (v: string) => setValues((s) => ({ ...s, [key]: v }));
	const categories = useGetListItemsQuery({ list: 'customer-categories' }).data?.data ?? [];
	const otherPicked = isOtherChoice(categories.find((c) => c.id === values.categoryId));
	const statuses = useGetListItemsQuery({ list: 'lead-statuses' }).data?.data ?? [];
	const products = useGetListItemsQuery({ list: 'product-lines' }).data?.data ?? [];
	const allBus = useGetBusinessUnitsQuery().data?.data ?? [];
	const regions = (useGetRegionsQuery().data?.data ?? []).filter((r) => r.isActive || r.id === values.regionId);
	const bus = allBus.filter((b) => !values.regionId || b.regionId === values.regionId);
	const [mismatch, setMismatch] = useState<{ message: string } | null>(null);
	const [moveReason, setMoveReason] = useState('');
	const staffData = useGetStaffListQuery({ limit: 100, businessUnitId: values.businessUnitId || undefined }).data;
	const agents = useMemo(() => (staffData?.data ?? []).filter((s) => s.isActive && s.profile && ASSIGNABLE_POSITIONS.includes(s.profile.position) && (!values.businessUnitId || !s.profile.businessUnit || s.profile.businessUnit?.id === values.businessUnitId)), [staffData, values.businessUnitId]);
	const [createCustomer, createState] = useCreateCustomerMutation();
	const [updateCustomer, updateState] = useUpdateCustomerMutation();
	const [setActive, activeState] = useSetCustomerActiveMutation();
	const saving = createState.isLoading || updateState.isLoading;
	const opt = (items: { id: string; name: string }[], none: string) => [{ value: '', label: none }, ...items.map((i) => ({ value: i.id, label: i.name }))];

	const fillMyLocation = async () => {
		setLocating(true);
		try {
			const perm = await Location.requestForegroundPermissionsAsync();
			if (!perm.granted) throw new Error('denied');
			const pos = await Location.getCurrentPositionAsync({ accuracy: Location.Accuracy.High });
			setValues((s) => ({ ...s, lat: pos.coords.latitude.toFixed(6), lng: pos.coords.longitude.toFixed(6) }));
		} catch {
			toastError("Couldn't get your location. Check location permission.");
		} finally {
			setLocating(false);
		}
	};
	const check = () => {
		const e: Record<string, string> = {};
		if (!values.name.trim()) e.name = 'Name is required';
		if (otherPicked && !values.categoryOther.trim()) e.categoryOther = 'Say what kind of business it is';
		const hasLat = values.lat.trim() !== '';
		const hasLng = values.lng.trim() !== '';
		if (hasLat !== hasLng) e.lat = 'Give both latitude and longitude, or neither';
		if (hasLat && (Number.isNaN(Number(values.lat)) || Math.abs(Number(values.lat)) > 90)) e.lat = 'Latitude must be between -90 and 90';
		if (hasLng && (Number.isNaN(Number(values.lng)) || Math.abs(Number(values.lng)) > 180)) e.lng = 'Longitude must be between -180 and 180';
		setErrors(e);
		return Object.keys(e).length === 0;
	};
	const save = async (confirm?: { reason: string }) => {
		if (!check()) return;
		const orNull = (s: string) => (s.trim() === '' ? null : s.trim());
		const body: CustomerInput & { name: string } = {
			name: values.name.trim(),
			code: orNull(values.code),
			categoryId: orNull(values.categoryId),
			categoryOther: otherPicked ? orNull(values.categoryOther) : null,
			leadStatusId: orNull(values.leadStatusId) ?? undefined,
			productLineId: orNull(values.productLineId),
			contactPerson: orNull(values.contactPerson),
			phone: orNull(values.phone),
			email: orNull(values.email),
			address: orNull(values.address),
			state: orNull(values.state),
			lga: orNull(values.lga),
			city: orNull(values.city),
			regionId: orNull(values.regionId),
			businessUnitId: orNull(values.businessUnitId),
			assignedAgentId: orNull(values.assignedAgentId),
			lat: values.lat.trim() === '' ? null : Number(values.lat),
			lng: values.lng.trim() === '' ? null : Number(values.lng),
			notes: orNull(values.notes),
		};
		try {
			if (customer) {
				const before: CustomerInput = {
					name: customer.name, code: customer.code, categoryId: customer.category?.id ?? null, categoryOther: customer.categoryOther ?? null,
					leadStatusId: customer.leadStatus?.id ?? null, productLineId: customer.productLine?.id ?? null, contactPerson: customer.contactPerson,
					phone: customer.phone, email: customer.email, address: customer.address, state: customer.state ?? null, lga: customer.lga ?? null,
					city: customer.city ?? null, regionId: customer.region?.id ?? null, businessUnitId: customer.businessUnit?.id ?? null,
					assignedAgentId: customer.assignedAgent?.id ?? null, lat: customer.location?.lat ?? null, lng: customer.location?.lng ?? null, notes: customer.notes,
				};
				const changed: CustomerInput = {};
				for (const k of Object.keys(body) as (keyof CustomerInput)[]) if (body[k] !== undefined && body[k] !== before[k]) (changed as Record<string, unknown>)[k] = body[k];
				if ('lat' in changed || 'lng' in changed) Object.assign(changed, { lat: body.lat, lng: body.lng });
				if (Object.keys(changed).length === 0) return onClose();
				if ('regionId' in changed || 'businessUnitId' in changed) Object.assign(changed, { regionId: body.regionId, businessUnitId: body.businessUnitId });
				if (confirm) Object.assign(changed, { confirmMismatch: true, placementReason: confirm.reason.trim() || undefined });
				await updateCustomer({ id: customer.id, ...changed }).unwrap();
				toastSuccess(`${body.name} updated`);
			} else {
				if (body.businessUnitId === null) delete body.businessUnitId;
				if (body.regionId === null) delete body.regionId;
				await createCustomer(body).unwrap();
				toastSuccess(`${body.name} added`);
			}
			onClose();
		} catch (error) {
			if ((error as OrgApiError)?.status === 409 && (error as OrgApiError).data?.errors?.some((e) => e.field === 'body.regionId')) return setMismatch({ message: orgErrorMessage(error) });
			const fe = orgFieldErrors(error);
			if (Object.keys(fe).length) setErrors(fe);
			toastError(orgErrorMessage(error));
		}
	};
	const toggleActive = async () => {
		if (!customer) return;
		try {
			await setActive({ id: customer.id, active: !customer.isActive }).unwrap();
			toastSuccess(`${customer.name} ${customer.isActive ? 'deactivated' : 'activated'}`);
			onClose();
		} catch (error) {
			toastError(orgErrorMessage(error));
		}
	};
	return (
		<Sheet visible onClose={onClose} title={customer ? `Edit ${customer.name}` : 'Add customer'} maxHeight="95%">
			<View style={{ padding: 16, gap: 16 }}>
				<Input label="Business name" required value={values.name} onChangeText={set('name')} error={errors.name} placeholder="e.g. Mama Cass Restaurant" />
				<Input label="Customer code" value={values.code} onChangeText={(v) => set('code')(v.toUpperCase())} error={errors.code} />
				<Select label="Category" options={opt(categories, 'No category')} value={values.categoryId} onChange={set('categoryId')} />
				{otherPicked ? <Input label="What kind of business is it?" value={values.categoryOther} onChangeText={set('categoryOther')} error={errors.categoryOther} /> : null}
				<Select label="Lead status" options={opt(statuses, customer ? 'No status' : 'New (default)')} value={values.leadStatusId} onChange={set('leadStatusId')} />
				<Input label="Contact person" value={values.contactPerson} onChangeText={set('contactPerson')} error={errors.contactPerson} />
				<Input label="Phone" keyboardType="phone-pad" value={values.phone} onChangeText={set('phone')} error={errors.phone} />
				<Input label="Email" keyboardType="email-address" autoCapitalize="none" value={values.email} onChangeText={set('email')} error={errors.email} />
				<Select label="Product interest" options={opt(products, 'Not known yet')} value={values.productLineId} onChange={set('productLineId')} />
				<Input label="Address" value={values.address} onChangeText={set('address')} error={errors.address} />
				<Select label="State" options={[{ value: '', label: 'Select state' }, ...STATES.map((s) => ({ value: s, label: s }))]} value={values.state} onChange={set('state')} />
				<Input label="LGA" value={values.lga} onChangeText={set('lga')} error={errors.lga} placeholder="e.g. Alimosho" />
				<Input label="City / town" value={values.city} onChangeText={set('city')} error={errors.city} />
				<Select label="Region" options={opt(regions, 'No region')} value={values.regionId} onChange={(v) => setValues((s) => ({ ...s, regionId: v, businessUnitId: allBus.find((b) => b.id === s.businessUnitId)?.regionId === v ? s.businessUnitId : '' }))} />
				<Select label="Business unit" options={opt(bus, 'No business unit')} value={values.businessUnitId} onChange={(v) => setValues((s) => ({ ...s, businessUnitId: v, regionId: allBus.find((b) => b.id === v)?.regionId ?? s.regionId }))} />
				<Select label="Assigned agent" options={[{ value: '', label: 'Unassigned' }, ...agents.map((a) => ({ value: a.id, label: `${a.name} (${a.profile?.positionLabel ?? ''})` }))]} value={values.assignedAgentId} onChange={set('assignedAgentId')} />
				<View style={{ flexDirection: 'row', gap: 12 }}>
					<View style={{ flex: 1 }}>
						<Input label="Latitude" keyboardType="numeric" value={values.lat} onChangeText={set('lat')} error={errors.lat} placeholder="6.601800" />
					</View>
					<View style={{ flex: 1 }}>
						<Input label="Longitude" keyboardType="numeric" value={values.lng} onChangeText={set('lng')} error={errors.lng} placeholder="3.351500" />
					</View>
				</View>
				<Button title={locating ? 'Locating…' : 'Use my location'} variant="outline" icon={<MapPin size={16} color={colors.textPrimary} />} disabled={locating} onPress={() => void fillMyLocation()} />
				<TextArea label="Notes" value={values.notes} onChangeText={set('notes')} />
				{mismatch ? (
					<View accessibilityRole="alert" style={{ gap: 10, padding: 12, borderRadius: RADIUS, borderWidth: 1, borderColor: colors.warning }}>
						<Text size={13}>{mismatch.message}</Text>
						<Input label="Why place them here? (optional)" value={moveReason} onChangeText={setMoveReason} />
						<View style={{ flexDirection: 'row', gap: 8 }}>
							<Button title="Cancel" size="sm" variant="outline" onPress={() => setMismatch(null)} />
							<Button title="Save anyway" size="sm" loading={saving} onPress={() => void save({ reason: moveReason })} />
						</View>
					</View>
				) : null}
				<View style={{ flexDirection: 'row', gap: 12 }}>
					<Button title="Cancel" variant="outline" style={{ flex: 1 }} onPress={onClose} />
					<Button title={saving ? 'Saving…' : customer ? 'Save' : 'Add customer'} style={{ flex: 1 }} loading={saving} onPress={() => void save()} />
				</View>
				{customer ? <Button title={customer.isActive ? 'Deactivate customer' : 'Activate customer'} variant="ghost" disabled={activeState.isLoading} onPress={toggleActive} /> : null}
			</View>
		</Sheet>
	);
}

type AssigneeLevel = 'rsm' | 'buh' | 'agent' | 'telesales_lead' | 'telesales_agent' | 'self';
const LEVEL_POSITIONS: Record<Exclude<AssigneeLevel, 'self'>, string[]> = {
	rsm: ['RSM'],
	buh: ['BUH'],
	telesales_lead: ['TELESALES_LEAD'],
	telesales_agent: ['TELESALES'],
	agent: ['FIELD_REP', 'MERCHANDISER', 'AMBASSADOR', 'DSA', 'DSA_LEAD', 'MERCH_LEAD', 'AMB_LEAD'],
};
const LEVEL_LABEL: Record<AssigneeLevel, string> = { rsm: 'Regional Sales Manager', buh: 'Business Unit Head', agent: 'Field Agent', telesales_lead: 'Telesales Lead', telesales_agent: 'Telesales Agent', self: 'Myself' };

/** Put the selected customers on someone's visit or call list, following the hierarchy (web: AddToListModal). */
export function AddToListSheet({ customers, onClose, onDone }: { customers: Customer[]; onClose: () => void; onDone: () => void }) {
	const { isSuperAdmin } = usePrivilege();
	const me = useGetMyStaffQuery(undefined, { skip: isSuperAdmin }).data?.data;
	const pos = me?.profile?.position;
	const isHQ = isSuperAdmin || pos === 'NSM' || pos === 'CRO';
	const hasPhone = customers.filter((c) => c.phone).length;
	const [kind, setKind] = useState<PlanKind>(hasPhone > customers.length / 2 ? 'call' : 'visit');
	const levels: AssigneeLevel[] = kind === 'call' ? (isHQ ? ['telesales_lead', 'telesales_agent'] : pos === 'TELESALES_LEAD' ? ['telesales_agent', 'self'] : ['telesales_lead', 'self']) : isHQ ? ['rsm', 'buh', 'agent'] : pos === 'RSM' ? ['buh', 'agent', 'self'] : ['agent', 'self'];
	const [levelPick, setLevel] = useState<AssigneeLevel | null>(null);
	const level = levelPick && levels.includes(levelPick) ? levelPick : levels[0]!;
	const staff = (useGetStaffListQuery({ limit: 100 }).data?.data ?? []).filter((s) => s.isActive);
	const pool: StaffMember[] = level === 'self' ? [] : staff.filter((s) => {
		if (!s.profile || !LEVEL_POSITIONS[level].includes(s.profile.position)) return false;
		if (pos === 'BUH' && me?.profile?.businessUnit?.id && level === 'agent' && s.profile.businessUnit?.id !== me.profile.businessUnit.id) return false;
		if (pos === 'RSM' && me?.profile?.region?.id && s.profile.region?.id !== me.profile.region.id) return false;
		return true;
	});
	const [agentPick, setAgentId] = useState('');
	const agentId = level === 'self' ? (me?.id ?? '') : agentPick && pool.some((p) => p.id === agentPick) ? agentPick : (pool[0]?.id ?? '');
	const [period, setPeriod] = useState<PlanPeriod>('day');
	const [date, setDate] = useState(lagosToday());
	const [note, setNote] = useState('');
	const [addPlans, { isLoading }] = useAddVisitPlansMutation();
	const save = async () => {
		if (!agentId) return toastError('Pick who the list is for');
		try {
			const r = await addPlans({ agentId, customerIds: customers.map((c) => c.id), period, date, kind, note: note.trim() || undefined }).unwrap();
			const who = level === 'self' ? 'your' : `${pool.find((p) => p.id === agentId)?.name ?? 'their'}'s`;
			toastSuccess(`${r.data.added} added to ${who} ${period === 'day' ? 'daily' : 'weekly'} ${kind} list${r.data.alreadyListed ? ` (${r.data.alreadyListed} already on it)` : ''}`);
			onDone();
		} catch (error) {
			toastError(orgErrorMessage(error));
		}
	};
	return (
		<Sheet visible onClose={onClose} title={`Add ${customers.length} to a list`}>
			<View style={{ padding: 16, gap: 16 }}>
				<Segmented label="Action type" value={kind} onChange={setKind} stretch options={[{ value: 'visit', label: 'Field visit' }, { value: 'call', label: 'Phone call' }]} />
				<Select label="Assign to" options={levels.map((l) => ({ value: l, label: LEVEL_LABEL[l] }))} value={level} onChange={(v) => setLevel(v as AssigneeLevel)} />
				{level !== 'self' ? <Select label={LEVEL_LABEL[level]} options={pool.map((s) => ({ value: s.id, label: `${s.name} (${s.profile?.positionLabel ?? ''}${s.profile?.businessUnit?.name ? ` · ${s.profile.businessUnit.name}` : ''})` }))} value={agentId} onChange={setAgentId} placeholder={pool.length ? 'Pick someone' : 'Nobody in this role yet'} /> : null}
				<Segmented label="List period" value={period} onChange={setPeriod} stretch options={[{ value: 'day', label: 'For a day' }, { value: 'week', label: 'For a week' }]} />
				<DatePicker label={period === 'day' ? 'Day' : 'Week starting'} value={date} min={lagosToday()} onChange={(v) => v && setDate(v)} required />
				<Input label="Note (optional)" value={note} onChangeText={setNote} placeholder="What to do with them" />
				<Button title={isLoading ? 'Adding…' : 'Add to list'} loading={isLoading} onPress={save} />
			</View>
		</Sheet>
	);
}

/** Give the selected customers to an agent, or move them to a business unit (web: Lead Allocation → Assign selected). */
export function AssignSheet({ customers, onClose, onDone }: { customers: Customer[]; onClose: () => void; onDone: () => void }) {
	const bus = useGetBusinessUnitsQuery().data?.data ?? [];
	const [businessUnitId, setBusinessUnitId] = useState('');
	const staff = (useGetStaffListQuery({ limit: 100, businessUnitId: businessUnitId || undefined }).data?.data ?? []).filter((s) => s.isActive && s.profile && ASSIGNABLE_POSITIONS.includes(s.profile.position));
	const [agentId, setAgentId] = useState('');
	const [assign, { isLoading }] = useBatchAssignCustomersMutation();
	const save = async () => {
		if (!agentId && !businessUnitId) return toastError('Pick an agent or a business unit');
		try {
			await assign({ customerIds: customers.map((c) => c.id), agentId: agentId || undefined, businessUnitId: businessUnitId || undefined }).unwrap();
			toastSuccess(`${customers.length} customer${customers.length === 1 ? '' : 's'} assigned`);
			onDone();
		} catch (error) {
			toastError(orgErrorMessage(error));
		}
	};
	return (
		<Sheet visible onClose={onClose} title={`Assign ${customers.length} selected`}>
			<View style={{ padding: 16, gap: 16 }}>
				<Select label="Business unit (optional)" options={[{ value: '', label: 'Keep where they are' }, ...bus.map((b) => ({ value: b.id, label: b.name }))]} value={businessUnitId} onChange={(v) => (setBusinessUnitId(v), setAgentId(''))} />
				<Select label="Agent" options={[{ value: '', label: 'No agent' }, ...staff.map((s) => ({ value: s.id, label: `${s.name} (${s.profile?.positionLabel ?? ''})` }))]} value={agentId} onChange={setAgentId} />
				<Button title={isLoading ? 'Assigning…' : 'Assign'} loading={isLoading} onPress={save} />
			</View>
		</Sheet>
	);
}
