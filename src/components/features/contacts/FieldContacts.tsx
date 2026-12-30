import React, { useEffect, useState } from 'react';
import { Pressable, Switch, View } from 'react-native';
import { Pencil, Users } from 'lucide-react-native';
import { useApiError } from '@/hooks/useApiError';
import { toastError, toastSuccess } from '@/lib/toast';
import { orgErrorMessage, orgFieldErrors } from '@/store/services/orgApi';
import { useCreateFieldContactMutation, useGetFieldContactsQuery, useUpdateFieldContactMutation, type ContactKind, type FieldContact } from '@/store/services/fieldContactsApi';
import { useTheme } from '@/theme/ThemeContext';
import Page, { PageHeading } from '@/components/shell/Page';
import { Card, Chip, EmptyState, SearchBox, Segmented, Tag } from '@/components/ui/kit';
import Skeleton from '@/components/ui/Skeleton';
import Text from '@/components/ui/Text';
import Input from '@/components/ui/Input';
import Button from '@/components/ui/Button';
import Sheet from '@/components/ui/Sheet';

const KIND_LABEL: Record<ContactKind, string> = { DSA: 'DSA', AMBASSADOR: 'Ambassador', TECHNICIAN: 'Technician', BRAZER: 'Brazer', PARTNER: 'Service partner' };

/**
 * Field contacts: DSAs and ambassadors who aren't on the CRM (After Sales:
 * technicians, brazers, partners). Web: app/sales/field-contacts.
 */
export default function FieldContacts({ afterSales = false }: { afterSales?: boolean }) {
	const { colors } = useTheme();
	const department = afterSales ? 'AFTER_SALES' : undefined;
	const [search, setSearch] = useState('');
	const [query, setQuery] = useState('');
	const [kind, setKind] = useState<'' | ContactKind>('');
	const [showOff, setShowOff] = useState(false);
	const [editing, setEditing] = useState<FieldContact | 'new' | null>(null);
	useEffect(() => {
		const h = setTimeout(() => setQuery(search.trim()), 300);
		return () => clearTimeout(h);
	}, [search]);
	const { data, isLoading, isFetching, isError, error, refetch } = useGetFieldContactsQuery({ search: query || undefined, kind: kind || undefined, includeInactive: showOff, department });
	useApiError(isError, error, "Couldn't load field contacts.");
	const kinds = data?.kinds ?? [];
	const rows = data?.data ?? [];
	const filtered = Boolean(query || kind);
	return (
		<Page>
			<PageHeading
				title="Field contacts"
				subtitle={afterSales ? 'Outside technicians, brazers and service partners the engineers work with.' : "DSAs and ambassadors who aren't on the CRM. Pick them when you log a check-in or a visit made with them."}
				right={kinds.length ? <Button title="Add contact" size="sm" onPress={() => setEditing('new')} /> : undefined}
			/>
			<View style={{ gap: 12 }}>
				<SearchBox value={search} onChangeText={setSearch} placeholder="Search by name or phone" />
				{kinds.length > 1 ? <Segmented label="Kind" size="sm" value={kind || 'all'} onChange={(v) => setKind(v === 'all' ? '' : (v as ContactKind))} options={[{ value: 'all', label: 'All' }, ...kinds.map((k) => ({ value: k as string, label: `${KIND_LABEL[k]}s` }))]} /> : null}
				<View style={{ flexDirection: 'row' }}>
					<Chip on={showOff} onPress={() => setShowOff(!showOff)} label="Show switched-off" />
				</View>
				{isError ? (
					<EmptyState icon={Users} title="Field contacts aren't available" message="Check your connection and try again." action={<Button title="Try again" variant="outline" onPress={() => refetch()} />} />
				) : isLoading ? (
					<Skeleton style={{ height: 220 }} />
				) : !kinds.length ? (
					<EmptyState icon={Users} title="Field contacts are for leads and managers" message="DSA Leads, Ambassador Leads, BUHs and RSMs keep the DSAs and ambassadors they work with here." />
				) : rows.length === 0 ? (
					<EmptyState
						icon={Users}
						title={filtered ? 'No contacts match' : 'No field contacts yet'}
						message={filtered ? 'Try a different search.' : afterSales ? 'Add the technicians, brazers and partners After Sales works with, with their numbers.' : 'Add the DSAs and ambassadors you visit who aren’t on the CRM, so you can log your check-ins with them.'}
						action={filtered ? undefined : <Button title="Add contact" onPress={() => setEditing('new')} />}
					/>
				) : (
					<Card style={{ opacity: isFetching ? 0.7 : 1 }}>
						{rows.map((c, i) => (
							<View key={c.id} style={{ flexDirection: 'row', alignItems: 'center', gap: 8, padding: 14, borderTopWidth: i ? 1 : 0, borderTopColor: colors.border, opacity: c.isActive ? 1 : 0.55 }}>
								<View style={{ flex: 1, gap: 2 }}>
									<Text weight="medium" size={14}>
										{c.name}
									</Text>
									<Text tone="tertiary" size={12}>
										{[c.kindLabel, c.phone, c.businessUnit?.name ?? c.region?.name, c.createdBy && `added by ${c.createdBy.name}`].filter(Boolean).join(' · ')}
									</Text>
								</View>
								{!c.isActive ? <Tag text="Switched off" tone="warn" /> : null}
								<Pressable onPress={() => setEditing(c)} accessibilityRole="button" accessibilityLabel={`Edit ${c.name}`} hitSlop={8} style={{ padding: 6 }}>
									<Pencil size={16} color={colors.primary} />
								</Pressable>
							</View>
						))}
					</Card>
				)}
			</View>
			{editing ? <ContactSheet contact={editing === 'new' ? null : editing} kinds={kinds} department={department} onClose={() => setEditing(null)} /> : null}
		</Page>
	);
}

