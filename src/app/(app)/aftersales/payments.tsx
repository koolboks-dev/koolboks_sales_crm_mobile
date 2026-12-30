import React, { useEffect, useMemo, useState } from 'react';
import { Pressable, ScrollView, View } from 'react-native';
import { router, useLocalSearchParams, type Href } from 'expo-router';
import { SlidersHorizontal, Wallet } from 'lucide-react-native';
import { usePrivilege } from '@/contexts/PrivilegeContext';
import { useApiError } from '@/hooks/useApiError';
import { useGetPaymentDeskQuery, useGetPaymentsQuery, type DeskJob, type PaymentStatus } from '@/store/services/aftersalesPaymentsApi';
import { toastError } from '@/lib/toast';
import { useTheme } from '@/theme/ThemeContext';
import Page, { PageHeading } from '@/components/shell/Page';
import { AccessRestricted } from '@/components/ui/StatePanel';
import { EmptyState, Pager, SearchBox, Segmented, Select } from '@/components/ui/kit';
import Button from '@/components/ui/Button';
import DatePicker from '@/components/ui/DatePicker';
import Sheet from '@/components/ui/Sheet';
import Skeleton from '@/components/ui/Skeleton';
import Text from '@/components/ui/Text';
import { JobStatusBadge, day, naira } from '@/components/features/aftersales/AfterSalesUi';
import { AmountSheet, Figure, MyPayments, NO_PAYMENT_FILTERS, PaymentCard, PaymentMoreFilters, PaymentStatusTag, paymentFiltersOn, paymentQuery, type PaymentMoreValues } from '@/components/features/aftersales/Payments';

const PAGE = 20;
type Tab = 'tasks' | 'amounts' | 'engineers';
type Priced = 'no' | 'yes' | 'all';

/**
 * Engineer payments (web: app/aftersales/payments): put an amount on the jobs given to engineers (one job,
 * or several of one engineer's joined for one sum) and mark it paid. Tasks / Amounts / By engineer.
 * ?tab=mine (from My jobs) shows the engineer's own payments.
 */
