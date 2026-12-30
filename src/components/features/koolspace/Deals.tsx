import React, { useEffect, useMemo, useState } from 'react';
import { Pressable, View } from 'react-native';
import { router, useLocalSearchParams, type Href } from 'expo-router';
import * as WebBrowser from 'expo-web-browser';
import { Check, ChevronDown, ChevronRight, Circle, CircleSlash, Clock3, Coins, Plus, Store, Trash } from 'lucide-react-native';
import { useApiError } from '@/hooks/useApiError';
import { toastError, toastSuccess } from '@/lib/toast';
import { orgErrorMessage } from '@/store/services/orgApi';
import { useGetMyMarketplaceLinkQuery } from '@/store/services/marketplaceApi';
import {
	naira,
	useAddKsAccountMutation,
	useAddKsFollowupMutation,
	useChangeKsStatusMutation,
	useCompleteKsStageMutation,
	useCreateKsDealMutation,
	useGetKsCommissionQuery,
	useGetKsDealQuery,
	useGetKsDealsQuery,
	useGetKsMeQuery,
	useSetKsDealMarginMutation,
	useSetKsDelayMutation,
	useUpdateKsDealMutation,
	type KsCommissionTotals,
	type KsDeal,
	type KsListArgs,
	type KsMarginPlan,
	type KsMe,
	type KsOrderType,
	type KsProduct,
	type KsStage,
	type KsStageKey,
} from '@/store/services/koolspaceApi';
import { marketplaceFormUrl } from '@/utils/marketplaceFormUrl';
import { DealStatusPill, SlaPill } from '@/components/features/home/HomeWidgets';
import { useTheme } from '@/theme/ThemeContext';
import Page, { PageHeading } from '@/components/shell/Page';
import { AccessRestricted } from '@/components/ui/StatePanel';
import { Card, Chip, EmptyState, SearchBox, Segmented, Select, Tag, TextArea } from '@/components/ui/kit';
import DatePicker from '@/components/ui/DatePicker';
import Skeleton from '@/components/ui/Skeleton';
import Text from '@/components/ui/Text';
import Input from '@/components/ui/Input';
import Button from '@/components/ui/Button';
import Sheet from '@/components/ui/Sheet';
import DealTrackerCard from './tracker/DealTrackerCard';
import SheetCards from '@/components/features/escalations/SheetCards';

// The web's koolspace/DealsList, NewDealModal, CommissionSummary, DealDetail,
// DealMarginCard and KsUi: KoolSpace deals from open to registered.

