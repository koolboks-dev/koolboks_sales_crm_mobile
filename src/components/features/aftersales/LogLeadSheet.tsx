import React, { useRef, useState } from 'react';
import { View } from 'react-native';
import { BUSINESS_TYPES, useCreateAsLeadMutation, useGetLeadBusinessUnitsQuery, type BusinessType } from '@/store/services/aftersalesLeadsApi';
import { newClientRef } from '@/lib/sendQueue';
import { apiErrorMessage, toastError, toastSuccess } from '@/lib/toast';
import { Select, TextArea } from '@/components/ui/kit';
import Button from '@/components/ui/Button';
import Input from '@/components/ui/Input';
import Sheet from '@/components/ui/Sheet';
import Text from '@/components/ui/Text';

const empty = { customerName: '', phone: '', businessType: '', businessUnitId: '', address: '', interest: '', notes: '' };

/** Log a lead for Sales (web: LeadsUi LogLeadModal): the customer, the business unit nearest them, and what they want. */
export default function LogLeadSheet({ onClose, jobId }: { onClose: () => void; jobId?: string }) {
	const [f, setF] = useState(empty);
	const [errors, setErrors] = useState<Record<string, string>>({});
	const clientRef = useRef(newClientRef());
	const units = useGetLeadBusinessUnitsQuery();
	const [create, { isLoading }] = useCreateAsLeadMutation();
	const set = (k: keyof typeof empty) => (v: string) => {
		setF((p) => ({ ...p, [k]: v }));
		setErrors((e) => ({ ...e, [k]: '' }));
	};
	const send = async () => {
		const e: Record<string, string> = {};
		if (!f.customerName.trim()) e.customerName = 'Who is the customer?';
		if (f.phone.replace(/\D/g, '').length < 7) e.phone = 'Enter their phone number';
		if (!f.businessType) e.businessType = 'Pick the type of business';
		if (!f.businessUnitId) e.businessUnitId = 'Pick the business unit nearest the customer';
		setErrors(e);
		if (Object.keys(e).length) return toastError(Object.values(e)[0]);
		try {
			const res = await create({
				customerName: f.customerName.trim(),
				phone: f.phone.trim(),
				businessUnitId: f.businessUnitId,
				businessType: f.businessType as BusinessType,
				address: f.address.trim() || undefined,
				interest: f.interest.trim() || undefined,
				notes: f.notes.trim() || undefined,
				jobId,
				clientRef: clientRef.current,
			}).unwrap();
			toastSuccess(`${res.data.customerName} is with Sales in ${res.data.businessUnit?.name ?? 'your area'}`);
			onClose();
		} catch (err) {
			const d = (err as { data?: { errors?: { field?: string; message?: string }[] } })?.data;
			const field = d?.errors?.[0]?.field?.replace(/^body\./, '');
			if (field && d?.errors?.[0]?.message) setErrors({ [field]: d.errors[0].message });
			toastError(apiErrorMessage(err, "Couldn't send the lead. Try again."));
		}
	};
	const err = (k: string) =>
		errors[k] ? (
			<Text tone="error" size={12}>
				{errors[k]}
			</Text>
		) : null;
	return (
		<Sheet visible onClose={onClose} title="Log a lead for Sales" maxHeight="94%">
			<View style={{ padding: 16, gap: 12 }}>
				<Text tone="secondary" size={13}>
					Someone on a job who might buy? Sales in their area picks it up, and you’ll see if it becomes a sale.
				</Text>
				<Input label="Customer or business name" required value={f.customerName} onChangeText={set('customerName')} error={errors.customerName} />
				<Input label="Phone" required keyboardType="phone-pad" value={f.phone} onChangeText={set('phone')} error={errors.phone} />
				<Select label="Type of business *" placeholder="Hotel, restaurant, bar…" value={f.businessType} onChange={set('businessType')} options={BUSINESS_TYPES.map((t) => ({ value: t, label: t }))} />
				{err('businessType')}
				<Select label="Business unit *" placeholder={units.isLoading ? 'Loading…' : 'The one nearest the customer'} value={f.businessUnitId} onChange={set('businessUnitId')} options={(units.data?.data ?? []).map((u) => ({ value: u.id, label: u.regionName ? `${u.name} (${u.regionName})` : u.name }))} />
				{err('businessUnitId')}
				<Input label="Address or area (optional)" value={f.address} onChangeText={set('address')} error={errors.address} />
				<Input label="Interested in (optional)" placeholder="e.g. 538L solar freezer, a second unit" value={f.interest} onChangeText={set('interest')} error={errors.interest} />
				<TextArea label="Notes for Sales (optional)" placeholder="When to call, what they asked, who decides…" value={f.notes} onChangeText={set('notes')} max={2000} rows={3} />
				<Button title="Send to Sales" onPress={send} loading={isLoading} />
			</View>
		</Sheet>
	);
}
