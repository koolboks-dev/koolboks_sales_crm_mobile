import React, { useEffect, useMemo, useState } from 'react';
import { Pressable, ScrollView, View } from 'react-native';
import { router, useLocalSearchParams, type Href } from 'expo-router';
import * as WebBrowser from 'expo-web-browser';
import { Check, ChevronRight, SlidersHorizontal, Users } from 'lucide-react-native';
import { useCan, usePrivilege } from '@/contexts/PrivilegeContext';
import { orgErrorMessage, useGetBusinessUnitsQuery, useGetRegionsQuery } from '@/store/services/orgApi';
import { useGetListItemsQuery } from '@/store/services/listsApi';
import { useGetAllocationSummaryQuery, useGetCustomersQuery, useGetMyStaffQuery, useGetPipelineQuery, useUpdateCustomerMutation, type Customer } from '@/store/services/customersApi';
import { useApiError } from '@/hooks/useApiError';
import { toastError, toastSuccess } from '@/lib/toast';
import { WEB_URL } from '@/config';
import { useTheme } from '@/theme/ThemeContext';
import { RADIUS } from '@/theme/tokens';
import Page, { PageHeading } from '@/components/shell/Page';
import { Card, Chip, EmptyState, Pager, SearchBox, Select, Tag } from '@/components/ui/kit';
import Skeleton from '@/components/ui/Skeleton';
import Text from '@/components/ui/Text';
import Input from '@/components/ui/Input';
import Button from '@/components/ui/Button';
import Sheet from '@/components/ui/Sheet';
import { AddToListSheet, AssignSheet, CustomerDetailSheet, CustomerFormSheet, DuplicatesSheet, StatusPill } from '@/components/features/customers/CustomerUi';

const STATES = ['Abia', 'Adamawa', 'Akwa Ibom', 'Anambra', 'Bauchi', 'Bayelsa', 'Benue', 'Borno', 'Cross River', 'Delta', 'Ebonyi', 'Edo', 'Ekiti', 'Enugu', 'FCT / Abuja', 'Gombe', 'Imo', 'Jigawa', 'Kaduna', 'Kano', 'Katsina', 'Kebbi', 'Kogi', 'Kwara', 'Lagos', 'Nasarawa', 'Niger', 'Ogun', 'Ondo', 'Osun', 'Oyo', 'Plateau', 'Rivers', 'Sokoto', 'Taraba', 'Yobe', 'Zamfara'];
const isKoolspace = (src?: string | null) => /koolspace/i.test(src ?? '');
const openWeb = (path: string) => (WEB_URL ? void WebBrowser.openBrowserAsync(`${WEB_URL}${path}`) : toastError('Set EXPO_PUBLIC_WEB_URL to open the web app.'));

/**
 * Customers and leads (web: app/sales/customers): everyone sees the customers
 * in their scope; the role decides who can add, edit, plan and allocate.
 */
