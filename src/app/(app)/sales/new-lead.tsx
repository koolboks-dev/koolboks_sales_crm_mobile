import React, { useRef, useState } from 'react';
import { View } from 'react-native';
import { router, useLocalSearchParams, type Href } from 'expo-router';
import { CircleCheck, CloudUpload } from 'lucide-react-native';
import { useAuth } from '@/contexts/AuthContext';
import { useGetCrmLeadQuery, type CrmLeadDetails } from '@/store/services/crmTeamspaceApi';
import { orgErrorMessage, orgFieldErrors } from '@/store/services/orgApi';
import { useGetListItemsQuery } from '@/store/services/listsApi';
import { useCreateLeadMutation, useUploadCustomerPhotoDirectMutation, useUploadCustomerPhotoMutation, type Customer, type NearbyCustomer } from '@/store/services/customersApi';
import { useGps } from '@/hooks/useGps';
import { isOtherChoice } from '@/utils/otherChoice';
import { enqueue, isNetworkFailure, newClientRef } from '@/lib/sendQueue';
import { photoForm, type PhonePhoto } from '@/lib/upload';
import { toastError, toastSuccess } from '@/lib/toast';
import { useTheme } from '@/theme/ThemeContext';
import { RADIUS } from '@/theme/tokens';
import Page, { PageHeading } from '@/components/shell/Page';
import { Chip, TextArea } from '@/components/ui/kit';
import Skeleton from '@/components/ui/Skeleton';
import Text from '@/components/ui/Text';
import Input from '@/components/ui/Input';
import Button from '@/components/ui/Button';
import PhotoPicker from '@/components/ui/PhotoPicker';
import { GpsStrip } from '@/components/features/activity/LogParts';

const EMPTY = { name: '', categoryId: '', categoryOther: '', contactPerson: '', phone: '', address: '', notes: '' };
const go = (href: string) => router.push(href as Href);

/**
 * New lead (web: app/sales/new-lead): a business you just met, assigned to you
 * and saved at your location. The server blocks a phone already on file and
 * asks you to confirm when customers are saved very close by.
 */
export default function NewLeadScreen() {
	const { crmLeadId } = useLocalSearchParams<{ crmLeadId?: string }>();
	const lead = useGetCrmLeadQuery(crmLeadId ?? '', { skip: !crmLeadId });
	if (crmLeadId && lead.isLoading)
		return (
			<Page>
				<Skeleton style={{ height: 256 }} />
			</Page>
		);
	if (crmLeadId && !lead.data?.data)
		return (
			<Page>
				<Text tone="error">Open this form from a lead you can access in CRM Teamspace.</Text>
			</Page>
		);
	return <NewLeadForm key={crmLeadId ?? 'new'} sourceLead={lead.data?.data} />;
}

