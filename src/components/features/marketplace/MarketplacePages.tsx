import React, { useMemo, useState } from 'react';
import { Pressable, Share, View } from 'react-native';
import { router, useLocalSearchParams, type Href } from 'expo-router';
import * as WebBrowser from 'expo-web-browser';
import * as ImagePicker from 'expo-image-picker';
import { ChevronRight, Store, Users } from 'lucide-react-native';
import { useApiError } from '@/hooks/useApiError';
import { toastError, toastSuccess } from '@/lib/toast';
import { useGetAgentMarketplaceCustomersQuery, useGetMarketplaceAgentsQuery, useGetMarketplaceCustomersQuery } from '@/store/services/marketplaceApi';
import { useGetMarketplaceFreezersQuery, useSetFreezerPictureMutation } from '@/store/services/freezerPicturesApi';
import { useGetKsOpsAccessQuery } from '@/store/services/ksProcurementApi';
import { STATUS_FILTERS, matchesStatus } from './customerStatusFilter';
import { naira, shortDate } from './format';
import { CustomerList, CustomerSheet } from './Customers';
import { useTheme } from '@/theme/ThemeContext';
import Page, { PageHeading } from '@/components/shell/Page';
import { Card, EmptyState, SearchBox, Select, Stat, StatGrid, Tag } from '@/components/ui/kit';
import Skeleton from '@/components/ui/Skeleton';
import Text from '@/components/ui/Text';
import Button from '@/components/ui/Button';

// The web's app/sales/marketplace-customers (an agent's own KoolSpace
// customers and link) and app/sales/marketplace-agents (every agent → their
// customers → a customer). Both refresh when the screen is pulled down.

/** KoolSpace customers: the agent's link and everyone who signed up through it. */
export function MarketplaceCustomers() {
	const { colors } = useTheme();
	const params = useLocalSearchParams<{ customer?: string }>();
	const [openId, setOpenId] = useState<string | null>(params.customer ?? null);
	const [search, setSearch] = useState('');
	const { data, isLoading, isError, error } = useGetMarketplaceCustomersQuery(undefined, { pollingInterval: 120_000 });
	useApiError(isError, error, "Couldn't load your KoolSpace customers.");
	const all = data?.items ?? [];
	const q = search.trim().toLowerCase();
	const items = q ? all.filter((c) => [c.name, c.business_name, c.phone, c.email].some((v) => String(v ?? '').toLowerCase().includes(q))) : all;
	const plan = (c: (typeof all)[number]) => c.plans?.[0] ?? null;
	const onPlan = all.filter((c) => (c.plans ?? []).length > 0);
	const behind = onPlan.filter((c) => (plan(c)?.extra_weeks ?? 0) > 0 || (plan(c)?.last_week && !plan(c)?.last_week?.met));
	const link = data?.link;
	return (
		<Page>
			<PageHeading title="KoolSpace customers" subtitle="Customers who joined the KoolBuy marketplace through your link, their freezer plans and weekly spend." />
			<View style={{ gap: 12 }}>
				<Card padded>
					<Text weight="semibold" size={14}>
						Your marketplace link
					</Text>
					<Text tone="tertiary" size={12}>
						Share it when you prospect. Anyone who signs up through it becomes your customer here.
					</Text>
					{isLoading ? <Skeleton style={{ height: 20, marginTop: 8 }} /> : <Text selectable size={13} style={{ marginTop: 8, color: colors.brandOrangeText }}>{link?.url ?? '—'}</Text>}
					<View style={{ flexDirection: 'row', gap: 8, marginTop: 8 }}>
						<Button title="Share link" size="sm" disabled={!link} onPress={() => link && void Share.share({ message: link.url, url: link.url }).catch(() => toastError("Couldn't share. Select the link and copy it."))} />
						<Button title="Open" size="sm" variant="outline" disabled={!link} onPress={() => link && void WebBrowser.openBrowserAsync(link.url)} />
					</View>
				</Card>
				{data && !data.live ? (
					<Text size={13} style={{ color: colors.warning }}>
						{data.notice ?? "The marketplace can't be reached right now."} Showing the last figures saved here.
					</Text>
				) : null}
				<StatGrid>
					<Stat label="Customers" value={isLoading ? '–' : String(all.length)} />
					<Stat label="On a freezer plan" value={isLoading ? '–' : String(onPlan.length)} />
					<Stat label="Behind on their plan" value={isLoading ? '–' : String(behind.length)} tone={behind.length ? 'warn' : undefined} />
					<Stat label="Owing (financing)" value={isLoading ? '–' : naira(all.reduce((s, c) => s + (c.financing?.owing ?? 0), 0))} />
				</StatGrid>
				<SearchBox value={search} onChangeText={setSearch} placeholder="Search name, business, phone or email" />
				{isLoading ? (
					[0, 1, 2].map((i) => <Skeleton key={i} style={{ height: 90 }} />)
				) : items.length === 0 ? (
					<EmptyState icon={Store} title={search ? 'No customers match' : 'No KoolSpace customers yet'} message={search ? 'Try another name or number.' : 'Share your link above. When someone signs up through it, or a customer is assigned to you, they appear here.'} />
				) : (
					<CustomerList items={items} onOpen={setOpenId} />
				)}
			</View>
			{openId ? <CustomerSheet customerId={openId} dealPath="/sales/koolspace-deals" onClose={() => setOpenId(null)} /> : null}
		</Page>
	);
}

