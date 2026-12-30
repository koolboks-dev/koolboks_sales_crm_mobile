import React, { useMemo, useState } from 'react';
import { Pressable, View } from 'react-native';
import * as WebBrowser from 'expo-web-browser';
import { Building, Pencil, X } from 'lucide-react-native';
import { useCan, usePrivilege } from '@/contexts/PrivilegeContext';
import { useApiError } from '@/hooks/useApiError';
import { toastError, toastSuccess } from '@/lib/toast';
import { WEB_URL } from '@/config';
import {
	orgErrorMessage,
	orgFieldErrors,
	useCreateBusinessUnitMutation,
	useCreateRegionMutation,
	useDeleteBusinessUnitMutation,
	useDeleteRegionMutation,
	useGetBusinessUnitsQuery,
	useGetRegionsQuery,
	useSetBusinessUnitActiveMutation,
	useSetRegionActiveMutation,
	useUpdateBusinessUnitMutation,
	useUpdateRegionMutation,
	type BusinessUnit,
	type Region,
} from '@/store/services/orgApi';
import { useGetStructureQuery, useSetBusinessUnitAreasMutation, type StructureRegion } from '@/store/services/regionalizationApi';
import { useTheme } from '@/theme/ThemeContext';
import Page, { PageHeading } from '@/components/shell/Page';
import { AccessRestricted } from '@/components/ui/StatePanel';
import { Card, Chip, EmptyState, Pager, SearchBox, Select, Tag } from '@/components/ui/kit';
import Skeleton from '@/components/ui/Skeleton';
import Text from '@/components/ui/Text';
import Input from '@/components/ui/Input';
import Button from '@/components/ui/Button';
import Sheet from '@/components/ui/Sheet';

// The web's settings/Structure + OrgItemModal + BusinessUnitAreasModal
// (/sales/structure): Region → Business units → Locations. The Super Admin's
// bulk tools (region upload, six zones, placing customers, region areas) open
// on the web.

const PAGE_SIZE = 10;
const CODE_PATTERN = /^[A-Za-z0-9_-]{1,32}$/;
type ItemState = { kind: 'region'; item?: Region } | { kind: 'businessUnit'; item?: BusinessUnit; regionId?: string };
type DeleteTarget = { kind: 'region'; item: Region } | { kind: 'businessUnit'; item: BusinessUnit };
const areaKey = (s: string) => s.toLowerCase().replace(/[^a-z0-9]+/g, ' ').trim();

