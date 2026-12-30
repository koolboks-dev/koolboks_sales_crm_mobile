import React, { useState } from 'react';
import { Alert, Image, Pressable, View } from 'react-native';
import { router, type Href } from 'expo-router';
import * as WebBrowser from 'expo-web-browser';
import { ChevronRight, Paperclip, Trash } from 'lucide-react-native';
import { useCan, usePrivilege } from '@/contexts/PrivilegeContext';
import { toastError, toastSuccess } from '@/lib/toast';
import { pickPhoto, takePhoto } from '@/lib/upload';
import { apiBaseUrl } from '@/utils/apiBase';
import { orgErrorMessage } from '@/store/services/orgApi';
import {
	useDeleteWeekReceiptMutation,
	useGetAgentMarketplaceCustomerQuery,
	useGetMarketplaceCustomerQuery,
	useGetWeekPaymentsQuery,
	useGetWeekReceiptsQuery,
	useLazyGetWeekReceiptLinkQuery,
	useUploadWeekReceiptMutation,
	type MarketplaceCustomer,
	type MarketplaceCustomerDetail,
	type MarketplaceOrder,
	type MarketplacePlan,
	type PlannedPlan,
	type WeekReceipt,
} from '@/store/services/marketplaceApi';
import { angazaApproved, angazaRegistered, angazaRejected, dealRejected } from './customerStatusFilter';
import { naira, shortDate, weeksText } from './format';
import { ownershipOf, pctLabel } from './ownership';
import { AngazaDecisionBadge, ProspectStatusBadge } from '@/components/features/sales-support/SalesSupportUi';
import { useTheme } from '@/theme/ThemeContext';
import { Card, EmptyState, ProgressBar, Segmented, Tag } from '@/components/ui/kit';
import Skeleton from '@/components/ui/Skeleton';
import Text from '@/components/ui/Text';
import Input from '@/components/ui/Input';
import Button from '@/components/ui/Button';
import Sheet from '@/components/ui/Sheet';

// The web's marketplace/CustomerTable, CustomerStatus, MarketplaceCustomerModal,
// CustomerTabs, KoolspaceDealStatus and WeekReceipts: a KoolSpace customer's
// freezer plan, weekly spend (with receipts), purchases, financing and activity.

const planOf = (c: MarketplaceCustomer) => c.plans?.[0] ?? null;
const stageText = (s: string) => {
	const t = s.replace(/_/g, ' ');
	return t.charAt(0).toUpperCase() + t.slice(1);
};
const dayLong = (iso: string) => new Date(`${iso.slice(0, 10)}T12:00:00Z`).toLocaleDateString('en-GB', { weekday: 'short', day: 'numeric', month: 'short', timeZone: 'UTC' });
const weekRange = (start: string) => `${dayLong(start)} – ${dayLong(new Date(Date.parse(`${start.slice(0, 10)}T12:00:00Z`) + 6 * 86400000).toISOString().slice(0, 10))}`;
const thisMonday = () => {
	const now = new Date(new Date().toLocaleString('en-US', { timeZone: 'Africa/Lagos' }));
	now.setDate(now.getDate() - ((now.getDay() + 6) % 7));
	return `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}-${String(now.getDate()).padStart(2, '0')}`;
};

/** Where a KoolSpace customer stands: Sales Support badge, Angaza's decision, the deal. */
export function CustomerStatus({ c }: { c: MarketplaceCustomer }) {
	const { colors } = useTheme();
	const s = c.salesSupport;
	const deal = dealRejected(c) ? <Tag text="KoolSpace deal rejected" tone="error" /> : null;
	if (s === undefined) return deal;
	if (!s)
		return (
			<View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 6 }}>
				<Text tone="tertiary" size={12}>
					No Sales Support record
				</Text>
				{deal}
			</View>
		);
	const registered = angazaRegistered(c);
	const pending = registered && !angazaApproved(c) && !angazaRejected(c);
	const reason = s.status === 'rejected' && s.rejectionReason ? s.rejectionReason.replace(/^Rejected on Angaza:?\s*/i, '') : null;
	return (
		<View style={{ gap: 4 }}>
			<View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 6, alignItems: 'center' }}>
				<ProspectStatusBadge status={s.status} rejectionReason={s.rejectionReason} />
				<AngazaDecisionBadge status={s.status} rejectionReason={s.rejectionReason} decision={s.angazaDecision} />
				{deal}
			</View>
			<Text tone="tertiary" size={11}>
				{registered ? [s.angazaReference ?? 'On Angaza', pending ? 'awaiting Angaza' : null].filter(Boolean).join(' · ') : 'Not on Angaza yet'}
			</Text>
			{reason ? (
				<Text size={11} style={{ color: colors.error }}>
					{reason}
				</Text>
			) : null}
		</View>
	);
}

