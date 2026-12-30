import React, { useEffect, useState } from 'react';
import { Linking, Pressable, View } from 'react-native';
import { router, usePathname, type Href } from 'expo-router';
import * as WebBrowser from 'expo-web-browser';
import { Check, ChevronRight, Recycle } from 'lucide-react-native';
import { useApiError } from '@/hooks/useApiError';
import { toastError, toastSuccess } from '@/lib/toast';
import { WEB_URL } from '@/config';
import { orgErrorMessage } from '@/store/services/orgApi';
import {
	DECISION_LABEL,
	EVALUATION_TYPE_LABEL,
	S4N_PRICING_STATUSES,
	S4N_STATUS_LABEL,
	naira,
	useGetS4nEvaluationQuery,
	useGetS4nEvaluationsQuery,
	useGetS4nMeQuery,
	useGetS4nOptionsQuery,
	useGetS4nPriceQueriesQuery,
	useReviewS4nPriceQueryMutation,
	useS4nCloseMutation,
	useS4nDeclineMutation,
	useS4nDecideMutation,
	useS4nReopenMutation,
	useSubmitS4nPriceQueryMutation,
	type S4nDecision,
	type S4nEvaluation,
	type S4nEvaluationDetail,
	type S4nPriceQuery,
	type S4nStatus,
} from '@/store/services/scrap4newApi';
import { BATTERY_WORD, CLEANLINESS_COLOR, COMPONENT_WORD, CONDITION_COLOR, DecisionPill, Pill, STAGE_COLOR, StatusPill, Thumbs, dayTime, shortDay, soft } from './S4nUi';
import NewEvaluation from './NewEvaluation';
import { useTheme } from '@/theme/ThemeContext';
import Page, { PageHeading } from '@/components/shell/Page';
import { AccessRestricted } from '@/components/ui/StatePanel';
import { Card, EmptyState, Pager, SearchBox, Segmented, Select, TextArea } from '@/components/ui/kit';
import Skeleton from '@/components/ui/Skeleton';
import Text from '@/components/ui/Text';
import Input from '@/components/ui/Input';
import Button from '@/components/ui/Button';
import Sheet from '@/components/ui/Sheet';

// The web's app/scrap4new (Sales' copy at /sales/scrap4new): Evaluations, an
// evaluation (what was assessed, the offer, the customer's decision, price
// queries, the journey and timeline) and Price queries. The later operations
// steps (freezer selection, KoolBuy form, credit, debit mandate, sales order,
// delivery) are the Scrap Team's and open on the web.

const PAGE_SIZE = 25;
const STATUSES = (Object.keys(S4N_STATUS_LABEL) as string[]).filter((s) => s !== 'new_evaluation') as S4nStatus[];
const QUERY_COLOR: Record<string, string> = { pending: '#D97706', approved: '#16A34A', rejected: '#DC2626' };
const plural = (n: number, w: string) => `${n} ${w}${n === 1 ? '' : 's'}`;
const items = (e: S4nEvaluation) => [e.freezerCount ? plural(e.freezerCount, 'freezer') : null, e.componentCount ? plural(e.componentCount, 'component') : null].filter(Boolean).join(' · ') || '—';
const baseOf = (pathname: string) => (pathname.startsWith('/sales/') ? '/sales/scrap4new' : '/scrap4new');
const useS4nCan = () => {
	const me = useGetS4nMeQuery().data?.data;
	return (module: string, action: 'view' | 'create' | 'edit' | 'delete') => Boolean(me?.can?.[module]?.[action]);
};
const attempt = async (p: Promise<unknown>, ok: string, fallback: string) => {
	try {
		await p;
		toastSuccess(ok);
		return true;
	} catch (err) {
		toastError(orgErrorMessage(err, fallback));
		return false;
	}
};