function ContactSheet({ contact, kinds, department, onClose }: { contact: FieldContact | null; kinds: ContactKind[]; department?: string; onClose: () => void }) {
	const [kind, setKind] = useState<ContactKind>(contact?.kind ?? kinds[0] ?? 'DSA');
	const [name, setName] = useState(contact?.name ?? '');
	const [phone, setPhone] = useState(contact?.phone ?? '');
	const [notes, setNotes] = useState(contact?.notes ?? '');
	const [active, setActive] = useState(contact?.isActive ?? true);
	const [errors, setErrors] = useState<Record<string, string>>({});
	const [create, createState] = useCreateFieldContactMutation();
	const [update, updateState] = useUpdateFieldContactMutation();
	const submit = async () => {
		if (name.trim().length < 2) {
			setErrors({ name: 'Give their name' });
			return toastError('Give their name');
		}
		try {
			if (contact) {
				await update({ id: contact.id, name: name.trim(), phone: phone.trim() || null, notes: notes.trim() || null, isActive: active, department }).unwrap();
				toastSuccess(`${name.trim()} saved`);
			} else {
				await create({ kind, name: name.trim(), phone: phone.trim() || null, notes: notes.trim() || null, department }).unwrap();
				toastSuccess(`${name.trim()} added`);
			}
			onClose();
		} catch (error) {
			const fe = orgFieldErrors(error);
			if (Object.keys(fe).length) setErrors(fe);
			toastError(orgErrorMessage(error));
		}
	};
	return (
		<Sheet visible onClose={onClose} title={contact ? 'Edit contact' : 'Add contact'}>
			<View style={{ padding: 16, gap: 14 }}>
				{!contact && kinds.length > 1 ? <Segmented label="Who" value={kind} onChange={setKind} options={kinds.map((k) => ({ value: k, label: KIND_LABEL[k] }))} /> : null}
				<Input label="Name" required value={name} onChangeText={setName} error={errors.name} />
				<Input label="Phone" keyboardType="phone-pad" value={phone} onChangeText={setPhone} error={errors.phone} />
				<Input label="Notes" value={notes} onChangeText={setNotes} error={errors.notes} placeholder="e.g. Covers Alaba market" />
				{contact ? (
					<View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }}>
						<Text size={14}>In use</Text>
						<Switch value={active} onValueChange={setActive} accessibilityLabel="In use" />
					</View>
				) : null}
				<Button title={contact ? 'Save' : 'Add contact'} loading={createState.isLoading || updateState.isLoading} onPress={submit} />
			</View>
		</Sheet>
	);
}
