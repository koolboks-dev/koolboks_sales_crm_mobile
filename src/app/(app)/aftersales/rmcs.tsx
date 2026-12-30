import React, { useState } from 'react';
import { Pressable, View } from 'react-native';
import { Plus, Trash2 } from 'lucide-react-native';
import { usePrivilege } from '@/contexts/PrivilegeContext';
import { useApiError } from '@/hooks/useApiError';
import { useGetRmcsQuery, useSaveRmcsMutation, type AfterSalesRmc } from '@/store/services/aftersalesApi';
import { apiErrorMessage, toastError, toastSuccess } from '@/lib/toast';
import { useTheme } from '@/theme/ThemeContext';
import Page, { PageHeading } from '@/components/shell/Page';
import { AccessRestricted } from '@/components/ui/StatePanel';
import { Card, EmptyState, Segmented, Select } from '@/components/ui/kit';
import Button from '@/components/ui/Button';
import Input from '@/components/ui/Input';
import Skeleton from '@/components/ui/Skeleton';
import Text from '@/components/ui/Text';
import { Picks } from '@/components/features/aftersales/AfterSalesUi';

const low = (s: string | null | undefined) => (s ?? '').trim().toLowerCase();
const same = (a: string | null | undefined, b: string | null | undefined) => Boolean(low(a)) && low(a) === low(b);
const has = (list: string[], x: string) => list.some((y) => same(y, x));
/** An RMC as loaded (one saved before regions were a list has just region). */
const fromApi = (r: AfterSalesRmc): AfterSalesRmc => ({ ...r, regions: r.regions?.length ? r.regions : r.region ? [r.region] : [] });
const TYPED = '__typed__';

/**
 * RMCs and regions (web: app/aftersales/rmcs): the regions list, each RMC with the regions they cover,
 * and who does installation tasks (Modified By on the Maintenance sheet sets the Task Type). One Save keeps all.
 */
