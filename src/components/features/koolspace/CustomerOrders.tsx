import React, { useMemo, useState } from 'react';
import { Image, Linking, Pressable, View } from 'react-native';
import { router, useLocalSearchParams, type Href } from 'expo-router';
import { ChevronRight, Minus, Plus, ShoppingCart, Trash } from 'lucide-react-native';
import { usePrivilege } from '@/contexts/PrivilegeContext';
import { useApiError } from '@/hooks/useApiError';
import { toastError, toastSuccess } from '@/lib/toast';
import { orgErrorMessage } from '@/store/services/orgApi';
import { useGetKsCustomerOrderQuery, useGetKsCustomerOrdersQuery, useGetKsOrderCatalogueQuery, useMoveKsCustomerOrderMutation, usePlaceKsCustomerOrderMutation, type KsCustomerOrder, type KsCustomerOrderStatus, type KsCustomerOrderView, type KsOrderCatalogue } from '@/store/services/ksCustomerOrdersApi';
import { useTheme } from '@/theme/ThemeContext';
import Page, { PageHeading } from '@/components/shell/Page';
import { Card, EmptyState, SearchBox, Segmented, Select, Stat, StatGrid, Tag, TextArea } from '@/components/ui/kit';
import Skeleton from '@/components/ui/Skeleton';
import Text from '@/components/ui/Text';
import Input from '@/components/ui/Input';
import Button from '@/components/ui/Button';
import Sheet from '@/components/ui/Sheet';

// The web's koolspace/customerOrders/CustomerOrders (Sales → KoolSpace
// orders, and KoolSpace Operations' Customer orders) and the order page an
// agent places for a KoolSpace customer (/sales/marketplace-customers/:id/order).

export const naira = (n: number) => `₦${Math.round(n).toLocaleString('en-NG')}`;
const when = (iso: string) => new Date(iso).toLocaleString('en-NG', { dateStyle: 'medium', timeStyle: 'short', timeZone: 'Africa/Lagos' });
const STEPS: { status: Exclude<KsCustomerOrderStatus, 'submitted' | 'cancelled'>; label: string; action: string }[] = [
	{ status: 'received', label: 'Order received', action: 'Mark received' },
	{ status: 'preparing', label: 'Being prepared', action: 'Being prepared' },
	{ status: 'out_for_delivery', label: 'Out for delivery', action: 'Out for delivery' },
	{ status: 'delivered', label: 'Delivered', action: 'Mark delivered' },
];
const ORDER: KsCustomerOrderStatus[] = ['submitted', 'received', 'preparing', 'out_for_delivery', 'delivered'];

export function StatusTag({ o }: { o: Pick<KsCustomerOrder, 'status' | 'statusLabel'> }) {
	if (o.status === 'submitted') return <Tag text="New" tone="ok" />;
	if (o.status === 'delivered') return <Tag text="Delivered" tone="success" />;
	if (o.status === 'cancelled') return <Tag text="Cancelled" tone="error" />;
	return <Tag text={o.statusLabel} tone="warn" />;
}

