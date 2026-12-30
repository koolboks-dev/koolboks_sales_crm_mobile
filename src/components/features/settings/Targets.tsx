import React, { useMemo, useState } from 'react';
import { Pressable, View } from 'react-native';
import { router, type Href } from 'expo-router';
import { Target, Users } from 'lucide-react-native';
import { useCan, usePrivilege } from '@/contexts/PrivilegeContext';
import { useApiError } from '@/hooks/useApiError';
import { toastError, toastSuccess } from '@/lib/toast';
import { orgErrorMessage, orgFieldErrors } from '@/store/services/orgApi';
import { useGetListItemsQuery } from '@/store/services/listsApi';
import { useGetStaffListQuery, type PositionCode, type StaffMember } from '@/store/services/staffApi';
import { DAY_TYPE_LABELS, PERIOD_LABELS, useCancelTargetChangeMutation, useGetPositionTargetsQuery, useGetTargetHistoryQuery, useGetTargetMetricsQuery, useGetTargetOverridesQuery, useSetTargetMutation, type Metric, type TargetPosition, type TargetSummary } from '@/store/services/targetsApi';
import { buildTargetGroups, categoryTotal, cellKey, formatTarget, type MetricGroup, type TargetCell } from '@/utils/targetCells';
import { useTheme } from '@/theme/ThemeContext';
import Page, { PageHeading } from '@/components/shell/Page';
import { AccessRestricted } from '@/components/ui/StatePanel';
import { Card, EmptyState, SearchBox, Segmented } from '@/components/ui/kit';
import DatePicker from '@/components/ui/DatePicker';
import Skeleton from '@/components/ui/Skeleton';
import Text from '@/components/ui/Text';
import Input from '@/components/ui/Input';
import Button from '@/components/ui/Button';
import Sheet from '@/components/ui/Sheet';

// The web's settings/Targets + TargetModal (/sales/targets). By position: the
// default for everyone in a position; per person: overrides on top. Every
// change starts on a date, so past days keep the target they had.

type Mode = 'position' | 'person';
interface ModalState {
	position: PositionCode;
	positionLabel: string;
	metric: Metric;
	cell: TargetCell;
	categoryName?: string;
	person?: { id: string; name: string };
	defaultSummary?: TargetSummary | null;
}
const formatDay = (ymd: string) => new Date(`${ymd}T00:00:00Z`).toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric', timeZone: 'UTC' });
const addDays = (ymd: string, n: number) => {
	const d = new Date(`${ymd}T00:00:00Z`);
	d.setUTCDate(d.getUTCDate() + n);
	return d.toISOString().slice(0, 10);
};