export function Evaluations() {
	const { colors } = useTheme();
	const base = baseOf(usePathname() ?? '');
	const [wizard, setWizard] = useState(false);
	const [search, setSearch] = useState('');
	const [query, setQuery] = useState('');
	const [status, setStatus] = useState('');
	const [state, setState] = useState('');
	const [decision, setDecision] = useState('');
	const [page, setPage] = useState(1);
	useEffect(() => {
		const t = setTimeout(() => (setQuery(search.trim()), setPage(1)), 300);
		return () => clearTimeout(t);
	}, [search]);
	const canCreate = Boolean(useGetS4nMeQuery().data?.data.can['Scrap4New Evaluations']?.create);
	const { data, isLoading, isError, error, refetch } = useGetS4nEvaluationsQuery({ search: query || undefined, status: status || undefined, state: state || undefined, decision: (decision || undefined) as S4nDecision | undefined, page, limit: PAGE_SIZE }, { pollingInterval: 60_000 });
	useApiError(isError, error, "Couldn't load the evaluations.");
	const rows = data?.data ?? [];
	const total = data?.pagination.total ?? 0;
	const filtered = Boolean(query || status || state || decision);
	return (
		<Page>
			<PageHeading title="Evaluations" subtitle={isLoading ? 'Loading…' : `${total.toLocaleString('en-NG')} evaluation${total === 1 ? '' : 's'}`} right={canCreate ? <Button title="New evaluation" size="sm" onPress={() => setWizard(true)} /> : undefined} />
			<View style={{ gap: 12 }}>
				<SearchBox value={search} onChangeText={setSearch} placeholder="Search by ID, name, phone, agent, brand, state…" />
				<Select label="Status" options={[{ value: '', label: 'Any status' }, ...STATUSES.map((s) => ({ value: s, label: S4N_STATUS_LABEL[s] }))]} value={status} onChange={(v) => (setStatus(v), setPage(1))} />
				<View style={{ flexDirection: 'row', gap: 12 }}>
					<Select style={{ flex: 1 }} label="State" options={[{ value: '', label: 'Any state' }, ...(data?.states ?? []).map((s) => ({ value: s, label: s }))]} value={state} onChange={(v) => (setState(v), setPage(1))} />
					<Select style={{ flex: 1 }} label="Customer decision" options={[{ value: '', label: 'Any decision' }, ...(Object.keys(DECISION_LABEL) as S4nDecision[]).map((d) => ({ value: d, label: DECISION_LABEL[d] }))]} value={decision} onChange={(v) => (setDecision(v), setPage(1))} />
				</View>
				{isError ? (
					<EmptyState icon={Recycle} title="Evaluations aren't available" message="Check your connection and try again." action={<Button title="Try again" variant="outline" onPress={() => refetch()} />} />
				) : isLoading ? (
					[0, 1, 2, 3].map((i) => <Skeleton key={i} style={{ height: 80 }} />)
				) : rows.length === 0 ? (
					<EmptyState icon={Recycle} title={filtered ? 'No evaluations match' : 'No evaluations yet'} message={filtered ? 'Try a different search or clear the filters.' : 'Evaluate a customer’s old freezer, solar panels or batteries to make a trade-in offer.'} action={!filtered && canCreate ? <Button title="New evaluation" onPress={() => setWizard(true)} /> : undefined} />
				) : (
					<Card>
						{rows.map((e, i) => (
							<Pressable key={e.id} onPress={() => router.push(`${base}/evaluation/${e.id}` as Href)} accessibilityRole="button" style={{ flexDirection: 'row', alignItems: 'center', gap: 8, padding: 14, borderTopWidth: i ? 1 : 0, borderTopColor: colors.border }}>
								<View style={{ flex: 1, gap: 4 }}>
									<View style={{ flexDirection: 'row', gap: 8 }}>
										<Text weight="semibold" size={14} numberOfLines={1} style={{ flex: 1 }}>
											{e.businessName || e.customerName}
										</Text>
										<Text weight="semibold" size={14}>
											{naira(e.tradeInOffer)}
										</Text>
									</View>
									<Text tone="tertiary" size={12}>
										{[e.code, items(e), e.state, e.agent?.name, shortDay(e.times.created)].filter(Boolean).join(' · ')}
									</Text>
									<View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 6 }}>
										<StatusPill status={e.status} />
										<DecisionPill decision={e.customerDecision} />
									</View>
								</View>
								<ChevronRight size={18} color={colors.textTertiary} />
							</Pressable>
						))}
					</Card>
				)}
				<Pager page={page} pages={data?.pagination.totalPages ?? 1} onChange={setPage} />
			</View>
			{wizard ? <NewEvaluation basePath={base} onClose={() => setWizard(false)} /> : null}
		</Page>
	);
}

function Field({ label, children }: { label: string; children: React.ReactNode }) {
	return (
		<View style={{ width: '50%', paddingVertical: 5, paddingRight: 8 }}>
			<Text tone="tertiary" size={11}>
				{label}
			</Text>
			{typeof children === 'string' || typeof children === 'number' || children == null ? <Text size={13}>{children ?? '—'}</Text> : children}
		</View>
	);
}
const EVENT_WORD: Record<string, string> = {
	created: 'Evaluation created',
	customer_accepted: 'Customer accepted the offer',
	needs_time: 'Customer needs time',
	price_query: 'Price query raised',
	price_query_approved: 'Price query approved',
	price_query_rejected: 'Price query rejected',
	freezer_selected: 'New freezer selected',
	koolbuy_form: 'Sent to the KoolBuy form',
	koolbuy_form_confirmed: 'KoolBuy form completed',
	credit_approved: 'Credit approved',
	credit_rejected: 'Credit rejected',
	back_to_selection: 'Back to freezer selection',
	debit_mandate_completed: 'Debit mandate completed',
	sales_order_created: 'Sales order created',
	delivery_scheduled: 'Delivery scheduled',
	delivery_completed: 'Delivery completed',
	closed: 'Evaluation cancelled',
	reopened: 'Evaluation reopened',
	submitted: 'Submitted for pricing',
	evaluation_started: 'Scrap Team started evaluating',
	price_issued: 'Price issued',
	price_awaiting_approval: 'Price sent for the Lead’s approval',
	price_approved: 'Price approved by the Lead',
	price_sent_back: 'Price sent back by the Lead',
	declined: 'Customer declined',
	prospected: 'Prospected on Angaza',
	moved: 'Moved on the pipeline',
};
const eventWords = (kind: string) => EVENT_WORD[kind] ?? kind.replace(/_/g, ' ').replace(/^./, (c) => c.toUpperCase());