export default function CustomerOrders({ scope }: { scope: 'ops' | 'sales' }) {
	const { colors } = useTheme();
	const params = useLocalSearchParams<{ open?: string }>();
	const [view, setView] = useState<KsCustomerOrderView>(scope === 'ops' ? 'open' : 'all');
	const [q, setQ] = useState('');
	const [open, setOpen] = useState<string | null>(params.open ?? null);
	const res = useGetKsCustomerOrdersQuery({ status: view, q: q.trim() || undefined, limit: 200 }, { pollingInterval: 60_000 });
	useApiError(res.isError, res.error, "Couldn't load the orders.");
	const d = res.data?.data;
	const c = d?.counts;
	const inProgress = c ? c.received + c.preparing + c.out_for_delivery : 0;
	return (
		<Page>
			<PageHeading title={scope === 'ops' ? 'Customer orders' : 'KoolSpace orders'} subtitle={scope === 'ops' ? 'Orders from returning KoolSpace customers: receive, prepare and deliver them.' : 'Orders your KoolSpace customers placed, or you placed for them, and where each one is. Follow up payment and the next restock once delivered.'} />
			<View style={{ gap: 12 }}>
				<StatGrid>
					<Stat label="New, not received yet" value={d ? String(c?.submitted ?? 0) : '–'} tone={(c?.submitted ?? 0) > 0 ? 'warn' : undefined} />
					<Stat label="Being worked on" value={d ? String(inProgress) : '–'} />
					<Stat label="Delivered" value={d ? String(c?.delivered ?? 0) : '–'} />
					<Stat label="Invoiced (not cancelled)" value={d ? naira(d.invoiced ?? 0) : '–'} />
				</StatGrid>
				<Segmented<KsCustomerOrderView>
					label="Show"
					size="sm"
					value={view}
					onChange={setView}
					options={[
						{ value: 'open', label: `Open${c ? ` (${c.open})` : ''}` },
						{ value: 'submitted', label: `New${c ? ` (${c.submitted})` : ''}` },
						{ value: 'delivered', label: `Delivered${c ? ` (${c.delivered})` : ''}` },
						{ value: 'cancelled', label: `Cancelled${c ? ` (${c.cancelled})` : ''}` },
						{ value: 'all', label: `All${c ? ` (${c.all})` : ''}` },
					]}
				/>
				<SearchBox value={q} onChangeText={setQ} placeholder="Search invoice, customer or phone" />
				{res.isLoading || !d ? (
					<Skeleton style={{ height: 240 }} />
				) : d.items.length === 0 ? (
					<EmptyState icon={ShoppingCart} title={q ? 'No orders match' : view === 'open' && (c?.all ?? 0) > 0 ? 'Every order is delivered' : 'No orders here yet'} message={scope === 'ops' ? 'When a returning KoolSpace customer orders on the marketplace, or their agent orders for them, it shows here as new and you get an alert.' : 'Orders your KoolSpace customers place on the marketplace, and the ones you place for them from their window, show here.'} />
				) : (
					<Card>
						{d.items.map((o, i) => (
							<Pressable key={o.id} onPress={() => setOpen(o.id)} accessibilityRole="button" style={{ flexDirection: 'row', alignItems: 'center', gap: 8, padding: 14, borderTopWidth: i ? 1 : 0, borderTopColor: colors.border }}>
								<View style={{ flex: 1, gap: 3 }}>
									<View style={{ flexDirection: 'row', gap: 8 }}>
										<Text weight="semibold" size={14} numberOfLines={1} style={{ flex: 1 }}>
											{o.customer.businessName || o.customer.name}
										</Text>
										<Text weight="semibold" size={14}>
											{naira(o.total)}
										</Text>
									</View>
									<Text tone="tertiary" size={12}>
										{[o.number, o.customer.phone, o.customer.state, when(o.placedAt)].filter(Boolean).join(' · ')}
									</Text>
									<Text tone="secondary" size={12}>
										{o.agent?.name ?? 'No agent'}
										{o.placedBy === 'agent' ? ` · placed by ${o.placedByName ?? 'the agent'}` : ''}
									</Text>
									<View style={{ flexDirection: 'row' }}>
										<StatusTag o={o} />
									</View>
								</View>
								<ChevronRight size={18} color={colors.textTertiary} />
							</Pressable>
						))}
					</Card>
				)}
			</View>
			{open ? <OrderDetail id={open} scope={scope} onClose={() => setOpen(null)} /> : null}
		</Page>
	);
}