/** The list of marketplace customers (web: CustomerTable), as cards. */
export function CustomerList({ items, onOpen, showStatus = false }: { items: MarketplaceCustomer[]; onOpen: (id: string) => void; showStatus?: boolean }) {
	const { colors } = useTheme();
	return (
		<Card>
			{items.map((c, i) => {
				const p = planOf(c);
				const planned = p ? null : (c.assignment?.planned ?? null);
				const owing = c.financing?.owing ?? 0;
				const short = p?.this_week ? p.this_week.still_to_buy : 0;
				return (
					<Pressable key={c.id} onPress={() => onOpen(c.id)} accessibilityRole="button" style={{ flexDirection: 'row', alignItems: 'center', gap: 8, padding: 14, borderTopWidth: i ? 1 : 0, borderTopColor: colors.border }}>
						<View style={{ flex: 1, gap: 4 }}>
							<Text weight="semibold" size={14}>
								{c.name}
							</Text>
							<Text tone="tertiary" size={12}>
								{[c.business_name, c.phone, `joined ${shortDate(c.referred_at)}`].filter(Boolean).join(' · ')}
							</Text>
							<Text tone="secondary" size={12}>
								{[p ? `${p.freezer} · ${naira(p.weekly_target)} a week · ${p.weeks_done} done, ${p.weeks_left} left` : planned ? [planned.freezer ?? 'Planned', planned.weeklyTarget ? `${naira(planned.weeklyTarget)} a week` : null, 'starts after approval'].filter(Boolean).join(' · ') : 'No plan yet', owing > 0 ? `${naira(owing)} owing` : null].filter(Boolean).join(' · ')}
							</Text>
							{p?.this_week ? (
								<Text size={12} style={{ color: short > 0 ? colors.warning : colors.textSecondary }}>
									This week {naira(p.this_week.spent)} / {naira(p.this_week.target)}
									{short > 0 ? ` · ${naira(short)} to go` : ''}
									{p.extra_weeks > 0 ? ` · +${weeksText(p.extra_weeks)} added` : ''}
								</Text>
							) : null}
							{c.assignment ? (
								<View style={{ flexDirection: 'row' }}>
									<Tag text={`Assigned · ${stageText(c.assignment.stage)}`} tone="warn" />
								</View>
							) : null}
							{showStatus ? <CustomerStatus c={c} /> : null}
						</View>
						<ChevronRight size={18} color={colors.textTertiary} />
					</Pressable>
				);
			})}
		</Card>
	);
}

function Tile({ label, value, tone }: { label: string; value: React.ReactNode; tone?: 'good' | 'bad' | 'warn' }) {
	const { colors } = useTheme();
	return (
		<View style={{ width: '50%', paddingVertical: 6, paddingRight: 8 }}>
			<Text tone="tertiary" size={11}>
				{label}
			</Text>
			<Text weight="semibold" size={16} style={{ color: tone === 'good' ? colors.success : tone === 'bad' ? colors.error : tone === 'warn' ? colors.warning : colors.textPrimary }}>
				{value}
			</Text>
		</View>
	);
}

type Ctx = { customerId: string; memberId?: string; canAdd: boolean };

/** A week's spend receipts: open, add (photo + amount), remove. */
function WeekReceipts({ ctx, weekStart, planId, receipts }: { ctx: Ctx; weekStart: string; planId?: string | null; receipts: WeekReceipt[] }) {
	const { colors } = useTheme();
	const [getLink] = useLazyGetWeekReceiptLinkQuery();
	const [upload, { isLoading }] = useUploadWeekReceiptMutation();
	const [remove] = useDeleteWeekReceiptMutation();
	const [adding, setAdding] = useState(false);
	const [amount, setAmount] = useState('');
	const open = (r: WeekReceipt) =>
		void getLink(r.id)
			.unwrap()
			.then((l) => WebBrowser.openBrowserAsync(l.absolute ? l.url : `${apiBaseUrl().replace(/\/+$/, '')}/${l.url.replace(/^\/+/, '')}`))
			.catch(() => toastError("Couldn't open the receipt. Try again."));
	const add = async (from: 'camera' | 'library') => {
		const ph = from === 'camera' ? await takePhoto() : await pickPhoto();
		if (ph === 'denied') return toastError('Camera access unavailable or denied. Please grant camera permission.');
		if (!ph) return;
		try {
			await upload({ customerId: ctx.customerId, memberId: ctx.memberId, file: { uri: ph.uri, name: ph.name, type: ph.type } as unknown as File, weekStart, planId: planId ?? undefined, amount: amount ? Number(amount) : undefined }).unwrap();
			toastSuccess('Receipt added');
			setAdding(false);
			setAmount('');
		} catch (e) {
			toastError(orgErrorMessage(e, "Couldn't add the receipt"));
		}
	};
	const drop = (r: WeekReceipt) =>
		Alert.alert('Remove receipt', 'Remove this receipt? Everyone who looks after this customer will stop seeing it.', [
			{ text: 'Keep', style: 'cancel' },
			{ text: 'Remove', style: 'destructive', onPress: () => void remove({ id: r.id, customerId: ctx.customerId }).unwrap().then(() => toastSuccess('Receipt removed')).catch((e: unknown) => toastError(orgErrorMessage(e))) },
		]);
	return (
		<View style={{ gap: 6 }}>
			{receipts.map((r) => (
				<View key={r.id} style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
					<Pressable onPress={() => open(r)} accessibilityRole="link" style={{ flex: 1, flexDirection: 'row', alignItems: 'center', gap: 6 }}>
						<Paperclip size={13} color={colors.brandOrangeText} />
						<Text size={12} numberOfLines={1} style={{ flex: 1, color: colors.brandOrangeText }}>
							{r.amount ? `${naira(r.amount)} · ` : ''}
							{r.name}
							{r.uploadedBy.name ? ` · ${r.uploadedBy.name}` : ''}
						</Text>
					</Pressable>
					{r.canRemove ? (
						<Pressable onPress={() => drop(r)} accessibilityRole="button" accessibilityLabel="Remove receipt" hitSlop={6}>
							<Trash size={14} color={colors.error} />
						</Pressable>
					) : null}
				</View>
			))}
			{ctx.canAdd ? (
				adding ? (
					<View style={{ gap: 6 }}>
						<Input label="Amount on the receipt (₦, optional)" keyboardType="numeric" value={amount} onChangeText={setAmount} />
						<View style={{ flexDirection: 'row', gap: 6 }}>
							<Button title="Take photo" size="sm" loading={isLoading} onPress={() => void add('camera')} />
							<Button title="From photos" size="sm" variant="outline" disabled={isLoading} onPress={() => void add('library')} />
							<Button title="Cancel" size="sm" variant="ghost" onPress={() => setAdding(false)} />
						</View>
					</View>
				) : (
					<Button title="Add receipt" size="sm" variant="ghost" style={{ alignSelf: 'flex-start' }} onPress={() => setAdding(true)} />
				)
			) : null}
		</View>
	);
}