export function EvaluationScreen({ id }: { id: string }) {
	const { colors } = useTheme();
	const base = baseOf(usePathname() ?? '');
	const can = useS4nCan();
	const { data, isLoading, isError, error, refetch } = useGetS4nEvaluationQuery(id, { skip: !id, pollingInterval: 30_000 });
	const e = data?.data;
	const [queryOpen, setQueryOpen] = useState(false);
	const [closing, setClosing] = useState(false);
	const [reopen, { isLoading: reopening }] = useS4nReopenMutation();
	if (isLoading)
		return (
			<Page>
				<Skeleton style={{ height: 400 }} />
			</Page>
		);
	if (isError || !e) {
		const missing = (error as { status?: number })?.status === 404;
		return (
			<Page>
				<EmptyState icon={Recycle} title={missing ? 'Evaluation not found' : "This evaluation isn't available"} message={missing ? "It doesn't exist, or it isn't one you can see." : 'Check your connection and try again.'} action={<Button title={missing ? 'Back to evaluations' : 'Try again'} variant="outline" onPress={() => (missing ? router.push(`${base}/evaluations` as Href) : void refetch())} />} />
			</Page>
		);
	}
	const canClose = can('Scrap4New Evaluations', 'delete');
	const closable = canClose && !['completed', 'closed', 'declined'].includes(e.status) && !e.salesOrder;
	const pricing = S4N_PRICING_STATUSES.includes(e.status);
	const steps = e.stages;
	const at = Math.max(0, Math.min(steps.length - 1, e.workflowStage - 1));
	const completed = e.status === 'completed';
	const closedNow = e.status === 'closed' || e.status === 'declined';
	const location = [e.city, e.lga, e.state].filter(Boolean).join(', ');
	const opsStep = !['submitted', 'under_evaluation', 'price_approval', 'offer_generated', 'needs_time', 'price_review', 'completed', 'closed', 'declined'].includes(e.status);
	return (
		<Page>
			<Button title="‹ Evaluations" size="sm" variant="ghost" style={{ alignSelf: 'flex-start' }} onPress={() => router.push(`${base}/evaluations` as Href)} />
			<View style={{ gap: 14 }}>
				<View style={{ gap: 4 }}>
					<View style={{ flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', gap: 8 }}>
						<Text weight="bold" size={20}>
							{e.code}
						</Text>
						<StatusPill status={e.status} />
					</View>
					<Text tone="secondary" size={13}>
						{e.businessName ? `${e.businessName} · ${e.customerName}` : e.customerName}
					</Text>
				</View>
				<View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
					{closable ? <Button title="Cancel evaluation" size="sm" variant="outline" onPress={() => setClosing(true)} /> : null}
					{canClose && closedNow ? <Button title="Reopen" size="sm" variant="outline" loading={reopening} onPress={() => void attempt(reopen(e.id).unwrap(), `${e.code} is open again`, "Couldn't reopen the evaluation")} /> : null}
					{WEB_URL ? <Button title="PDF report (web)" size="sm" variant="ghost" onPress={() => void WebBrowser.openBrowserAsync(`${WEB_URL}${base}/evaluation/${e.id}`)} /> : null}
				</View>
				{e.status === 'closed' ? (
					<Text size={13} style={{ color: colors.error }}>
						Cancelled{e.closedReason ? `: ${e.closedReason}` : ''}
					</Text>
				) : null}
				{e.status === 'declined' ? (
					<Text size={13} style={{ color: colors.error }}>
						The customer declined{e.declinedReason ? `: ${e.declinedReason}` : ''}
					</Text>
				) : null}
				<Card title="Customer journey" padded>
					{steps.map((s, i) => {
						const c = STAGE_COLOR[s.key as S4nStatus] ?? '#94A3B8';
						const done = i < at || (completed && i === at);
						const current = i === at && !completed && !closedNow;
						return (
							<View key={s.key} style={{ flexDirection: 'row', alignItems: 'center', gap: 10, paddingVertical: 5, opacity: done || current ? 1 : 0.5 }} accessibilityState={{ selected: current }}>
								<View style={{ width: 22, height: 22, borderRadius: 11, borderWidth: 2, borderColor: done || current ? c : colors.border, backgroundColor: done ? soft(c, 0.22) : colors.surface, alignItems: 'center', justifyContent: 'center' }}>{done ? <Check size={12} color={c} /> : null}</View>
								<Text size={13} weight={current ? 'semibold' : 'regular'} style={current ? { color: c } : undefined}>
									{s.label}
								</Text>
							</View>
						);
					})}
				</Card>
				{e.aiSummary ? (
					<Card title="Evaluation summary" padded>
						<Text size={14}>{e.aiSummary}</Text>
					</Card>
				) : null}
				<Card padded>
					<Text tone="tertiary" size={12}>
						Trade-in offer
					</Text>
					{pricing ? (
						<>
							<Text weight="semibold" size={16}>
								Waiting for the Scrap Team’s price
							</Text>
							<Text tone="tertiary" size={12}>
								The pricing rules suggest {naira(e.systemOffer)}
							</Text>
						</>
					) : (
						<Text weight="bold" size={24} style={{ color: '#F57E16' }}>
							{naira(e.tradeInOffer)}
						</Text>
					)}
					<Text tone="secondary" size={12}>
						{[e.freezerCount > 0 || e.componentCount === 0 ? plural(e.freezerCount, 'freezer') : null, e.componentCount > 0 ? plural(e.componentCount, 'component') : null].filter(Boolean).join(' · ')}
						{e.systemOffer !== e.tradeInOffer && !pricing ? ` · revised from ${naira(e.systemOffer)}` : ''}
					</Text>
				</Card>
				<Decision e={e} queryOpen={queryOpen} onReject={() => setQueryOpen(true)} />
				{queryOpen && (e.status === 'offer_generated' || e.status === 'needs_time') ? <PriceQueryForm e={e} onDone={() => setQueryOpen(false)} /> : null}
				{opsStep ? (
					<Card padded>
						<Text size={13}>
							Now at <Text weight="semibold">{S4N_STATUS_LABEL[e.status]}</Text>: the Scrap Team carries it on (freezer selection, KoolBuy form, credit, debit mandate, sales order and delivery).
						</Text>
						{WEB_URL ? <Button title="Continue on the web" size="sm" variant="outline" style={{ alignSelf: 'flex-start', marginTop: 8 }} onPress={() => void WebBrowser.openBrowserAsync(`${WEB_URL}${base}/evaluation/${e.id}`)} /> : null}
					</Card>
				) : null}
				<Card title="Customer information" aside={<Pill text={EVALUATION_TYPE_LABEL[e.evaluationType]} color="#64748B" />} padded>
					<View style={{ flexDirection: 'row', flexWrap: 'wrap' }}>
						<Field label="Customer">{e.customerName}</Field>
						<Field label="Business">{e.businessName}</Field>
						<Field label="Phone">
							{e.customerPhone ? (
								<Pressable onPress={() => void Linking.openURL(`tel:${e.customerPhone}`)} accessibilityRole="link">
									<Text size={13} style={{ color: colors.brandOrangeText }}>
										{e.customerPhone}
									</Text>
								</Pressable>
							) : null}
						</Field>
						<Field label="Date">{`${shortDay(e.date)}${e.time ? ` ${e.time}` : ''}`}</Field>
						<Field label="Address">{e.businessAddress}</Field>
						<Field label="Location">{location}</Field>
						<Field label="Region">{e.region?.name ?? 'Not in a region'}</Field>
						{e.businessUnit ? <Field label="Business unit">{e.businessUnit}</Field> : null}
						<Field label="Agent">{[e.agent?.name, e.agent?.role].filter(Boolean).join(' · ')}</Field>
						<Field label="Agent phone">{e.agent?.phone}</Field>
						{e.referralSource ? <Field label="Referral">{e.referralSource}</Field> : null}
						{e.gps ? (
							<Field label="GPS">
								<Pressable onPress={() => void Linking.openURL(`https://www.google.com/maps?q=${encodeURIComponent(e.gps!)}`)} accessibilityRole="link">
									<Text size={13} style={{ color: colors.brandOrangeText }}>
										{e.gps}
									</Text>
								</Pressable>
							</Field>
						) : null}
					</View>
				</Card>
				{e.equipment.map((q, i) => (
					<Card key={q.id} title={`${q.label || `Freezer ${i + 1}`}`} aside={<Pill text={naira(q.price)} color="#F57E16" />} padded>
						<Text tone="secondary" size={12}>
							{[q.equipmentType, q.brand, q.equipmentType === 'Freezer' ? (q.capacityLitres ? `${q.capacityLitres} litres (${q.capacity})` : q.capacity) : null].filter(Boolean).join(' · ')}
						</Text>
						<View style={{ flexDirection: 'row', flexWrap: 'wrap', marginTop: 4 }}>
							<Field label="Condition">
								<Pill text={q.workingCondition} color={CONDITION_COLOR(q.workingCondition)} />
							</Field>
							<Field label="Cleanliness">{q.cleanliness ? <Pill text={q.cleanliness} color={CLEANLINESS_COLOR[q.cleanliness] ?? '#64748B'} /> : null}</Field>
							<Field label="Dent level">{q.dentLevel}</Field>
							<Field label="Rust level">{q.rustLevel}</Field>
							{q.colour ? <Field label="Colour">{q.colour}</Field> : null}
						</View>
						{q.notes ? <Text size={13}>{q.notes}</Text> : null}
						<Text tone="tertiary" size={12} style={{ marginVertical: 6 }}>
							Photos and videos ({q.media.length})
						</Text>
						<Thumbs media={q.media} />
					</Card>
				))}
				{e.components.map((c, i) => {
					const battery = c.componentType === 'battery';
					return (
						<Card key={c.id} title={c.label || `Component ${i + 1}`} aside={<Pill text={naira(c.price)} color="#F57E16" />} padded>
							<Text tone="secondary" size={12}>
								{battery ? [COMPONENT_WORD.battery, c.batteryType ? BATTERY_WORD[c.batteryType] : null, c.batteryCapacity].filter(Boolean).join(' · ') : COMPONENT_WORD.solar_panel}
							</Text>
							<View style={{ flexDirection: 'row', flexWrap: 'wrap', marginTop: 4 }}>
								<Field label="Condition">
									<Pill text={c.workingCondition === 'working' ? 'Working' : 'Not working'} color={CONDITION_COLOR(c.workingCondition)} />
								</Field>
								<Field label="Quantity">{c.quantity}</Field>
								{battery ? <Field label="Capacity">{c.batteryCapacity}</Field> : <Field label="Wattage">{c.panelWattage ? `${c.panelWattage}W` : null}</Field>}
								<Field label="Years of use">{c.yearsOfUse ?? null}</Field>
							</View>
							<Thumbs media={c.media} />
						</Card>
					);
				})}
				{e.priceQueries.length ? (
					<Card title="Price queries" padded>
						{e.priceQueries.map((q) => (
							<View key={q.id} style={{ paddingVertical: 8, borderTopWidth: 1, borderTopColor: colors.border, gap: 4 }}>
								<View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
									<Text tone="tertiary" size={12} style={{ flex: 1 }}>
										{dayTime(q.createdAt)}
										{q.agent?.name ? ` · ${q.agent.name}` : ''}
									</Text>
									<Pill text={q.status[0]!.toUpperCase() + q.status.slice(1)} color={QUERY_COLOR[q.status] ?? '#64748B'} />
								</View>
								<View style={{ flexDirection: 'row', flexWrap: 'wrap' }}>
									<Field label="System offer">{naira(q.systemOffer)}</Field>
									<Field label="Customer expects">{naira(q.expectedPrice)}</Field>
									{q.requestedFreezer ? <Field label="Wants">{q.requestedFreezer}</Field> : null}
									{q.revisedPrice != null ? <Field label="Revised price">{naira(q.revisedPrice)}</Field> : null}
								</View>
								{q.reason ? <Text size={12}>Reason: {q.reason}</Text> : null}
								{q.agentComments ? <Text size={12}>Agent: {q.agentComments}</Text> : null}
								{q.status !== 'pending' && (q.managerResponse || q.reviewedBy?.name) ? (
									<Text tone="secondary" size={12}>
										{q.reviewedBy?.name ? `${q.reviewedBy.name}${q.reviewedAt ? `, ${dayTime(q.reviewedAt)}` : ''}` : ''}
										{q.reviewedBy?.name && q.managerResponse ? ': ' : ''}
										{q.managerResponse}
									</Text>
								) : null}
							</View>
						))}
					</Card>
				) : null}
				<Card title="Timeline" padded>
					{e.events.length === 0 ? (
						<Text tone="tertiary" size={13}>
							Nothing recorded yet.
						</Text>
					) : (
						[...e.events].reverse().map((ev) => (
							<View key={ev.id} style={{ paddingVertical: 6, borderTopWidth: 1, borderTopColor: colors.border }}>
								<Text weight="medium" size={13}>
									{eventWords(ev.kind)}
								</Text>
								{ev.note ? (
									<Text tone="secondary" size={12}>
										{ev.note}
									</Text>
								) : null}
								<Text tone="tertiary" size={11}>
									{[ev.actor?.name, dayTime(ev.at)].filter(Boolean).join(' · ')}
								</Text>
							</View>
						))
					)}
				</Card>
			</View>
			{closing ? <CloseSheet e={e} onClose={() => setClosing(false)} /> : null}
		</Page>
	);
}

function Decision({ e, queryOpen, onReject }: { e: S4nEvaluationDetail; queryOpen: boolean; onReject: () => void }) {
	const can = useS4nCan();
	const [decide, { isLoading, originalArgs }] = useS4nDecideMutation();
	const [decline, declining] = useS4nDeclineMutation();
	const [declineOpen, setDeclineOpen] = useState(false);
	const [reason, setReason] = useState('');
	const [reasonError, setReasonError] = useState<string>();
	if (e.status === 'price_review') {
		const q = e.priceQueries.find((x) => x.status === 'pending');
		return (
			<Card title="Customer decision" aside={<StatusPill status="price_review" />} padded>
				{q ? (
					<View style={{ flexDirection: 'row', flexWrap: 'wrap' }}>
						<Field label="System offer">{naira(q.systemOffer)}</Field>
						<Field label="Customer expects">{naira(q.expectedPrice)}</Field>
						{q.requestedFreezer ? <Field label="Wants">{q.requestedFreezer}</Field> : null}
						{q.reason ? <Field label="Reason">{q.reason}</Field> : null}
					</View>
				) : null}
				<Text tone="secondary" size={13}>
					Waiting for the price query review
				</Text>
			</Card>
		);
	}
	if (S4N_PRICING_STATUSES.includes(e.status))
		return (
			<Card title="Customer decision" aside={<StatusPill status={e.status} />} padded>
				<Text tone="secondary" size={13}>
					{e.status === 'price_approval' ? 'The price waits for the Scrap Team Lead’s approval' : e.status === 'under_evaluation' ? `${e.evaluator?.name ?? 'The Scrap Team'} is pricing it` : 'Waiting for the Scrap Team to price it'}
				</Text>
				<Text tone="tertiary" size={12}>
					The customer can be told the price once it’s issued; you’ll get a notification.
				</Text>
			</Card>
		);
	if (e.status !== 'offer_generated' && e.status !== 'needs_time') return null;
	const canDecide = can('Scrap4New Evaluations', 'edit');
	const canQuery = can('Scrap4New Price Queries', 'create');
	const busy = (d: 'accepted' | 'needs_time') => isLoading && originalArgs?.decision === d;
	const run = (decision: 'accepted' | 'needs_time') => void attempt(decide({ id: e.id, decision }).unwrap(), decision === 'accepted' ? 'Offer accepted' : 'Marked as needing time', "Couldn't record the decision");
	return (
		<Card title="Customer decision" aside={<DecisionPill decision={e.customerDecision} />} padded>
			<View style={{ gap: 8 }}>
				<Text tone="tertiary" size={13}>
					{e.status === 'needs_time' ? "The customer asked for time. Record their answer when they're ready." : `Record the customer's answer to the ${naira(e.tradeInOffer)} offer.`}
				</Text>
				{canDecide || canQuery ? (
					<>
						{canDecide ? <Button title="Accept offer" loading={busy('accepted')} disabled={isLoading} onPress={() => run('accepted')} /> : null}
						{canQuery ? <Button title="Reject — price query" variant="outline" disabled={isLoading || queryOpen} onPress={onReject} /> : null}
						{canDecide && e.status !== 'needs_time' ? <Button title="Needs time" variant="outline" loading={busy('needs_time')} disabled={isLoading} onPress={() => run('needs_time')} /> : null}
						{canDecide ? (
							declineOpen ? (
								<View style={{ gap: 8 }}>
									<TextArea label="Why did the customer decline?" value={reason} onChangeText={(v) => (setReason(v), setReasonError(undefined))} error={reasonError} />
									<Text tone="tertiary" size={12}>
										Declined is final for this evaluation (it can be reopened later). It stays in reports.
									</Text>
									<View style={{ flexDirection: 'row', gap: 8 }}>
										<Button title="Mark as declined" style={{ flex: 1 }} loading={declining.isLoading} onPress={() => (reason.trim() ? void attempt(decline({ id: e.id, reason: reason.trim() }).unwrap(), 'Marked as declined', "Couldn't mark it as declined") : setReasonError('Say why the customer declined'))} />
										<Button title="Cancel" variant="outline" style={{ flex: 1 }} disabled={declining.isLoading} onPress={() => setDeclineOpen(false)} />
									</View>
								</View>
							) : (
								<Button title="Customer declined" variant="ghost" onPress={() => setDeclineOpen(true)} />
							)
						) : null}
					</>
				) : (
					<Text tone="tertiary" size={12}>
						Only someone who can edit evaluations records the decision.
					</Text>
				)}
			</View>
		</Card>
	);
}

function PriceQueryForm({ e, onDone }: { e: S4nEvaluationDetail; onDone: () => void }) {
	const types = useGetS4nOptionsQuery().data?.data.newFreezerTypes ?? [];
	const [expected, setExpected] = useState('');
	const [freezer, setFreezer] = useState('');
	const [reason, setReason] = useState('');
	const [comments, setComments] = useState('');
	const [error, setError] = useState('');
	const [submit, { isLoading }] = useSubmitS4nPriceQueryMutation();
	const send = async () => {
		const n = Number(expected);
		if (!(n > 0)) return setError('Enter the price the customer expects');
		if (await attempt(submit({ evaluationId: e.id, expectedPrice: n, requestedFreezer: freezer || undefined, reason: reason.trim() || undefined, agentComments: comments.trim() || undefined }).unwrap(), 'Price query sent for review', "Couldn't send the price query")) onDone();
	};
	return (
		<Card title="Submit a price query" padded>
			<View style={{ gap: 12 }}>
				<Text tone="secondary" size={13}>
					System offer <Text weight="semibold">{naira(e.tradeInOffer)}</Text>
				</Text>
				<Input label="Customer's expected price (₦)" required keyboardType="numeric" value={expected} onChangeText={(v) => (setExpected(v), setError(''))} placeholder="e.g. 120000" error={error} />
				<Select label="Freezer the customer wants" placeholder="Choose a freezer" options={types.map((t) => ({ value: t, label: t }))} value={freezer} onChange={setFreezer} />
				<Input label="Reason" value={reason} onChangeText={setReason} placeholder="Why the customer rejected the offer" />
				<TextArea label="Agent comments" value={comments} onChangeText={setComments} rows={2} placeholder="Anything else the reviewer should know" />
				<View style={{ flexDirection: 'row', gap: 8 }}>
					<Button title="Cancel" variant="outline" style={{ flex: 1 }} disabled={isLoading} onPress={onDone} />
					<Button title="Submit query" style={{ flex: 1 }} loading={isLoading} disabled={!expected} onPress={send} />
				</View>
			</View>
		</Card>
	);
}

function CloseSheet({ e, onClose }: { e: S4nEvaluationDetail; onClose: () => void }) {
	const [reason, setReason] = useState('');
	const [error, setError] = useState('');
	const [close, { isLoading }] = useS4nCloseMutation();
	const save = async () => {
		if (!reason.trim()) return setError("Say why it's being closed");
		if (await attempt(close({ id: e.id, reason: reason.trim() }).unwrap(), `${e.code} closed`, "Couldn't close the evaluation")) onClose();
	};
	return (
		<Sheet visible onClose={onClose} title={`Close ${e.code}`}>
			<View style={{ padding: 16, gap: 12 }}>
				<Text tone="secondary" size={13}>
					A closed evaluation stops moving through the journey. It can be reopened later, starting again at the offer; the reason stays in its timeline.
				</Text>
				<TextArea label="Reason" value={reason} onChangeText={(v) => (setReason(v), setError(''))} error={error} rows={3} placeholder="e.g. Customer bought elsewhere, added by mistake" />
				<View style={{ flexDirection: 'row', gap: 8 }}>
					<Button title="Cancel" variant="outline" style={{ flex: 1 }} onPress={onClose} />
					<Button title="Close evaluation" style={{ flex: 1 }} loading={isLoading} onPress={save} />
				</View>
			</View>
		</Sheet>
	);
}

type Shown = 'pending' | 'approved' | 'rejected' | 'all';
const WORD: Record<S4nPriceQuery['status'], string> = { pending: 'Pending', approved: 'Approved', rejected: 'Rejected' };

export function PriceQueries() {
	const me = useGetS4nMeQuery();
	const can = me.data?.data.can['Scrap4New Price Queries'];
	const [shown, setShown] = useState<Shown>('pending');
	const [search, setSearch] = useState('');
	const [query, setQuery] = useState('');
	useEffect(() => {
		const t = setTimeout(() => setQuery(search.trim()), 300);
		return () => clearTimeout(t);
	}, [search]);
	const list = useGetS4nPriceQueriesQuery({ status: shown, search: query || undefined }, { skip: !can?.view, pollingInterval: 60_000 });
	useApiError(list.isError, list.error, "Couldn't load the price queries.");
	if (me.isLoading)
		return (
			<Page>
				<Skeleton style={{ height: 300 }} />
			</Page>
		);
	if (!can?.view)
		return (
			<Page>
				<AccessRestricted />
			</Page>
		);
	const rows = list.data?.data ?? [];
	const pending = list.data?.counts.pending ?? 0;
	return (
		<Page>
			<PageHeading title="Price queries" subtitle={`${pending} waiting for review`} />
			<View style={{ gap: 12 }}>
				<Segmented<Shown> label="Show" size="sm" value={shown} onChange={setShown} options={[{ value: 'pending', label: pending > 0 ? `Pending (${pending})` : 'Pending' }, { value: 'approved', label: 'Approved' }, { value: 'rejected', label: 'Rejected' }, { value: 'all', label: 'All' }]} />
				<SearchBox value={search} onChangeText={setSearch} placeholder="Search customer, evaluation ID or agent" />
				{list.isLoading ? (
					[0, 1, 2].map((i) => <Skeleton key={i} style={{ height: 140 }} />)
				) : list.isError ? (
					<EmptyState icon={Recycle} title="Price queries aren't available" message="Check your connection and try again." action={<Button title="Try again" variant="outline" onPress={() => list.refetch()} />} />
				) : rows.length === 0 ? (
					<EmptyState icon={Recycle} title={query ? 'No price queries match' : shown === 'all' ? 'No price queries yet' : `No ${shown} price queries`} message={query ? 'Try another customer, evaluation ID or agent.' : 'When a customer turns down an offer and expects more, the agent raises a price query and it shows here.'} />
				) : (
					rows.map((q) => <QueryCard key={q.id} q={q} canReview={Boolean(can.edit)} />)
				)}
			</View>
		</Page>
	);
}

function QueryCard({ q, canReview }: { q: S4nPriceQuery; canReview: boolean }) {
	const base = baseOf(usePathname() ?? '');
	const { colors } = useTheme();
	return (
		<Card padded>
			<View style={{ flexDirection: 'row', alignItems: 'flex-start', gap: 8 }}>
				<View style={{ flex: 1 }}>
					<Pressable onPress={() => router.push(`${base}/evaluation/${q.evaluationId}` as Href)} accessibilityRole="link">
						<Text weight="semibold" size={15} style={{ color: colors.brandOrangeText }}>
							{q.evaluationCode ?? 'Open evaluation'}
						</Text>
					</Pressable>
					<Text tone="secondary" size={12}>
						{[q.customerName || 'Customer', q.agent?.name || 'Agent'].join(' · ')}
					</Text>
					<Text tone="tertiary" size={11}>
						{dayTime(q.createdAt)}
					</Text>
				</View>
				<Pill text={WORD[q.status] ?? q.status} color={QUERY_COLOR[q.status] ?? '#94A3B8'} />
			</View>
			<View style={{ flexDirection: 'row', flexWrap: 'wrap', marginTop: 6 }}>
				<Field label="System offer">{naira(q.systemOffer)}</Field>
				<Field label="Customer expects">
					<Text weight="semibold" size={13} style={{ color: '#D97706' }}>
						{naira(q.expectedPrice)}
					</Text>
				</Field>
				{q.requestedFreezer ? <Field label="Freezer they want">{q.requestedFreezer}</Field> : null}
				{q.reason ? <Field label="Reason">{q.reason}</Field> : null}
			</View>
			{q.agentComments ? <Text size={12}>Agent comments: {q.agentComments}</Text> : null}
			{q.status !== 'pending' ? (
				<View style={{ flexDirection: 'row', flexWrap: 'wrap' }}>
					{q.status === 'approved' ? <Field label="Revised price">{naira(q.revisedPrice)}</Field> : null}
					<Field label="Reviewed by">{q.reviewedBy?.name || '—'}</Field>
					<Field label="Reviewed">{dayTime(q.reviewedAt)}</Field>
					{q.managerResponse ? <Field label="Response">{q.managerResponse}</Field> : null}
				</View>
			) : null}
			{q.status === 'pending' && canReview ? <ReviewForm q={q} /> : null}
		</Card>
	);
}

function ReviewForm({ q }: { q: S4nPriceQuery }) {
	const { colors } = useTheme();
	const [revised, setRevised] = useState('');
	const [response, setResponse] = useState('');
	const [review, { isLoading }] = useReviewS4nPriceQueryMutation();
	const [doing, setDoing] = useState<'approve' | 'reject' | null>(null);
	const bad = revised.trim() !== '' && (!Number.isFinite(Number(revised)) || Number(revised) < 0);
	const submit = async (decision: 'approve' | 'reject') => {
		if (decision === 'approve' && bad) return;
		setDoing(decision);
		try {
			const r = await review({ id: q.id, decision, revisedPrice: decision === 'approve' && revised.trim() !== '' ? Number(revised) : undefined, response: response.trim() || undefined }).unwrap();
			toastSuccess(decision === 'reject' ? 'The price stands: back with the customer' : r.evaluation.status === 'price_approval' ? 'Revised: it waits for the Lead’s approval (above the limit)' : 'Revised: the new price is back with the customer');
		} catch (err) {
			toastError(orgErrorMessage(err, decision === 'approve' ? "Couldn't revise the price" : "Couldn't answer the price query"));
		} finally {
			setDoing(null);
		}
	};
	return (
		<View style={{ gap: 10, marginTop: 10, paddingTop: 10, borderTopWidth: 1, borderTopColor: colors.border }}>
			<Text weight="semibold" size={13}>
				Review
			</Text>
			<Input label="Revised price (₦)" keyboardType="numeric" value={revised} onChangeText={setRevised} placeholder={String(q.expectedPrice)} error={bad ? 'Enter a price of 0 or more' : undefined} />
			<Text tone="tertiary" size={12} style={{ marginTop: -6 }}>
				Leave empty to give what the customer expects. Above the approval limit, the Lead approves it first.
			</Text>
			<Input label="Response" value={response} onChangeText={setResponse} placeholder="Notes for the agent" />
			<View style={{ flexDirection: 'row', gap: 8 }}>
				<Button title="Revise the price" style={{ flex: 1 }} loading={doing === 'approve'} disabled={isLoading || bad} onPress={() => void submit('approve')} />
				<Button title="Price stands" variant="outline" style={{ flex: 1 }} loading={doing === 'reject'} disabled={isLoading} onPress={() => void submit('reject')} />
			</View>
		</View>
	);
}