function NewLeadForm({ sourceLead }: { sourceLead?: CrmLeadDetails }) {
	const { colors } = useTheme();
	const { user } = useAuth();
	const initial = sourceLead ? { ...EMPTY, name: sourceLead.company || sourceLead.fullName, contactPerson: sourceLead.fullName, phone: sourceLead.phone || sourceLead.mobile || '', address: sourceLead.address ?? '' } : EMPTY;
	const [values, setValues] = useState(initial);
	const [productLineIds, setProductLineIds] = useState<string[]>([]);
	const [errors, setErrors] = useState<Record<string, string>>({});
	const { gps, locate } = useGps();
	const [photos, setPhotos] = useState<PhonePhoto[]>([]);
	const [nearby, setNearby] = useState<NearbyCustomer[] | null>(null);
	const [saved, setSaved] = useState<Customer | null>(null);
	const [photoFailed, setPhotoFailed] = useState(0);
	const [queued, setQueued] = useState<string | null>(null);
	const clientRef = useRef(newClientRef());
	const categories = useGetListItemsQuery({ list: 'customer-categories' }).data?.data ?? [];
	const otherPicked = isOtherChoice(categories.find((c) => c.id === values.categoryId));
	const products = useGetListItemsQuery({ list: 'product-lines' }).data?.data ?? [];
	const [createLead, { isLoading: saving }] = useCreateLeadMutation();
	const [uploadPhotoDirect, { isLoading: uploadingDirect }] = useUploadCustomerPhotoDirectMutation();
	const [uploadPhoto, { isLoading: uploading }] = useUploadCustomerPhotoMutation();
	const set = (key: keyof typeof EMPTY) => (v: string) => setValues((s) => ({ ...s, [key]: v }));

	const check = () => {
		const e: Record<string, string> = {};
		if (!values.name.trim()) e.name = 'Business name is required';
		if (!values.categoryId) e.categoryId = 'Pick a category';
		else if (otherPicked && !values.categoryOther.trim()) e.categoryOther = 'Say what kind of business it is';
		if (!values.phone.trim()) e.phone = 'Phone is required';
		setErrors(e);
		return Object.keys(e).length === 0;
	};

	const save = async (confirmNearby = false) => {
		if (!check()) return;
		const orNull = (s: string) => (s.trim() ? s.trim() : null);
		// Photos go up first; their links are saved with the lead.
		const urls: string[] = [];
		let directFailed = 0;
		for (const p of photos) {
			try {
				const r = await uploadPhotoDirect(photoForm('photo', p)).unwrap();
				if (r?.data?.url) urls.push(r.data.url);
			} catch {
				directFailed += 1;
			}
		}
		const body = {
			name: values.name.trim(),
			categoryId: values.categoryId,
			...(otherPicked ? { categoryOther: values.categoryOther.trim() } : {}),
			phone: values.phone.trim(),
			contactPerson: orNull(values.contactPerson),
			address: orNull(values.address),
			productLineIds,
			notes: orNull(values.notes),
			...(urls.length ? { photoUrl: urls[0], photoUrls: urls } : {}),
			...(gps.state === 'ok' ? { lat: Number(gps.lat.toFixed(6)), lng: Number(gps.lng.toFixed(6)) } : {}),
			confirmNearby,
			clientRef: clientRef.current,
		};
		// No connection: kept on the phone; the server's checks run when it's sent.
		const keep = () => {
			const userId = String(user?.id ?? '');
			if (!userId || !enqueue({ id: clientRef.current, userId, kind: 'lead', path: 'api/v1/customers/leads', body, label: `New lead: ${body.name}` })) return false;
			setQueued(body.name);
			return true;
		};
		try {
			const r = await createLead(body).unwrap();
			setNearby(null);
			let failed = directFailed;
			if (directFailed > 0) {
				failed = 0;
				for (const p of photos.slice(urls.length)) {
					try {
						await uploadPhoto({ id: r.data.id, file: { uri: p.uri, name: p.name, type: p.type } as unknown as File }).unwrap();
					} catch {
						failed += 1;
					}
				}
			}
			setPhotoFailed(failed);
			setSaved(r.data);
			toastSuccess(`${r.data.name} saved`);
		} catch (error) {
			if (isNetworkFailure(error) && keep()) return;
			const e = error as { status?: number; data?: { errors?: { field: string; nearby?: NearbyCustomer[] }[] } };
			const near = e.data?.errors?.find((x) => x.nearby)?.nearby;
			if (e.status === 409 && near) return setNearby(near);
			const fe = orgFieldErrors(error);
			if (Object.keys(fe).length) setErrors(fe);
			toastError(orgErrorMessage(error));
		}
	};

	const startOver = () => {
		setValues(EMPTY);
		setProductLineIds([]);
		setErrors({});
		setPhotos([]);
		setSaved(null);
		setQueued(null);
		clientRef.current = newClientRef();
		setPhotoFailed(0);
		setNearby(null);
		void locate();
	};

	if (queued)
		return (
			<Page>
				<View style={{ alignItems: 'center', gap: 16, paddingVertical: 12 }}>
					<CloudUpload size={56} color={colors.brandOrange} />
					<Text weight="bold" size={20} style={{ textAlign: 'center' }}>
						{queued} saved on this phone
					</Text>
					<Text tone="secondary" style={{ textAlign: 'center' }}>
						You&apos;re offline. The lead will be sent by itself when you&apos;re back online. If the phone number is already on file or a customer is very close by, you&apos;ll see it at the top of the app.
					</Text>
					<Button title="Add another lead" style={{ alignSelf: 'stretch' }} onPress={startOver} />
					<Button title="Back to My day" variant="outline" style={{ alignSelf: 'stretch' }} onPress={() => go('/sales/home')} />
				</View>
			</Page>
		);
	if (saved)
		return (
			<Page>
				<View style={{ alignItems: 'center', gap: 16, paddingVertical: 12 }}>
					<CircleCheck size={56} color={colors.brandOrange} />
					<Text weight="bold" size={20} style={{ textAlign: 'center' }}>
						{saved.name} saved
					</Text>
					<Text tone="secondary" style={{ textAlign: 'center' }}>
						It&apos;s on your customer list as a new lead{saved.location ? ', with this spot as its location.' : '. No location was saved.'}
					</Text>
					{photoFailed > 0 ? (
						<Text tone="error" size={13}>
							{photoFailed === 1 ? "1 photo didn't upload." : `${photoFailed} photos didn't upload.`} You can add them later from the customer.
						</Text>
					) : null}
					{sourceLead ? <Button title="Continue to Log a call" style={{ alignSelf: 'stretch' }} onPress={() => go(`/sales/log?kind=call&crmLeadId=${encodeURIComponent(sourceLead.id)}&customerId=${encodeURIComponent(saved.id)}`)} /> : null}
					<Button title="Add another lead" variant={sourceLead ? 'outline' : 'primary'} style={{ alignSelf: 'stretch' }} onPress={startOver} />
					<Button title="My customers" variant="outline" style={{ alignSelf: 'stretch' }} onPress={() => go('/sales/customers')} />
				</View>
			</Page>
		);

	return (
		<Page>
			<PageHeading title="New lead" subtitle="A business you just met. It's assigned to you and saved at your current location." />
			<View style={{ gap: 20 }}>
				<GpsStrip gps={gps} onRetry={locate} />
				<Input label="Business name" required value={values.name} onChangeText={set('name')} error={errors.name} placeholder="e.g. Mama Cass Restaurant" />
				<View style={{ gap: 8 }}>
					<Text weight="medium" size={13} tone="secondary">
						Category <Text tone="error">*</Text>
					</Text>
					<View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
						{categories.map((c) => (
							<Chip key={c.id} on={values.categoryId === c.id} onPress={() => set('categoryId')(c.id)} label={c.name} />
						))}
					</View>
					{errors.categoryId ? (
						<Text tone="error" size={12}>
							{errors.categoryId}
						</Text>
					) : null}
					{otherPicked ? <Input label="What kind of business is it?" value={values.categoryOther} onChangeText={set('categoryOther')} error={errors.categoryOther} /> : null}
				</View>
				<Input label="Phone" required keyboardType="phone-pad" value={values.phone} onChangeText={set('phone')} error={errors.phone} placeholder="0803 123 4567" />
				<Input label="Contact person" value={values.contactPerson} onChangeText={set('contactPerson')} error={errors.contactPerson} />
				<Input label="Address" value={values.address} onChangeText={set('address')} error={errors.address} placeholder="Street and area" />
				{products.length > 0 ? (
					<View style={{ gap: 8 }}>
						<Text weight="medium" size={13} tone="secondary">
							Interested in
						</Text>
						<View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
							{products.map((p) => {
								const on = productLineIds.includes(p.id);
								return <Chip key={p.id} on={on} onPress={() => setProductLineIds((ids) => (on ? ids.filter((x) => x !== p.id) : [...ids, p.id]))} label={p.name} />;
							})}
						</View>
						<Text tone="tertiary" size={12}>
							Pick all that apply.
						</Text>
					</View>
				) : null}
				<PhotoPicker label="Photos of the premises" files={photos} onChange={setPhotos} />
				<TextArea label="Notes" value={values.notes} onChangeText={set('notes')} placeholder="What they need, best time to call…" />
				{nearby ? (
					<View accessibilityRole="alert" style={{ gap: 10, padding: 14, borderRadius: RADIUS, borderWidth: 1, borderColor: colors.warning, backgroundColor: colors.brandOrangeSoft }}>
						<Text weight="semibold" size={14}>
							Is it one of these? {nearby.length === 1 ? 'This customer is' : 'These customers are'} already saved close by.
						</Text>
						{nearby.map((n) => (
							<Text key={n.id} size={13}>
								<Text weight="medium" size={13}>
									{n.name}
								</Text>
								<Text tone="secondary" size={13}>
									{' '}
									· {n.distanceM} m away{n.category ? ` · ${n.category}` : ''}
									{n.address ? ` · ${n.address}` : ''}
								</Text>
							</Text>
						))}
						<Button title="No, it's a different business. Save it" loading={saving} onPress={() => void save(true)} />
						<Button title="Yes, don't add it" variant="outline" onPress={() => go('/sales/customers')} />
					</View>
				) : null}
				<Button size="lg" title={uploadingDirect ? 'Uploading photos…' : saving ? 'Saving…' : uploading ? 'Saving photos…' : 'Save lead'} disabled={saving || uploading || uploadingDirect} onPress={() => void save(false)} />
				{gps.state !== 'ok' ? (
					<Text tone="tertiary" size={12} style={{ textAlign: 'center' }}>
						You can save without a location, but check-ins at this customer can&apos;t be verified until one is added.
					</Text>
				) : null}
			</View>
		</Page>
	);
}