export default function EngineerPayments() {
	const { canAccess, canAction } = usePrivilege();
	const canView = canAccess('engineerPayments', 'view');
	const params = useLocalSearchParams<{ tab?: string; open?: string }>();
	const opened = params.open ? String(params.open) : '';
	const [tab, setTab] = useState<Tab>(opened ? 'amounts' : 'tasks');
	const [status, setStatus] = useState<PaymentStatus | 'all'>(opened ? 'all' : 'unpaid');
	const [payEngineer, setPayEngineer] = useState('');
	const [payRmc, setPayRmc] = useState('');
	const [payMore, setPayMore] = useState<PaymentMoreValues>(NO_PAYMENT_FILTERS);
	const [filtering, setFiltering] = useState(false);
	const [search, setSearch] = useState('');
	const [query, setQuery] = useState('');
	const [page, setPage] = useState(1);
	useEffect(() => {
		const t = setTimeout(() => (setQuery(search.trim()), setPage(1)), 300);
		return () => clearTimeout(t);
	}, [search]);
	const list = useGetPaymentsQuery({ status: status === 'all' ? undefined : status, engineerId: payEngineer || undefined, rmcId: payRmc || undefined, ...paymentQuery(payMore), search: query || undefined, page, limit: PAGE }, { skip: !canView || params.tab === 'mine', pollingInterval: 60_000 });
	const desk = useGetPaymentDeskQuery({}, { skip: !canView || params.tab === 'mine' });
	const all = useGetPaymentsQuery({ limit: 1 }, { skip: !canView || params.tab === 'mine', pollingInterval: 60_000 });
	useApiError(list.isError, list.error, "Couldn't load the amounts.");
	// From My jobs (an engineer): their own payments, as on the web's My jobs → My payments.
	if (params.tab === 'mine')
		return (
			<Page>
				<PageHeading title="My payments" subtitle="What your RMC set for your jobs, and what's paid." />
				<MyPayments focus />
			</Page>
		);
	if (!canView) return <AccessRestricted />;
	const seeAll = Boolean(all.data?.seeAll ?? canAction('engineerPayments', 'all_payments'));
	const canCreate = Boolean(all.data?.canCreate ?? canAccess('engineerPayments', 'create'));
	const totals = all.data?.totals;
	const rows = list.data?.data ?? [];
	const engineers = all.data?.engineers ?? [];
	const rmcOptions = [...new Map((desk.data?.data ?? []).filter((j) => j.rmc?.id).map((j) => [j.rmc!.id as string, j.rmc!.name])).entries()].sort((a, b) => a[1].localeCompare(b[1]));
	const amountFilters = Boolean(payEngineer || payRmc || paymentFiltersOn(payMore));
	const filterAmounts = (fn: () => void) => (fn(), setPage(1));
	return (
		<Page>
			<PageHeading
				title="Engineer payments"
				subtitle={seeAll ? "Every RMC's amounts for their engineers' jobs, and each engineer's total. Mark them paid when they're paid." : "Put an amount on the jobs you gave your engineers: one job, or several of one engineer's joined for one sum. Mark it paid when it's paid."}
			/>
			<View style={{ gap: 14 }}>
				<View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 10 }}>
					<Figure label="Total set" value={totals ? naira(totals.total) : '—'} />
					<Figure label={`Not paid${totals ? ` (${totals.unpaidCount})` : ''}`} value={totals ? naira(totals.unpaid) : '—'} tone="unpaid" />
					<Figure label={`Paid${totals ? ` (${totals.paidCount})` : ''}`} value={totals ? naira(totals.paid) : '—'} tone="paid" />
					<Figure label="Engineers" value={totals ? String(engineers.length) : '—'} />
				</View>
				<Segmented
					label="Show"
					size="sm"
					stretch
					value={tab}
					onChange={setTab}
					options={[{ value: 'tasks', label: seeAll ? 'Tasks' : 'My tasks' }, { value: 'amounts', label: 'Amounts' }, ...(seeAll ? [{ value: 'engineers' as Tab, label: 'By engineer' }] : [])]}
				/>
				{tab === 'tasks' ? <TasksTab seeAll={seeAll} canCreate={canCreate} /> : null}
				{tab === 'amounts' ? (
					<View style={{ gap: 12 }}>
						<SearchBox value={search} onChangeText={setSearch} placeholder="Engineer, RMC, customer or job number" />
						<View style={{ flexDirection: 'row', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
							<Segmented
								label="Status"
								size="sm"
								value={status}
								onChange={(s) => (setStatus(s), setPage(1))}
								options={[
									{ value: 'unpaid', label: 'Not paid' },
									{ value: 'paid', label: 'Paid' },
									{ value: 'all', label: 'All' },
								]}
							/>
							<Button title={amountFilters ? 'Filters (on)' : 'Filters'} size="sm" variant={amountFilters ? 'primary' : 'outline'} icon={<SlidersHorizontal size={14} color={amountFilters ? '#fff' : '#555'} />} onPress={() => setFiltering(true)} />
						</View>
						{amountFilters ? <Button title="Clear filters" size="sm" variant="ghost" onPress={() => filterAmounts(() => (setPayEngineer(''), setPayRmc(''), setPayMore(NO_PAYMENT_FILTERS)))} /> : null}
						{list.isLoading ? (
							[0, 1, 2].map((i) => <Skeleton key={i} style={{ height: 130 }} />)
						) : rows.length === 0 ? (
							<EmptyState icon={Wallet} title="No amounts" message={amountFilters || query || status !== 'all' ? 'Nothing matches these filters.' : 'Amounts set on the Tasks tab show here.'} />
						) : (
							<View style={{ gap: 10, opacity: list.isFetching ? 0.7 : 1 }}>
								{rows.map((p) => (
									<PaymentCard key={p.id} p={p} list={{ canEdit: list.data?.canEdit, canCreate: list.data?.canCreate, canDelete: list.data?.canDelete, seeAll }} highlight={p.id === opened} />
								))}
							</View>
						)}
						{(list.data?.pagination.totalPages ?? 1) > 1 ? <Pager page={page} pages={list.data!.pagination.totalPages} onChange={setPage} /> : null}
					</View>
				) : null}
				{tab === 'engineers' ? <ByEngineer engineers={engineers} /> : null}
			</View>
			<Sheet visible={filtering} onClose={() => setFiltering(false)} title="Filter amounts" maxHeight="94%">
				<View style={{ padding: 16, gap: 12 }}>
					<Select label="Engineer" value={payEngineer} onChange={(v) => filterAmounts(() => setPayEngineer(v))} options={[{ value: '', label: 'Every engineer' }, ...engineers.map((e) => ({ value: e.id, label: e.name }))]} />
					{seeAll ? <Select label="RMC" value={payRmc} onChange={(v) => filterAmounts(() => setPayRmc(v))} options={[{ value: '', label: 'Every RMC' }, ...rmcOptions.map(([value, label]) => ({ value, label }))]} /> : null}
					<PaymentMoreFilters value={payMore} onChange={(v) => filterAmounts(() => setPayMore(v))} />
					<Button title="Done" onPress={() => setFiltering(false)} />
				</View>
			</Sheet>
		</Page>
	);
}