export default function Rmcs() {
	const { colors } = useTheme();
	const { canAccess } = usePrivilege();
	const canView = canAccess('engineers', 'view');
	const canEdit = canAccess('engineers', 'edit');
	const { data, isLoading, isError, error } = useGetRmcsQuery(undefined, { skip: !canView });
	useApiError(isError, error, "Couldn't load the RMCs.");
	const [save, { isLoading: saving }] = useSaveRmcsMutation();
	const [rows, setRows] = useState<AfterSalesRmc[] | null>(null);
	const [installers, setInstallers] = useState<string[] | null>(null);
	const [regions, setRegions] = useState<string[] | null>(null);
	const [typing, setTyping] = useState<number | null>(null);
	const [tab, setTab] = useState<'rmcs' | 'regions'>('rmcs');
	// First load: the saved lists become the ones being edited.
	if (data && rows === null) setRows(data.data.rmcs.map(fromApi));
	if (data && installers === null) setInstallers(data.data.installationPeople);
	if (data && regions === null) setRegions(data.data.regions);
	if (!canView) return <AccessRestricted />;
	const d = data?.data;
	const list = rows ?? [];
	const people = d?.people ?? [];
	const set = (i: number, patch: Partial<AfterSalesRmc>) => setRows((cur) => (cur ?? []).map((r, k) => (k === i ? { ...r, ...patch } : r)));
	const regionList = regions ?? [];
	const cleanRegions = regionList.map((g) => g.trim().replace(/\s+/g, ' ')).filter(Boolean);
	const key = (l: AfterSalesRmc[], p: string[], g: string[]) => JSON.stringify([l.map((r) => [r.name.trim(), r.regions, r.memberId ?? null]), p, g]);
	const dirty = Boolean(d) && key(list, installers ?? [], regionList) !== key(d!.rmcs.map(fromApi), d!.installationPeople, d!.regions);
	/** A region renamed (or removed: to ''): the RMCs that have it follow. */
	const moveRegion = (was: string, to: string) => {
		if (!low(was)) return;
		const swap = (gs: string[]) => gs.map((g) => (same(g, was) ? to.trim() : g)).filter(Boolean);
		setRows((cur) =>
			(cur ?? []).map((r) => {
				const regs = swap(r.regions);
				return { ...r, regions: regs, region: regs[0] ?? '' };
			}),
		);
	};
	const submit = async () => {
		if (!cleanRegions.length) return toastError('Keep at least one region');
		if (new Set(cleanRegions.map(low)).size !== cleanRegions.length) return toastError('The same region is in the list twice');
		const active = list.filter((r) => r.name.trim() || r.regions.length);
		if (active.some((r) => !r.name.trim())) return toastError('Pick a name for every RMC, or remove the empty line');
		const noRegion = active.find((r) => !r.regions.length);
		if (noRegion) return toastError(`Pick at least one region for ${noRegion.name.trim()}`);
		for (const r of active) {
			const gone = r.regions.find((g) => !has(cleanRegions, g));
			if (gone) return toastError(`${r.name.trim()} covers ${gone}, which isn't in the regions any more: take it off their regions`);
		}
		const names = active.map((r) => low(r.name));
		if (new Set(names).size !== names.length) return toastError('The same RMC is in the list twice');
		try {
			const r = await save({ regions: cleanRegions, rmcs: active.map((x) => ({ name: x.name.trim(), memberId: x.memberId, regions: x.regions.map((g) => g.trim()) })), installationPeople: installers ?? [] }).unwrap();
			setRows(r.data.rmcs.map(fromApi));
			setInstallers(r.data.installationPeople);
			setRegions(r.data.regions);
			toastSuccess('Saved. Every region dropdown and the Maintenance sheet use them now.');
		} catch (e) {
			toastError(apiErrorMessage(e));
		}
	};
	const loading = isLoading || rows === null || installers === null || regions === null;
	const remove = (label: string, onPress: () => void) => (
		<Pressable onPress={onPress} accessibilityRole="button" accessibilityLabel={`Remove ${label}`} hitSlop={8} style={{ width: 44, height: 44, alignItems: 'center', justifyContent: 'center' }}>
			<Trash2 size={18} color={colors.error} />
		</Pressable>
	);
	const addRmc = () => setRows((cur) => [...(cur ?? []), { name: '', memberId: null, region: '', regions: [] }]);
	return (
		<Page>
			<PageHeading title="RMCs and regions" subtitle="The regions (every region dropdown lists them), and the regions each RMC covers. An RMC gives their jobs to engineers in those regions." />
			<View style={{ gap: 12 }}>
				<Segmented
					label="Show"
					stretch
					value={tab}
					onChange={setTab}
					options={[
						{ value: 'rmcs', label: rows ? `RMCs (${list.length})` : 'RMCs' },
						{ value: 'regions', label: regions ? `Regions (${cleanRegions.length})` : 'Regions' },
					]}
				/>
				{canEdit ? (
					<View style={{ flexDirection: 'row', gap: 10 }}>
						<Button title={tab === 'rmcs' ? 'Add RMC' : 'Add region'} variant="outline" icon={<Plus size={16} color={colors.textPrimary} />} onPress={tab === 'rmcs' ? addRmc : () => setRegions((cur) => [...(cur ?? []), ''])} style={{ flex: 1 }} />
						<Button title="Save" onPress={submit} loading={saving} disabled={!dirty} style={{ flex: 1 }} />
					</View>
				) : null}
				{loading ? (
					[0, 1, 2].map((i) => <Skeleton key={i} style={{ height: 70 }} />)
				) : tab === 'regions' ? (
					<Card padded title="Regions">
						<View style={{ gap: 10 }}>
							<Text tone="secondary" size={13}>
								Every region dropdown in After Sales lists these: jobs, engineers, each RMC, the dashboard and reports, the Maintenance and Escalation sheets (and Customer Success’ Territory).
							</Text>
							{regionList.map((g, i) => {
								const count = list.filter((r) => g.trim() && has(r.regions, g)).length;
								return (
									<View key={i} style={{ flexDirection: 'row', alignItems: 'flex-end', gap: 6 }}>
										<View style={{ flex: 1 }}>
											<Input
												label={`Region ${i + 1}${count ? ` · ${count} RMC${count === 1 ? '' : 's'}` : ''}`}
												value={g}
												placeholder="e.g. Ikorodu"
												editable={canEdit}
												onChangeText={(v) => {
													moveRegion(g, v);
													setRegions((cur) => (cur ?? []).map((x, k) => (k === i ? v : x)));
												}}
											/>
										</View>
										{canEdit ? remove(g || 'this region', () => (moveRegion(g, ''), setRegions((cur) => (cur ?? []).filter((_, k) => k !== i)))) : null}
									</View>
								);
							})}
						</View>
					</Card>
				) : (
					<>
						{list.length === 0 ? (
							<EmptyState title="No RMCs yet" message="Add each RMC and the regions they cover. On the Maintenance sheet, picking an RMC fills in the region." />
						) : (
							list.map((r, i) => {
								const names = [...new Set([...people.map((p) => p.name), r.name].filter(Boolean))];
								return (
									<Card padded key={i}>
										<View style={{ gap: 10 }}>
											<View style={{ flexDirection: 'row', alignItems: 'flex-end', gap: 6 }}>
												<View style={{ flex: 1 }}>
													{typing === i ? (
														<Input label="RMC (not on the CRM)" value={r.name} autoFocus onChangeText={(t) => set(i, { name: t, memberId: null })} onBlur={() => setTyping(null)} />
													) : (
														<Select
															label="RMC"
															placeholder="Pick from the After Sales team"
															value={r.name}
															onChange={(name) => (name === TYPED ? setTyping(i) : set(i, { name, memberId: people.find((p) => p.name === name)?.id ?? null }))}
															options={[...names.map((n) => ({ value: n, label: n })), ...(canEdit ? [{ value: TYPED, label: 'Type a name…' }] : [])]}
														/>
													)}
												</View>
												{canEdit ? remove(r.name || 'this RMC', () => setRows((cur) => (cur ?? []).filter((_, k) => k !== i))) : null}
											</View>
											<Picks
												label="Regions"
												disabled={!canEdit}
												values={r.regions.filter((g) => has(cleanRegions, g))}
												options={cleanRegions.map((g) => ({ value: g, label: g }))}
												onChange={(picked) => set(i, { regions: picked, region: picked[0] ?? '' })}
												hint={cleanRegions.length ? undefined : 'Add regions on the Regions tab first'}
											/>
										</View>
									</Card>
								);
							})
						)}
						<Card padded title="Task type from Modified By">
							<View style={{ gap: 10 }}>
								<Text tone="secondary" size={13}>
									On the Maintenance sheet, when Modified By is one of these people the Task Type becomes {d?.taskTypes.installation}. Anyone else makes it {d?.taskTypes.other}.
								</Text>
								<Picks
									label="Installation tasks are done by"
									disabled={!canEdit}
									values={(installers ?? []).filter((id) => people.some((p) => p.id === id))}
									options={people.map((p) => ({ value: p.id, label: p.name }))}
									onChange={setInstallers}
									hint={(installers ?? []).length ? undefined : `No one picked yet, so every Modified By makes it ${d?.taskTypes.other ?? ''}.`}
								/>
							</View>
						</Card>
					</>
				)}
			</View>
		</Page>
	);
}