function PlanCard({ p, ctx }: { p: MarketplacePlan; ctx: Ctx }) {
	const { colors } = useTheme();
	const done = p.weeks_done ?? 0;
	const total = Math.max(1, p.projected_weeks ?? done + (p.weeks_left ?? 0));
	const pays = useGetWeekPaymentsQuery({ customerId: ctx.customerId, memberId: ctx.memberId }, { skip: !ctx.customerId });
	const own = ownershipOf(p, pays.currentData);
	const pct = Number(pctLabel(Math.max(own.pct ?? 0, Math.min(100, (done / total) * 100))));
	return (
		<Card padded>
			<View style={{ flexDirection: 'row', gap: 12 }}>
				{p.freezer_image_url ? <Image source={{ uri: p.freezer_image_url }} accessibilityLabel={p.freezer} resizeMode="contain" style={{ width: 72, height: 72, borderRadius: 8, backgroundColor: colors.background }} /> : null}
				<View style={{ flex: 1, gap: 4 }}>
					<Text weight="semibold" size={15}>
						{p.freezer}
						{p.is_extra_plan ? ' · extra plan' : ''}
					</Text>
					<View style={{ flexDirection: 'row' }}>{p.complete || own.paidOff ? <Tag text="Paid off" tone="ok" /> : (p.extra_weeks ?? 0) > 0 ? <Tag text={`+${weeksText(p.extra_weeks)} added`} tone="error" /> : <Tag text="On track" tone="ok" />}</View>
					<Text tone="secondary" size={12}>
						{naira(p.weekly_target)} a week · {weeksText(p.plan_weeks ?? 0)} plan{p.plan_total ? ` · ${naira(p.plan_total)} in total` : ''}
					</Text>
				</View>
			</View>
			<View style={{ flexDirection: 'row', alignItems: 'center', gap: 8, marginTop: 10 }}>
				<View style={{ flex: 1 }}>
					<ProgressBar pct={Math.max(pct, done > 0 || own.paid > 0 ? 2 : 0)} color="#F58220" height={8} label={`${p.freezer}: towards owning it`} />
				</View>
				<Text weight="semibold" size={12}>
					{pct}%
				</Text>
			</View>
			{own.paid > 0 ? (
				<Text tone="secondary" size={12}>
					Paid <Text weight="semibold" size={12}>{naira(own.paid)}</Text> over {own.weeks} week{own.weeks === 1 ? '' : 's'}
					{p.plan_total ? ` of ${naira(p.plan_total)}` : p.plan_weeks ? ` of ${weeksText(p.plan_weeks)}` : ''}
				</Text>
			) : null}
			<View style={{ flexDirection: 'row', flexWrap: 'wrap', marginTop: 6 }}>
				<Tile label="Weeks done" value={`${done} (${p.weeks_met ?? 0} met)`} />
				<Tile label="Weeks missed" value={p.weeks_missed ?? 0} tone={(p.weeks_missed ?? 0) > 0 ? 'bad' : undefined} />
				<Tile label="Weeks left" value={p.weeks_left ?? 0} />
				<Tile label="Extra weeks" value={p.extra_weeks ?? 0} tone={(p.extra_weeks ?? 0) > 0 ? 'bad' : 'good'} />
				<Tile label="Bought so far" value={naira(p.bought_total ?? 0)} />
				<Tile label="Still to buy" value={naira(p.remaining_total ?? 0)} />
			</View>
			{(p.extra_weeks ?? 0) > 0 ? (
				<Text tone="secondary" size={12}>
					Short weeks added <Text weight="semibold" size={12}>{weeksText(p.extra_weeks)}</Text>: {weeksText(p.plan_weeks ?? 0)} became {weeksText(p.projected_weeks ?? 0)}. Buying above {naira(p.weekly_target)} a week brings it back down.
				</Text>
			) : null}
		</Card>
	);
}