function OrderDetail({ id, scope, onClose }: { id: string; scope: 'ops' | 'sales'; onClose: () => void }) {
	const { colors } = useTheme();
	const { canAccess } = usePrivilege();
	const canMove = canAccess('ksCustomerOrders', 'edit');
	const res = useGetKsCustomerOrderQuery(id);
	const [move, { isLoading: moving }] = useMoveKsCustomerOrderMutation();
	const [cancelling, setCancelling] = useState(false);
	const [note, setNote] = useState('');
	const [error, setError] = useState('');
	const o = res.data?.data;
	const step = async (status: (typeof STEPS)[number]['status']) => {
		if (!o) return;
		try {
			await move({ id: o.id, status }).unwrap();
			toastSuccess(`${o.number}: ${STEPS.find((s) => s.status === status)?.label.toLowerCase()}. The customer was told.`);
		} catch (e) {
			toastError(orgErrorMessage(e, "Couldn't update the order."));
		}
	};
	const cancel = async () => {
		if (!o) return;
		if (!note.trim()) return setError('Say why it is cancelled: the customer and the agent are told');
		try {
			await move({ id: o.id, status: 'cancelled', note: note.trim() }).unwrap();
			toastSuccess(`${o.number} cancelled. The customer and the agent were told.`);
			setCancelling(false);
		} catch (e) {
			toastError(orgErrorMessage(e, "Couldn't cancel the order."));
		}
	};
	const at = o ? ORDER.indexOf(o.status) : 0;
	const live = o ? o.status !== 'delivered' && o.status !== 'cancelled' : false;
	const next = STEPS.filter((s) => ORDER.indexOf(s.status) > at);
	return (
		<Sheet visible onClose={onClose} title="KoolSpace order" maxHeight="95%">
			<View style={{ padding: 16, gap: 12 }}>
				{res.isError ? (
					<EmptyState icon={ShoppingCart} title="Couldn't open this order" message="It may not be one you can see." />
				) : !o ? (
					<Skeleton style={{ height: 240 }} />
				) : (
					<>
						<View style={{ flexDirection: 'row', alignItems: 'flex-start', gap: 8 }}>
							<View style={{ flex: 1 }}>
								<Text tone="tertiary" size={11}>
									Invoice
								</Text>
								<Text weight="semibold" size={17}>
									{o.number}
								</Text>
								<Text tone="secondary" size={12}>
									{when(o.placedAt)} · {o.placedBy === 'agent' ? `placed by ${o.placedByName ?? 'the agent'}` : 'placed by the customer on the marketplace'}
								</Text>
							</View>
							<StatusTag o={o} />
						</View>
						<View>
							<Text tone="tertiary" size={11}>
								Customer
							</Text>
							<Text weight="medium" size={14}>
								{o.customer.businessName || o.customer.name}
							</Text>
							{o.customer.businessName ? (
								<Text tone="secondary" size={12}>
									{o.customer.name}
								</Text>
							) : null}
							<Text tone="secondary" size={12}>
								{o.customer.phone ? (
									<Text size={12} style={{ color: colors.brandOrangeText }} onPress={() => void Linking.openURL(`tel:${o.customer.phone}`)}>
										{o.customer.phone}
									</Text>
								) : null}
								{o.customer.state ? ` · ${o.customer.state}` : ''}
							</Text>
						</View>
						<View>
							<Text tone="tertiary" size={11}>
								Deliver to
							</Text>
							<Text size={13}>{o.deliveryAddress ?? 'The address on their account'}</Text>
							<Text tone="secondary" size={12}>
								Agent: {o.agent?.name ?? 'none'}
								{o.deal ? (
									<>
										{' · '}
										<Text size={12} style={{ color: colors.brandOrangeText }} onPress={() => (onClose(), router.push((scope === 'ops' ? `/koolspace/deals/${o.deal!.id}` : `/sales/koolspace-deals/${o.deal!.id}`) as Href))}>
											{o.deal.code ?? 'Their deal'}
										</Text>
									</>
								) : null}
							</Text>
						</View>
						<Card padded>
							{o.items.map((l) => (
								<View key={l.product_id} style={{ flexDirection: 'row', paddingVertical: 4 }}>
									<Text size={13} style={{ flex: 1 }}>
										{l.name}
										<Text tone="tertiary" size={11}>{` ${l.quantity} × ${naira(l.price)}${l.unit ? ` · ${l.unit}` : ''}`}</Text>
									</Text>
									<Text size={13}>{naira(l.amount)}</Text>
								</View>
							))}
							<View style={{ flexDirection: 'row', paddingTop: 6, marginTop: 4, borderTopWidth: 1, borderTopColor: colors.border }}>
								<Text weight="semibold" size={13} style={{ flex: 1 }}>
									Total
								</Text>
								<Text weight="semibold" size={13}>
									{naira(o.total)}
								</Text>
							</View>
						</Card>
						{o.note ? (
							<Text tone="secondary" size={13}>
								Note: {o.note}
							</Text>
						) : null}
						<Text weight="semibold" size={13}>
							History
						</Text>
						{o.history.map((h, i) => (
							<Text key={i} tone="secondary" size={12}>
								<Text weight="medium" size={12}>
									{h.status === 'submitted' ? 'Sent' : h.label}
								</Text>
								{` · ${when(h.at)}`}
								{h.by ? ` · ${h.by}` : ''}
								{h.note ? ` · "${h.note}"` : ''}
							</Text>
						))}
						{live && canMove ? (
							cancelling ? (
								<View style={{ gap: 8 }}>
									<TextArea label="Why" value={note} onChangeText={(v) => (setNote(v.slice(0, 500)), setError(''))} error={error} placeholder="e.g. Out of stock this week; the customer asked to cancel" />
									<View style={{ flexDirection: 'row', gap: 8 }}>
										<Button title="Keep it" variant="outline" style={{ flex: 1 }} onPress={() => setCancelling(false)} />
										<Button title="Cancel the order" style={{ flex: 1 }} loading={moving} onPress={cancel} />
									</View>
								</View>
							) : (
								<View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
									{next.map((s, i) => (
										<Button key={s.status} title={s.action} size="sm" variant={i === 0 ? 'primary' : 'outline'} loading={moving && i === 0} disabled={moving} onPress={() => void step(s.status)} />
									))}
									<Button title="Cancel order" size="sm" variant="ghost" disabled={moving} onPress={() => setCancelling(true)} />
								</View>
							)
						) : live ? (
							<Text tone="tertiary" size={12}>
								KoolSpace Operations move it on; you’re told when it’s being prepared and when it’s delivered.
							</Text>
						) : null}
					</>
				)}
			</View>
		</Sheet>
	);
}