export default function Targets() {
	const { canAccess } = usePrivilege();
	const can = useCan('targets');
	const [mode, setMode] = useState<Mode>('position');
	const [positionCode, setPositionCode] = useState('FIELD_REP');
	const [search, setSearch] = useState('');
	const [person, setPerson] = useState<StaffMember | null>(null);
	const [modal, setModal] = useState<ModalState | null>(null);
	const catalogue = useGetTargetMetricsQuery();
	const positions = useMemo(() => catalogue.data?.positions ?? [], [catalogue.data]);
	const metrics = useMemo(() => catalogue.data?.data ?? [], [catalogue.data]);
	const [fallbackToday] = useState(() => new Date().toISOString().slice(0, 10));
	const today = catalogue.data?.today ?? fallbackToday;
	const { data: categories } = useGetListItemsQuery({ list: 'customer-categories' });
	const cats = useMemo(() => (categories?.data ?? []).map((c) => ({ id: c.id, name: c.name })), [categories]);
	const activeCode = mode === 'person' ? person?.profile?.position : positionCode;
	const position = positions.find((p) => p.code === activeCode) ?? null;
	const defaults = useGetPositionTargetsQuery(position?.code as TargetPosition['code'], { skip: !position });
	const overrides = useGetTargetOverridesQuery(person?.id ?? '', { skip: mode !== 'person' || !person || !position });
	const defaultGroups = useMemo(() => (position ? buildTargetGroups(position, metrics, defaults.data?.data ?? [], cats) : []), [position, metrics, defaults.data, cats]);
	const overrideGroups = useMemo(() => (position && mode === 'person' ? buildTargetGroups(position, metrics, overrides.data?.data ?? [], cats) : []), [position, metrics, overrides.data, cats, mode]);
	const defaultByKey = useMemo(() => {
		const m = new Map<string, TargetSummary | null>();
		for (const g of defaultGroups) for (const c of [...g.cells, ...g.categoryCells]) m.set(cellKey(c), c.summary);
		return m;
	}, [defaultGroups]);
	const staffQuery = useGetStaffListQuery({ search: search.trim() || undefined, limit: 20 }, { skip: mode !== 'person' || search.trim().length < 2 });
	const groups = mode === 'person' ? overrideGroups : defaultGroups;
	const loading = catalogue.isLoading || defaults.isLoading || (mode === 'person' && overrides.isLoading);
	const error = catalogue.error || defaults.error || (mode === 'person' ? overrides.error : undefined);
	const forbidden = (error as { status?: number })?.status === 403;
	useApiError(!!error && !forbidden, error, "Couldn't load targets.");
	if (!canAccess('targets', 'view'))
		return (
			<Page>
				<AccessRestricted message="You do not have permission to view Targets." />
			</Page>
		);
	const open = (metric: Metric, cell: TargetCell, categoryName?: string) =>
		position && setModal({ position: position.code as PositionCode, positionLabel: position.label, metric, cell, categoryName, ...(mode === 'person' && person ? { person: { id: person.id, name: person.name }, defaultSummary: defaultByKey.get(cellKey(cell)) } : {}) });
	const showSearch = search.trim().length >= 2;
	const results = staffQuery.data?.data ?? [];
	return (
		<Page>
			<PageHeading title="Targets" subtitle="What each position is expected to do, and personal exceptions. Changes start on the date you pick (tomorrow by default)." />
			<View style={{ gap: 14 }}>
				<Segmented label="Targets" value={mode} onChange={setMode} options={[{ value: 'position', label: 'By position' }, { value: 'person', label: 'Per person' }]} />
				{mode === 'position' ? (
					<Segmented label="Position" size="sm" value={positionCode} onChange={setPositionCode} options={positions.map((p) => ({ value: p.code as string, label: p.label }))} />
				) : (
					<View style={{ gap: 8 }}>
						<SearchBox value={search} onChangeText={setSearch} placeholder={person ? `${person.name} (search to change)` : 'Type a name or employee code'} />
						{showSearch ? (
							<Card>
								{staffQuery.isFetching && !results.length ? (
									<Text tone="tertiary" size={13} style={{ padding: 12 }}>
										Searching…
									</Text>
								) : !results.length ? (
									<Text tone="tertiary" size={13} style={{ padding: 12 }}>
										Nobody found.
									</Text>
								) : (
									results.map((p) => (
										<Pressable key={p.id} onPress={() => (setPerson(p), setSearch(''))} accessibilityRole="button" style={{ padding: 12, gap: 2 }}>
											<Text weight="medium" size={14}>
												{p.name}
											</Text>
											<Text tone="tertiary" size={12}>
												{[p.profile?.positionLabel ?? 'No position', p.profile?.employeeCode, p.profile?.businessUnit?.name].filter(Boolean).join(' · ')}
											</Text>
										</Pressable>
									))
								)}
							</Card>
						) : person ? (
							<Text tone="secondary" size={13}>
								Showing <Text weight="semibold" size={13}>{person.name}</Text>
								{person.profile ? ` (${person.profile.positionLabel})` : ''}. Orange tiles are personal; the rest follow the position default.
							</Text>
						) : null}
					</View>
				)}
				{error ? (
					forbidden ? <EmptyState icon={Users} title="Managers only" message="Targets are for managers and the Super Admin." /> : <EmptyState icon={Target} title="Targets unavailable" message="They couldn't be loaded just now. Try again in a moment." />
				) : mode === 'person' && !person ? (
					<EmptyState icon={Target} title="Pick a person" message="Search by name to see their targets and set personal exceptions to their position's default." />
				) : mode === 'person' && person && !person.profile ? (
					<EmptyState icon={Users} title="No position yet" message={`Give ${person.name} a position first (Team Members → their place in the structure).`} />
				) : mode === 'person' && person && !position ? (
					<EmptyState icon={Target} title="No targets for this position" message={`${person.profile?.positionLabel} has no targets.`} />
				) : loading ? (
					[0, 1, 2].map((i) => <Skeleton key={i} style={{ height: 140 }} />)
				) : (
					groups.map((g) => <MetricCard key={g.metric.code} group={g} personal={mode === 'person'} defaultFor={(c) => defaultByKey.get(cellKey(c)) ?? null} onOpen={open} />)
				)}
			</View>
			{modal ? <TargetSheet state={modal} today={today} canEdit={can.edit} onClose={() => setModal(null)} /> : null}
		</Page>
	);
}

