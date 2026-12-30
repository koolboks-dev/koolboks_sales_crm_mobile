import React, { useMemo, useState } from 'react';
import { Pressable, View } from 'react-native';
import { router, type Href } from 'expo-router';
import { AlertTriangle, Check, ChevronDown, ChevronRight, Network, UserRound } from 'lucide-react-native';
import { usePrivilege } from '@/contexts/PrivilegeContext';
import { useApiError } from '@/hooks/useApiError';
import { toastError, toastSuccess } from '@/lib/toast';
import { shareSheet } from '@/lib/exportSheet';
import { orgErrorMessage, useGetBusinessUnitsQuery, useGetRegionsQuery } from '@/store/services/orgApi';
import { useGetOrgChartQuery, useGetStaffListQuery, useMoveStaffMutation } from '@/store/services/staffApi';
import { LINE_MANAGER_POSITIONS } from '@/store/services/managerApi';
import { buildOrgTree, matchingIds, type OrgNode, type OrgPerson } from '@/utils/orgTree';
import { useTheme } from '@/theme/ThemeContext';
import Page, { PageHeading } from '@/components/shell/Page';
import { Card, Chip, EmptyState, SearchBox, Segmented, Select, Tag } from '@/components/ui/kit';
import Skeleton from '@/components/ui/Skeleton';
import Text from '@/components/ui/Text';
import Button from '@/components/ui/Button';
import Sheet from '@/components/ui/Sheet';

// The web's app/sales/org-chart (also /sales/reporting-to): who reports to
// whom across Sales. The web's zoomable canvas is a folding tree on a phone;
// the List view is the web's "matrix" with bulk line-manager moves.

const NONE = '__none';
const place = (p: OrgPerson) => p.businessUnit?.name ?? p.region?.name ?? (['NSM', 'CRO'].includes(p.position) ? 'National' : null);