function PlannedCard({ planned }: { planned: PlannedPlan }) {
	const { colors } = useTheme();
	const total = planned.basket.reduce((n, b) => n + (b.price ?? 0), 0);
	return (
		<Card padded>
			<Text weight="semibold" size={15}>
				{planned.freezer ?? 'Freezer not chosen yet'}
				{planned.package ? ` · ${planned.package}` : ''}
			</Text>
			<View style={{ flexDirection: 'row', marginTop: 4 }}>
				<Tag text="Planned with the agent" tone="warn" />
			</View>
			<View style={{ flexDirection: 'row', flexWrap: 'wrap', marginTop: 6 }}>
				<Tile label="Weekly target" value={planned.weeklyTarget ? naira(planned.weeklyTarget) : 'Not set yet'} tone={planned.weeklyTarget ? undefined : 'bad'} />
				<Tile label="Products a week" value={planned.basket.length} />
				<Tile label="Weeks owing" value="Starts with the plan" />
			</View>
			{planned.basket.length ? (
				<View style={{ gap: 4, marginTop: 6 }}>
					<Text weight="medium" size={13}>
						What they’ll buy each week
					</Text>
					{planned.basket.map((b, i) => (
						<View key={i} style={{ flexDirection: 'row', paddingVertical: 4, borderTopWidth: 1, borderTopColor: colors.border }}>
							<Text size={13} style={{ flex: 1 }}>
								{b.name}
								{b.quantity ? <Text tone="tertiary" size={12}>{` × ${b.quantity}${b.unit ? ` ${b.unit}` : ''}`}</Text> : null}
							</Text>
							<Text size={13}>{b.price ? naira(b.price) : '—'}</Text>
						</View>
					))}
					{planned.weeklyTarget && total > 0 && Math.abs(total - planned.weeklyTarget) > 1 ? (
						<Text tone="tertiary" size={12}>
							Products listed add up to {naira(total)}; some may not show their price.
						</Text>
					) : null}
				</View>
			) : null}
			<Text tone="tertiary" size={12} style={{ marginTop: 6 }}>
				Their weeks, weekly spend and anything owing start once Credit approves and the marketplace opens the freezer plan.
			</Text>
		</Card>
	);
}

function DealStatusCard({ c, onOpenDeal }: { c: MarketplaceCustomerDetail; onOpenDeal: (id: string) => void }) {
	const { colors } = useTheme();
	const deal = c.koolspace!;
	const closed = ['rejected', 'cancelled', 'closed'].includes(deal.status);
	const done = deal.stages.filter((s) => s.status === 'completed' || s.status === 'skipped').length;
	const freezer = [deal.freezerModel, deal.package, deal.chiller].filter(Boolean).join(' · ');
	return (
		<Card padded>
			<View style={{ flexDirection: 'row', alignItems: 'flex-start', gap: 8 }}>
				<View style={{ flex: 1 }}>
					<Text weight="semibold" size={14}>
						KoolSpace deal <Text tone="tertiary" size={13}>{deal.code}</Text>
					</Text>
					<Text tone="secondary" size={12}>
						{deal.orderTypeLabel} · {closed ? deal.statusLabel : deal.monitoring ? 'Payment monitoring: follow their payments below' : `Now at ${deal.currentStageLabel}`}
						{deal.weeklyTotal ? ` · ${naira(deal.weeklyTotal)} a week` : ''}
					</Text>
				</View>
				<Tag text={closed ? deal.statusLabel : deal.monitoring ? 'Registered' : `Step ${Math.min(done + 1, deal.stages.length)} of ${deal.stages.length}`} tone={closed ? 'error' : deal.monitoring ? 'ok' : 'warn'} />
			</View>
			<Text size={13} style={{ marginTop: 8 }}>
				{deal.orderType === 'stock_now' ? `Stock Now: the customer already owns their freezer${deal.existingFreezerSerial ? ` (serial ${deal.existingFreezerSerial})` : ''}.` : freezer ? `${freezer}${deal.angazaId ? ` · Angaza ID ${deal.angazaId}` : ''}` : 'No freezer selected yet: select the freezer the customer wants on the deal.'}
			</Text>
			{deal.accounts.length ? (
				<Text tone="tertiary" size={12}>
					{deal.accounts.map((a) => `${a.kind === 'freezer' ? 'Freezer' : 'Stock'} account: ${a.financingLabel}${a.status === 'active' ? ' (registered)' : ''}`).join(' · ')}
				</Text>
			) : null}
			<View style={{ gap: 4, marginTop: 8 }}>
				{deal.stages.map((s) => (
					<Text key={s.stage} size={12} style={{ color: s.status === 'completed' ? colors.success : s.stage === deal.currentStage && s.status === 'in_progress' ? colors.brandOrangeText : colors.textTertiary }}>
						{s.status === 'completed' ? '✓' : s.status === 'skipped' ? '–' : s.status === 'in_progress' ? '●' : '○'} {s.label}
					</Text>
				))}
			</View>
			<Button title="Open the deal" size="sm" variant="outline" style={{ alignSelf: 'flex-start', marginTop: 8 }} onPress={() => onOpenDeal(deal.id)} />
		</Card>
	);
}