function MetricCard({ group, personal, defaultFor, onOpen }: { group: MetricGroup; personal: boolean; defaultFor: (c: TargetCell) => TargetSummary | null; onOpen: (metric: Metric, cell: TargetCell, categoryName?: string) => void }) {
	const { colors } = useTheme();
	const { metric, cells, categoryCells } = group;
	const splitDayTypes = [...new Set(categoryCells.map((c) => c.dayType))];
	return (
		<Card padded>
			<Text weight="semibold" size={15}>
				{metric.label}
			</Text>
			{metric.help ? (
				<Text tone="tertiary" size={12}>
					{metric.help}
				</Text>
			) : null}
			<View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginTop: 10 }}>
				{cells.map((c) => (
					<CellButton key={cellKey(c)} label={`${PERIOD_LABELS[c.period]}${c.dayType !== 'any' ? ` (${DAY_TYPE_LABELS[c.dayType]})` : ''}`} cell={c} metric={metric} personal={personal} fallback={personal ? defaultFor(c) : null} onPress={() => onOpen(metric, c)} />
				))}
			</View>
			{categoryCells.length ? (
				<View style={{ marginTop: 14, paddingTop: 12, borderTopWidth: 1, borderTopColor: colors.border, gap: 8 }}>
					<Text weight="semibold" size={13}>
						🎯 Customer category segments
					</Text>
					<Text tone="tertiary" size={12}>
						Targets for Hotels, Bars, Restaurants, Supermarkets, etc. The Super Admin sets each category’s daily expectation. <Text size={12} style={{ color: colors.brandOrangeText }}>Tap a category card to edit its target.</Text>
					</Text>
					<Button title="Manage / Add Categories" size="sm" variant="outline" onPress={() => router.push('/sales/categories' as Href)} />
					{splitDayTypes.map((d) => {
						const total = cells.find((c) => c.period === 'daily' && c.dayType === d);
						const totalValue = (personal ? (total?.summary?.current ?? (total ? defaultFor(total)?.current : null)) : total?.summary?.current)?.value;
						const sum = categoryTotal(group, d);
						return (
							<View key={d} style={{ padding: 10, borderRadius: 10, backgroundColor: colors.background, gap: 8 }}>
								{d !== 'any' ? (
									<Text tone="secondary" weight="semibold" size={12}>
										{DAY_TYPE_LABELS[d]}
									</Text>
								) : null}
								<View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
									{categoryCells
										.filter((c) => c.dayType === d)
										.map((c) => (
											<CellButton key={cellKey(c)} label={c.categoryName ?? ''} cell={c} metric={metric} personal={personal} fallback={personal ? defaultFor(c) : null} onPress={() => onOpen(metric, c, c.categoryName)} />
										))}
								</View>
								<Text tone="secondary" size={12}>
									Category targets sum: <Text weight="semibold" size={12}>{formatTarget(sum, metric.unit)}</Text>
									{totalValue != null ? ` / Daily total: ${formatTarget(totalValue, metric.unit)}` : ''}
								</Text>
								{sum > 0 && totalValue != null && sum !== totalValue ? (
									<Text size={12} style={{ color: colors.warning }}>
										⚠️ Category sum ({sum}) does not match daily target ({totalValue})
									</Text>
								) : null}
							</View>
						);
					})}
				</View>
			) : metric.byCategory ? (
				<View style={{ marginTop: 12, padding: 10, borderRadius: 10, backgroundColor: colors.background, gap: 8 }}>
					<Text tone="secondary" size={12}>
						No customer categories configured yet (e.g. Hotels, Bars, Restaurants).
					</Text>
					<Button title="Add Categories" size="sm" variant="outline" onPress={() => router.push('/sales/categories' as Href)} />
				</View>
			) : null}
		</Card>
	);
}