/** Marketplace agents (Marketplace Agents → View): every agent, then an agent's customers (?agent=ID). */
export function MarketplaceAgents() {
	const params = useLocalSearchParams<{ agent?: string; customer?: string }>();
	return params.agent ? <AgentCustomers memberId={params.agent} initialCustomer={params.customer} /> : <AgentList />;
}

function AgentList() {
	const { colors } = useTheme();
	const { data, isLoading, isError, error, refetch } = useGetMarketplaceAgentsQuery(undefined, { pollingInterval: 120_000 });
	useApiError(isError, error, "Couldn't load the agents.");
	const [search, setSearch] = useState('');
	const agents = useMemo(() => {
		const q = search.trim().toLowerCase();
		const all = data ?? [];
		return q ? all.filter((a) => [a.name, a.phone, a.email, a.code].some((v) => String(v ?? '').toLowerCase().includes(q))) : all;
	}, [data, search]);
	const totals = (data ?? []).reduce((t, a) => ({ customers: t.customers + a.customers, onPlan: t.onPlan + a.on_plan, behind: t.behind + a.behind }), { customers: 0, onPlan: 0, behind: 0 });
	return (
		<Page>
			<PageHeading title="KoolSpace" subtitle="Every sales agent, plus anyone else who joined the programme with their own link, and their KoolSpace customers. Open one to see their customers." />
			<View style={{ gap: 12 }}>
				<StatGrid>
					<Stat label="Agents with customers" value={isLoading ? '–' : String((data ?? []).filter((a) => a.customers > 0).length)} />
					<Stat label="Customers" value={isLoading ? '–' : String(totals.customers)} />
					<Stat label="On a freezer plan" value={isLoading ? '–' : String(totals.onPlan)} />
					<Stat label="Behind on their plan" value={isLoading ? '–' : String(totals.behind)} tone={totals.behind ? 'warn' : undefined} />
				</StatGrid>
				<MissingFreezerPictures />
				<SearchBox value={search} onChangeText={setSearch} placeholder="Search agent name, phone, email or code" />
				{isLoading ? (
					[0, 1, 2, 3].map((i) => <Skeleton key={i} style={{ height: 64 }} />)
				) : isError ? (
					<EmptyState icon={Users} title="Agents aren't available" message="Check your connection and try again." action={<Button title="Try again" variant="outline" onPress={() => refetch()} />} />
				) : agents.length === 0 ? (
					<EmptyState icon={Users} title={search ? 'No agents match' : 'No agents yet'} message={search ? 'Try another name or code.' : 'Sales agents appear here automatically; anyone else appears once they take their marketplace link.'} />
				) : (
					<Card>
						{agents.map((a, i) => (
							<Pressable key={a.member_id} onPress={() => router.push(`/sales/marketplace-agents?agent=${encodeURIComponent(a.member_id)}` as Href)} accessibilityRole="button" style={{ flexDirection: 'row', alignItems: 'center', gap: 8, padding: 14, borderTopWidth: i ? 1 : 0, borderTopColor: colors.border }}>
								<View style={{ flex: 1, gap: 4 }}>
									<View style={{ flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', gap: 6 }}>
										<Text weight="semibold" size={14}>
											{a.name || 'Unnamed'}
										</Text>
										{!a.active ? <Tag text="Switched off" /> : null}
										<Tag text={a.is_agent ? 'Sales agent' : 'Joined the programme'} tone={a.is_agent ? 'ok' : undefined} />
									</View>
									<Text tone="tertiary" size={12}>
										{[a.position_label, a.phone].filter(Boolean).join(' · ')}
									</Text>
									<Text tone="secondary" size={12}>
										{[`${a.customers} customer${a.customers === 1 ? '' : 's'}`, `${a.on_plan} on a plan`, a.behind ? `${a.behind} behind` : null, a.owing ? `${naira(a.owing)} owing` : null, a.code ?? 'No link yet', a.last_referred_at ? `last ${shortDate(a.last_referred_at)}` : null].filter(Boolean).join(' · ')}
									</Text>
								</View>
								<ChevronRight size={18} color={colors.textTertiary} />
							</Pressable>
						))}
					</Card>
				)}
				<Text tone="tertiary" size={12}>
					Numbers here are the last saved from the marketplace; opening an agent loads them live.
				</Text>
			</View>
		</Page>
	);
}

/** Freezer models with no picture: add one (it shows for every customer on that freezer). */
function MissingFreezerPictures() {
	const access = useGetKsOpsAccessQuery().data;
	const canAdd = (access?.data['freezer-pictures'] ?? []).includes('freezer.manage');
	const { data } = useGetMarketplaceFreezersQuery(undefined, { skip: !canAdd });
	const [save, { isLoading }] = useSetFreezerPictureMutation();
	const missing = (data?.items ?? []).filter((f) => f.is_active && !f.retired_at && !f.image_url);
	if (!canAdd || !missing.length) return null;
	const add = async (id: string, name: string) => {
		const perm = await ImagePicker.requestMediaLibraryPermissionsAsync();
		if (!perm.granted) return toastError('Allow access to your photos to add a picture.');
		const r = await ImagePicker.launchImageLibraryAsync({ mediaTypes: ['images'], base64: true, quality: 0.8 });
		const a = r.canceled ? null : r.assets[0];
		if (!a?.base64) return;
		if ((a.fileSize ?? 0) > 6 * 1024 * 1024) return toastError('That photo is over 6 MB. Choose a smaller one.');
		try {
			await save({ freezerId: id, image_base64: a.base64, image_content_type: a.mimeType ?? 'image/jpeg' }).unwrap();
			toastSuccess(`Picture added to the ${name}. Customers on it see it too.`);
		} catch (e) {
			const err = e as { data?: { message?: string; error?: { message?: string } } };
			toastError(err?.data?.error?.message ?? err?.data?.message ?? "Couldn't add the picture. Try again.");
		}
	};
	return (
		<Card padded>
			<Text weight="semibold" size={14}>
				{missing.length} freezer model{missing.length === 1 ? ' has' : 's have'} no picture
			</Text>
			<Text tone="tertiary" size={12}>
				KoolSpace customers on {missing.length === 1 ? 'it' : 'them'} see a blank freezer, here and on their KoolSpace dashboard. Add a photo once and every customer on that freezer sees it.
			</Text>
			{missing.map((f) => (
				<View key={f.id} style={{ flexDirection: 'row', alignItems: 'center', gap: 8, marginTop: 8 }}>
					<Text size={13} style={{ flex: 1 }}>
						{f.name}
					</Text>
					<Button title={isLoading ? 'Uploading…' : 'Add picture'} size="sm" variant="outline" disabled={isLoading} onPress={() => void add(f.id, f.name)} />
				</View>
			))}
		</Card>
	);
}

function AgentCustomers({ memberId, initialCustomer }: { memberId: string; initialCustomer?: string }) {
	const { colors } = useTheme();
	const [openId, setOpenId] = useState<string | null>(initialCustomer ?? null);
	const [search, setSearch] = useState('');
	const [status, setStatus] = useState('all');
	const { data, isLoading, isError, error, refetch } = useGetAgentMarketplaceCustomersQuery(memberId);
	useApiError(isError, error, "Couldn't load this agent's customers.");
	const items = useMemo(() => {
		const q = search.trim().toLowerCase();
		const all = (data?.items ?? []).filter((c) => matchesStatus(c, status));
		return q ? all.filter((c) => [c.name, c.business_name, c.phone, c.email].some((v) => String(v ?? '').toLowerCase().includes(q))) : all;
	}, [data, search, status]);
	const statusOptions = useMemo(() => {
		const all = data?.items ?? [];
		return STATUS_FILTERS.map((o) => (o.value === 'all' ? o : { ...o, label: `${o.label} (${all.filter((c) => matchesStatus(c, o.value)).length})` }));
	}, [data]);
	const filtered = !!search || status !== 'all';
	const contact = [data?.agent?.phone, data?.agent?.email, data?.link ? `link ${data.link.code}` : null].filter(Boolean).join(' · ');
	return (
		<Page>
			<Button title="‹ All agents" size="sm" variant="ghost" style={{ alignSelf: 'flex-start' }} onPress={() => router.push('/sales/marketplace-agents' as Href)} />
			<PageHeading title={data?.agent?.name ? `${data.agent.name}'s customers` : 'Agent customers'} subtitle={contact || undefined} />
			<View style={{ gap: 12 }}>
				{data && !data.live ? (
					<Text size={13} style={{ color: colors.warning }}>
						{data.notice ?? "The marketplace can't be reached right now."} Showing the last figures saved here.
					</Text>
				) : null}
				<SearchBox value={search} onChangeText={setSearch} placeholder="Search name, business, phone or email" />
				<Select label="Status" options={statusOptions} value={status} onChange={setStatus} />
				{isLoading ? (
					[0, 1, 2].map((i) => <Skeleton key={i} style={{ height: 90 }} />)
				) : isError ? (
					<EmptyState icon={Store} title="Customers aren't available" message="Check your connection and try again." action={<Button title="Try again" variant="outline" onPress={() => refetch()} />} />
				) : items.length === 0 ? (
					<EmptyState icon={Store} title={filtered ? 'No customers match' : 'No customers yet'} message={filtered ? 'Try another name, number or status.' : "Nobody has signed up through this agent's link yet."} />
				) : (
					<CustomerList items={items} onOpen={setOpenId} showStatus />
				)}
			</View>
			{openId ? <CustomerSheet customerId={openId} memberId={memberId} dealPath="/koolspace/deals" onClose={() => setOpenId(null)} /> : null}
		</Page>
	);
}