export default function Structure() {
	const { colors } = useTheme();
	const { canAccess, isSuperAdmin } = usePrivilege();
	const can = useCan('structure');
	const structure = useGetStructureQuery().data?.data.regions ?? [];
	const [showInactive, setShowInactive] = useState(false);
	const [pickedRegion, setSelectedRegionId] = useState<string | null>(null);
	const [modal, setModal] = useState<ItemState | null>(null);
	const [openUnitId, setOpenUnitId] = useState<string | null>(null);
	const [deleteTarget, setDeleteTarget] = useState<DeleteTarget | null>(null);
	const [regionPage, setRegionPage] = useState(1);
	const [regionSearch, setRegionSearch] = useState('');
	const [buPage, setBuPage] = useState(1);
	const [buSearch, setBuSearch] = useState('');
	const allRegionsRaw = useGetRegionsQuery({ includeInactive: true, limit: 100 }).data?.data;
	const allRegionsData = useMemo(() => allRegionsRaw ?? [], [allRegionsRaw]);
	const selectedRegionId = pickedRegion ?? (allRegionsData.find((r) => r.isActive) ?? allRegionsData[0])?.id ?? null;
	const regionsQuery = useGetRegionsQuery({ page: regionPage, limit: PAGE_SIZE, search: regionSearch.trim() || undefined, includeInactive: showInactive });
	const regions = regionsQuery.data?.data ?? [];
	const totalRegions = regionsQuery.data?.pagination?.total ?? 0;
	const selectedRegion = allRegionsData.find((r) => r.id === selectedRegionId) ?? null;
	const regionShape = structure.find((r) => r.id === selectedRegionId) ?? null;
	const unitShape = (id: string) => structure.flatMap((r) => r.businessUnits.map((b) => ({ b, r }))).find((x) => x.b.id === id) ?? null;
	const openUnit = openUnitId ? unitShape(openUnitId) : null;
	const busQuery = useGetBusinessUnitsQuery({ regionId: selectedRegionId ?? undefined, page: buPage, limit: PAGE_SIZE, search: buSearch.trim() || undefined, includeInactive: showInactive }, { skip: !selectedRegionId });
	const businessUnits = busQuery.data?.data ?? [];
	const totalBus = busQuery.data?.pagination?.total ?? 0;
	useApiError(regionsQuery.isError, regionsQuery.error, "Couldn't load regions.");
	useApiError(busQuery.isError, busQuery.error, "Couldn't load business units.");
	const [setRegionActive] = useSetRegionActiveMutation();
	const [setBusinessUnitActive] = useSetBusinessUnitActiveMutation();
	const [deleteRegion, { isLoading: deletingRegion }] = useDeleteRegionMutation();
	const [deleteBu, { isLoading: deletingBu }] = useDeleteBusinessUnitMutation();
	if (!canAccess('structure', 'view'))
		return (
			<Page>
				<AccessRestricted message="You do not have permission to view Structure." />
			</Page>
		);
	const toggleRegion = async (region: Region) => {
		try {
			await setRegionActive({ id: region.id, active: !region.isActive, cascade: true }).unwrap();
			toastSuccess(region.isActive ? `${region.name} and its business units deactivated` : `${region.name} activated`);
		} catch (error) {
			toastError(orgErrorMessage(error));
		}
	};
	const toggleBusinessUnit = async (bu: BusinessUnit) => {
		try {
			await setBusinessUnitActive({ id: bu.id, active: !bu.isActive }).unwrap();
			toastSuccess(`${bu.name} ${bu.isActive ? 'deactivated' : 'activated'}`);
		} catch (error) {
			toastError(orgErrorMessage(error));
		}
	};
	const handleDelete = async () => {
		if (!deleteTarget) return;
		try {
			if (deleteTarget.kind === 'region') {
				await deleteRegion({ id: deleteTarget.item.id, cascade: true }).unwrap();
				toastSuccess(`Region ${deleteTarget.item.name} deleted`);
				if (selectedRegionId === deleteTarget.item.id) setSelectedRegionId(null);
			} else {
				await deleteBu(deleteTarget.item.id).unwrap();
				toastSuccess(`Business unit ${deleteTarget.item.name} deleted`);
			}
			setDeleteTarget(null);
		} catch (error) {
			toastError(orgErrorMessage(error));
		}
	};
	const openWeb = () => (WEB_URL ? void WebBrowser.openBrowserAsync(`${WEB_URL}/sales/structure`) : toastError('Set EXPO_PUBLIC_WEB_URL to open the web app.'));
	const row = (key: string, code: string, name: string, meta: string, isActive: boolean, selected: boolean, onSelect: () => void, onEdit: () => void, onToggle: () => void, onDelete: () => void, i: number) => (
		<View key={key} style={{ flexDirection: 'row', alignItems: 'center', gap: 8, padding: 12, borderTopWidth: i ? 1 : 0, borderTopColor: colors.border, backgroundColor: selected ? colors.brandOrangeSoft : undefined, opacity: isActive ? 1 : 0.6 }}>
			<Pressable onPress={onSelect} accessibilityRole="button" accessibilityState={{ selected }} style={{ flex: 1, gap: 2 }}>
				<View style={{ flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', gap: 6 }}>
					<Text weight="semibold" size={14}>
						{name}
					</Text>
					<Text tone="tertiary" size={12}>
						{code}
					</Text>
					{!isActive ? <Tag text="Deactivated" /> : null}
				</View>
				<Text tone="tertiary" size={12}>
					{meta}
				</Text>
			</Pressable>
			{can.edit ? (
				<View style={{ alignItems: 'flex-end', gap: 4 }}>
					<Pressable onPress={onEdit} accessibilityRole="button" accessibilityLabel={`Edit ${name}`} hitSlop={6} style={{ padding: 2 }}>
						<Pencil size={15} color={colors.textSecondary} />
					</Pressable>
					<Pressable onPress={onToggle} accessibilityRole="button" hitSlop={6}>
						<Text size={12} style={{ color: isActive ? colors.textSecondary : colors.brandOrangeText }}>
							{isActive ? 'Deactivate' : 'Activate'}
						</Text>
					</Pressable>
					{can.delete ? (
						<Pressable onPress={onDelete} accessibilityRole="button" hitSlop={6}>
							<Text size={12} style={{ color: colors.error }}>
								Delete
							</Text>
						</Pressable>
					) : null}
				</View>
			) : null}
		</View>
	);
	return (
		<Page>
			<PageHeading title="Structure" subtitle="Region → Business units → Locations. Staff, customers, targets and reports are organised by these." />
			<View style={{ gap: 14 }}>
				<View style={{ flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', gap: 8 }}>
					<Chip on={showInactive} onPress={() => (setShowInactive(!showInactive), setRegionPage(1), setBuPage(1))} label="Show deactivated" />
					{isSuperAdmin || can.create ? <Button title="Upload, zones and placing customers (web)" size="sm" variant="outline" onPress={openWeb} /> : null}
				</View>
				<Card title={`Regions (${totalRegions})`} aside={can.create ? <Button title="Add region" size="sm" variant="outline" onPress={() => setModal({ kind: 'region' })} /> : undefined}>
					<View style={{ padding: 12, borderBottomWidth: 1, borderBottomColor: colors.border }}>
						<SearchBox value={regionSearch} onChangeText={(v) => (setRegionSearch(v), setRegionPage(1))} placeholder="Search regions by name or code..." />
					</View>
					{regionsQuery.isLoading ? (
						<Skeleton style={{ height: 120, margin: 12 }} />
					) : totalRegions === 0 && !regionSearch.trim() ? (
						<EmptyState icon={Building} title="No regions yet" message={can.create ? 'Add your first region, then its business units.' : 'The Super Admin hasn’t set up regions yet.'} action={can.create ? <Button title="Add region" onPress={() => setModal({ kind: 'region' })} /> : undefined} />
					) : regions.length === 0 ? (
						<EmptyState icon={Building} title="No matching regions" message={`No regions found matching "${regionSearch}".`} />
					) : (
						regions.map((r, i) => row(r.id, r.code, r.name, `${r.activeBusinessUnitCount ?? 0} active business unit${r.activeBusinessUnitCount === 1 ? '' : 's'}`, r.isActive, r.id === selectedRegionId, () => (setSelectedRegionId(r.id), setBuPage(1)), () => setModal({ kind: 'region', item: r }), () => void toggleRegion(r), () => setDeleteTarget({ kind: 'region', item: r }), i))
					)}
				</Card>
				<Pager page={regionPage} pages={regionsQuery.data?.pagination?.totalPages ?? 1} onChange={setRegionPage} />
				{allRegionsData.length ? <Select label="Region" options={allRegionsData.map((rg) => ({ value: rg.id, label: `${rg.name} (${rg.code})` }))} value={selectedRegionId ?? ''} onChange={(v) => (setSelectedRegionId(v), setBuPage(1))} /> : null}
				<Card title={selectedRegion ? `Business units in ${selectedRegion.name}${` (${totalBus})`}` : 'Business units'} aside={can.create && selectedRegion?.isActive ? <Button title="Add BU" size="sm" variant="outline" onPress={() => setModal({ kind: 'businessUnit', regionId: selectedRegion.id })} /> : undefined}>
					{regionShape && regionShape.states.length ? (
						<View style={{ padding: 12, gap: 4, borderBottomWidth: 1, borderBottomColor: colors.border }}>
							<Text tone="secondary" size={12}>
								<Text weight="semibold" size={12}>
									States:
								</Text>{' '}
								{regionShape.states.join(', ')}
							</Text>
							{regionShape.statesWithoutBusinessUnit.length ? (
								<Text tone="secondary" size={12}>
									<Text weight="semibold" size={12}>
										No business unit yet:
									</Text>{' '}
									{regionShape.statesWithoutBusinessUnit.join(', ')}. Customers there stay in {regionShape.name}.
								</Text>
							) : null}
						</View>
					) : null}
					{selectedRegion ? (
						<View style={{ padding: 12, borderBottomWidth: 1, borderBottomColor: colors.border }}>
							<SearchBox value={buSearch} onChangeText={(v) => (setBuSearch(v), setBuPage(1))} placeholder={`Search business units in ${selectedRegion.name}...`} />
						</View>
					) : null}
					{!selectedRegion ? (
						<EmptyState icon={Building} title="No region selected" message="Pick a region above to view its business units." />
					) : busQuery.isLoading ? (
						<Skeleton style={{ height: 120, margin: 12 }} />
					) : totalBus === 0 && !buSearch.trim() ? (
						<EmptyState
							icon={Building}
							title="No business units"
							message={!selectedRegion.isActive ? 'This region is deactivated. Activate it to add business units.' : can.create ? `Add the business units that belong to ${selectedRegion.name}.` : 'None have been added to this region yet.'}
							action={can.create && selectedRegion.isActive ? <Button title="Add business unit" onPress={() => setModal({ kind: 'businessUnit', regionId: selectedRegion.id })} /> : undefined}
						/>
					) : businessUnits.length === 0 ? (
						<EmptyState icon={Building} title="No matching business units" message={`No business units found matching "${buSearch}".`} />
					) : (
						businessUnits.map((bu, i) => {
							const areas = unitShape(bu.id)?.b.areas ?? [];
							return row(bu.id, bu.code, bu.name, areas.length ? areas.join(', ') : 'No locations yet: tap to add', bu.isActive, false, () => setOpenUnitId(bu.id), () => setModal({ kind: 'businessUnit', item: bu, regionId: bu.regionId }), () => void toggleBusinessUnit(bu), () => setDeleteTarget({ kind: 'businessUnit', item: bu }), i);
						})
					)}
				</Card>
				{selectedRegion ? <Pager page={buPage} pages={busQuery.data?.pagination?.totalPages ?? 1} onChange={setBuPage} /> : null}
			</View>
			{modal ? <OrgItemSheet state={modal} regions={allRegionsData.filter((r) => r.isActive)} onClose={() => setModal(null)} /> : null}
			{openUnit ? <UnitAreasSheet unit={openUnit.b} region={openUnit.r} allRegions={structure} onClose={() => setOpenUnitId(null)} /> : null}
			{deleteTarget ? (
				<Sheet visible onClose={() => setDeleteTarget(null)} title={`Delete ${deleteTarget.kind === 'region' ? 'Region' : 'Business Unit'}`}>
					<View style={{ padding: 16, gap: 12 }}>
						<Text size={14}>
							Are you sure you want to delete <Text weight="semibold">{deleteTarget.item.name}</Text> ({deleteTarget.item.code})?
						</Text>
						{deleteTarget.kind === 'region' ? (
							<Text tone="secondary" size={13}>
								Note: This will delete the region and its associated business units (if not in use by staff or customers).
							</Text>
						) : null}
						<View style={{ flexDirection: 'row', gap: 8 }}>
							<Button title="Cancel" variant="outline" style={{ flex: 1 }} disabled={deletingRegion || deletingBu} onPress={() => setDeleteTarget(null)} />
							<Button title="Delete" variant="danger" style={{ flex: 1 }} loading={deletingRegion || deletingBu} onPress={handleDelete} />
						</View>
					</View>
				</Sheet>
			) : null}
		</Page>
	);
}

/** Add or edit a region or business unit (web: OrgItemModal). */
function OrgItemSheet({ state, regions, onClose }: { state: ItemState; regions: Region[]; onClose: () => void }) {
	const canDelete = useCan('structure').delete;
	const isRegion = state.kind === 'region';
	const existing = state.item;
	const noun = isRegion ? 'region' : 'business unit';
	const [code, setCode] = useState(existing?.code ?? '');
	const [name, setName] = useState(existing?.name ?? '');
	const [regionId, setRegionId] = useState(state.kind === 'businessUnit' ? (state.item?.regionId ?? state.regionId ?? '') : '');
	const [errors, setErrors] = useState<Record<string, string>>({});
	const [confirmDelete, setConfirmDelete] = useState(false);
	const [createRegion, cr] = useCreateRegionMutation();
	const [updateRegion, ur] = useUpdateRegionMutation();
	const [deleteRegion, dr] = useDeleteRegionMutation();
	const [createBu, cb] = useCreateBusinessUnitMutation();
	const [updateBu, ub] = useUpdateBusinessUnitMutation();
	const [deleteBu, db] = useDeleteBusinessUnitMutation();
	const save = async () => {
		const e: Record<string, string> = {};
		if (!CODE_PATTERN.test(code.trim())) e.code = 'Use 1–32 letters, numbers, - or _';
		if (!name.trim()) e.name = 'Name is required';
		if (!isRegion && !regionId) e.regionId = 'Pick a region';
		setErrors(e);
		if (Object.keys(e).length) return;
		const values = { code: code.trim(), name: name.trim() };
		try {
			if (isRegion) {
				if (existing) await updateRegion({ id: existing.id, ...values }).unwrap();
				else await createRegion(values).unwrap();
			} else if (existing) await updateBu({ id: existing.id, ...values, regionId }).unwrap();
			else await createBu({ ...values, regionId }).unwrap();
			toastSuccess(`${values.name} ${existing ? 'updated' : 'added'}`);
			onClose();
		} catch (error) {
			const fe = orgFieldErrors(error);
			if (Object.keys(fe).length) setErrors(fe);
			toastError(orgErrorMessage(error));
		}
	};
	const remove = async () => {
		if (!existing) return;
		try {
			if (isRegion) await deleteRegion({ id: existing.id, cascade: true }).unwrap();
			else await deleteBu(existing.id).unwrap();
			toastSuccess(`${existing.name} deleted`);
			onClose();
		} catch (error) {
			toastError(orgErrorMessage(error));
			setConfirmDelete(false);
		}
	};
	return (
		<Sheet visible onClose={onClose} title={`${existing ? 'Edit' : 'Add'} ${noun}`}>
			<View style={{ padding: 16, gap: 14 }}>
				<Input label="Code" required value={code} onChangeText={(v) => setCode(v.toUpperCase())} placeholder={isRegion ? 'e.g. LAG' : 'e.g. IKJ'} error={errors.code} />
				<Text tone="tertiary" size={12} style={{ marginTop: -8 }}>
					Short ID used in reports and exports.
				</Text>
				<Input label="Name" required value={name} onChangeText={setName} placeholder={isRegion ? 'e.g. Lagos' : 'e.g. Ikeja'} error={errors.name} />
				{!isRegion ? <Select label="Region *" options={regions.map((r) => ({ value: r.id, label: `${r.name} (${r.code})` }))} value={regionId} onChange={setRegionId} placeholder="Pick a region" /> : null}
				{errors.regionId ? <Text tone="error" size={12}>{errors.regionId}</Text> : null}
				<Button title={existing ? 'Save' : `Add ${noun}`} loading={cr.isLoading || ur.isLoading || cb.isLoading || ub.isLoading} onPress={save} />
				{existing && canDelete ? (
					confirmDelete ? (
						<View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
							<Text tone="secondary" size={13} style={{ flex: 1 }}>
								Delete for good?
							</Text>
							<Button title="Delete" size="sm" variant="danger" loading={dr.isLoading || db.isLoading} onPress={remove} />
							<Button title="Keep" size="sm" variant="ghost" onPress={() => setConfirmDelete(false)} />
						</View>
					) : (
						<Button title="Delete" variant="ghost" onPress={() => setConfirmDelete(true)} />
					)
				) : null}
			</View>
		</Sheet>
	);
}

/** One business unit's locations (web: BusinessUnitAreasModal). Only the Super Admin edits. */
function UnitAreasSheet({ unit, region, allRegions, onClose }: { unit: StructureRegion['businessUnits'][number]; region: StructureRegion; allRegions: StructureRegion[]; onClose: () => void }) {
	const { colors } = useTheme();
	const { isSuperAdmin } = usePrivilege();
	const [areas, setAreas] = useState<string[]>(unit.areas);
	const [text, setText] = useState('');
	const [save, { isLoading }] = useSetBusinessUnitAreasMutation();
	const elsewhere = useMemo(() => {
		const m = new Map<string, string>();
		for (const r of allRegions) for (const b of r.businessUnits) if (b.id !== unit.id) for (const a of b.areas) m.set(areaKey(a), b.name);
		return m;
	}, [allRegions, unit.id]);
	const suggestions = useMemo(() => {
		const taken = new Set(areas.map(areaKey));
		const all = [...region.states, ...allRegions.flatMap((r) => (r.id === region.id ? [] : r.states))];
		return [...new Set(all)].filter((s) => !taken.has(areaKey(s)) && !elsewhere.has(areaKey(s)));
	}, [region, allRegions, areas, elsewhere]);
	const changed = areas.length !== unit.areas.length || areas.some((a, i) => areaKey(a) !== areaKey(unit.areas[i] ?? ''));
	const add = (raw: string) => {
		const label = raw.trim().replace(/\s+/g, ' ');
		if (!label || areas.some((a) => areaKey(a) === areaKey(label))) return;
		const other = elsewhere.get(areaKey(label));
		if (other) return toastError(`${label} is already in ${other}.`);
		setAreas((a) => [...a, label]);
		setText('');
	};
	const submit = async () => {
		try {
			const r = (await save({ businessUnitId: unit.id, areas }).unwrap()).data;
			toastSuccess(`${unit.name}'s locations saved${r.customers.placed ? `. ${r.customers.placed} customer(s) placed in it` : ''}`);
			onClose();
		} catch (e) {
			toastError(orgErrorMessage(e));
		}
	};
	return (
		<Sheet visible onClose={onClose} title={`${unit.name} · ${region.name}`} maxHeight="95%">
			<View style={{ padding: 16, gap: 12 }}>
				<Text tone="secondary" size={13}>
					Customers whose state, city or address matches one of these are placed in <Text weight="semibold" size={13}>{unit.name}</Text>. A named area (e.g. Ikeja) beats a whole state, and a location can be in another state (e.g. Ifo, Ogun).
				</Text>
				<Text weight="medium" size={13}>
					Locations ({areas.length})
				</Text>
				<View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 6 }}>
					{areas.length === 0 ? (
						<Text tone="tertiary" size={13}>
							None yet. Customers here stay in {region.name} without a business unit.
						</Text>
					) : null}
					{areas.map((a) => (
						<View key={a} style={{ flexDirection: 'row', alignItems: 'center', gap: 4, paddingHorizontal: 10, paddingVertical: 5, borderRadius: 999, borderWidth: 1, borderColor: colors.brandOrange, backgroundColor: colors.brandOrangeSoft }}>
							<Text size={13}>{a}</Text>
							{isSuperAdmin ? (
								<Pressable onPress={() => setAreas((x) => x.filter((y) => y !== a))} accessibilityRole="button" accessibilityLabel={`Remove ${a}`} hitSlop={6}>
									<X size={13} color={colors.textSecondary} />
								</Pressable>
							) : null}
						</View>
					))}
				</View>
				{isSuperAdmin ? (
					<>
						<View style={{ flexDirection: 'row', alignItems: 'flex-end', gap: 8 }}>
							<View style={{ flex: 1 }}>
								<Input label="Add a location" value={text} onChangeText={setText} placeholder="e.g. Ikeja, or a state" onSubmitEditing={() => add(text)} />
							</View>
							<Button title="Add" size="sm" variant="outline" onPress={() => add(text)} />
						</View>
						{suggestions.length ? (
							<>
								<Text tone="tertiary" size={12}>
									Suggestions
								</Text>
								<View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 6 }}>
									{suggestions.slice(0, 24).map((s) => (
										<Chip key={s} on={false} label={`+ ${s}`} onPress={() => add(s)} />
									))}
								</View>
							</>
						) : null}
						<Button title="Save locations" loading={isLoading} disabled={!changed} onPress={submit} />
					</>
				) : null}
			</View>
		</Sheet>
	);
}