export default function OrgChartScreen() {
	const { colors } = useTheme();
	const { isSuperAdmin, isAdmin } = usePrivilege();
	const canManage = Boolean(isAdmin || isSuperAdmin);
	const [viewMode, setViewMode] = useState<'tree' | 'matrix'>('tree');
	const [regionId, setRegionId] = useState('');
	const [businessUnitId, setBusinessUnitId] = useState('');
	const [includeInactive, setIncludeInactive] = useState(false);
	const [search, setSearch] = useState('');
	const [moving, setMoving] = useState<OrgPerson[] | null>(null);
	const [selectedIds, setSelectedIds] = useState<Set<string>>(() => new Set());
	const [collapsed, setCollapsed] = useState<Set<string>>(() => new Set());
	const { data, isLoading, isError, error, refetch } = useGetOrgChartQuery({ regionId: regionId || undefined, businessUnitId: businessUnitId || undefined, includeInactive });
	const regions = useGetRegionsQuery().data?.data ?? [];
	const bus = useGetBusinessUnitsQuery(regionId ? { regionId } : undefined).data?.data ?? [];
	const allPeople = useMemo(() => (data?.data ?? []) as OrgPerson[], [data]);
	const roots = useMemo(() => buildOrgTree(allPeople), [allPeople]);
	const term = search.trim().toLowerCase();
	const matches = useMemo(() => (term ? matchingIds(roots, term) : null), [roots, term]);
	const stats = useMemo(() => ({ total: allPeople.length, managers: new Set(allPeople.map((p) => p.managerId).filter(Boolean)).size, noManager: roots.filter((r) => r.rootReason === 'noManager').length }), [allPeople, roots]);
	const status = (error as { status?: number })?.status;
	useApiError(isError && status !== 403, error, "Couldn't load reporting lines.");
	const managerName = useMemo(() => new Map(allPeople.map((p) => [p.id, p.name])), [allPeople]);
	const listPeople = term ? allPeople.filter((p) => p.name.toLowerCase().includes(term) || (p.employeeCode ?? '').toLowerCase().includes(term) || p.positionLabel.toLowerCase().includes(term)) : allPeople;
	const toggle = (set: React.Dispatch<React.SetStateAction<Set<string>>>, id: string) =>
		set((prev) => {
			const next = new Set(prev);
			if (next.has(id)) next.delete(id);
			else next.add(id);
			return next;
		});
	const exportChart = () => {
		const rows: unknown[][] = [];
		const walk = (n: OrgNode, depth: number, manager: string) => {
			rows.push([`${'  '.repeat(depth)}${n.person.name}`, n.person.positionLabel, place(n.person) ?? '', n.person.employeeCode ?? '', manager, n.teamSize, n.person.isActive ? 'Yes' : 'No']);
			n.children.forEach((c) => walk(c, depth + 1, n.person.name));
		};
		roots.forEach((r) => walk(r, 0, ''));
		void shareSheet('sales-org-chart', ['Name', 'Position', 'Location', 'Code', 'Reports to', 'Team size', 'Active'], rows);
	};
	const renderNode = (n: OrgNode, depth: number): React.ReactNode => {
		if (matches && !matches.has(n.person.id)) return null;
		const open = matches ? true : !collapsed.has(n.person.id);
		const p = n.person;
		return (
			<View key={p.id}>
				<View style={{ flexDirection: 'row', alignItems: 'center', gap: 6, paddingVertical: 8, paddingRight: 8, paddingLeft: 8 + Math.min(depth, 6) * 16, borderTopWidth: 1, borderTopColor: colors.border, opacity: p.isActive ? 1 : 0.55 }}>
					{n.children.length ? (
						<Pressable onPress={() => toggle(setCollapsed, p.id)} accessibilityRole="button" accessibilityLabel={`${open ? 'Hide' : 'Show'} ${p.name}'s team`} hitSlop={8} style={{ padding: 2 }}>
							{open ? <ChevronDown size={16} color={colors.textSecondary} /> : <ChevronRight size={16} color={colors.textSecondary} />}
						</Pressable>
					) : (
						<View style={{ width: 20 }} />
					)}
					<View style={{ flex: 1, gap: 2 }}>
						<Text weight="semibold" size={14}>
							{p.name}
						</Text>
						<Text tone="secondary" size={12}>
							{[p.positionLabel, place(p), p.employeeCode].filter(Boolean).join(' · ')}
							{n.children.length ? ` · team of ${n.teamSize}` : ''}
						</Text>
						{n.rootReason === 'noManager' ? (
							<View style={{ flexDirection: 'row' }}>
								<Tag text="No line manager" tone="warn" />
							</View>
						) : null}
					</View>
					{canManage ? <Button title="Change" size="sm" variant="ghost" onPress={() => setMoving([p])} /> : null}
				</View>
				{open ? n.children.map((c) => renderNode(c, depth + 1)) : null}
			</View>
		);
	};
	return (
		<Page>
			<PageHeading title="Organization Chart" subtitle="Interactive reporting hierarchy: who reports to whom across Sales." />
			<View style={{ gap: 12 }}>
				<View style={{ flexDirection: 'row', gap: 12 }}>
					<Select style={{ flex: 1 }} label="Region" options={[{ value: '', label: 'All regions' }, ...regions.map((r) => ({ value: r.id, label: r.name }))]} value={regionId} onChange={(v) => (setRegionId(v), setBusinessUnitId(''))} />
					<Select style={{ flex: 1 }} label="Business unit" options={[{ value: '', label: 'All business units' }, ...bus.map((b) => ({ value: b.id, label: b.name }))]} value={businessUnitId} onChange={setBusinessUnitId} />
				</View>
				<View style={{ flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', gap: 8 }}>
					<Segmented label="View" size="sm" value={viewMode} onChange={setViewMode} options={[{ value: 'tree', label: 'Chart' }, { value: 'matrix', label: 'List' }]} />
					<Chip on={includeInactive} onPress={() => setIncludeInactive(!includeInactive)} label="Show inactive" />
					{roots.length ? <Button title="Export" size="sm" variant="outline" onPress={exportChart} /> : null}
				</View>
				<SearchBox value={search} onChangeText={setSearch} placeholder="Search by name, position or code" />
				{isSuperAdmin && (data?.unplaced ?? 0) > 0 ? (
					<Pressable onPress={() => router.push('/sales/team-members' as Href)} accessibilityRole="link" style={{ padding: 12, borderRadius: 10, backgroundColor: colors.brandOrangeSoft }}>
						<Text size={13}>
							{data?.unplaced} active team member{data?.unplaced === 1 ? ' has' : 's have'} no position yet and {data?.unplaced === 1 ? "isn't" : "aren't"} placed. Give them a position on <Text size={13} weight="semibold" style={{ color: colors.brandOrangeText }}>Team Members</Text> to assign their reporting line.
						</Text>
					</Pressable>
				) : null}
				{isLoading ? (
					<Skeleton style={{ height: 320 }} />
				) : isError ? (
					status === 403 ? (
						<EmptyState icon={UserRound} title="Managers only" message="The org chart is for managers and the Super Admin." />
					) : (
						<EmptyState icon={Network} title="Org chart unavailable" message="It couldn't be loaded just now. Try again in a moment." action={<Button title="Try again" variant="outline" onPress={() => refetch()} />} />
					)
				) : roots.length === 0 ? (
					<EmptyState icon={Network} title="Nobody placed yet" message={regionId || businessUnitId ? 'No one is placed in this region or business unit.' : 'Give people a position and line manager, then the reporting lines appear here.'} />
				) : viewMode === 'tree' ? (
					<>
						<Text tone="secondary" size={12}>
							{stats.total} {stats.total === 1 ? 'person' : 'people'} · {stats.managers} line manager{stats.managers === 1 ? '' : 's'}
							{stats.noManager > 0 ? <Text size={12} style={{ color: colors.brandOrangeText }}>{` · ${stats.noManager} without a line manager`}</Text> : null}
						</Text>
						<Card style={{ overflow: 'hidden' }}>{roots.map((r) => renderNode(r, 0))}</Card>
					</>
				) : (
					<>
						{selectedIds.size > 0 ? (
							<View style={{ flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', gap: 8, padding: 10, borderRadius: 10, backgroundColor: colors.brandOrangeSoft }}>
								<Text weight="semibold" size={13} style={{ flex: 1 }}>
									{selectedIds.size} team member{selectedIds.size === 1 ? '' : 's'} selected
								</Text>
								<Button title="Deselect All" size="sm" variant="outline" onPress={() => setSelectedIds(new Set())} />
								{canManage ? <Button title={`Move to Line Manager (${selectedIds.size})`} size="sm" onPress={() => setMoving(allPeople.filter((p) => selectedIds.has(p.id)))} /> : null}
							</View>
						) : null}
						{listPeople.length ? (
							<Button title={selectedIds.size === listPeople.length ? 'Deselect everyone shown' : 'Select everyone shown'} size="sm" variant="ghost" onPress={() => setSelectedIds(selectedIds.size === listPeople.length ? new Set() : new Set(listPeople.map((p) => p.id)))} />
						) : null}
						<Card>
							{listPeople.length === 0 ? (
								<EmptyState icon={UserRound} title="No staff found" message="Try adjusting your search or filters." />
							) : (
								listPeople.map((p, i) => {
									const on = selectedIds.has(p.id);
									const mgr = p.managerId ? managerName.get(p.managerId) : null;
									return (
										<View key={p.id} style={{ flexDirection: 'row', alignItems: 'center', gap: 10, padding: 12, borderTopWidth: i ? 1 : 0, borderTopColor: colors.border, backgroundColor: on ? colors.brandOrangeSoft : undefined }}>
											<Pressable onPress={() => toggle(setSelectedIds, p.id)} accessibilityRole="checkbox" accessibilityState={{ checked: on }} accessibilityLabel={`Select ${p.name}`} hitSlop={6}>
												<View style={{ width: 20, height: 20, borderRadius: 4, borderWidth: 1.5, borderColor: on ? colors.primary : colors.borderStrong, backgroundColor: on ? colors.primary : 'transparent', alignItems: 'center', justifyContent: 'center' }}>{on ? <Check size={13} color={colors.onPrimary} strokeWidth={3} /> : null}</View>
											</Pressable>
											<View style={{ flex: 1, gap: 3 }}>
												<Text weight="semibold" size={14}>
													{p.name}
												</Text>
												<Text tone="secondary" size={12}>
													{[p.positionLabel, p.businessUnit?.name ? `${p.businessUnit.name} (BU)` : p.region?.name ? `${p.region.name} (Region)` : 'National', p.employeeCode ? `Code: ${p.employeeCode}` : null].filter(Boolean).join(' · ')}
												</Text>
												{mgr ? (
													<Text size={12}>Reports to {mgr}</Text>
												) : (
													<View style={{ flexDirection: 'row', alignItems: 'center', gap: 4 }}>
														<AlertTriangle size={12} color={colors.brandOrangeText} />
														<Text size={12} style={{ color: colors.brandOrangeText }}>
															No Line Manager
														</Text>
													</View>
												)}
											</View>
											{canManage ? <Button title="Change" size="sm" variant="outline" onPress={() => setMoving([p])} /> : null}
										</View>
									);
								})
							)}
						</Card>
					</>
				)}
			</View>
			{moving ? <ChangeLineManagerSheet people={moving} allStaff={allPeople} onClose={() => setMoving(null)} onDone={() => (setMoving(null), setSelectedIds(new Set()), void refetch())} /> : null}
		</Page>
	);
}

function ChangeLineManagerSheet({ people, allStaff, onClose, onDone }: { people: OrgPerson[]; allStaff: OrgPerson[]; onClose: () => void; onDone: () => void }) {
	const staffList = useGetStaffListQuery({ limit: 200 }).data?.data;
	const [newManagerId, setNewManagerId] = useState('');
	const [alignLocation, setAlignLocation] = useState(true);
	const [move, { isLoading }] = useMoveStaffMutation();
	const movingIds = new Set(people.map((p) => p.id));
	const pool = staffList?.length
		? staffList.map((s) => ({ id: s.id, name: s.name, position: s.profile?.position, positionLabel: s.profile?.positionLabel, businessUnit: s.profile?.businessUnit ?? null, region: s.profile?.region ?? null }))
		: allStaff.map((p) => ({ id: p.id, name: p.name, position: p.position, positionLabel: p.positionLabel, businessUnit: p.businessUnit, region: p.region }));
	const eligible = pool.filter((m) => !movingIds.has(m.id) && m.position && LINE_MANAGER_POSITIONS.includes(m.position as never));
	const target = newManagerId && newManagerId !== NONE ? eligible.find((m) => m.id === newManagerId) : null;
	const save = async () => {
		if (!newManagerId) return toastError('Please choose a line manager or select "No Line Manager"');
		try {
			const r = await move({ ids: people.map((p) => p.id), managerId: newManagerId === NONE ? null : newManagerId, ...(alignLocation && target?.businessUnit?.id ? { businessUnitId: target.businessUnit.id } : {}) }).unwrap();
			if (r.data.failed.length) toastError(`${r.data.failed.length} not reassigned: ${r.data.failed.map((f) => `${f.name ?? 'Staff'} (${f.message})`).join('; ')}`);
			if (r.data.moved > 0) {
				const mgr = target ? target.name : 'No manager (unassigned)';
				toastSuccess(people.length === 1 ? `${people[0]!.name} now reports to ${mgr}` : `${r.data.moved} staff members now report to ${mgr}`);
			}
			onDone();
		} catch (error) {
			toastError(orgErrorMessage(error));
		}
	};
	return (
		<Sheet visible onClose={onClose} title={people.length > 1 ? `Reassign Line Manager (${people.length} staff)` : `Change Line Manager for ${people[0]?.name}`}>
			<View style={{ padding: 16, gap: 14 }}>
				<View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 6 }}>
					{people.map((p) => (
						<Tag key={p.id} text={`${p.name} · ${p.positionLabel}`} />
					))}
				</View>
				<Select label="Reports To (Line Manager)" placeholder="Select a line manager" options={[{ value: NONE, label: '— No Line Manager (Remove manager) —' }, ...eligible.map((m) => ({ value: m.id, label: `${m.name} · ${m.positionLabel}${m.region ? ` (${m.region.name})` : ''}` }))]} value={newManagerId} onChange={setNewManagerId} />
				<Text tone="tertiary" size={12}>
					Only placed staff with manager positions (CRO, NSM, RSM, BUH, Channel Leads) can be assigned as line managers.
				</Text>
				{target?.businessUnit ? (
					<View style={{ flexDirection: 'row' }}>
						<Chip on={alignLocation} onPress={() => setAlignLocation(!alignLocation)} label={`Also align business unit to manager's BU (${target.businessUnit.name})`} />
					</View>
				) : null}
				<Button title={isLoading ? 'Updating Reporting Line…' : 'Save Line Manager'} loading={isLoading} disabled={!newManagerId} onPress={save} />
			</View>
		</Sheet>
	);
}