/** Each engineer's paid, not paid and total (web: the By engineer table). */
function ByEngineer({ engineers }: { engineers: { id: string; name: string; paid: number; unpaid: number; total: number }[] }) {
	const { colors } = useTheme();
	const W = 110;
	return (
		<View style={{ borderWidth: 1, borderColor: colors.border, borderRadius: 12, backgroundColor: colors.surface, overflow: 'hidden' }}>
			<ScrollView horizontal showsHorizontalScrollIndicator={false}>
				<View>
					<View style={{ flexDirection: 'row', paddingHorizontal: 12, paddingVertical: 8, backgroundColor: colors.background }}>
						{['Engineer', 'Not paid', 'Paid', 'Total'].map((h, i) => (
							<Text key={h} tone="tertiary" size={12} weight="semibold" style={{ width: i ? W : 160, textAlign: i ? 'right' : 'left' }}>
								{h}
							</Text>
						))}
					</View>
					{engineers.length === 0 ? (
						<Text tone="tertiary" size={13} style={{ padding: 16 }}>
							No amounts yet
						</Text>
					) : (
						engineers.map((e) => (
							<View key={e.id} style={{ flexDirection: 'row', paddingHorizontal: 12, paddingVertical: 10, borderTopWidth: 1, borderTopColor: colors.border }}>
								<Text size={13} numberOfLines={1} style={{ width: 160 }}>
									{e.name}
								</Text>
								<Text size={13} style={{ width: W, textAlign: 'right', color: colors.warning }}>
									{naira(e.unpaid)}
								</Text>
								<Text size={13} style={{ width: W, textAlign: 'right', color: colors.success }}>
									{naira(e.paid)}
								</Text>
								<Text size={13} weight="semibold" style={{ width: W, textAlign: 'right' }}>
									{naira(e.total)}
								</Text>
							</View>
						))
					)}
				</View>
			</ScrollView>
		</View>
	);
}