function CellButton({ label, cell, metric, personal, fallback, onPress }: { label: string; cell: TargetCell; metric: Metric; personal: boolean; fallback: TargetSummary | null; onPress: () => void }) {
	const { colors } = useTheme();
	const current = cell.summary?.current ?? null;
	const next = cell.summary?.scheduled[0];
	const shown = current ?? (personal ? (fallback?.current ?? null) : null);
	const isOverride = personal && !!current;
	return (
		<Pressable
			onPress={onPress}
			accessibilityRole="button"
			accessibilityLabel={`${metric.label}, ${label}: ${shown ? formatTarget(shown.value, metric.unit) : 'no target'}${isOverride ? ' (personal)' : ''}`}
			style={{ minWidth: 120, flexGrow: 1, padding: 10, borderRadius: 10, borderWidth: 1, borderColor: isOverride ? colors.brandOrange : colors.border, backgroundColor: isOverride ? colors.brandOrangeSoft : colors.background, gap: 2 }}
		>
			<Text tone="tertiary" size={11}>
				{label}
				{isOverride ? ' · personal' : ''}
			</Text>
			<Text weight="semibold" size={16} tone={shown ? 'primary' : 'tertiary'}>
				{formatTarget(shown?.value, metric.unit)}
			</Text>
			{next ? (
				<Text size={11} style={{ color: colors.brandOrangeText }}>
					→ {next.value == null ? (personal ? 'default' : 'none') : formatTarget(next.value, metric.unit)} from {formatDay(next.effectiveFrom)}
				</Text>
			) : null}
		</Pressable>
	);
}