export default function CustomersScreen() {
	const { colors } = useTheme();
	const params = useLocalSearchParams<{ q?: string }>();
	const { isSuperAdmin, isAdmin } = usePrivilege();
	const me = useGetMyStaffQuery(undefined, { skip: isSuperAdmin }).data?.data;
	const position = me?.profile?.position;
	const can = useCan('customers');
	const canWrite = can.create;
	const canPlan = useCan('visitLists').create;
	const isManager = isSuperAdmin || isAdmin;
	const canAllocate = isSuperAdmin || isAdmin || ['NSM', 'RSM', 'BUH', 'TELESALES_LEAD', 'CRO'].includes(position || '');
	const showBuFilter = isSuperAdmin || position === 'NSM' || position === 'RSM';
	const [queue, setQueue] = useState<'all' | 'telesales' | 'field'>('all');
	const [regionId, setRegionId] = useState('');
	const [search, setSearch] = useState(params.q ?? '');
	const [query, setQuery] = useState(params.q ?? '');
	const [categoryId, setCategoryId] = useState('');
	const [leadStatusId, setLeadStatusId] = useState('');
	const [businessUnitId, setBusinessUnitId] = useState('');
	const [stateFilter, setStateFilter] = useState('');
	const [lga, setLga] = useState('');
	const [lgaQuery, setLgaQuery] = useState('');
	const [mismatchOnly, setMismatchOnly] = useState(false);
	const [noRegion, setNoRegion] = useState(false);
	const [unassigned, setUnassigned] = useState(false);
	const [includeInactive, setIncludeInactive] = useState(false);
	const [page, setPage] = useState(1);
	const [filtersOpen, setFiltersOpen] = useState(false);
	const [editing, setEditing] = useState<Customer | 'new' | null>(null);
	const [viewing, setViewing] = useState<Customer | null>(null);
	const [viewingDuplicates, setViewingDuplicates] = useState<Customer | null>(null);
	const [selected, setSelected] = useState<Map<string, Customer>>(new Map());
	const [listing, setListing] = useState(false);
	const [assigning, setAssigning] = useState(false);
	const [updateCustomer] = useUpdateCustomerMutation();
	const canSelect = canPlan || canAllocate;
	const toggle = (c: Customer) =>
		setSelected((m) => {
			const next = new Map(m);
			if (next.has(c.id)) next.delete(c.id);
			else next.set(c.id, c);
			return next;
		});

	useEffect(() => {
		const t = setTimeout(() => (setQuery(search.trim()), setPage(1)), 300);
		return () => clearTimeout(t);
	}, [search]);
	useEffect(() => {
		const t = setTimeout(() => (setLgaQuery(lga.trim()), setPage(1)), 300);
		return () => clearTimeout(t);
	}, [lga]);

	const categories = useGetListItemsQuery({ list: 'customer-categories' }).data?.data ?? [];
	const statuses = useGetListItemsQuery({ list: 'lead-statuses' }).data?.data ?? [];
	const bus = useGetBusinessUnitsQuery(undefined, { skip: !showBuFilter }).data?.data ?? [];
	const regions = useGetRegionsQuery(undefined, { skip: !showBuFilter }).data?.data ?? [];
	const allocSummary = useGetAllocationSummaryQuery(undefined, { skip: !canAllocate }).data?.data;
	const { data, isLoading, isFetching, isError, error, refetch } = useGetCustomersQuery({
		search: query || undefined,
		categoryId: categoryId || undefined,
		leadStatusId: leadStatusId || undefined,
		regionId: regionId || undefined,
		businessUnitId: businessUnitId || undefined,
		state: stateFilter || undefined,
		lga: lgaQuery || undefined,
		mismatch: mismatchOnly || undefined,
		noRegion: noRegion || undefined,
		queue: queue === 'all' ? undefined : queue,
		unassigned,
		includeInactive,
		page,
		limit: 25,
	});
	useApiError(isError, error, "Couldn't load customers.");
	const rows = useMemo(() => data?.data ?? [], [data]);
	const pipeline = useGetPipelineQuery({ categoryId: categoryId || undefined, businessUnitId: businessUnitId || undefined }).data;
	const total = data?.pagination.total ?? 0;
	const filtered = Boolean(query || categoryId || leadStatusId || businessUnitId || regionId || stateFilter || lgaQuery || mismatchOnly || noRegion || queue !== 'all' || unassigned);
	const filterCount = [categoryId, leadStatusId, businessUnitId, regionId, stateFilter, lgaQuery, mismatchOnly, noRegion, unassigned, includeInactive].filter(Boolean).length;
	const reset = <T,>(fn: (v: T) => void) => (v: T) => (fn(v), setPage(1));

	const moveToLocation = async (c: Customer) => {
		const t = c.locationSuggestion;
		if (!t) return;
		try {
			await updateCustomer({ id: c.id, regionId: t.regionId, businessUnitId: t.businessUnitId, placementReason: 'Moved to match their location' }).unwrap();
			toastSuccess(`${c.name} moved to ${[t.regionName, t.businessUnitName].filter(Boolean).join(' › ')}`);
		} catch (e) {
			toastError(orgErrorMessage(e));
		}
	};

	const queueBtn = (v: typeof queue, label: string, count?: number) => {
		const on = queue === v;
		const tint = v === 'telesales' ? colors.brandOrange : v === 'field' ? '#2563EB' : colors.primary;
		return (
			<Pressable key={v} onPress={() => (setQueue(v), setPage(1))} accessibilityRole="tab" accessibilityState={{ selected: on }} style={{ flexDirection: 'row', alignItems: 'center', gap: 6, paddingHorizontal: 12, paddingVertical: 8, borderRadius: 999, borderWidth: 1, borderColor: on ? tint : colors.border, backgroundColor: on ? tint : colors.surface }}>
				<Text weight={on ? 'semibold' : 'medium'} size={13} style={{ color: on ? (v === 'all' ? colors.onPrimary : '#FFFFFF') : colors.textSecondary }}>
					{label}
				</Text>
				{count != null ? (
					<Text weight="bold" size={12} style={{ color: on ? (v === 'all' ? colors.onPrimary : '#FFFFFF') : colors.textTertiary }}>
						{count}
					</Text>
				) : null}
			</Pressable>
		);
	};

	return (
		<Page>
			<PageHeading title="Customers" subtitle="Businesses your team visits and calls, and the leads they're working on." />
			<View style={{ gap: 14 }}>
				<View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
					{canWrite ? <Button title="Add customer" size="sm" onPress={() => setEditing('new')} /> : null}
					{canWrite ? <Button title="Prospect" size="sm" variant="outline" onPress={() => router.push('/sales/add-prospect' as Href)} /> : null}
					{canWrite ? <Button title="Upload sheet" size="sm" variant="outline" onPress={() => openWeb('/sales/customers')} /> : null}
					{canAllocate ? <Button title="Lead Allocation" size="sm" variant="outline" onPress={() => openWeb('/sales/customers')} /> : null}
					{isSuperAdmin ? <Button title="Regionalize" size="sm" variant="outline" onPress={() => openWeb('/sales/customers')} /> : null}
				</View>

				<ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 8 }}>
					{queueBtn('all', 'All Customers')}
					{queueBtn('telesales', 'Telesales Queue (With Phone)', allocSummary?.telesales.totalWithPhone)}
					{queueBtn('field', 'Field Queue (Without Phone / Regional)', allocSummary?.field.totalWithoutPhone)}
				</ScrollView>

				<View style={{ flexDirection: 'row', gap: 8, alignItems: 'center' }}>
					<View style={{ flex: 1 }}>
						<SearchBox value={search} onChangeText={setSearch} placeholder="Search name, phone, contact, code or address" />
					</View>
					<Pressable onPress={() => setFiltersOpen(true)} accessibilityRole="button" accessibilityLabel={`Filters${filterCount ? `, ${filterCount} on` : ''}`} style={{ height: 46, paddingHorizontal: 12, flexDirection: 'row', alignItems: 'center', gap: 6, borderRadius: RADIUS, borderWidth: 1, borderColor: filterCount ? colors.brandOrange : colors.border, backgroundColor: filterCount ? colors.brandOrangeSoft : colors.surface }}>
						<SlidersHorizontal size={18} color={colors.textSecondary} />
						{filterCount ? (
							<Text weight="bold" size={12} tone="orange">
								{filterCount}
							</Text>
						) : null}
					</Pressable>
				</View>

				{pipeline && pipeline.data.length > 0 ? (
					<ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 8 }}>
						{pipeline.data.map((ps) => {
							const on = leadStatusId === ps.id;
							return (
								<Pressable key={ps.id} onPress={() => (setLeadStatusId(on ? '' : ps.id), setPage(1))} accessibilityRole="button" accessibilityState={{ selected: on }} style={{ minWidth: 92, padding: 10, borderRadius: RADIUS, borderWidth: 1, borderColor: on ? colors.brandOrange : colors.border, backgroundColor: on ? colors.brandOrangeSoft : colors.surface }}>
									<Text tone="secondary" size={12} numberOfLines={1}>
										{ps.name}
									</Text>
									<Text weight="bold" size={18} style={{ color: on || ps.stage === 'won' ? colors.brandOrangeText : colors.textPrimary }}>
										{ps.count}
									</Text>
								</Pressable>
							);
						})}
					</ScrollView>
				) : null}

				<View style={{ flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', gap: 8 }}>
					<Text tone="tertiary" size={13} style={{ flex: 1 }}>
						{total} customer{total === 1 ? '' : 's'}
					</Text>
					{selected.size > 0 ? (
						<>
							<Text weight="medium" size={13}>
								{selected.size} selected
							</Text>
							<Button title="Clear" size="sm" variant="ghost" onPress={() => setSelected(new Map())} />
							{canAllocate ? <Button title={`Assign (${selected.size})`} size="sm" variant="outline" onPress={() => setAssigning(true)} /> : null}
							{canPlan ? <Button title="Add to visit list" size="sm" onPress={() => setListing(true)} /> : null}
						</>
					) : null}
				</View>

				<Card style={{ opacity: isFetching && !isLoading ? 0.7 : 1 }}>
					{isError ? (
						<EmptyState icon={Users} title="Customers aren't available" message="Check your connection and try again." action={<Button title="Try again" variant="outline" onPress={() => refetch()} />} />
					) : isLoading ? (
						<View style={{ padding: 16, gap: 12 }}>
							{[0, 1, 2, 3].map((i) => (
								<Skeleton key={i} style={{ height: 56 }} />
							))}
						</View>
					) : rows.length === 0 ? (
						<EmptyState
							icon={Users}
							title={filtered ? 'No customers match' : 'No customers yet'}
							message={filtered ? 'Try a different search or clear the filters.' : canWrite ? 'Add customers one by one, or upload a sheet on the web.' : 'Customers assigned to you will show up here.'}
							action={!filtered && canWrite ? <Button title="Add customer" onPress={() => setEditing('new')} /> : undefined}
						/>
					) : (
						rows.map((c, i) => {
							const on = selected.has(c.id);
							return (
								<View key={c.id} style={{ flexDirection: 'row', alignItems: 'flex-start', borderTopWidth: i ? 1 : 0, borderTopColor: colors.border, opacity: c.isActive ? 1 : 0.6 }}>
									{canSelect ? (
										<Pressable disabled={!c.isActive} onPress={() => toggle(c)} accessibilityRole="checkbox" accessibilityState={{ checked: on, disabled: !c.isActive }} accessibilityLabel={`Select ${c.name}`} style={{ paddingLeft: 14, paddingTop: 16, paddingRight: 4 }}>
											<View style={{ width: 20, height: 20, borderRadius: 4, borderWidth: 1.5, borderColor: on ? colors.primary : colors.borderStrong, backgroundColor: on ? colors.primary : 'transparent', alignItems: 'center', justifyContent: 'center' }}>
												{on ? <Check size={13} color={colors.onPrimary} strokeWidth={3} /> : null}
											</View>
										</Pressable>
									) : null}
									<Pressable onPress={() => setViewing(c)} accessibilityRole="button" style={({ pressed }) => ({ flex: 1, flexDirection: 'row', alignItems: 'center', gap: 8, padding: 14, backgroundColor: pressed ? colors.background : 'transparent' })}>
										<View style={{ flex: 1, gap: 3 }}>
											<View style={{ flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', gap: 6 }}>
												<Text weight="semibold" size={14} style={{ flexShrink: 1 }}>
													{c.name}
												</Text>
												<StatusPill customer={c} />
												{c.hasDuplicates ? (
													<Pressable onPress={() => setViewingDuplicates(c)} accessibilityRole="button" hitSlop={6}>
														<Tag text="Duplicate" tone="warn" />
													</Pressable>
												) : null}
												{isKoolspace(c.leadSource) ? <Tag text="KoolSpace" tone="ok" /> : null}
												{!c.isActive ? <Tag text="Deactivated" /> : null}
											</View>
											<Text tone="tertiary" size={12}>
												{[c.category?.name, c.state || c.businessUnit?.name, c.assignedAgent?.name ?? 'Unassigned'].filter(Boolean).join(' · ')}
											</Text>
											<Text tone="tertiary" size={12}>
												{c.region ? [c.region.name, c.businessUnit?.name].filter(Boolean).join(' › ') : 'No region yet'}
												{c.responsibleManager ? ` · ${c.responsibleManager.name}` : ''}
											</Text>
											{c.locationSuggestion ? (
												<View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
													<Text size={12} style={{ color: '#d97706', flexShrink: 1 }}>
														Location says {[c.locationSuggestion.regionName, c.locationSuggestion.businessUnitName].filter(Boolean).join(' › ')}
													</Text>
													{canWrite ? (
														<Text tone="orange" weight="semibold" size={12} onPress={() => void moveToLocation(c)}>
															Move
														</Text>
													) : null}
												</View>
											) : null}
											{c.phone || c.address ? (
												<Text tone="secondary" size={12} numberOfLines={1}>
													{[c.phone, c.address].filter(Boolean).join(' · ')}
												</Text>
											) : null}
										</View>
										<ChevronRight size={18} color={colors.textTertiary} />
									</Pressable>
								</View>
							);
						})
					)}
				</Card>
				<Pager page={page} pages={data?.pagination.totalPages ?? 1} onChange={setPage} />
			</View>

			<Sheet visible={filtersOpen} onClose={() => setFiltersOpen(false)} title="Filters">
				<View style={{ padding: 16, gap: 14 }}>
					<Select label="Category" options={[{ value: '', label: 'All categories' }, ...categories.map((c) => ({ value: c.id, label: c.name }))]} value={categoryId} onChange={reset(setCategoryId)} />
					<Select label="Lead status" options={[{ value: '', label: 'All statuses' }, ...statuses.map((s) => ({ value: s.id, label: s.name }))]} value={leadStatusId} onChange={reset(setLeadStatusId)} />
					{showBuFilter ? <Select label="Region" options={[{ value: '', label: 'All regions' }, ...regions.map((r) => ({ value: r.id, label: `${r.name} (${r.code})` }))]} value={regionId} onChange={reset(setRegionId)} /> : null}
					<Select label="State" options={[{ value: '', label: 'All states' }, ...STATES.map((s) => ({ value: s, label: s }))]} value={stateFilter} onChange={reset(setStateFilter)} />
					<Input label="LGA" value={lga} onChangeText={setLga} placeholder="e.g. Alimosho" />
					{showBuFilter ? <Select label="Business unit" options={[{ value: '', label: 'All business units' }, ...bus.map((b) => ({ value: b.id, label: `${b.name} (${b.code})` }))]} value={businessUnitId} onChange={reset(setBusinessUnitId)} /> : null}
					<View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
						{isManager ? <Chip on={unassigned} onPress={() => reset(setUnassigned)(!unassigned)} label="Only unassigned" /> : null}
						{isManager ? <Chip on={mismatchOnly} onPress={() => reset(setMismatchOnly)(!mismatchOnly)} label="Location doesn't match region" /> : null}
						{isSuperAdmin ? <Chip on={noRegion} onPress={() => reset(setNoRegion)(!noRegion)} label="No region yet" /> : null}
						<Chip on={includeInactive} onPress={() => reset(setIncludeInactive)(!includeInactive)} label="Show deactivated" />
					</View>
					<View style={{ flexDirection: 'row', gap: 12 }}>
						<Button
							title="Clear all"
							variant="outline"
							style={{ flex: 1 }}
							onPress={() => {
								setCategoryId('');
								setLeadStatusId('');
								setRegionId('');
								setStateFilter('');
								setLga('');
								setBusinessUnitId('');
								setUnassigned(false);
								setMismatchOnly(false);
								setNoRegion(false);
								setIncludeInactive(false);
								setPage(1);
							}}
						/>
						<Button title="Show results" style={{ flex: 1 }} onPress={() => setFiltersOpen(false)} />
					</View>
				</View>
			</Sheet>

			{viewing ? <CustomerDetailSheet customer={viewing} canEdit={can.edit} isAgent={!isManager} onClose={() => setViewing(null)} onEdit={() => (setEditing(viewing), setViewing(null))} /> : null}
			{editing ? <CustomerFormSheet customer={editing === 'new' ? undefined : editing} onClose={() => setEditing(null)} /> : null}
			{viewingDuplicates ? <DuplicatesSheet customerId={viewingDuplicates.id} onClose={() => setViewingDuplicates(null)} /> : null}
			{listing ? <AddToListSheet customers={[...selected.values()]} onClose={() => setListing(false)} onDone={() => (setListing(false), setSelected(new Map()))} /> : null}
			{assigning ? <AssignSheet customers={[...selected.values()]} onClose={() => setAssigning(false)} onDone={() => (setAssigning(false), setSelected(new Map()))} /> : null}
		</Page>
	);
}
