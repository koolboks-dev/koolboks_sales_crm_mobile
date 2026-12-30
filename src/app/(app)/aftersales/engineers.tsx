import React, { useState } from 'react';
import { View } from 'react-native';
import { useRouter } from 'expo-router';
import { Wrench } from 'lucide-react-native';
import { usePrivilege } from '@/contexts/PrivilegeContext';
import { useApiError } from '@/hooks/useApiError';
import { useGetAfterSalesOptionsQuery, useGetEngineersQuery, useSaveEngineerProfileMutation, type AfterSalesPerson, type Availability } from '@/store/services/aftersalesApi';
import { apiErrorMessage, toastError, toastSuccess } from '@/lib/toast';
import { useTheme } from '@/theme/ThemeContext';
import Page, { PageHeading } from '@/components/shell/Page';
import { AccessRestricted } from '@/components/ui/StatePanel';
import { Card, EmptyState, ListRow, SearchBox } from '@/components/ui/kit';
import Button from '@/components/ui/Button';
import DatePicker from '@/components/ui/DatePicker';
import Input from '@/components/ui/Input';
import Sheet from '@/components/ui/Sheet';
import Skeleton from '@/components/ui/Skeleton';
import Text from '@/components/ui/Text';
import { Choice, Picks } from '@/components/features/aftersales/AfterSalesUi';

const AVAILABILITY: { value: Availability; label: string }[] = [
	{ value: 'available', label: 'Available' },
	{ value: 'busy', label: 'Busy' },
	{ value: 'on_leave', label: 'On leave' },
	{ value: 'off', label: 'Off' },
];
const AVAILABILITY_TEXT = Object.fromEntries(AVAILABILITY.map((a) => [a.value, a.label])) as Record<Availability, string>;

/** Engineers (web: app/aftersales/engineers): skills, regions and availability; the Maintenance sheet ranks engineers on these. */
export default function Engineers() {
	const router = useRouter();
	const { colors } = useTheme();
	const { canAccess } = usePrivilege();
	const canView = canAccess('engineers', 'view');
	const canEdit = canAccess('engineers', 'edit');
	const [search, setSearch] = useState('');
	const [editing, setEditing] = useState<AfterSalesPerson | null>(null);
	const { data, isLoading, isError, error } = useGetEngineersQuery(undefined, { skip: !canView });
	useApiError(isError, error, "Couldn't load the engineers.");
	if (!canView) return <AccessRestricted />;
	const term = search.trim().toLowerCase();
	const people = (data?.data ?? []).filter((p) => !term || [p.name, p.roleName, ...p.skills, ...p.regions].some((x) => x?.toLowerCase().includes(term)));
	const tone: Record<Availability, string> = { available: colors.success, busy: colors.warning, on_leave: colors.textTertiary, off: colors.textTertiary };
	return (
		<Page>
			<PageHeading title="Engineers" subtitle="Skills, regions and availability. The Maintenance sheet ranks engineers on these." />
			<View style={{ gap: 12 }}>
				<Button title="RMCs and regions" variant="outline" size="sm" onPress={() => router.push('/aftersales/rmcs')} />
				<SearchBox value={search} onChangeText={setSearch} placeholder="Search name, skill or region" />
				{isLoading ? (
					[0, 1, 2].map((i) => <Skeleton key={i} style={{ height: 70 }} />)
				) : people.length === 0 ? (
					<EmptyState icon={Wrench} title={term ? 'Nobody matches' : 'No engineers yet'} message={term ? 'Try another name, skill or region.' : 'Put engineers in the After Sales department from Team Members.'} />
				) : (
					<Card>
						{people.map((p, i) => (
							<ListRow
								key={p.id}
								last={i === people.length - 1}
								title={p.name}
								subtitle={[p.roleName, `${p.openJobs} open`].filter(Boolean).join(' · ')}
								meta={
									<View style={{ gap: 2 }}>
										<Text size={12} weight="semibold" style={{ color: tone[p.availability] }}>
											{AVAILABILITY_TEXT[p.availability]}
											{p.availableFrom && p.availability !== 'available' ? ` until ${p.availableFrom}` : ''}
										</Text>
										<Text tone="secondary" size={12}>
											{p.skills.length ? `Skills: ${p.skills.join(', ')}` : 'No skills noted'} · {p.regions.length ? `Covers ${p.regions.join(', ')}` : 'No regions noted'}
										</Text>
									</View>
								}
								right={canEdit ? <Button title="Edit" size="sm" variant="outline" onPress={() => setEditing(p)} /> : undefined}
							/>
						))}
					</Card>
				)}
			</View>
			{editing ? <ProfileSheet person={editing} onClose={() => setEditing(null)} /> : null}
		</Page>
	);
}

function ProfileSheet({ person, onClose }: { person: AfterSalesPerson; onClose: () => void }) {
	const opts = useGetAfterSalesOptionsQuery().data?.data;
	const [skills, setSkills] = useState<string[]>(person.skills);
	const [regions, setRegions] = useState<string[]>(person.regions);
	const [availability, setAvailability] = useState<Availability>(person.availability);
	const [availableFrom, setAvailableFrom] = useState(person.availableFrom ?? '');
	const [note, setNote] = useState(person.profileNote ?? '');
	const [save, { isLoading }] = useSaveEngineerProfileMutation();
	// Regions come from the RMCs page (anything older that isn't there any more is dropped on Save).
	const known = opts?.regions ?? [];
	const gone = regions.filter((r) => opts && !known.includes(r));
	const submit = async () => {
		try {
			await save({ memberId: person.id, skills, regions: regions.filter((r) => known.includes(r)), availability, availableFrom: availability === 'available' ? null : availableFrom || null, note: note.trim() }).unwrap();
			toastSuccess('Profile saved');
			onClose();
		} catch (e) {
			toastError(apiErrorMessage(e));
		}
	};
	return (
		<Sheet visible onClose={onClose} title={person.name} maxHeight="92%">
			<View style={{ padding: 16, gap: 14 }}>
				<Picks label="Skills (task types)" values={skills} onChange={setSkills} options={[...new Set([...(opts?.taskTypes ?? []), ...skills])].map((t) => ({ value: t, label: t }))} />
				<Picks
					label="Regions covered"
					values={regions.filter((r) => known.includes(r))}
					onChange={setRegions}
					options={known.map((r) => ({ value: r, label: r }))}
					hint={!known.length ? 'No regions yet (RMCs page → Regions)' : gone.length ? `${gone.join(', ')} ${gone.length === 1 ? "isn't" : "aren't"} on the RMCs page any more, so Save takes ${gone.length === 1 ? 'it' : 'them'} off.` : undefined}
				/>
				<Choice label="Availability" value={availability} onChange={setAvailability} options={AVAILABILITY} />
				{availability !== 'available' ? <DatePicker label="Back on" value={availableFrom} onChange={(v) => setAvailableFrom(v ?? '')} /> : null}
				<Input label="Note" value={note} onChangeText={setNote} placeholder="e.g. No brazing kit this week" />
				<Button title="Save" onPress={submit} loading={isLoading} />
			</View>
		</Sheet>
	);
}
