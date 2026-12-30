import React, { useEffect, useState } from 'react';
import { View } from 'react-native';
import { useLocalSearchParams } from 'expo-router';
import { Package } from 'lucide-react-native';
import { usePrivilege } from '@/contexts/PrivilegeContext';
import { useApiError } from '@/hooks/useApiError';
import { useGetStoreMovementQuery, useGetStoreMovementsQuery, type StoreCheck, type StoreKind } from '@/store/services/aftersalesStoreApi';
import { apiErrorMessage } from '@/lib/toast';
import Page, { PageHeading } from '@/components/shell/Page';
import { AccessRestricted } from '@/components/ui/StatePanel';
import { EmptyState, Pager, SearchBox, Segmented, Select } from '@/components/ui/kit';
import DatePicker from '@/components/ui/DatePicker';
import Sheet from '@/components/ui/Sheet';
import Skeleton from '@/components/ui/Skeleton';
import Text from '@/components/ui/Text';
import AfterSalesStock from '@/components/features/aftersales/AfterSalesStock';
import { StoreCard } from '@/components/features/aftersales/StoreRecords';

const PAGE = 20;
type Tab = StoreCheck | 'all';

/** A record opened from a notification, even if it's on another page of the list. */
function OpenedRecord({ id, canCheck, onClose }: { id: string; canCheck: boolean; onClose: () => void }) {
	const q = useGetStoreMovementQuery(id);
	return (
		<Sheet visible onClose={onClose} title="Store record" maxHeight="92%">
			<View style={{ padding: 16 }}>{q.isLoading ? <Skeleton style={{ height: 160 }} /> : q.data ? <StoreCard m={q.data.data} canCheck={canCheck} /> : <Text>{apiErrorMessage(q.error, "This record couldn't be opened.")}</Text>}</View>
		</Sheet>
	);
}

/** Store room (web: app/aftersales/store): pickups and returns to confirm or query, and the stock from Inventory. */
export default function StoreRoom() {
	const params = useLocalSearchParams<{ open?: string; tab?: string }>();
	const { canAccess } = usePrivilege();
	const canView = canAccess('storeRoom', 'view');
	const canEdit = canAccess('storeRoom', 'edit');
	const [view, setView] = useState<'records' | 'stock'>(params.tab === 'stock' ? 'stock' : 'records');
	const [tab, setTab] = useState<Tab>('to_check');
	const [kind, setKind] = useState<StoreKind | ''>('');
	const [from, setFrom] = useState('');
	const [to, setTo] = useState('');
	const [search, setSearch] = useState('');
	const [query, setQuery] = useState('');
	const [page, setPage] = useState(1);
	const [opened, setOpened] = useState(params.open ?? null);
	const list = useGetStoreMovementsQuery({ status: tab === 'all' ? undefined : tab, kind: kind || undefined, from: from || undefined, to: to || undefined, search: query || undefined, page, limit: PAGE }, { skip: !canView || view === 'stock', pollingInterval: 60_000 });
	useApiError(list.isError, list.error, "Couldn't load the store room.");
	useEffect(() => {
		const t = setTimeout(() => (setQuery(search.trim()), setPage(1)), 300);
		return () => clearTimeout(t);
	}, [search]);
	if (!canView) return <AccessRestricted />;
	const rows = list.data?.data ?? [];
	const counts = list.data?.counts;
	const canCheck = Boolean(list.data?.canCheck);
	return (
		<Page>
			<PageHeading
				title="Store room"
				subtitle={
					view === 'stock'
						? 'Components from Inventory: receive them, give them to customers with what came back, and send the faulty back to Inventory.'
						: 'What engineers collect from and return to the store, with the photo taken there, GPS and time. Confirm each one, or query it.'
				}
			/>
			<View style={{ gap: 12 }}>
				<Segmented
					label="View"
					stretch
					value={view}
					onChange={setView}
					options={[
						{ value: 'records', label: 'Pickups and returns' },
						{ value: 'stock', label: 'Stock' },
					]}
				/>
				{view === 'stock' ? (
					<AfterSalesStock canEdit={canEdit} />
				) : (
					<>
						<Segmented
							label="Show"
							size="sm"
							value={tab}
							onChange={(t) => (setTab(t), setPage(1))}
							options={[
								{ value: 'to_check', label: `To check${counts ? ` (${counts.to_check})` : ''}` },
								{ value: 'queried', label: `Queried${counts ? ` (${counts.queried})` : ''}` },
								{ value: 'confirmed', label: 'Confirmed' },
								{ value: 'all', label: 'All' },
							]}
						/>
						<SearchBox value={search} onChangeText={setSearch} placeholder="Engineer, item or job number" />
						<Select
							label="Type"
							value={kind}
							onChange={(v) => (setKind(v as StoreKind | ''), setPage(1))}
							options={[
								{ value: '', label: 'Pickups and returns' },
								{ value: 'pickup', label: 'Pickups' },
								{ value: 'return', label: 'Returns' },
							]}
						/>
						<View style={{ flexDirection: 'row', gap: 10 }}>
							<View style={{ flex: 1 }}>
								<DatePicker label="From" value={from} max={to || undefined} onChange={(v) => (setFrom(v ?? ''), setPage(1))} />
							</View>
							<View style={{ flex: 1 }}>
								<DatePicker label="To" value={to} min={from || undefined} onChange={(v) => (setTo(v ?? ''), setPage(1))} />
							</View>
						</View>
						{list.isLoading ? (
							[0, 1, 2].map((i) => <Skeleton key={i} style={{ height: 180 }} />)
						) : rows.length === 0 ? (
							<EmptyState icon={Package} title={tab === 'to_check' ? 'Nothing to check' : 'No store records'} message={query || kind || from || to ? 'Nothing matches these filters.' : 'Engineers record pickups and returns from My jobs, with a photo.'} />
						) : (
							<View style={{ gap: 12, opacity: list.isFetching ? 0.7 : 1 }}>
								{rows.map((m) => (
									<StoreCard key={m.id} m={m} canCheck={canCheck} highlight={m.id === params.open} />
								))}
							</View>
						)}
						{(list.data?.pagination.totalPages ?? 1) > 1 ? <Pager page={page} pages={list.data!.pagination.totalPages} onChange={setPage} /> : null}
					</>
				)}
			</View>
			{opened ? <OpenedRecord id={opened} canCheck={canCheck || canEdit} onClose={() => setOpened(null)} /> : null}
		</Page>
	);
}