/** The tasks on the desk, grouped by engineer: tick one engineer's jobs to join them for one amount. */
function TasksTab({ seeAll, canCreate }: { seeAll: boolean; canCreate: boolean }) {
	const { colors } = useTheme();
	const [engineerId, setEngineerId] = useState('');
	const [rmcId, setRmcId] = useState('');
	const [priced, setPriced] = useState<Priced>('no');
	const [from, setFrom] = useState('');
	const [to, setTo] = useState('');
	const [search, setSearch] = useState('');
	const [query, setQuery] = useState('');
	const [picked, setPicked] = useState<string[]>([]);
	const [setting, setSetting] = useState<DeskJob[] | null>(null);
	useEffect(() => {
		const t = setTimeout(() => setQuery(search.trim()), 300);
		return () => clearTimeout(t);
	}, [search]);
	const desk = useGetPaymentDeskQuery({ engineerId: engineerId || undefined, rmcId: rmcId || undefined, priced: priced === 'all' ? undefined : priced, from: from || undefined, to: to || undefined, search: query || undefined }, { pollingInterval: 60_000 });
	const everyone = useGetPaymentDeskQuery({});
	useApiError(desk.isError, desk.error, "Couldn't load the tasks.");
	const rows = useMemo(() => desk.data?.data ?? [], [desk.data]);
	const people = everyone.data?.data ?? [];
	const engineers = [...new Map(people.map((j) => [j.engineer.id, j.engineer.name])).entries()].sort((a, b) => a[1].localeCompare(b[1]));
	const rmcs = [...new Map(people.filter((j) => j.rmc?.id).map((j) => [j.rmc!.id as string, j.rmc!.name])).entries()].sort((a, b) => a[1].localeCompare(b[1]));
	const groups = useMemo(() => {
		const m = new Map<string, { name: string; jobs: DeskJob[] }>();
		for (const j of rows) {
			const g = m.get(j.engineer.id) ?? { name: j.engineer.name, jobs: [] };
			g.jobs.push(j);
			m.set(j.engineer.id, g);
		}
		return [...m.entries()].sort((a, b) => a[1].name.localeCompare(b[1].name));
	}, [rows]);
	const pickedJobs = rows.filter((j) => picked.includes(j.id));
	const pickedEngineer = pickedJobs[0]?.engineer;
	const toggle = (j: DeskJob) => {
		if (picked.includes(j.id)) return setPicked(picked.filter((id) => id !== j.id));
		if (pickedEngineer && pickedEngineer.id !== j.engineer.id) return toastError(`Join only one engineer's jobs. You've picked ${pickedEngineer.name}'s.`);
		setPicked([...picked, j.id]);
	};
	return (
		<View style={{ gap: 12 }}>
			<SearchBox value={search} onChangeText={setSearch} placeholder="Customer, engineer or job number" />
			<Select label="Engineer" value={engineerId} onChange={(v) => (setEngineerId(v), setPicked([]))} options={[{ value: '', label: 'Every engineer' }, ...engineers.map(([value, label]) => ({ value, label }))]} />
			<View style={{ flexDirection: 'row', gap: 10 }}>
				<View style={{ flex: 1 }}>
					<DatePicker label="Task date, from" value={from} max={to || undefined} onChange={(v) => (setFrom(v ?? ''), setPicked([]))} />
				</View>
				<View style={{ flex: 1 }}>
					<DatePicker label="to" value={to} min={from || undefined} onChange={(v) => (setTo(v ?? ''), setPicked([]))} />
				</View>
			</View>
			<View style={{ flexDirection: 'row', gap: 10 }}>
				{seeAll ? (
					<View style={{ flex: 1 }}>
						<Select label="RMC" value={rmcId} onChange={setRmcId} options={[{ value: '', label: 'Every RMC' }, ...rmcs.map(([value, label]) => ({ value, label }))]} />
					</View>
				) : null}
				<View style={{ flex: 1 }}>
					<Select
						label="Amount"
						value={priced}
						onChange={(v) => (setPriced(v as Priced), setPicked([]))}
						options={[
							{ value: 'no', label: 'No amount yet' },
							{ value: 'yes', label: 'Amount set' },
							{ value: 'all', label: 'All tasks' },
						]}
					/>
				</View>
			</View>
			{canCreate && picked.length > 0 ? (
				<View style={{ flexDirection: 'row', alignItems: 'center', gap: 8, padding: 12, borderRadius: 12, borderWidth: 1, borderColor: colors.brandOrange, backgroundColor: colors.brandOrangeSoft }}>
					<Text size={14} style={{ flex: 1 }}>
						<Text weight="semibold">{picked.length}</Text> {picked.length === 1 ? 'job' : 'jobs'} picked for <Text weight="semibold">{pickedEngineer?.name}</Text>
					</Text>
					<Button title="Clear" size="sm" variant="ghost" onPress={() => setPicked([])} />
					<Button title={picked.length > 1 ? 'Join and set amount' : 'Set amount'} size="sm" onPress={() => setSetting(pickedJobs)} />
				</View>
			) : null}
			{desk.isLoading ? (
				[0, 1].map((i) => <Skeleton key={i} style={{ height: 160 }} />)
			) : groups.length === 0 ? (
				<EmptyState
					icon={Wallet}
					title={priced === 'no' ? 'Every task has an amount' : 'No tasks'}
					message={query || engineerId || rmcId || from || to ? 'Nothing matches these filters.' : seeAll ? 'Jobs show here once an RMC gives them to an engineer.' : 'Jobs you give to engineers (from My jobs) show here, ready for an amount.'}
				/>
			) : (
				<View style={{ gap: 12, opacity: desk.isFetching ? 0.7 : 1 }}>
					{groups.map(([id, g]) => {
						const open = g.jobs.filter((j) => !j.payment);
						return (
							<View key={id} style={{ borderRadius: 12, borderWidth: 1, borderColor: colors.border, backgroundColor: colors.surface, overflow: 'hidden' }}>
								<View style={{ flexDirection: 'row', alignItems: 'center', gap: 8, paddingHorizontal: 14, paddingVertical: 12, borderBottomWidth: 1, borderBottomColor: colors.border }}>
									<View style={{ flex: 1 }}>
										<Text weight="semibold" size={15}>
											{g.name}
										</Text>
										<Text tone="tertiary" size={12}>
											{g.jobs.length} {g.jobs.length === 1 ? 'task' : 'tasks'}
											{open.length ? ` · ${open.length} without an amount` : ''}
										</Text>
									</View>
									{canCreate && open.length > 1 ? <Button title={`Pick all ${open.length}`} size="sm" variant="outline" onPress={() => setPicked(open.map((j) => j.id))} /> : null}
								</View>
								{g.jobs.map((j, i) => {
									const on = picked.includes(j.id);
									const pickable = canCreate && !j.payment;
									return (
										<Pressable
											key={j.id}
											onPress={() => (pickable ? toggle(j) : router.push(`/aftersales/job/${j.id}` as Href))}
											onLongPress={() => router.push(`/aftersales/job/${j.id}` as Href)}
											accessibilityRole={pickable ? 'checkbox' : 'button'}
											accessibilityState={pickable ? { checked: on } : undefined}
											style={{ flexDirection: 'row', alignItems: 'center', gap: 10, paddingHorizontal: 14, paddingVertical: 10, borderTopWidth: i ? 1 : 0, borderTopColor: colors.border, backgroundColor: on ? colors.brandOrangeSoft : undefined }}
										>
											{pickable ? (
												<View style={{ width: 20, height: 20, borderRadius: 4, borderWidth: 2, borderColor: on ? colors.brandOrange : colors.border, backgroundColor: on ? colors.brandOrange : 'transparent', alignItems: 'center', justifyContent: 'center' }}>
													{on ? <Text style={{ color: '#fff', fontSize: 12, lineHeight: 14 }}>✓</Text> : null}
												</View>
											) : (
												<View style={{ width: 20 }} />
											)}
											<View style={{ flex: 1, gap: 2 }}>
												<Text size={14} numberOfLines={1}>
													<Text weight="semibold" size={14}>
														{j.jobNumber}
													</Text>{' '}
													{j.contactName ?? ''}
												</Text>
												<Text tone="tertiary" size={12} numberOfLines={2}>
													{[j.taskType, j.region, j.completedAt ? `done ${day(j.completedAt)}` : j.dateAssigned ? `assigned ${day(j.dateAssigned)}` : null, seeAll && j.rmc ? `RMC ${j.rmc.name}` : null].filter(Boolean).join(' · ')}
												</Text>
												<View style={{ flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', gap: 6, marginTop: 2 }}>
													<JobStatusBadge status={j.status} />
													{j.payment ? (
														<>
															<Text size={13} weight="semibold">
																{naira(j.payment.amount)}
															</Text>
															{j.payment.jobCount > 1 ? <Text tone="tertiary" size={12}>({j.payment.jobCount} jobs)</Text> : null}
															<PaymentStatusTag status={j.payment.status} label={j.payment.statusLabel} />
														</>
													) : null}
												</View>
											</View>
											{pickable && !picked.length ? <Button title="Set amount" size="sm" variant="outline" onPress={() => setSetting([j])} /> : null}
										</Pressable>
									);
								})}
							</View>
						);
					})}
				</View>
			)}
			{setting ? <AmountSheet jobs={setting} onClose={() => setSetting(null)} onSaved={() => setPicked([])} /> : null}
		</View>
	);
}