/** View and change one target. Read-only unless `canEdit`. */
function TargetSheet({ state, today, canEdit, onClose }: { state: ModalState; today: string; canEdit: boolean; onClose: () => void }) {
	const { colors } = useTheme();
	const { metric, cell, person } = state;
	const current = cell.summary?.current ?? null;
	const scheduled = cell.summary?.scheduled ?? [];
	const isOverride = !!person;
	const [value, setValue] = useState(current?.value != null ? String(current.value) : '');
	const [effectiveFrom, setEffectiveFrom] = useState(addDays(today, 1));
	const [note, setNote] = useState('');
	const [errors, setErrors] = useState<Record<string, string>>({});
	const [showHistory, setShowHistory] = useState(false);
	const [save, saveState] = useSetTargetMutation();
	const [cancelChange, cancelState] = useCancelTargetChangeMutation();
	const history = useGetTargetHistoryQuery({ position: state.position, metric: metric.code, period: cell.period, dayType: cell.dayType, categoryId: cell.categoryId, staffId: person?.id }, { skip: !showHistory });
	useApiError(history.isError, history.error, "Couldn't load the history.");
	const title = [metric.label, state.categoryName, `${PERIOD_LABELS[cell.period]}${cell.dayType !== 'any' ? `, ${DAY_TYPE_LABELS[cell.dayType]}` : ''}`].filter(Boolean).join(' · ');
	const submit = async (nextValue: number | null) => {
		const e: Record<string, string> = {};
		if (!effectiveFrom || effectiveFrom < today) e.effectiveFrom = 'Pick today or a later date';
		if (nextValue != null && (!Number.isFinite(nextValue) || nextValue < 0)) e.value = 'Enter 0 or more, or leave blank';
		setErrors(e);
		if (Object.keys(e).length) return toastError(Object.values(e)[0]!);
		try {
			const res = await save({ position: state.position, staffId: person?.id, metric: metric.code, period: cell.period, dayType: cell.dayType, categoryId: cell.categoryId, value: nextValue, effectiveFrom, ...(note.trim() ? { note: note.trim() } : {}) }).unwrap();
			toastSuccess(res.unchanged ? 'No change: that is already the target' : nextValue == null ? `${isOverride ? 'Override removed' : 'Target cleared'} from ${formatDay(effectiveFrom)}` : `Target set to ${formatTarget(nextValue, metric.unit)} from ${formatDay(effectiveFrom)}`);
			onClose();
		} catch (error) {
			const fe = orgFieldErrors(error);
			if (Object.keys(fe).length) setErrors(fe);
			toastError(orgErrorMessage(error));
		}
	};
	const cancel = async (id: string) => {
		try {
			await cancelChange({ id, position: state.position, staffId: person?.id }).unwrap();
			toastSuccess('Scheduled change cancelled');
			onClose();
		} catch (error) {
			toastError(orgErrorMessage(error));
		}
	};
	return (
		<Sheet visible onClose={onClose} title={title} maxHeight="95%">
			<View style={{ padding: 16, gap: 14 }}>
				<View style={{ flexDirection: 'row', gap: 16 }}>
					<View style={{ flex: 1 }}>
						<Text tone="tertiary" size={12}>
							{isOverride ? person!.name : state.positionLabel}
						</Text>
						<Text weight="semibold" size={22}>
							{formatTarget(current?.value, metric.unit)}
						</Text>
						<Text tone="tertiary" size={12}>
							{current ? `since ${formatDay(current.effectiveFrom)}` : isOverride ? 'no override' : 'no target'}
						</Text>
					</View>
					{isOverride ? (
						<View style={{ flex: 1 }}>
							<Text tone="tertiary" size={12}>
								{state.positionLabel} default
							</Text>
							<Text tone="secondary" weight="semibold" size={22}>
								{formatTarget(state.defaultSummary?.current?.value, metric.unit)}
							</Text>
						</View>
					) : null}
				</View>
				{metric.help ? (
					<Text tone="tertiary" size={12}>
						{metric.help}
					</Text>
				) : null}
				{scheduled.length ? (
					<View style={{ gap: 6 }}>
						<Text tone="secondary" weight="semibold" size={12}>
							Scheduled
						</Text>
						{scheduled.map((s) => (
							<View key={s.id} style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
								<Text size={13} style={{ flex: 1 }}>
									{s.value == null ? (isOverride ? 'Back to default' : 'No target') : formatTarget(s.value, metric.unit)} from {formatDay(s.effectiveFrom)}
								</Text>
								{canEdit ? <Button title="Cancel change" size="sm" variant="ghost" disabled={cancelState.isLoading} onPress={() => void cancel(s.id)} /> : null}
							</View>
						))}
					</View>
				) : null}
				{canEdit ? (
					<>
						<Input label={isOverride ? `Target for ${person!.name}` : 'New target'} keyboardType="numeric" value={value} onChangeText={setValue} placeholder={isOverride ? 'Blank = use the default' : 'Blank = no target'} error={errors.value} />
						<DatePicker label="Starts" required min={today} value={effectiveFrom} onChange={(v) => setEffectiveFrom(v ?? '')} quickPicks={[['Today', 0], ['Tomorrow', 1], ['In a week', 7]]} />
						<Text tone="tertiary" size={12} style={{ marginTop: -8 }}>
							Tomorrow by default, so nobody’s day changes under them.
						</Text>
						{errors.effectiveFrom ? <Text tone="error" size={12}>{errors.effectiveFrom}</Text> : null}
						<Input label="Note (optional)" value={note} onChangeText={setNote} placeholder="e.g. agreed with the NSM" />
						<Button title="Save" loading={saveState.isLoading} onPress={() => void submit(value.trim() === '' ? null : Number(value))} />
						{current ? <Button title={`${isOverride ? 'Remove override' : 'Clear target'} from that date`} variant="ghost" disabled={saveState.isLoading} onPress={() => void submit(null)} /> : null}
					</>
				) : null}
				<Pressable onPress={() => setShowHistory(!showHistory)} accessibilityRole="button" accessibilityState={{ expanded: showHistory }}>
					<Text size={13} weight="medium" style={{ color: colors.brandOrangeText }}>
						{showHistory ? 'Hide history' : 'Show history'}
					</Text>
				</Pressable>
				{showHistory ? (
					<View style={{ gap: 4 }}>
						{history.isLoading ? <Text tone="secondary" size={12}>Loading…</Text> : null}
						{history.data?.data.length === 0 ? <Text tone="secondary" size={12}>No changes yet.</Text> : null}
						{history.data?.data
							.slice()
							.reverse()
							.map((h) => (
								<Text key={h.id} tone="secondary" size={12}>
									{formatDay(h.effectiveFrom)}: {h.value == null ? (isOverride ? 'back to default' : 'no target') : formatTarget(h.value, metric.unit)}
									{h.note ? ` (${h.note})` : ''}
								</Text>
							))}
					</View>
				) : null}
			</View>
		</Sheet>
	);
}