type Tab = 'plan' | 'weekly' | 'next' | 'purchases' | 'financing' | 'activity';
const TABS: { value: Tab; label: string }[] = [
	{ value: 'plan', label: 'Freezer plan' },
	{ value: 'weekly', label: 'Weekly spend' },
	{ value: 'next', label: 'Next week' },
	{ value: 'purchases', label: 'Purchases' },
	{ value: 'financing', label: 'Owing & financing' },
	{ value: 'activity', label: 'Activity' },
];

/** One marketplace customer. `memberId`: one of that agent's customers (admin view). */
export function CustomerSheet({ customerId, memberId, dealPath, onClose }: { customerId: string; memberId?: string; dealPath: string; onClose: () => void }) {
	const [tab, setTab] = useState<Tab>('plan');
	const own = useGetMarketplaceCustomerQuery(customerId, { skip: Boolean(memberId) });
	const admin = useGetAgentMarketplaceCustomerQuery({ memberId: memberId ?? '', id: customerId }, { skip: !memberId });
	const { currentData: c, isError } = memberId ? admin : own;
	const canAdminEdit = useCan('marketplaceAgents').edit;
	const { canAccess } = usePrivilege();
	const receipts = useGetWeekReceiptsQuery({ customerId, memberId }).currentData ?? [];
	const ctx: Ctx = { customerId, memberId, canAdd: memberId ? canAdminEdit : true };
	const plans = c?.plans ?? [];
	const canOrder = !customerId.startsWith('deal-') && (!memberId || canAccess('ksCustomerOrders', 'create'));
	const orderable = Boolean(c && (plans.length > 0 || c.koolspace?.status === 'active' || c.koolspace?.monitoring));
	const openDeal = (id: string) => (onClose(), router.push(`${dealPath}/${id}` as Href));
	return (
		<Sheet visible onClose={onClose} title={c?.name ?? (!isError ? 'Loading customer…' : 'Customer')} maxHeight="95%">
			<View style={{ padding: 16, gap: 12 }}>
				{!c && !isError ? (
					<Skeleton style={{ height: 300 }} />
				) : isError || !c ? (
					<EmptyState title="Couldn't load this customer" message="The marketplace may be unreachable. Close and try again shortly." />
				) : (
					<>
						<Text tone="secondary" size={13}>
							{[c.business_name, c.phone, c.email].filter(Boolean).join(' · ')}
						</Text>
						<Text tone="tertiary" size={12}>
							{c.assignment ? 'Assigned from the Customer interests sheet' : 'Joined through your link'} {shortDate(c.referred_at)}
							{c.address ? ` · ${c.address}` : ''}
						</Text>
						{canOrder && orderable ? <Button title="Order" size="sm" style={{ alignSelf: 'flex-start' }} onPress={() => (onClose(), router.push(`/sales/marketplace-customers/${encodeURIComponent(customerId)}/order` as Href))} /> : null}
						<Segmented<Tab> label="Customer details" size="sm" value={tab} onChange={setTab} options={TABS} />
						{tab === 'plan' ? (
							<>
								{c.koolspace ? <DealStatusCard c={c} onOpenDeal={openDeal} /> : null}
								{plans.length === 0 ? (
									c.assignment?.planned ? (
										<PlannedCard planned={c.assignment.planned} />
									) : c.koolspace ? (
										<Text tone="secondary" size={13}>
											Their freezer plan, weekly target and payments show here once the deal reaches payment monitoring.
										</Text>
									) : (
										<EmptyState title="No freezer plan yet" message="Once they accept a freezer offer, their weekly target and weeks show here." />
									)
								) : (
									plans.map((p, i) => <PlanCard key={p.id ?? i} p={p} ctx={ctx} />)
								)}
							</>
						) : null}
						{tab === 'weekly' ? <WeeklySpend plans={plans} ctx={ctx} receipts={receipts} planned={c.assignment?.planned} /> : null}
						{tab === 'next' ? (
							plans.length === 0 ? (
								c.assignment?.planned?.basket.length ? (
									<PlannedCard planned={c.assignment.planned} />
								) : (
									<EmptyState title="Nothing coming up" message="Next week's target shows once a freezer plan starts." />
								)
							) : (
								plans.map((p, i) => (
									<Card key={p.id ?? i} padded>
										<Text weight="semibold" size={14}>
											{p.freezer}
										</Text>
										<View style={{ flexDirection: 'row', flexWrap: 'wrap' }}>
											<Tile label="Still to buy this week" value={naira(p.this_week?.still_to_buy ?? 0)} tone={(p.this_week?.still_to_buy ?? 0) > 0 ? 'bad' : 'good'} />
											<Tile label={`Next week (from ${p.next_week ? shortDate(p.next_week.week_start) : '—'})`} value={naira(p.next_week?.target ?? 0)} />
										</View>
										<Text tone="tertiary" size={12}>
											Next week is {naira(p.weekly_target)} plus anything left unbought this week. You’ll get a reminder on Monday, and another if they miss it.
										</Text>
									</Card>
								))
							)
						) : null}
						{tab === 'purchases' ? <Purchases orders={c.recent_orders ?? []} planned={c.assignment?.planned} /> : null}
						{tab === 'financing' ? <Financing c={c} /> : null}
						{tab === 'activity' ? <Activity activity={c.activity ?? []} /> : null}
					</>
				)}
			</View>
		</Sheet>
	);
}