type Product = KsOrderCatalogue['products'][number];

/** Order for a KoolSpace customer (opened from the Order button in the customer's window). */
export function OrderForCustomer({ id }: { id: string }) {
	const { colors } = useTheme();
	const [category, setCategory] = useState('');
	const [state, setState] = useState('');
	const [query, setQuery] = useState('');
	const res = useGetKsOrderCatalogueQuery({ customerId: id, category: category || undefined, state: state || undefined, query: query.trim() || undefined });
	useApiError(res.isError, res.error, "Couldn't load the customer's products.");
	const d = res.data?.data;
	const [basket, setBasket] = useState<Record<string, { p: Product; quantity: number }>>({});
	const [addressDraft, setAddress] = useState<string | null>(null);
	const address = addressDraft ?? d?.customer?.address ?? '';
	const [note, setNote] = useState('');
	const [place, { isLoading: placing }] = usePlaceKsCustomerOrderMutation();
	const lines = useMemo(() => Object.values(basket), [basket]);
	const total = lines.reduce((s, l) => s + l.p.price * l.quantity, 0);
	const who = d?.customer?.business_name || d?.customer?.name || 'the customer';
	const setQty = (p: Product, quantity: number) =>
		setBasket((b) => {
			const next = { ...b };
			if (quantity <= 0) delete next[p.id];
			else next[p.id] = { p, quantity: Math.min(quantity, 10000) };
			return next;
		});
	const submit = async () => {
		if (!lines.length) return toastError('Add at least one product');
		if (!address.trim()) return toastError('Enter the delivery address');
		try {
			const r = await place({ customerId: id, items: lines.map((l) => ({ productId: l.p.id, quantity: l.quantity })), deliveryAddress: address.trim(), note: note.trim() || undefined }).unwrap();
			toastSuccess(`Order ${r.data.number} placed for ${who}. The invoice is on their account and in their email.`);
			router.push(`/sales/koolspace-orders?open=${r.data.id}` as Href);
		} catch (e) {
			toastError(orgErrorMessage(e, "Couldn't place the order."));
		}
	};
	const back = <Button title="‹ KoolSpace customers" size="sm" variant="ghost" style={{ alignSelf: 'flex-start' }} onPress={() => router.push('/sales/marketplace-customers' as Href)} />;
	if (res.isLoading)
		return (
			<Page>
				<Skeleton style={{ height: 300 }} />
			</Page>
		);
	if (res.isError || !d)
		return (
			<Page>
				{back}
				<EmptyState icon={ShoppingCart} title="Couldn't open the order page" message="You can order only for your own KoolSpace customers, and the marketplace must be reachable." />
			</Page>
		);
	if (!d.returning)
		return (
			<Page>
				{back}
				<EmptyState icon={ShoppingCart} title={`${who} can't order yet`} message="Ordering straight away is for KoolSpace customers who are approved and registered (or already have a freezer plan). Until then, their KoolSpace deal goes on as usual." />
			</Page>
		);
	return (
		<Page>
			{back}
			<PageHeading title={`Order for ${who}`} subtitle="Pick their KoolSpace products and place the order. It goes on their marketplace account with an invoice; nothing is charged." />
			<View style={{ gap: 12 }}>
				{d.states.length > 1 ? <Select label="State" options={d.states.map((s) => ({ value: s.value, label: `${s.value} (${s.count})` }))} value={state || d.state || ''} onChange={(v) => (setState(v), setCategory(''))} /> : null}
				<SearchBox value={query} onChangeText={setQuery} placeholder="Search products" />
				{d.categories.length ? <Segmented<string> label="Category" size="sm" value={category} onChange={setCategory} options={[{ value: '', label: 'All' }, ...d.categories.map((c) => ({ value: c.value, label: c.label }))]} /> : null}
				{res.isFetching && !d.products.length ? (
					<Skeleton style={{ height: 200 }} />
				) : d.products.length === 0 ? (
					<EmptyState icon={ShoppingCart} title="No products here" message="Try another category or state, or clear the search." />
				) : (
					<Card>
						{d.products.map((p, i) => {
							const q = basket[p.id]?.quantity ?? 0;
							return (
								<View key={p.id} style={{ flexDirection: 'row', alignItems: 'center', gap: 10, padding: 10, borderTopWidth: i ? 1 : 0, borderTopColor: colors.border }}>
									{p.imageUrl ? <Image source={{ uri: p.imageUrl }} style={{ width: 44, height: 44, borderRadius: 8 }} /> : <View style={{ width: 44, height: 44, borderRadius: 8, backgroundColor: colors.background, alignItems: 'center', justifyContent: 'center' }}><ShoppingCart size={18} color={colors.textTertiary} /></View>}
									<View style={{ flex: 1 }}>
										<Text size={13} weight="medium" numberOfLines={2}>
											{p.name}
										</Text>
										<Text tone="secondary" size={12}>
											{naira(p.price)}
											{p.unit ? ` ${p.unit}` : ''}
										</Text>
									</View>
									{q ? (
										<View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
											<Pressable onPress={() => setQty(p, q - 1)} accessibilityRole="button" accessibilityLabel={`One less ${p.name}`} style={{ padding: 6, borderRadius: 8, borderWidth: 1, borderColor: colors.border }}>
												<Minus size={14} color={colors.textPrimary} />
											</Pressable>
											<Text weight="semibold" size={14} style={{ minWidth: 22, textAlign: 'center' }}>
												{q}
											</Text>
											<Pressable onPress={() => setQty(p, q + 1)} accessibilityRole="button" accessibilityLabel={`One more ${p.name}`} style={{ padding: 6, borderRadius: 8, borderWidth: 1, borderColor: colors.border }}>
												<Plus size={14} color={colors.textPrimary} />
											</Pressable>
										</View>
									) : (
										<Button title="Add" size="sm" variant="outline" onPress={() => setQty(p, 1)} />
									)}
								</View>
							);
						})}
					</Card>
				)}
				<Card title="Their order" padded>
					{lines.length === 0 ? (
						<Text tone="secondary" size={13}>
							Add products from the list.
						</Text>
					) : (
						lines.map((l) => (
							<View key={l.p.id} style={{ flexDirection: 'row', alignItems: 'center', gap: 8, paddingVertical: 4 }}>
								<Text size={13} style={{ flex: 1 }}>
									{l.p.name}
									<Text tone="tertiary" size={11}>{` ${l.quantity} × ${naira(l.p.price)}`}</Text>
								</Text>
								<Text size={13}>{naira(l.p.price * l.quantity)}</Text>
								<Pressable onPress={() => setQty(l.p, 0)} accessibilityRole="button" accessibilityLabel={`Remove ${l.p.name}`} hitSlop={6}>
									<Trash size={15} color={colors.error} />
								</Pressable>
							</View>
						))
					)}
					<View style={{ flexDirection: 'row', paddingTop: 6, marginTop: 4, borderTopWidth: 1, borderTopColor: colors.border }}>
						<Text weight="semibold" size={14} style={{ flex: 1 }}>
							Total
						</Text>
						<Text weight="semibold" size={14}>
							{naira(total)}
						</Text>
					</View>
					<View style={{ gap: 12, marginTop: 12 }}>
						<Input label="Delivery address" required value={address} onChangeText={setAddress} />
						<TextArea label="Note (optional)" value={note} onChangeText={(v) => setNote(v.slice(0, 1000))} rows={2} placeholder="e.g. Deliver before Friday" />
						<Button title={`Place order for ${who}`} loading={placing} disabled={!lines.length} onPress={submit} />
						<Text tone="tertiary" size={12}>
							It goes on their marketplace account with an invoice (emailed to them). KoolSpace Operations prepare and deliver it.
						</Text>
					</View>
				</Card>
				{d.recentOrders.length ? (
					<Card title="Their recent orders" padded>
						{d.recentOrders.slice(0, 5).map((o) => (
							<View key={o.number} style={{ flexDirection: 'row', alignItems: 'center', gap: 8, paddingVertical: 4 }}>
								<Text size={13} style={{ flex: 1 }}>
									{o.number} · {naira(o.total)}
								</Text>
								<StatusTag o={o} />
							</View>
						))}
					</Card>
				) : null}
			</View>
		</Page>
	);
}