const GREEN = '#2f7a4d';
type Shown = 'live' | 'mine' | 'at_risk' | 'breached' | 'registered' | 'closed' | 'sheet';
export const dayTime = (iso: string | null | undefined) => (iso ? new Date(iso).toLocaleString('en-NG', { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit', hour12: false, timeZone: 'Africa/Lagos' }) : '—');
export const shortDay = (iso: string | null | undefined) => (iso ? new Date(iso).toLocaleDateString('en-NG', { day: 'numeric', month: 'short', year: 'numeric', timeZone: 'Africa/Lagos' }) : '—');
const hours = (h: number | null) => (h == null ? '' : h < 1 ? `${Math.round(h * 60)} min` : `${h} h`);

/** Opens the marketplace's form through this person's agent link. */
export function MarketplaceFormButton({ agentName }: { agentName?: string | null }) {
	const link = useGetMyMarketplaceLinkQuery();
	if (!link.data) return null;
	return <Button title="Open marketplace form" size="sm" variant="outline" onPress={() => void WebBrowser.openBrowserAsync(marketplaceFormUrl(link.data!.url, agentName))} />;
}

function Figure({ label, value, hint, strong }: { label: string; value: string; hint?: string; strong?: boolean }) {
	return (
		<View style={{ width: '50%', paddingVertical: 6, paddingRight: 8 }}>
			<Text tone="tertiary" size={12}>
				{label}
			</Text>
			<Text weight="semibold" size={strong ? 20 : 16} style={strong ? { color: GREEN } : undefined}>
				{value}
			</Text>
			{hint ? (
				<Text tone="tertiary" size={11}>
					{hint}
				</Text>
			) : null}
		</View>
	);
}
function Totals({ t }: { t: KsCommissionTotals }) {
	return (
		<View style={{ flexDirection: 'row', flexWrap: 'wrap' }}>
			<Figure strong label="Earned so far" value={naira(t.earned)} hint="Weeks paid × weekly commission" />
			<Figure label="Each week now" value={naira(t.weekly)} hint="From registered customers" />
			<Figure label="Coming" value={naira(t.pipelineWeekly)} hint="A week, from deals in progress" />
			<Figure label="Over all plans" value={naira(t.overPlans)} hint={`${t.deals} deal${t.deals === 1 ? '' : 's'}`} />
		</View>
	);
}

/** The commission from KoolSpace deals: the person's own, and the team's by agent. */
function CommissionSummary() {
	const { colors } = useTheme();
	const q = useGetKsCommissionQuery(undefined, { pollingInterval: 120_000 });
	const [open, setOpen] = useState(false);
	const c = q.data?.data;
	if (!c || (!c.mine.deals && !c.team?.deals)) return null;
	return (
		<Card padded>
			{c.mine.deals > 0 ? (
				<>
					<View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
						<Coins size={16} color={GREEN} />
						<Text weight="semibold" size={15}>
							My commission
						</Text>
					</View>
					<Totals t={c.mine} />
				</>
			) : null}
			{c.team && c.team.deals > 0 ? (
				<View style={{ marginTop: c.mine.deals ? 12 : 0, paddingTop: c.mine.deals ? 12 : 0, borderTopWidth: c.mine.deals ? 1 : 0, borderTopColor: colors.border }}>
					<Pressable onPress={() => setOpen(!open)} accessibilityRole="button" accessibilityState={{ expanded: open }} style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
						<Coins size={16} color={GREEN} />
						<Text weight="semibold" size={15} style={{ flex: 1 }}>
							Team commission
						</Text>
						<Text size={12} style={{ color: colors.brandOrangeText }}>
							By agent
						</Text>
						<ChevronDown size={16} color={colors.brandOrangeText} style={{ transform: [{ rotate: open ? '180deg' : '0deg' }] }} />
					</Pressable>
					<Totals t={c.team} />
					{open
						? c.agents.map((a) => (
								<View key={a.id} style={{ paddingVertical: 8, borderTopWidth: 1, borderTopColor: colors.border }}>
									<Text weight="medium" size={13}>
										{a.name} <Text tone="tertiary" size={12}>· {a.deals} deals</Text>
									</Text>
									<Text tone="secondary" size={12}>
										<Text size={12} style={{ color: GREEN }}>{`Earned ${naira(a.earned)}`}</Text> · {naira(a.weekly)} a week · coming {naira(a.pipelineWeekly)} · {naira(a.overPlans)} over all plans
									</Text>
								</View>
							))
						: null}
				</View>
			) : null}
			{c.unmatched > 0 ? (
				<Text tone="tertiary" size={12} style={{ marginTop: 8 }}>
					{c.unmatched} deal{c.unmatched === 1 ? ' has' : 's have'} no configuration in Margin splits yet, so {c.unmatched === 1 ? "it isn't" : "they aren't"} counted.
				</Text>
			) : null}
		</Card>
	);
}

/** KoolSpace deals this person may see, newest first, with the current stage and its SLA. */
/** `sheetTab`: a last "Sheet" tab, the Customer interests sheet (web: DealsList sheetTab, e.g. After Sales → Installation); ?view=sheet opens on it. */
export function DealsList({ basePath, title, subtitle, stage, sheetTab = false }: { basePath: string; title: string; subtitle: string; stage?: KsStageKey; sheetTab?: boolean }) {
	const { colors } = useTheme();
	const me = useGetKsMeQuery();
	const can = me.data?.data.can;
	const { view } = useLocalSearchParams<{ view?: string }>();
	const [shown, setShown] = useState<Shown>(sheetTab && view === 'sheet' ? 'sheet' : 'live');
	const [stageFilter, setStageFilter] = useState<string>(stage ?? '');
	const [typeFilter, setTypeFilter] = useState('');
	const [search, setSearch] = useState('');
	const [query, setQuery] = useState('');
	const [creating, setCreating] = useState(false);
	useEffect(() => {
		const t = setTimeout(() => setQuery(search.trim()), 300);
		return () => clearTimeout(t);
	}, [search]);
	const args: KsListArgs = { q: query || undefined, stage: (stageFilter || undefined) as KsStageKey | undefined, orderType: (typeFilter || undefined) as KsListArgs['orderType'], status: shown === 'registered' ? 'active' : shown === 'closed' ? 'closed' : undefined, sla: shown === 'at_risk' || shown === 'breached' ? shown : undefined, mine: shown === 'mine' || undefined, limit: 100 };
	const list = useGetKsDealsQuery(args, { skip: !me.data });
	useApiError(list.isError, list.error, "Couldn't load the KoolSpace deals.");
	if (me.isLoading)
		return (
			<Page>
				<Skeleton style={{ height: 300 }} />
			</Page>
		);
	if (!me.data)
		return (
			<Page>
				<AccessRestricted />
			</Page>
		);
	if (shown === 'sheet')
		return <SheetCards interests title={title} subtitle="The Customer interests sheet: everyone who registered their interest on the marketplace." actions={<Button title="Back to deals" size="sm" variant="outline" onPress={() => setShown('live')} />} />;
	const items = (list.data?.data.items ?? []).filter((d) => (shown === 'live' ? ['open', 'active', 'on_hold'].includes(d.status) : true));
	const canCreate = Boolean(can?.['KoolSpace Orders']?.create);
	return (
		<Page>
			<PageHeading title={title} subtitle={subtitle} />
			<View style={{ gap: 12 }}>
				{!stage ? (
					<View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
						<MarketplaceFormButton agentName={me.data.data.agent?.name} />
						{canCreate ? <Button title="New deal" size="sm" onPress={() => setCreating(true)} /> : null}
					</View>
				) : null}
				<Segmented
					label="Show"
					size="sm"
					value={shown}
					onChange={setShown}
					options={[
						{ value: 'live', label: 'Live' },
						{ value: 'mine', label: 'Mine' },
						{ value: 'at_risk', label: 'At risk' },
						{ value: 'breached', label: 'SLA breached' },
						{ value: 'registered', label: 'Registered' },
						{ value: 'closed', label: 'Closed' },
						...(sheetTab ? [{ value: 'sheet' as const, label: 'Sheet' }] : []),
					]}
				/>
				{!stage ? <CommissionSummary /> : null}
				<SearchBox value={search} onChangeText={setSearch} placeholder="Search code, customer, business or phone" />
				<View style={{ flexDirection: 'row', gap: 12 }}>
					{!stage ? <Select style={{ flex: 1 }} label="Stage" options={[{ value: '', label: 'Any stage' }, ...me.data.data.stages.map((s) => ({ value: s.key as string, label: s.label }))]} value={stageFilter} onChange={setStageFilter} /> : null}
					<Select style={{ flex: 1 }} label="Order type" options={[{ value: '', label: 'Any order type' }, ...me.data.data.orderTypes.map((t) => ({ value: t.value as string, label: t.label }))]} value={typeFilter} onChange={setTypeFilter} />
				</View>
				<Card>
					{list.isLoading ? (
						<View style={{ padding: 12, gap: 8 }}>
							{[0, 1, 2, 3].map((i) => (
								<Skeleton key={i} style={{ height: 60 }} />
							))}
						</View>
					) : items.length === 0 ? (
						<EmptyState icon={Store} title={query ? 'No deals match' : stage ? 'Nothing waiting' : 'No KoolSpace deals here'} message={query ? 'Try another name, code or number.' : canCreate && !stage ? 'Open a deal for a customer you are prospecting.' : 'Deals appear here as they reach you.'} />
					) : (
						items.map((d, i) => (
							<Pressable key={d.id} onPress={() => router.push(`${basePath}/${d.id}` as Href)} accessibilityRole="button" style={{ flexDirection: 'row', alignItems: 'center', gap: 8, padding: 14, borderTopWidth: i ? 1 : 0, borderTopColor: colors.border }}>
								<View style={{ flex: 1, gap: 4 }}>
									<View style={{ flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', gap: 6 }}>
										<Text weight="semibold" size={14}>
											{d.businessName || d.customerName}
										</Text>
										<Text tone="tertiary" size={12}>
											{d.code}
										</Text>
										<DealStatusPill status={d.status} label={d.statusLabel} />
										{['open', 'active'].includes(d.status) ? <SlaPill sla={d.sla} /> : null}
									</View>
									<Text tone="secondary" size={12}>
										{d.orderTypeLabel} · {d.currentStageLabel} · {d.salesAgent.name ?? 'Agent'} · {naira(d.weeklyTotal)}/week · opened {shortDay(d.openedAt)}
									</Text>
									{d.delayReason ? (
										<Text size={12} style={{ color: colors.warning }}>
											Delay: {d.delayReason}
										</Text>
									) : null}
								</View>
								<ChevronRight size={18} color={colors.textTertiary} />
							</Pressable>
						))
					)}
				</Card>
			</View>
			{creating ? <NewDealSheet me={me.data.data} onClose={() => setCreating(false)} onCreated={(id) => (setCreating(false), router.push(`${basePath}/${id}` as Href))} /> : null}
		</Page>
	);
}

const EMPTY_PRODUCT: KsProduct = { name: '', category: '', quantity: 1, unit: '', unitPrice: 0 };

function NewDealSheet({ me, onClose, onCreated }: { me: KsMe; onClose: () => void; onCreated: (id: string) => void }) {
	const { colors } = useTheme();
	const [create, { isLoading }] = useCreateKsDealMutation();
	const [orderType, setOrderType] = useState<KsOrderType>('full_package');
	const [f, setF] = useState({ customerName: '', businessName: '', phone: '', email: '', address: '', region: '', freezerModel: '', package: '', chiller: '', existingFreezerSerial: '', angazaId: '', agentAngazaId: '', notes: '' });
	const [priceList, setPriceList] = useState<'retail' | 'restaurant'>('retail');
	const [products, setProducts] = useState<KsProduct[]>([{ ...EMPTY_PRODUCT }]);
	const set = (k: keyof typeof f) => (v: string) => setF((p) => ({ ...p, [k]: v }));
	const rule = me.orderTypes.find((t) => t.value === orderType)?.accounts;
	const label = (v: string | null | undefined) => me.financing.find((x) => x.value === v)?.label ?? '';
	const total = useMemo(() => products.reduce((s, p) => s + (Number(p.quantity) || 0) * (Number(p.unitPrice) || 0), 0), [products]);
	const setProduct = (i: number, patch: Partial<KsProduct>) => setProducts((ps) => ps.map((x, j) => (j === i ? { ...x, ...patch } : x)));
	const submit = async () => {
		if (!f.customerName.trim() || !f.phone.trim()) return toastError("Enter the customer's name and phone");
		if (orderType === 'stock_now' && !f.existingFreezerSerial.trim()) return toastError('Stock Now needs the serial number of the freezer the customer owns');
		const items = products.filter((p) => p.name.trim()).map((p) => ({ ...p, name: p.name.trim(), quantity: Number(p.quantity) || 0, unitPrice: Number(p.unitPrice) || 0 }));
		try {
			const res = await create({
				orderType,
				priceList,
				...Object.fromEntries(Object.entries(f).map(([k, v]) => [k, v.trim() || undefined])),
				products: items,
				accounts: [...(rule?.freezer ? [{ kind: 'freezer' as const, financing: rule.freezer }] : []), { kind: 'stock' as const, financing: rule!.stock, amount: total }],
			} as Parameters<typeof create>[0]).unwrap();
			toastSuccess(`Deal ${res.data.code} opened`);
			onCreated(res.data.id);
		} catch (err) {
			toastError(orgErrorMessage(err, "Couldn't open the deal"));
		}
	};
	return (
		<Sheet visible onClose={onClose} title="New KoolSpace deal" maxHeight="95%">
			<View style={{ padding: 16, gap: 14 }}>
				<Segmented label="Order type" value={orderType} onChange={setOrderType} options={me.orderTypes.map((t) => ({ value: t.value, label: t.label }))} />
				<Text tone="tertiary" size={12}>
					{rule?.freezer ? `Freezer on ${label(rule.freezer).toLowerCase()} + stock on ${label(rule.stock).toLowerCase()}.` : `Stock only, on ${label(rule?.stock).toLowerCase()} credit. The customer already owns their freezer.`} Both accounts are added for you.
				</Text>
				<View style={{ padding: 12, borderRadius: 10, borderWidth: 1, borderColor: colors.border, backgroundColor: colors.background, gap: 4 }}>
					<Text tone="secondary" size={13}>
						Sales agent <Text weight="semibold" size={13}>{me.agent?.name ?? 'You'}</Text>
						{me.agent?.code ? (
							<>
								{' '}
								· User ID <Text weight="semibold" size={13}>{me.agent.code}</Text>
							</>
						) : null}
					</Text>
					<Text tone="tertiary" size={12}>
						The deal is yours: it shows on your dashboard, and the customer’s marketplace payments link to it when they sign up through your link.
					</Text>
				</View>
				<Input label="Your Angaza ID" value={f.agentAngazaId} onChangeText={set('agentAngazaId')} />
				<Input label="Customer name" required value={f.customerName} onChangeText={set('customerName')} />
				<Input label="Business name" value={f.businessName} onChangeText={set('businessName')} />
				<Input label="Phone" required keyboardType="phone-pad" value={f.phone} onChangeText={set('phone')} />
				<Input label="Email (for their Marketplace account)" keyboardType="email-address" autoCapitalize="none" value={f.email} onChangeText={set('email')} />
				<Input label="Address" value={f.address} onChangeText={set('address')} />
				<Input label="Region" value={f.region} onChangeText={set('region')} />
				{orderType === 'stock_now' ? (
					<>
						<Input label="Serial of the freezer they own" required value={f.existingFreezerSerial} onChangeText={set('existingFreezerSerial')} />
						<Input label="Customer Angaza ID" value={f.angazaId} onChangeText={set('angazaId')} />
					</>
				) : (
					<>
						<Input label="Freezer" value={f.freezerModel} onChangeText={set('freezerModel')} placeholder="e.g. 200L Maxi" />
						<Input label="Package" value={f.package} onChangeText={set('package')} placeholder="e.g. Freezer + 1 battery + 2 panels" />
						<Input label="Chiller" value={f.chiller} onChangeText={set('chiller')} />
					</>
				)}
				<Text weight="semibold" size={14}>
					Stock they want each week
				</Text>
				<Segmented label="Price list" size="sm" value={priceList} onChange={setPriceList} options={[{ value: 'retail', label: 'Retail' }, { value: 'restaurant', label: 'Restaurant' }]} />
				{products.map((p, i) => (
					<View key={i} style={{ gap: 8, paddingBottom: 8, borderBottomWidth: 1, borderBottomColor: colors.border }}>
						<View style={{ flexDirection: 'row', alignItems: 'flex-end', gap: 8 }}>
							<View style={{ flex: 1 }}>
								<Input label="Product" value={p.name} onChangeText={(v) => setProduct(i, { name: v })} placeholder="e.g. Chicken Cut 4" />
							</View>
							<Pressable onPress={() => setProducts((ps) => (ps.length === 1 ? [{ ...EMPTY_PRODUCT }] : ps.filter((_, j) => j !== i)))} accessibilityRole="button" accessibilityLabel="Remove product" hitSlop={8} style={{ padding: 10 }}>
								<Trash size={16} color={colors.textTertiary} />
							</Pressable>
						</View>
						<View style={{ flexDirection: 'row', gap: 8 }}>
							<View style={{ width: 90 }}>
								<Input label="Qty" keyboardType="numeric" value={String(p.quantity)} onChangeText={(v) => setProduct(i, { quantity: Number(v) })} />
							</View>
							<View style={{ flex: 1 }}>
								<Input label="Unit price (₦)" keyboardType="numeric" value={String(p.unitPrice)} onChangeText={(v) => setProduct(i, { unitPrice: Number(v) })} />
							</View>
						</View>
					</View>
				))}
				<View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }}>
					<Button title="Add product" size="sm" variant="ghost" icon={<Plus size={14} color={colors.textPrimary} />} onPress={() => setProducts((ps) => [...ps, { ...EMPTY_PRODUCT }])} />
					<Text tone="secondary" size={13}>
						Weekly total <Text weight="semibold" size={13}>{naira(total)}</Text>
					</Text>
				</View>
				<TextArea label="Notes" value={f.notes} onChangeText={set('notes')} placeholder="What the customer said, other loans they mentioned…" />
				<Button title="Open deal" loading={isLoading} onPress={submit} />
			</View>
		</Sheet>
	);
}

function Field({ label, children }: { label: string; children: React.ReactNode }) {
	return (
		<View style={{ width: '50%', paddingVertical: 5, paddingRight: 8 }}>
			<Text tone="tertiary" size={11}>
				{label}
			</Text>
			<Text size={13}>{children || '—'}</Text>
		</View>
	);
}

function StageJourney({ stages, current }: { stages: KsStage[]; current: string }) {
	const { colors } = useTheme();
	return (
		<View accessibilityLabel="Stages">
			{stages.map((s, i) => {
				const isCurrent = s.stage === current && s.status === 'in_progress';
				const last = i === stages.length - 1;
				const Icon = s.status === 'completed' ? Check : s.status === 'skipped' ? CircleSlash : s.status === 'in_progress' ? Clock3 : Circle;
				const dot = s.status === 'completed' ? { bg: colors.brandOrange, fg: '#fff', border: colors.brandOrange } : isCurrent ? { bg: colors.surface, fg: colors.brandOrange, border: colors.brandOrange } : { bg: colors.background, fg: colors.textTertiary, border: colors.border };
				return (
					<View key={s.id} style={{ flexDirection: 'row', gap: 10 }} accessibilityState={{ selected: isCurrent }}>
						<View style={{ alignItems: 'center' }}>
							<View style={{ width: 24, height: 24, borderRadius: 12, borderWidth: 1.5, borderColor: dot.border, backgroundColor: dot.bg, alignItems: 'center', justifyContent: 'center' }}>
								<Icon size={13} color={dot.fg} />
							</View>
							{!last ? <View style={{ width: 2, flex: 1, backgroundColor: colors.border }} /> : null}
						</View>
						<View style={{ flex: 1, paddingBottom: last ? 0 : 12, gap: 2, opacity: s.status === 'skipped' ? 0.55 : 1 }}>
							<View style={{ flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', gap: 6 }}>
								<Text weight="semibold" size={13}>
									{s.label}
								</Text>
								{s.status === 'skipped' ? (
									<Text tone="tertiary" size={11}>
										{s.note || 'Not needed for this order type'}
									</Text>
								) : null}
								{s.status === 'in_progress' || s.status === 'completed' ? <SlaPill sla={s.sla} /> : null}
								{s.escalationLevel > 1 ? <Tag text="Escalated" tone="error" /> : null}
							</View>
							<Text tone="tertiary" size={11}>
								{s.owner}
								{s.app === 'marketplace' ? ' · Marketplace' : ''}
								{s.slaHours != null ? ` · SLA ${hours(s.slaHours)}` : s.ongoing ? ' · ongoing' : ''}
								{s.assignee?.name ? ` · ${s.assignee.name}` : ''}
							</Text>
							{s.status === 'in_progress' && s.dueAt ? (
								<Text tone="secondary" size={11}>
									Started {dayTime(s.startedAt)} · due {dayTime(s.dueAt)}
								</Text>
							) : null}
							{s.status === 'completed' ? (
								<Text tone="secondary" size={11}>
									Done {dayTime(s.completedAt)}
									{s.completedBy?.name ? ` by ${s.completedBy.name}` : ''}
									{s.hoursSpent != null ? ` · took ${hours(s.hoursSpent)}` : ''}
								</Text>
							) : null}
							{s.delayReason ? (
								<Text size={11} style={{ color: colors.warning }}>
									Delay: {s.delayReason}
								</Text>
							) : null}
							{s.note && s.status === 'completed' ? (
								<Text tone="tertiary" size={11}>
									“{s.note}”
								</Text>
							) : null}
						</View>
					</View>
				);
			})}
		</View>
	);
}

const FIELD_LABEL: Record<string, string> = { customerName: 'Customer name', businessName: 'Business name', phone: 'Phone', email: 'Email', address: 'Address', region: 'Region', priceList: 'Price list', freezerModel: 'Freezer', package: 'Package', chiller: 'Chiller', existingFreezerSerial: 'Freezer serial', angazaId: 'Angaza ID', products: 'Products', weeklyTotal: 'Weekly total', notes: 'Notes', salesAgentId: 'Sales agent', assignedToId: 'Assigned to', orderType: 'Order type', creditDecision: 'Credit decision', status: 'Status', currentStage: 'Stage' };
const showValue = (v: unknown): string => {
	if (v == null || v === '') return 'empty';
	if (Array.isArray(v)) return `${v.length} item${v.length === 1 ? '' : 's'}`;
	if (typeof v === 'object') {
		const o = v as Record<string, unknown>;
		if ('value' in o) return showValue(o.value);
		if ('stage' in o) return String(o.stage).replace(/_/g, ' ');
		return Object.entries(o)
			.filter(([k]) => k !== 'id' && k !== 'account')
			.map(([k, x]) => `${k}: ${showValue(x)}`)
			.join(', ');
	}
	return String(v).replace(/_/g, ' ');
};
const ACTION_LABEL: Record<string, string> = { created: 'Opened the deal', updated: 'Changed', account_added: 'Added an account', account_updated: 'Changed an account', credit_decision: 'Credit decision', stage_completed: 'Completed a stage', installation_skipped: 'No need for installation', stage_started: 'Started a stage', stage_assigned: 'Assigned a stage', delay_reason: 'Recorded a delay', status_changed: 'Status', followup: 'Payment follow-up', sla_breached: 'SLA breached', sla_escalated: 'SLA escalated' };

function EventLine({ e }: { e: KsDeal['events'][number] }) {
	const { colors } = useTheme();
	const field = e.field ? (FIELD_LABEL[e.field] ?? e.field.replace(/^stage\./, '').replace(/[._]/g, ' ')) : null;
	const change = (e.before !== null && e.action !== 'installation_skipped') || ['updated', 'credit_decision', 'status_changed', 'stage_started', 'delay_reason', 'stage_assigned', 'account_updated'].includes(e.action);
	return (
		<View style={{ paddingVertical: 8, borderTopWidth: 1, borderTopColor: colors.border, gap: 2 }}>
			<Text size={13}>
				<Text weight="semibold" size={13}>
					{e.actor?.name ?? 'System'}
				</Text>{' '}
				· {ACTION_LABEL[e.action] ?? e.action.replace(/_/g, ' ')}
				{field && e.action !== 'stage_completed' && e.action !== 'installation_skipped' ? ` · ${field}` : ''}
			</Text>
			<Text tone="tertiary" size={11}>
				{dayTime(e.at)}
			</Text>
			{change ? (
				<Text tone="secondary" size={12}>
					<Text tone="tertiary" size={12} style={{ textDecorationLine: 'line-through' }}>
						{showValue(e.before)}
					</Text>{' '}
					→ {showValue(e.after)}
				</Text>
			) : e.after != null ? (
				<Text tone="secondary" size={12}>
					{showValue(e.after)}
				</Text>
			) : null}
			{e.note ? (
				<Text tone="tertiary" size={12}>
					“{e.note}”
				</Text>
			) : null}
		</View>
	);
}

/** One KoolSpace deal: where it is, what's next, its accounts, follow-ups and full history. */
export function DealDetail({ id, backPath }: { id: string; backPath?: string }) {
	const me = useGetKsMeQuery();
	const deal = useGetKsDealQuery(id);
	useApiError(deal.isError, deal.error, "Couldn't load the deal.");
	const d = deal.data?.data;
	if (deal.isLoading || me.isLoading)
		return (
			<Page>
				<Skeleton style={{ height: 400 }} />
			</Page>
		);
	if (!d || !me.data)
		return (
			<Page>
				<EmptyState icon={Store} title="Deal not found" message="It may have been removed, or it isn't one of yours." />
			</Page>
		);
	const m = me.data.data;
	const current = d.stages.find((s) => s.stage === d.currentStage);
	return (
		<Page>
			{backPath ? <Button title="‹ Deals" size="sm" variant="ghost" style={{ alignSelf: 'flex-start' }} onPress={() => router.push(backPath as Href)} /> : null}
			<PageHeading title={d.businessName || d.customerName} />
			<View style={{ gap: 14 }}>
				<View style={{ flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', gap: 6 }}>
					<Text tone="tertiary" size={13}>
						{d.code}
					</Text>
					<Tag text={d.orderTypeLabel} />
					<DealStatusPill status={d.status} label={d.statusLabel} />
					{['open', 'active'].includes(d.status) && current ? <SlaPill sla={current.sla} /> : null}
				</View>
				<StatusActions d={d} m={m} />
				{current && ['open', 'active'].includes(d.status) ? <NextStep d={d} m={m} stage={current} /> : null}
				<Details d={d} m={m} />
				<MarginCard d={d} m={m} />
				{/* Its invoices and payments (Payment Tracker), when the tracker's customer is linked to this deal. */}
				<DealTrackerCard dealId={d.id} />
				<MarketplacePlan d={d} />
				<Accounts d={d} m={m} />
				{d.status === 'active' || d.followups.length ? <Followups d={d} m={m} /> : null}
				<Card title="Stages" padded>
					<StageJourney stages={d.stages} current={d.currentStage} />
				</Card>
				<Card title="History" padded>
					{d.events.length ? (
						d.events.map((e) => <EventLine key={e.id} e={e} />)
					) : (
						<Text tone="tertiary" size={13}>
							Nothing yet.
						</Text>
					)}
				</Card>
			</View>
		</Page>
	);
}

const INSTALL_CHOICES = [
	['needed', 'Installation', 'After Sales installs the freezer (their Installation tab), then freezer registration.'],
	['not_needed', 'Straight to freezer registration', 'No need for installation: the timeline says so and Credit registers the freezer next.'],
] as const;

function NextStep({ d, m, stage }: { d: KsDeal; m: KsMe; stage: KsStage }) {
	const { colors } = useTheme();
	const [complete, completing] = useCompleteKsStageMutation();
	const [setDelay, delaying] = useSetKsDelayMutation();
	const [note, setNote] = useState('');
	const [afford, setAfford] = useState('');
	const [loans, setLoans] = useState('');
	const [delay, setDelayText] = useState(stage.delayReason ?? '');
	const [install, setInstall] = useState<'needed' | 'not_needed'>('needed');
	const def = m.stages.find((s) => s.key === stage.stage);
	const can = m.can;
	const override = can['KoolSpace Stage Override']?.edit;
	const allowed =
		stage.stage === 'prospecting'
			? can['KoolSpace Orders']?.edit
			: stage.stage === 'credit'
				? can['KoolSpace Credit Review']?.edit
				: stage.stage === 'sales_order'
					? can['KoolSpace Sales Orders']?.edit
					: stage.stage === 'freezer_registration' || stage.stage === 'stock_registration'
						? can['KoolSpace Registration']?.edit
						: stage.stage === 'installation'
							? can['KoolSpace Installation']?.edit || override
							: def?.app === 'marketplace'
								? override
								: false;
	const isInstall = stage.stage === 'installation';
	const run = async (body: { decision?: 'approved' | 'rejected'; installation?: 'needed' | 'not_needed' }, done: string) => {
		try {
			await complete({ id: d.id, stage: stage.stage, note: note.trim() || undefined, affordabilityNote: afford.trim() || undefined, otherLoansNote: loans.trim() || undefined, ...body }).unwrap();
			toastSuccess(done);
			setNote('');
		} catch (err) {
			toastError(orgErrorMessage(err, "Couldn't complete the stage"));
		}
	};
	const saveDelay = async () => {
		try {
			await setDelay({ id: d.id, stage: stage.stage, reason: delay.trim() }).unwrap();
			toastSuccess('Delay reason saved');
		} catch (err) {
			toastError(orgErrorMessage(err, "Couldn't save the delay reason"));
		}
	};
	const muted = (t: string) => (
		<Text tone="tertiary" size={13}>
			{t}
		</Text>
	);
	const marketplaceText =
		stage.stage === 'inventory'
			? 'Inventory does this in the Marketplace: the customer’s freezer plan opened with the sales order. Once the unit is ready for deployment and the PAYGO (Angaza) ids are set, this stage completes by itself; stage control can still confirm it here.'
			: stage.stage === 'delivery'
				? 'Kool Logistics delivers it in the logistics app (rider, delivery code, serial check). Picked up shows here; delivered completes this stage by itself. Stage control can still confirm it here.'
				: stage.stage === 'installation'
					? 'After Sales installs the delivered freezer. Write what was done in the installation notes and confirm it; the deal then goes to freezer registration (Credit). If the freezer doesn’t need installing, say so: the timeline records “No need for installation” and it goes straight to freezer registration.'
					: stage.stage === 'stocking'
						? 'The customer buys their stock on the marketplace (Procurement prepares it; Kool Logistics delivers it). When the stock order is delivered, this stage completes by itself and stock registration follows. The Stocking team can confirm it here.'
						: `${def?.owner} does this in the Marketplace. Until the apps are linked for this stage, stage control confirms it here.`;
	return (
		<Card title={stage.ongoing ? 'Payment monitoring' : `Next: ${stage.label}`} aside={stage.dueAt ? <Text tone="tertiary" size={12}>Due {dayTime(stage.dueAt)}</Text> : undefined} padded>
			<View style={{ gap: 12 }}>
				{stage.stage === 'prospecting' ? (
					d.readyForCredit.length ? (
						<View style={{ gap: 4 }}>
							<Text weight="medium" size={13}>
								Before it can go to Credit
							</Text>
							{d.readyForCredit.map((p) => (
								<Text key={p} tone="secondary" size={13}>
									• {p}
								</Text>
							))}
						</View>
					) : (
						muted(`The accounts fit ${d.orderTypeLabel}. Send it to Credit for the KYC and credit review (SLA ${m.stages.find((s) => s.key === 'credit')?.sla ?? 24} h).`)
					)
				) : null}
				{stage.stage === 'credit' ? (
					<>
						<TextArea label="Affordability" value={afford} onChangeText={setAfford} placeholder={d.affordabilityNote ?? 'Can the business carry the weekly target?'} />
						<TextArea label="Other loans (flagged by Sales)" value={loans} onChangeText={setLoans} placeholder={d.otherLoansNote ?? 'Other loans found; Sales flags them but can’t reject on them'} />
					</>
				) : null}
				{def?.app === 'marketplace' ? muted(marketplaceText) : null}
				{stage.stage === 'freezer_registration' || stage.stage === 'stock_registration' ? muted('Registering the customer completes the deal. Their Marketplace account and activation email follow, and payment monitoring starts.') : null}
				{stage.ongoing ? (
					muted('The KoolSpace Relationship Officer follows up payments below for as long as the customer pays.')
				) : allowed ? (
					<>
						{stage.stage === 'delivery' && d.stages.some((s) => s.stage === 'installation' && s.status === 'waiting') ? (
							<View style={{ gap: 8 }}>
								<Text weight="medium" size={13}>
									After delivery
								</Text>
								{INSTALL_CHOICES.map(([value, label, hint]) => (
									<Pressable key={value} onPress={() => setInstall(value)} accessibilityRole="radio" accessibilityState={{ selected: install === value }} style={{ padding: 10, borderRadius: 10, borderWidth: install === value ? 2 : 1, borderColor: install === value ? colors.brandOrange : colors.border, gap: 2 }}>
										<Text weight="medium" size={13}>
											{label}
										</Text>
										<Text tone="tertiary" size={12}>
											{hint}
										</Text>
									</Pressable>
								))}
							</View>
						) : null}
						{isInstall ? <TextArea label="Installation notes" value={note} onChangeText={(v) => setNote(v.slice(0, 1000))} placeholder="Where and how it was installed, power and placement, anything the customer was shown" /> : <Input label="Note (optional)" value={note} onChangeText={setNote} />}
						{stage.stage === 'credit' ? (
							<View style={{ flexDirection: 'row', gap: 8 }}>
								<Button title="Approve credit" style={{ flex: 1 }} loading={completing.isLoading} onPress={() => void run({ decision: 'approved' }, 'Credit approved')} />
								<Button title="Reject" variant="danger" style={{ flex: 1 }} loading={completing.isLoading} onPress={() => (note.trim() ? void run({ decision: 'rejected' }, 'Credit rejected') : toastError('Write why the credit is rejected in the note'))} />
							</View>
						) : (
							<>
								{isInstall ? <Button title="No need for installation" variant="outline" loading={completing.isLoading} onPress={() => void run({ installation: 'not_needed' }, 'No need for installation: sent to freezer registration')} /> : null}
								<Button
									title={stage.stage === 'prospecting' ? 'Send to Credit' : stage.stage === 'freezer_registration' ? 'Register the freezer' : stage.stage === 'stock_registration' ? 'Register the stock account' : stage.stage === 'sales_order' ? 'Sales order raised' : isInstall ? 'Confirm installation' : `Confirm ${stage.label.toLowerCase()}`}
									loading={completing.isLoading}
									disabled={stage.stage === 'prospecting' && d.readyForCredit.length > 0}
									onPress={() =>
										stage.stage === 'delivery'
											? void run({ installation: install }, install === 'not_needed' ? 'Delivered: straight to freezer registration' : 'Delivered: sent to installation')
											: isInstall && note.trim().length < 3
												? toastError('Write the installation notes first')
												: void run({}, isInstall ? 'Installation confirmed: sent to freezer registration' : `${stage.label} done`)
									}
								/>
							</>
						)}
					</>
				) : (
					muted(`Waiting for ${stage.owner ?? 'the stage team'}${stage.assignee?.name ? ` (${stage.assignee.name})` : ''}.`)
				)}
				{!stage.ongoing && stage.dueAt ? (
					<View style={{ flexDirection: 'row', alignItems: 'flex-end', gap: 8 }}>
						<View style={{ flex: 1 }}>
							<Input label="Delay reason" value={delay} onChangeText={setDelayText} placeholder="Why is this stage late?" />
						</View>
						<Button title="Save" size="sm" variant="outline" loading={delaying.isLoading} disabled={delay.trim().length < 3} onPress={saveDelay} />
					</View>
				) : null}
			</View>
		</Card>
	);
}

function Details({ d, m }: { d: KsDeal; m: KsMe }) {
	const { colors } = useTheme();
	const [editing, setEditing] = useState(false);
	const canEdit = m.can['KoolSpace Orders']?.edit && ['open', 'active', 'on_hold'].includes(d.status);
	return (
		<Card title="Customer and order" aside={canEdit ? <Button title="Edit" size="sm" variant="outline" onPress={() => setEditing(true)} /> : undefined} padded>
			<View style={{ flexDirection: 'row', flexWrap: 'wrap' }}>
				<Field label="Customer">{d.customerName}</Field>
				<Field label="Phone">{d.phone}</Field>
				<Field label="Email">{d.email}</Field>
				<Field label="Address">{d.address}</Field>
				<Field label="Region">{d.region}</Field>
				<Field label="Sales agent">{d.salesAgent.name}</Field>
				<Field label="Agent User ID">{d.salesAgent.code}</Field>
				<Field label="Agent Angaza ID">{d.salesAgent.angazaId}</Field>
				{d.source === 'marketplace' ? <Field label="Came from">Marketplace interest {d.sourceReference}</Field> : null}
				{d.orderType === 'stock_now' ? (
					<Field label="Freezer they own">{d.existingFreezerSerial}</Field>
				) : (
					<>
						<Field label="Freezer">{d.freezerModel}</Field>
						<Field label="Package">{d.package}</Field>
						<Field label="Chiller">{d.chiller}</Field>
					</>
				)}
				<Field label="Customer Angaza ID">{d.angazaId}</Field>
				<Field label="Price list">{d.priceList === 'restaurant' ? 'Restaurant' : 'Retail'}</Field>
				<Field label="Opened">{shortDay(d.openedAt)}</Field>
				{d.creditDecision ? <Field label="Credit">{d.creditDecision === 'approved' ? 'Approved' : 'Rejected'}</Field> : null}
				{d.affordabilityNote ? <Field label="Affordability">{d.affordabilityNote}</Field> : null}
				{d.otherLoansNote ? <Field label="Other loans">{d.otherLoansNote}</Field> : null}
			</View>
			{d.products.length ? (
				<View style={{ marginTop: 10, gap: 4 }}>
					<Text tone="tertiary" size={12}>
						Stock each week
					</Text>
					{d.products.map((p, i) => (
						<View key={i} style={{ flexDirection: 'row', paddingVertical: 4, borderTopWidth: 1, borderTopColor: colors.border }}>
							<Text size={13} style={{ flex: 1 }}>
								{p.name} <Text tone="tertiary" size={12}>× {p.quantity} @ {naira(p.unitPrice)}</Text>
							</Text>
							<Text size={13}>{naira(p.quantity * p.unitPrice)}</Text>
						</View>
					))}
					<View style={{ flexDirection: 'row', paddingTop: 4, borderTopWidth: 1, borderTopColor: colors.border }}>
						<Text weight="semibold" size={13} style={{ flex: 1 }}>
							Weekly total
						</Text>
						<Text weight="semibold" size={13}>
							{naira(d.weeklyTotal)}
						</Text>
					</View>
				</View>
			) : null}
			{d.notes ? (
				<Text tone="secondary" size={13} style={{ marginTop: 10 }}>
					{d.notes}
				</Text>
			) : null}
			{editing ? <EditDetails d={d} onClose={() => setEditing(false)} /> : null}
		</Card>
	);
}

function EditDetails({ d, onClose }: { d: KsDeal; onClose: () => void }) {
	const [update, { isLoading }] = useUpdateKsDealMutation();
	const [f, setF] = useState({ customerName: d.customerName, businessName: d.businessName ?? '', phone: d.phone, email: d.email ?? '', address: d.address ?? '', region: d.region ?? '', freezerModel: d.freezerModel ?? '', package: d.package ?? '', chiller: d.chiller ?? '', existingFreezerSerial: d.existingFreezerSerial ?? '', angazaId: d.angazaId ?? '', agentAngazaId: d.salesAgent.angazaId ?? '', notes: d.notes ?? '' });
	const set = (k: keyof typeof f) => (v: string) => setF((p) => ({ ...p, [k]: v }));
	const save = async () => {
		try {
			await update({ id: d.id, ...Object.fromEntries(Object.entries(f).map(([k, v]) => [k, k === 'customerName' || k === 'phone' ? v.trim() : v.trim() || null])) } as Parameters<typeof update>[0]).unwrap();
			toastSuccess('Saved');
			onClose();
		} catch (err) {
			toastError(orgErrorMessage(err, "Couldn't save the changes"));
		}
	};
	return (
		<Sheet visible onClose={onClose} title={`Edit ${d.code}`} maxHeight="95%">
			<View style={{ padding: 16, gap: 14 }}>
				<Input label="Customer name" required value={f.customerName} onChangeText={set('customerName')} />
				<Input label="Business name" value={f.businessName} onChangeText={set('businessName')} />
				<Input label="Phone" required keyboardType="phone-pad" value={f.phone} onChangeText={set('phone')} />
				<Input label="Email" keyboardType="email-address" autoCapitalize="none" value={f.email} onChangeText={set('email')} />
				<Input label="Address" value={f.address} onChangeText={set('address')} />
				<Input label="Region" value={f.region} onChangeText={set('region')} />
				{d.orderType === 'stock_now' ? (
					<Input label="Serial of the freezer they own" value={f.existingFreezerSerial} onChangeText={set('existingFreezerSerial')} />
				) : (
					<>
						<Input label="Freezer" value={f.freezerModel} onChangeText={set('freezerModel')} />
						<Input label="Package" value={f.package} onChangeText={set('package')} />
						<Input label="Chiller" value={f.chiller} onChangeText={set('chiller')} />
					</>
				)}
				<Input label="Customer Angaza ID" value={f.angazaId} onChangeText={set('angazaId')} />
				<Input label="Agent Angaza ID" value={f.agentAngazaId} onChangeText={set('agentAngazaId')} />
				<TextArea label="Notes" value={f.notes} onChangeText={set('notes')} />
				<Text tone="tertiary" size={12}>
					Each change is kept in the history with its old and new value.
				</Text>
				<Button title="Save" loading={isLoading} onPress={save} />
			</View>
		</Sheet>
	);
}

const pctText = (v: number) => `${Number(v).toLocaleString('en-NG', { maximumFractionDigits: 2 })}%`;
const BARS = [
	{ key: 'freezer', label: 'Freezer account', pct: 'freezerPct', color: '#4a7fd4' },
	{ key: 'commission', label: 'Commission', pct: 'commissionPct', color: '#4a9e6b' },
	{ key: 'stock', label: 'Stock account margin', pct: 'stockPct', color: '#d4a04a' },
] as const;

/** The deal's margin split and the agent's commission (KoolSpace → Margin splits). */
function MarginCard({ d, m }: { d: KsDeal; m: KsMe }) {
	const { colors } = useTheme();
	const [picking, setPicking] = useState(false);
	const g = d.margin;
	if (!g) return null;
	const canPick = Boolean(m.can['KoolSpace Orders']?.edit);
	const r = g.row;
	const s = g.settings;
	const bar = (pct: number, color: string) => (
		<View style={{ height: 6, borderRadius: 3, backgroundColor: colors.border, overflow: 'hidden' }}>
			<View style={{ width: `${Math.min(100, pct)}%`, minWidth: pct ? 6 : 0, height: '100%', backgroundColor: color }} />
		</View>
	);
	return (
		<Card
			title="Margin split and commission"
			aside={
				<View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
					<Text tone="tertiary" size={12}>
						{g.plan.label}
					</Text>
					{canPick ? <Button title="Change" size="sm" variant="ghost" onPress={() => setPicking(true)} /> : null}
				</View>
			}
			padded
		>
			{!r ? (
				<Text tone="secondary" size={13}>
					No configuration on {g.plan.label} matches this deal’s freezer{d.freezerModel ? ` (${d.freezerModel})` : ''}. {canPick ? 'Pick one with Change.' : 'Ask a manager to pick one.'} Configurations are set up in KoolSpace → Margin splits.
				</Text>
			) : (
				<View style={{ gap: 10 }}>
					<View>
						<Text weight="semibold" size={20}>
							{naira(r.unlockPrice)}
						</Text>
						<Text tone="tertiary" size={12}>
							Unlock price · {r.configuration}
							{!g.picked ? ' (closest match to the freezer)' : ''}
						</Text>
						<Text tone="secondary" size={12}>
							Weekly allocation · {naira(r.weeklyTotal)} a week
						</Text>
					</View>
					{BARS.map((b) => (
						<View key={b.key} style={{ gap: 4 }}>
							<View style={{ flexDirection: 'row', justifyContent: 'space-between' }}>
								<Text size={12}>
									{b.label} – {pctText(s[b.pct])}
								</Text>
								<Text weight="semibold" size={12}>
									{naira(r[b.key])}
								</Text>
							</View>
							{bar(s[b.pct], b.color)}
						</View>
					))}
					<View style={{ padding: 10, borderRadius: 10, backgroundColor: colors.background, gap: 4 }}>
						<View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
							<Coins size={14} color={GREEN} />
							<Text weight="medium" size={13}>
								Commission for {d.salesAgent.name ?? 'the agent'}
							</Text>
						</View>
						<Text weight="semibold" size={18} style={{ color: GREEN }}>
							{naira(g.commissionEarned)}
						</Text>
						<Text tone="tertiary" size={12}>
							earned so far · {g.weeksPaid} of {g.plan.weeks} weeks paid · {naira(r.commission)} a week · {naira(g.commissionTotal)} over the plan
						</Text>
						{bar(g.commissionTotal ? (g.commissionEarned / g.commissionTotal) * 100 : 0, '#4a9e6b')}
						{!d.marketplace ? (
							<Text tone="tertiary" size={11}>
								Commission counts the weeks the customer pays on the marketplace, once their account is linked.
							</Text>
						) : null}
					</View>
					<Text tone="tertiary" size={11}>
						The three add up to 100%: the week’s money is split into the freezer account and the stock account, with the stock half shared between the commission and the margin. Minimum stock-buy {naira(r.minBuy)}, sold at {naira(r.sellPrice)} ({pctText(s.markupPct)} markup).
					</Text>
				</View>
			)}
			{picking ? <PickConfiguration d={d} onClose={() => setPicking(false)} /> : null}
		</Card>
	);
}

function PickConfiguration({ d, onClose }: { d: KsDeal; onClose: () => void }) {
	const g = d.margin!;
	const [setMargin, { isLoading }] = useSetKsDealMarginMutation();
	const [plan, setPlan] = useState<KsMarginPlan>(g.plan.key);
	const [rowId, setRowId] = useState(g.picked ? (g.row?.id ?? '') : '');
	const rows = g.options.find((o) => o.key === plan)?.rows ?? [];
	const save = async (body: { plan: KsMarginPlan | null; rowId: string | null }) => {
		try {
			await setMargin({ id: d.id, ...body }).unwrap();
			toastSuccess('Margin split updated');
			onClose();
		} catch (e) {
			toastError(orgErrorMessage(e, "Couldn't change it"));
		}
	};
	return (
		<Sheet visible onClose={onClose} title="Margin split for this deal">
			<View style={{ padding: 16, gap: 14 }}>
				<Select label="Tab" options={g.options.map((o) => ({ value: o.key, label: o.label }))} value={plan} onChange={(v) => (setPlan(v), setRowId(''))} />
				<Select label="Configuration" placeholder={rows.length ? 'Pick a configuration' : 'None on this tab yet'} options={rows.map((r) => ({ value: r.id, label: r.configuration }))} value={rowId} onChange={setRowId} />
				<Button title="Save" loading={isLoading} disabled={!rowId} onPress={() => void save({ plan, rowId })} />
				<Button title="Use the closest match" variant="ghost" disabled={isLoading} onPress={() => void save({ plan: null, rowId: null })} />
			</View>
		</Sheet>
	);
}

function MarketplacePlan({ d }: { d: KsDeal }) {
	if (!d.marketplace)
		return (
			<Card title="Marketplace account" padded>
				<Text tone="tertiary" size={13}>
					Not linked yet. It links by itself when the customer signs up on the marketplace through {d.salesAgent.name ?? 'the agent'}’s link{d.salesAgent.code ? ` (User ID ${d.salesAgent.code})` : ''} with the same phone or email. Their plan and payments then show here.
				</Text>
			</Card>
		);
	const sm = d.marketplace.summary ?? {};
	const week = sm.this_week ?? null;
	return (
		<Card title="Marketplace plan and payments" aside={<Button title="Full history" size="sm" variant="ghost" onPress={() => router.push(`/sales/marketplace-customers?customer=${encodeURIComponent(d.marketplace!.customerId)}` as Href)} />} padded>
			<View style={{ flexDirection: 'row', flexWrap: 'wrap' }}>
				<Field label="Freezer">{sm.freezer ?? null}</Field>
				<Field label="Weekly target">{sm.weekly_target != null ? naira(sm.weekly_target) : null}</Field>
				<Field label="Weeks done">{sm.weeks_done != null ? `${sm.weeks_done}${sm.weeks_left != null ? ` · ${sm.weeks_left} left` : ''}` : null}</Field>
				<Field label="This week">{week?.target != null ? `${naira(week.spent ?? 0)} of ${naira(week.target)}` : null}</Field>
				{Number(sm.extra_weeks) > 0 ? <Field label="Extra weeks">{String(sm.extra_weeks)}</Field> : null}
				<Field label="Last update">{d.marketplace.lastEventAt ? shortDay(d.marketplace.lastEventAt) : null}</Field>
			</View>
			{sm.weekly_target == null ? (
				<Text tone="tertiary" size={12}>
					Linked to their marketplace account. The plan shows once their freezer plan starts.
				</Text>
			) : null}
		</Card>
	);
}

function Accounts({ d, m }: { d: KsDeal; m: KsMe }) {
	const { colors } = useTheme();
	const [add, { isLoading }] = useAddKsAccountMutation();
	const [open, setOpen] = useState(false);
	const [kind, setKind] = useState<'freezer' | 'stock'>('stock');
	const [amount, setAmount] = useState('');
	const canEdit = m.can['KoolSpace Orders']?.edit && ['open', 'active', 'on_hold'].includes(d.status);
	const label = (v: string | null) => m.financing.find((x) => x.value === v)?.label ?? v ?? '';
	const financing = kind === 'freezer' ? d.accountRule.freezer : d.accountRule.stock;
	const live = d.accounts.filter((a) => a.status !== 'cancelled');
	const canAddFreezer = Boolean(d.accountRule.freezer) && d.currentStage === 'prospecting' && !live.some((a) => a.kind === 'freezer');
	const submit = async () => {
		if (!financing) return;
		try {
			await add({ id: d.id, kind, financing, amount: amount ? Number(amount) : undefined }).unwrap();
			toastSuccess(kind === 'stock' && d.status === 'active' ? 'Restock account added' : 'Account added');
			setOpen(false);
			setAmount('');
		} catch (err) {
			toastError(orgErrorMessage(err, "Couldn't add the account"));
		}
	};
	return (
		<Card title="Accounts" aside={canEdit ? <Button title={d.status === 'active' ? 'Restock' : 'Add account'} size="sm" variant="outline" onPress={() => (setKind(canAddFreezer ? 'freezer' : 'stock'), setOpen(true))} /> : undefined} padded>
			<Text tone="tertiary" size={12}>
				{d.orderTypeLabel}: {d.accountRule.freezer ? `freezer on ${label(d.accountRule.freezer).toLowerCase()} + ` : ''}stock on {label(d.accountRule.stock).toLowerCase()}.
			</Text>
			{d.accounts.length === 0 ? (
				<Text tone="tertiary" size={13} style={{ marginTop: 8 }}>
					No accounts yet.
				</Text>
			) : (
				d.accounts.map((a) => (
					<View key={a.id} style={{ flexDirection: 'row', gap: 8, paddingVertical: 8, borderTopWidth: 1, borderTopColor: colors.border, marginTop: 4 }}>
						<View style={{ flex: 1 }}>
							<Text size={13}>
								<Text weight="semibold" size={13} style={{ textTransform: 'capitalize' }}>
									{a.kind}
								</Text>{' '}
								· {a.financingLabel}
							</Text>
							<Text tone="tertiary" size={11}>
								Added {shortDay(a.createdAt)}
								{a.externalRef ? ` · Marketplace ${a.externalRef}` : ''}
								{a.note ? ` · ${a.note}` : ''}
							</Text>
						</View>
						<View style={{ alignItems: 'flex-end' }}>
							<Text weight="semibold" size={13}>
								{a.amount ? naira(a.amount) : '—'}
							</Text>
							<Text tone="tertiary" size={11}>
								{a.status}
							</Text>
						</View>
					</View>
				))
			)}
			{open ? (
				<Sheet visible onClose={() => setOpen(false)} title={d.status === 'active' ? 'Restock' : 'Add an account'}>
					<View style={{ padding: 16, gap: 14 }}>
						<Select label="Account" options={[...(canAddFreezer ? [{ value: 'freezer' as const, label: `Freezer · ${label(d.accountRule.freezer)}` }] : []), { value: 'stock' as const, label: `Stock · ${label(d.accountRule.stock)}` }]} value={kind} onChange={setKind} />
						<Input label="Amount (₦)" keyboardType="numeric" value={amount} onChangeText={setAmount} />
						<Button title="Add" loading={isLoading} onPress={submit} />
					</View>
				</Sheet>
			) : null}
		</Card>
	);
}

const CHANNEL_LABEL: Record<string, string> = { call: 'Call', sms: 'SMS', whatsapp: 'WhatsApp', email: 'Email', visit: 'Visit', other: 'Other' };
const OUTCOME_LABEL: Record<string, string> = { open: 'Open', promised: 'Promised to pay', paid: 'Paid', no_answer: 'No answer', refused: 'Refused', escalated: 'Escalated' };

function Followups({ d, m }: { d: KsDeal; m: KsMe }) {
	const { colors } = useTheme();
	const [add, { isLoading }] = useAddKsFollowupMutation();
	const can = m.can['KoolSpace Payment Monitoring'];
	const [f, setF] = useState({ channel: 'call', note: '', outcome: 'open', promiseDate: '', promiseAmount: '' });
	const [escalate, setEscalate] = useState(false);
	const submit = async () => {
		if (f.note.trim().length < 3) return toastError('Write what happened');
		try {
			await add({ id: d.id, channel: f.channel, note: f.note.trim(), outcome: f.outcome, promiseDate: f.promiseDate || null, promiseAmount: f.promiseAmount ? Number(f.promiseAmount) : null, escalated: escalate || undefined }).unwrap();
			toastSuccess(escalate ? 'Follow-up escalated' : 'Follow-up logged');
			setF({ channel: 'call', note: '', outcome: 'open', promiseDate: '', promiseAmount: '' });
			setEscalate(false);
		} catch (err) {
			toastError(orgErrorMessage(err, "Couldn't log the follow-up"));
		}
	};
	return (
		<Card title="Payment follow-ups" padded>
			{can?.create && d.status === 'active' ? (
				<View style={{ gap: 12, paddingBottom: 12 }}>
					<View style={{ flexDirection: 'row', gap: 8 }}>
						<Select style={{ flex: 1 }} label="Channel" options={m.followupChannels.map((c) => ({ value: c, label: CHANNEL_LABEL[c] ?? c }))} value={f.channel} onChange={(v) => setF((p) => ({ ...p, channel: v }))} />
						<Select style={{ flex: 1 }} label="Outcome" options={m.followupOutcomes.filter((o) => o !== 'escalated').map((o) => ({ value: o, label: OUTCOME_LABEL[o] ?? o }))} value={f.outcome} onChange={(v) => setF((p) => ({ ...p, outcome: v }))} />
					</View>
					<View style={{ flexDirection: 'row', gap: 8 }}>
						<View style={{ flex: 1 }}>
							<DatePicker label="Promised on" value={f.promiseDate} onChange={(v) => setF((p) => ({ ...p, promiseDate: v ?? '' }))} />
						</View>
						<View style={{ flex: 1 }}>
							<Input label="Promised (₦)" keyboardType="numeric" value={f.promiseAmount} onChangeText={(v) => setF((p) => ({ ...p, promiseAmount: v }))} />
						</View>
					</View>
					<TextArea label="What happened" value={f.note} onChangeText={(v) => setF((p) => ({ ...p, note: v }))} />
					{can.edit ? (
						<View style={{ flexDirection: 'row' }}>
							<Chip on={escalate} onPress={() => setEscalate(!escalate)} label="Escalate to the escalation line" />
						</View>
					) : null}
					<Button title="Log follow-up" loading={isLoading} onPress={submit} />
				</View>
			) : null}
			{d.followups.length === 0 ? (
				<Text tone="tertiary" size={13}>
					No follow-ups yet.
				</Text>
			) : (
				d.followups.map((x) => (
					<View key={x.id} style={{ paddingVertical: 8, borderTopWidth: 1, borderTopColor: colors.border, gap: 2 }}>
						<Text size={13}>
							<Text weight="semibold" size={13}>
								{x.officer.name ?? 'Officer'}
							</Text>{' '}
							· {CHANNEL_LABEL[x.channel] ?? x.channel} · {OUTCOME_LABEL[x.outcome] ?? x.outcome}
						</Text>
						<Text tone="tertiary" size={11}>
							{dayTime(x.createdAt)}
						</Text>
						<Text size={13}>{x.note}</Text>
						{x.promiseDate || x.promiseAmount ? (
							<Text tone="tertiary" size={12}>
								Promise: {x.promiseAmount ? naira(x.promiseAmount) : ''} {x.promiseDate ? `on ${shortDay(x.promiseDate)}` : ''}
							</Text>
						) : null}
					</View>
				))
			)}
		</Card>
	);
}

function StatusActions({ d, m }: { d: KsDeal; m: KsMe }) {
	const [change, { isLoading }] = useChangeKsStatusMutation();
	const [asking, setAsking] = useState<null | 'hold' | 'cancel' | 'close'>(null);
	const [note, setNote] = useState('');
	const control = m.can['KoolSpace Stage Override']?.edit;
	const cancel = m.can['KoolSpace Orders']?.delete;
	const go = async (action: 'hold' | 'resume' | 'cancel' | 'close') => {
		try {
			await change({ id: d.id, action, note: note.trim() || undefined }).unwrap();
			toastSuccess({ hold: 'Put on hold', resume: 'Resumed', cancel: 'Deal cancelled', close: 'Deal closed' }[action]);
			setAsking(null);
			setNote('');
		} catch (err) {
			toastError(orgErrorMessage(err, "Couldn't change the deal"));
		}
	};
	const buttons = [control && d.status === 'open' && { key: 'hold' as const, label: 'Put on hold' }, control && d.status === 'on_hold' && { key: 'resume' as const, label: 'Resume' }, control && d.status === 'active' && { key: 'close' as const, label: 'Close deal' }, cancel && ['open', 'on_hold'].includes(d.status) && { key: 'cancel' as const, label: 'Cancel deal' }].filter(Boolean) as { key: 'hold' | 'resume' | 'cancel' | 'close'; label: string }[];
	if (!buttons.length) return null;
	return (
		<View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
			{buttons.map((b) => (
				<Button key={b.key} title={b.label} size="sm" variant={b.key === 'cancel' ? 'danger' : 'outline'} loading={isLoading && !asking} onPress={() => (b.key === 'resume' ? void go('resume') : setAsking(b.key))} />
			))}
			{asking ? (
				<Sheet visible onClose={() => setAsking(null)} title={{ hold: 'Put on hold', cancel: 'Cancel the deal', close: 'Close the deal' }[asking]}>
					<View style={{ padding: 16, gap: 14 }}>
						<TextArea label="Reason *" value={note} onChangeText={setNote} />
						<Button title="Confirm" variant={asking === 'cancel' ? 'danger' : 'primary'} loading={isLoading} disabled={note.trim().length < 3} onPress={() => void go(asking)} />
					</View>
				</Sheet>
			) : null}
		</View>
	);
}