function WeeklySpend({ plans, ctx, receipts, planned }: { plans: MarketplacePlan[]; ctx: Ctx; receipts: WeekReceipt[]; planned?: PlannedPlan | null }) {
	const { colors } = useTheme();
	if (plans.length === 0) {
		if (!planned && !receipts.length) return <EmptyState title="No weekly spend yet" message="Weekly spend is tracked once a freezer plan starts." />;
		const monday = thisMonday();
		const weeks = [...new Set([monday, ...receipts.map((r) => r.weekStart)])].sort().reverse();
		const total = receipts.reduce((n, r) => n + (r.amount ?? 0), 0);
		return (
			<View style={{ gap: 10 }}>
				<Card padded>
					<Text weight="semibold" size={14}>
						{planned?.freezer ?? 'Weekly spend'}
					</Text>
					<Text tone="secondary" size={12}>
						{planned?.weeklyTarget ? `${naira(planned.weeklyTarget)} a week, chosen with the agent` : 'No weekly target yet'} · {receipts.length} receipt{receipts.length === 1 ? '' : 's'}
						{total > 0 ? ` · ${naira(total)} recorded` : ''}
					</Text>
					<Text tone="tertiary" size={12}>
						Their weeks are counted against the target once the marketplace opens the freezer plan. Receipts added before then are kept here.
					</Text>
				</Card>
				{weeks.map((w) => (
					<Card key={w} padded>
						<Text weight="medium" size={13}>
							{w === monday ? 'This week' : `Week of ${shortDate(w)}`}
						</Text>
						<WeekReceipts ctx={ctx} weekStart={w} receipts={receipts.filter((r) => r.weekStart === w)} />
					</Card>
				))}
			</View>
		);
	}
	return (
		<View style={{ gap: 12 }}>
			{plans.map((p, pi) => {
				const history = p.weeks ?? [];
				const rows = [
					...(p.this_week ? [{ start: p.this_week.week_start, target: p.this_week.target, spent: p.this_week.spent, carriedIn: p.this_week.carried_in, status: 'now' as const, stillToBuy: p.this_week.still_to_buy, n: history.length + 1 }] : []),
					...history.map((x, i) => ({ start: x.week_start, target: x.target, spent: x.spent, carriedIn: x.carried_in, status: x.met ? ('met' as const) : ('missed' as const), stillToBuy: undefined as number | undefined, n: i + 1 })).reverse(),
				];
				const met = history.filter((x) => x.met).length;
				const mine = receipts.filter((r) => !r.planId || !p.id || r.planId === p.id);
				return (
					<View key={p.id ?? pi} style={{ gap: 8 }}>
						<Text weight="semibold" size={14}>
							{p.freezer}{' '}
							<Text tone="tertiary" size={12}>
								{naira(p.weekly_target)} a week · {met} of {history.length} weeks met · {mine.length} receipt{mine.length === 1 ? '' : 's'}
							</Text>
						</Text>
						{rows.length === 0 ? (
							<Text tone="tertiary" size={13}>
								The first week starts soon.
							</Text>
						) : (
							rows.map((w) => {
								const pct = w.target > 0 ? Math.round((w.spent / w.target) * 100) : 0;
								const diff = w.spent - w.target;
								const color = w.status === 'met' ? '#10B981' : w.status === 'missed' ? '#EF4444' : '#F58220';
								return (
									<Card key={w.start} padded>
										<View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
											<Text weight="semibold" size={13} style={{ flex: 1 }}>
												Week {w.n} <Text tone="tertiary" size={12}>· {weekRange(w.start)}</Text>
											</Text>
											<Tag text={w.status === 'now' ? 'This week' : w.status === 'met' ? 'Target met' : 'Missed'} tone={w.status === 'now' ? 'warn' : w.status === 'met' ? 'ok' : 'error'} />
										</View>
										<View style={{ flexDirection: 'row', alignItems: 'center', gap: 8, marginTop: 8 }}>
											<View style={{ flex: 1 }}>
												<ProgressBar pct={pct} color={color} />
											</View>
											<Text size={12}>
												<Text weight="semibold" size={12}>
													{naira(w.spent)}
												</Text>{' '}
												· {pct}%
											</Text>
										</View>
										<View style={{ flexDirection: 'row', flexWrap: 'wrap', marginTop: 4 }}>
											<Tile label="Target" value={naira(w.target)} />
											<Tile label="Carried in" value={naira(w.carriedIn)} />
											<Tile label="Bought" value={naira(w.spent)} />
											{w.status === 'now' ? <Tile label="Still to buy" value={naira(w.stillToBuy ?? Math.max(0, -diff))} tone={(w.stillToBuy ?? -diff) > 0 ? 'warn' : 'good'} /> : diff >= 0 ? <Tile label="Over target" value={naira(diff)} tone="good" /> : <Tile label="Short by" value={naira(-diff)} tone="bad" />}
										</View>
										<View style={{ borderTopWidth: 1, borderTopColor: colors.border, paddingTop: 6 }}>
											<WeekReceipts ctx={ctx} weekStart={w.start.slice(0, 10)} planId={p.id} receipts={mine.filter((r) => r.weekStart === w.start.slice(0, 10))} />
										</View>
									</Card>
								);
							})
						)}
					</View>
				);
			})}
		</View>
	);
}

const STEPS = ['Ordered', 'Paid', 'Delivered'] as const;
const stepOf = (o: MarketplaceOrder) => {
	if (/cancel|fail|refund/i.test(o.status) || /fail|cancel/i.test(o.payment_status)) return -1;
	if (o.delivered_at || /deliver|complete/i.test(o.status)) return 2;
	if (/paid|success|complete/i.test(o.payment_status) || o.financed) return 1;
	return 0;
};

function Purchases({ orders, planned }: { orders: MarketplaceOrder[]; planned?: PlannedPlan | null }) {
	const { colors } = useTheme();
	if (!orders.length) return planned?.basket.length ? <PlannedCard planned={planned} /> : <EmptyState title="No purchases yet" message="Their marketplace orders show here." />;
	const total = orders.reduce((s, o) => s + (o.total || 0), 0);
	const financed = orders.filter((o) => o.financed);
	return (
		<View style={{ gap: 10 }}>
			<View style={{ flexDirection: 'row', flexWrap: 'wrap' }}>
				<Tile label="Orders" value={String(orders.length)} />
				<Tile label="Spent" value={naira(total)} />
				<Tile label="On financing" value={`${financed.length} · ${naira(financed.reduce((s, o) => s + o.total, 0))}`} />
				<Tile label="Average order" value={naira(total / orders.length)} />
			</View>
			{orders.map((o) => {
				const step = stepOf(o);
				return (
					<Card key={o.id} padded>
						<View style={{ flexDirection: 'row', gap: 8 }}>
							<View style={{ flex: 1 }}>
								<Text weight="semibold" size={14}>
									{o.order_number}
								</Text>
								<Text tone="tertiary" size={12}>
									{new Date(o.created_at).toLocaleString('en-GB', { weekday: 'short', day: 'numeric', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit', timeZone: 'Africa/Lagos' })}
								</Text>
							</View>
							<Text weight="semibold" size={15}>
								{naira(o.total)}
							</Text>
						</View>
						<View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 6, marginTop: 6 }}>
							<Tag text={o.financed ? 'Inventory financing' : 'Paid outright'} tone={o.financed ? 'warn' : undefined} />
							<Tag text={o.payment_status.replace(/_/g, ' ')} tone={/paid|success|complete/i.test(o.payment_status) ? 'ok' : /fail|cancel/i.test(o.payment_status) ? 'error' : 'warn'} />
						</View>
						<Text size={12} style={{ marginTop: 6, color: step < 0 ? colors.error : colors.textSecondary }}>
							{step < 0 ? o.status.replace(/_/g, ' ') : STEPS.map((l, i) => `${i <= step ? '✓' : '○'} ${l}${l === 'Delivered' && o.delivered_at ? ` ${shortDate(o.delivered_at)}` : ''}`).join('   ')}
						</Text>
						{o.items.map((it, i) => (
							<View key={i} style={{ flexDirection: 'row', paddingVertical: 4, borderTopWidth: i ? 0 : 1, borderTopColor: colors.border, marginTop: i ? 0 : 6 }}>
								<Text size={12} style={{ flex: 1 }}>
									{it.name} <Text tone="tertiary" size={11}>{`${it.quantity} × ${naira(it.unit_price)}`}</Text>
								</Text>
								<Text size={12}>{naira(it.quantity * it.unit_price)}</Text>
							</View>
						))}
					</Card>
				);
			})}
		</View>
	);
}

function Financing({ c }: { c: MarketplaceCustomerDetail }) {
	const { colors } = useTheme();
	const f = c.financing;
	const orders = c.recent_orders ?? [];
	const financed = orders.filter((o) => o.financed);
	const owing = f?.owing ?? 0;
	const limit = f?.has_credit ? f.credit_limit : 0;
	const used = limit > 0 ? Math.min(100, Math.round((owing / limit) * 100)) : 0;
	const tone = used >= 90 ? '#EF4444' : used >= 70 ? '#F59E0B' : '#10B981';
	return (
		<View style={{ gap: 10 }}>
			<Card padded>
				<Text weight="semibold" size={14}>
					Credit used
				</Text>
				{f?.has_credit ? (
					<>
						<Text weight="bold" size={26} style={{ color: tone }}>
							{used}% <Text tone="tertiary" size={13}>of {naira(limit)}</Text>
						</Text>
						<ProgressBar pct={used} color={tone} height={10} label="Credit used" />
						<View style={{ flexDirection: 'row', flexWrap: 'wrap', marginTop: 6 }}>
							<Tile label="Owing now" value={naira(owing)} tone={owing > 0 ? 'bad' : 'good'} />
							<Tile label="Still available" value={naira(Math.max(0, limit - owing))} tone="good" />
						</View>
						<View style={{ flexDirection: 'row' }}>
							<Tag text={f.blocked ? 'Financing blocked' : `Financing ${f.access}`} tone={f.blocked ? 'error' : /open|active|allowed|on/i.test(f.access) ? 'ok' : 'warn'} />
						</View>
					</>
				) : (
					<Text tone="secondary" size={13}>
						No credit line. They pay outright: no inventory financing.
					</Text>
				)}
			</Card>
			<Card padded>
				<Text weight="semibold" size={14}>
					Orders on financing
				</Text>
				<Text tone="tertiary" size={12}>
					{financed.length} of {orders.length} recent orders · {naira(financed.reduce((s, o) => s + o.total, 0))}
				</Text>
				{financed.length === 0 ? (
					<Text tone="secondary" size={13} style={{ marginTop: 6 }}>
						None of their recent orders were on financing. Orders paid outright don’t add to what they owe.
					</Text>
				) : (
					financed.map((o) => (
						<View key={o.id} style={{ flexDirection: 'row', alignItems: 'center', gap: 8, paddingVertical: 6, borderTopWidth: 1, borderTopColor: colors.border }}>
							<View style={{ flex: 1 }}>
								<Text size={13}>{o.order_number}</Text>
								<Text tone="tertiary" size={11}>
									{shortDate(o.created_at)}
								</Text>
							</View>
							<Tag text={o.payment_status.replace(/_/g, ' ')} tone={/paid|success|complete/i.test(o.payment_status) ? 'ok' : 'warn'} />
							<Text weight="semibold" size={13}>
								{naira(o.total)}
							</Text>
						</View>
					))
				)}
			</Card>
		</View>
	);
}

const EVENT: Record<string, string> = {
	'customer.referred': 'Signed up through your link',
	'plan.opened': 'Started a freezer plan',
	'order.delivered': 'Order delivered',
	'week.started': 'New week started',
	'week.closed': 'Week ended',
	'deal.created': 'KoolSpace deal opened',
	'deal.stage_started': 'Stage started',
	'deal.stage_completed': 'Stage done',
	'deal.stage_skipped': 'Stage not needed',
};
const detailOf = (e: { event: string; payload: Record<string, unknown> }) => {
	const p = e.payload ?? {};
	if (typeof p.text === 'string' && p.text) return { text: p.text, missed: false };
	const week = p.week as { met?: boolean; spent?: number; target?: number } | undefined;
	if (e.event === 'week.closed' && week) return { text: `Bought ${naira(week.spent)} of ${naira(week.target)}`, missed: week.met === false };
	const order = p.order as { order_number?: string; total?: number } | undefined;
	if (order?.order_number) return { text: `${order.order_number}${order.total ? ` · ${naira(order.total)}` : ''}`, missed: false };
	const plan = p.plan as { freezer?: string; weekly_target?: number } | undefined;
	if (plan?.freezer) return { text: `${plan.freezer}${plan.weekly_target ? ` · ${naira(plan.weekly_target)} a week` : ''}`, missed: false };
	return { text: '', missed: false };
};

function Activity({ activity }: { activity: MarketplaceCustomerDetail['activity'] }) {
	const { colors } = useTheme();
	if (!activity.length) return <EmptyState title="No activity yet" message="Sign-ups, new plans, deliveries and weekly results show here." />;
	const byDay = new Map<string, typeof activity>();
	for (const e of activity) {
		const d = new Date(e.received_at).toLocaleDateString('en-CA', { timeZone: 'Africa/Lagos' });
		byDay.set(d, [...(byDay.get(d) ?? []), e]);
	}
	return (
		<View style={{ gap: 12 }}>
			{[...byDay.entries()].map(([day, events]) => (
				<View key={day} style={{ gap: 6 }}>
					<Text tone="tertiary" weight="semibold" size={12}>
						{new Date(`${day}T12:00:00Z`).toLocaleDateString('en-GB', { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric', timeZone: 'UTC' })}
					</Text>
					{events.map((e, i) => {
						const d = detailOf(e);
						const label = EVENT[e.event] ?? (e.event.startsWith('deal.') ? 'KoolSpace deal updated' : e.event.replace(/[._]/g, ' '));
						return (
							<View key={i} style={{ padding: 10, borderRadius: 10, borderWidth: 1, borderColor: d.missed ? colors.error : colors.border, gap: 2 }}>
								<View style={{ flexDirection: 'row', gap: 6 }}>
									<Text weight="medium" size={13} style={{ flex: 1 }}>
										{label}
										{d.missed ? <Text size={13} style={{ color: colors.error }}> · missed</Text> : null}
									</Text>
									<Text tone="tertiary" size={11}>
										{new Date(e.received_at).toLocaleTimeString('en-GB', { hour: '2-digit', minute: '2-digit', timeZone: 'Africa/Lagos' })}
									</Text>
								</View>
								{d.text ? (
									<Text tone="secondary" size={12}>
										{d.text}
									</Text>
								) : null}
							</View>
						);
					})}
				</View>
			))}
		</View>
	);
}
