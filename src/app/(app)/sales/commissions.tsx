import React, { useState } from 'react';
import { Pressable, View } from 'react-native';
import { Check, Coins, Share2 } from 'lucide-react-native';
import { usePrivilege } from '@/contexts/PrivilegeContext';
import { orgErrorMessage } from '@/store/services/orgApi';
import { useApproveCommissionsMutation, useGetCommissionDashboardQuery, useGetCommissionsByAgentQuery, useGetCommissionsByCustomerQuery, useGetCommissionsQuery, useLazyGetCommissionsQuery, useMarkCommissionsPaidMutation, useSyncCommissionsMutation, type CommissionRecord, type CommissionStatus } from '@/store/services/commissionsApi';
import { naira } from '@/store/services/koolspaceApi';
import { shareSheet } from '@/lib/exportSheet';
import { toastError, toastSuccess } from '@/lib/toast';
import { useTheme } from '@/theme/ThemeContext';
import Page, { PageHeading } from '@/components/shell/Page';
import { Card, EmptyState, Pager, SearchBox, Segmented, Stat, StatGrid, Tag, type TagTone } from '@/components/ui/kit';
import Skeleton from '@/components/ui/Skeleton';
import Text from '@/components/ui/Text';
import Input from '@/components/ui/Input';
import Button from '@/components/ui/Button';
import Sheet from '@/components/ui/Sheet';

type Tab = 'transactions' | 'customers' | 'agents' | 'rules';
type Range = 'month' | 'quarter' | 'year' | 'all';
type StatusFilter = 'all' | 'pending' | 'approved' | 'paid';
const PAGE = 15;
const day = (iso?: string | null) => (iso ? new Date(iso).toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric' }) : '—');
const STATUS_LABEL: Record<string, string> = { pending: 'Waiting for verification', approved: 'Approved', paid: 'Paid', rejected: 'Rejected' };
const TONE: Record<string, TagTone | undefined> = { pending: 'warn', approved: undefined, paid: 'ok', rejected: 'error' };
const StatusBadge = ({ status }: { status: CommissionStatus }) => <Tag text={STATUS_LABEL[status] ?? status} tone={TONE[status]} />;

function PayoutSheet({ action, records, onClose, onDone }: { action: 'approve' | 'payout'; records: CommissionRecord[]; onClose: () => void; onDone: () => void }) {
	const [payoutRef, setPayoutRef] = useState(() => `PAY-${new Date().toISOString().slice(0, 10).replace(/-/g, '')}-${Date.now().toString().slice(-4)}`);
	const [error, setError] = useState('');
	const [approve, { isLoading: approving }] = useApproveCommissionsMutation();
	const [markPaid, { isLoading: paying }] = useMarkCommissionsPaidMutation();
	const total = records.reduce((n, r) => n + Number(r.commission_amount), 0);
	const go = async () => {
		if (action === 'payout' && !payoutRef.trim()) return setError('Give the payout reference');
		const ids = records.map((r) => r.id);
		try {
			const res = action === 'approve' ? await approve({ commissionIds: ids }).unwrap() : await markPaid({ commissionIds: ids, payoutRef: payoutRef.trim() }).unwrap();
			toastSuccess(res.message || (action === 'approve' ? 'Commissions approved' : 'Commissions marked paid'));
			onDone();
		} catch (err) {
			toastError(orgErrorMessage(err, "Couldn't update the commissions."));
		}
	};
	return (
		<Sheet visible onClose={onClose} title={action === 'approve' ? 'Approve commissions' : 'Mark commissions paid'}>
			<View style={{ padding: 16, gap: 14 }}>
				<Text tone="secondary">
					{records.length} commission{records.length === 1 ? '' : 's'} · {naira(total)}
				</Text>
				{action === 'payout' ? <Input label="Payout reference" required placeholder="Bank transfer or batch number" value={payoutRef} onChangeText={(v) => (setPayoutRef(v), setError(''))} error={error} /> : null}
				<Button title={action === 'approve' ? 'Approve' : 'Mark paid'} loading={approving || paying} onPress={go} />
			</View>
		</Sheet>
	);
}

function DetailSheet({ record, onClose }: { record: CommissionRecord; onClose: () => void }) {
	const rows: [string, React.ReactNode][] = [
		['Agent', record.agent_name],
		['Customer', record.customer_name],
		['Rule', record.rule_applied],
		['Repayment week', record.repayment_week ? `Week ${record.repayment_week}` : 'One-off'],
		['Transaction', record.transaction_id ?? '—'],
		['Deal', record.deal_id ?? '—'],
		['Sale amount', naira(record.sale_amount)],
		['Rate', `${record.commission_rate}%`],
		['Commission', naira(record.commission_amount)],
		['Earned', day(record.earned_at)],
		['Approved', record.approved_at ? `${day(record.approved_at)}${record.approved_by ? ` · ${record.approved_by}` : ''}` : '—'],
		['Paid', record.paid_at ? `${day(record.paid_at)}${record.payout_ref ? ` · ref ${record.payout_ref}` : ''}` : '—'],
	];
	return (
		<Sheet visible onClose={onClose} title="Commission">
			<View style={{ padding: 16, gap: 10 }}>
				<StatusBadge status={record.status} />
				{rows.map(([k, v]) => (
					<View key={k} style={{ flexDirection: 'row', gap: 12 }}>
						<Text tone="tertiary" size={13} style={{ width: 120 }}>
							{k}
						</Text>
						<Text size={13} style={{ flex: 1 }}>
							{v}
						</Text>
					</View>
				))}
			</View>
		</Sheet>
	);
}

/** Sales → Commissions (web: app/sales/commissions): what agents earn from repayments, approval and payout. */
export default function CommissionsScreen() {
	const { colors } = useTheme();
	const { canAccess } = usePrivilege();
	const [tab, setTab] = useState<Tab>('transactions');
	const [range, setRange] = useState<Range>('month');
	const [status, setStatus] = useState<StatusFilter>('all');
	const [search, setSearch] = useState('');
	const [page, setPage] = useState(1);
	const [selected, setSelected] = useState<string[]>([]);
	const [action, setAction] = useState<'approve' | 'payout' | null>(null);
	const [inspect, setInspect] = useState<CommissionRecord | null>(null);
	const [exporting, setExporting] = useState(false);
	const dash = useGetCommissionDashboardQuery({ range });
	const list = useGetCommissionsQuery({ status, search, page, limit: PAGE });
	const custs = useGetCommissionsByCustomerQuery({ search });
	const agentsQ = useGetCommissionsByAgentQuery({ search }, { skip: !(list.data?.canManage ?? false) });
	const [fetchAll] = useLazyGetCommissionsQuery();
	const [sync, { isLoading: syncing }] = useSyncCommissionsMutation();
	const totals = dash.data?.data?.totals;
	const rows = list.data?.data?.items ?? [];
	const customers = custs.data?.data ?? [];
	const agents = agentsQ.data?.data ?? [];
	const isManager = Boolean(list.data?.canManage ?? dash.data?.canManage);
	const canPay = canAccess('commissionPayouts', 'edit');
	const picked = rows.filter((r) => selected.includes(r.id));
	const allPicked = rows.length > 0 && rows.every((r) => selected.includes(r.id));
	const toggle = (id: string) => setSelected((s) => (s.includes(id) ? s.filter((x) => x !== id) : [...s, id]));

	const syncNow = async () => {
		try {
			await sync().unwrap();
			void dash.refetch();
			void list.refetch();
			toastSuccess('Commissions brought up to date with the latest sales and repayments');
		} catch {
			toastError("Couldn't sync the commissions. Try again.");
		}
	};
	const exportLedger = async () => {
		setExporting(true);
		try {
			const res = await fetchAll({ status, search, page: 1, limit: 5000 }).unwrap();
			const items = res.data?.items ?? [];
			if (!items.length) return toastError('Nothing to export for this filter');
			await shareSheet(
				`Commissions ${status} ${new Date().toISOString().slice(0, 10)}`,
				['Earned on', 'Customer', 'Agent', 'Transaction', 'Rule', 'Repayment week', 'Sale amount', 'Rate %', 'Commission', 'Status', 'Approved on', 'Approved by', 'Paid on', 'Payout ref'],
				items.map((c) => [c.earned_at?.slice(0, 10) ?? '', c.customer_name, c.agent_name, c.transaction_id ?? c.deal_id ?? '', c.rule_applied, c.repayment_week, Number(c.sale_amount), Number(c.commission_rate), Number(c.commission_amount), STATUS_LABEL[c.status] ?? c.status, c.approved_at?.slice(0, 10) ?? '', c.approved_by ?? '', c.paid_at?.slice(0, 10) ?? '', c.payout_ref ?? '']),
			);
		} catch {
			toastError("Couldn't make the report. Try again.");
		} finally {
			setExporting(false);
		}
	};
	const line = (i: number) => ({ borderTopWidth: i ? 1 : 0, borderTopColor: colors.border });

	return (
		<Page>
			<PageHeading title="Commissions" subtitle="What agents earn from their customers' repayments, and its approval and payout." />
			<View style={{ gap: 16 }}>
				<View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
					{isManager ? <Button title="Sync payments" size="sm" variant="outline" loading={syncing} onPress={syncNow} /> : null}
					<Button title="Export CSV" size="sm" variant="outline" loading={exporting} icon={<Share2 size={14} color={colors.textPrimary} />} onPress={exportLedger} />
				</View>
				<Segmented label="Show figures for" value={range} onChange={setRange} options={[{ value: 'month', label: 'This month' }, { value: 'quarter', label: 'This quarter' }, { value: 'year', label: 'This year' }, { value: 'all', label: 'All time' }]} />
				<StatGrid>
					<Stat label="Commission earned" value={dash.isLoading ? '…' : naira(totals?.total_earned ?? 0)} hint={`From ${totals?.total_transactions ?? 0} customer repayment${totals?.total_transactions === 1 ? '' : 's'}`} />
					<Stat label="Approved, ready to pay" value={dash.isLoading ? '…' : naira(totals?.approved ?? 0)} hint="Verified and waiting for payout" />
					<Stat label="Paid out" value={dash.isLoading ? '…' : naira(totals?.paid ?? 0)} hint="Settled to agents" />
					<Stat label="Waiting for verification" value={dash.isLoading ? '…' : naira(totals?.pending ?? 0)} hint="Recent repayments being checked" tone={totals?.pending ? 'warn' : undefined} />
				</StatGrid>
				<Segmented
					label="Show"
					value={tab}
					onChange={(t) => (setTab(t), setSelected([]))}
					options={[
						{ value: 'transactions', label: `Transactions (${totals?.total_transactions ?? 0})` },
						{ value: 'customers', label: `By customer (${customers.length})` },
						...(isManager ? [{ value: 'agents' as const, label: `By agent (${agents.length})` }] : []),
						{ value: 'rules', label: 'How it works' },
					]}
				/>
				{tab !== 'rules' ? <SearchBox value={search} onChangeText={(v) => (setSearch(v), setPage(1))} placeholder="Customer, agent or transaction" /> : null}

				{tab === 'transactions' ? (
					<>
						<Segmented label="Status" size="sm" value={status} onChange={(v) => (setStatus(v), setPage(1), setSelected([]))} options={[{ value: 'all', label: 'All' }, { value: 'pending', label: 'Waiting' }, { value: 'approved', label: 'Approved' }, { value: 'paid', label: 'Paid' }]} />
						{isManager && picked.length > 0 ? (
							<View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
								<Text weight="medium" size={13} style={{ flex: 1 }}>
									{picked.length} selected
								</Text>
								<Button title="Approve" size="sm" variant={canPay ? 'outline' : 'primary'} onPress={() => setAction('approve')} />
								{canPay ? <Button title="Mark paid" size="sm" onPress={() => setAction('payout')} /> : null}
							</View>
						) : null}
						<Card>
							{list.isLoading ? (
								<Skeleton style={{ height: 160, margin: 16 }} />
							) : rows.length === 0 ? (
								<EmptyState icon={Coins} title="No commissions" message="Commissions from customers' repayments show here." />
							) : (
								rows.map((r, i) => {
									const on = selected.includes(r.id);
									return (
										<View key={r.id} style={[{ flexDirection: 'row', alignItems: 'flex-start', gap: 10, padding: 14 }, line(i)]}>
											{isManager ? (
												<Pressable onPress={() => toggle(r.id)} accessibilityRole="checkbox" accessibilityState={{ checked: on }} accessibilityLabel={`Select ${r.customer_name}'s commission`} style={{ width: 20, height: 20, marginTop: 2, borderRadius: 4, borderWidth: 1.5, borderColor: on ? colors.primary : colors.borderStrong, backgroundColor: on ? colors.primary : 'transparent', alignItems: 'center', justifyContent: 'center' }}>
													{on ? <Check size={13} color={colors.onPrimary} strokeWidth={3} /> : null}
												</Pressable>
											) : null}
											<Pressable onPress={() => setInspect(r)} style={{ flex: 1, gap: 4 }} accessibilityRole="button">
												<View style={{ flexDirection: 'row', justifyContent: 'space-between', gap: 8 }}>
													<Text weight="semibold" size={14} style={{ flex: 1 }}>
														{r.customer_name}
													</Text>
													<Text weight="bold" size={14}>
														{naira(r.commission_amount)}
													</Text>
												</View>
												<Text tone="tertiary" size={12}>
													{[day(r.earned_at), r.agent_name, r.rule_applied, r.repayment_week ? `Week ${r.repayment_week}` : null, `${r.commission_rate}% of ${naira(r.sale_amount)}`].filter(Boolean).join(' · ')}
												</Text>
												<StatusBadge status={r.status} />
											</Pressable>
										</View>
									);
								})
							)}
						</Card>
						{isManager && rows.length > 0 ? <Button title={allPicked ? 'Unselect this page' : 'Select everything on this page'} size="sm" variant="ghost" onPress={() => setSelected(allPicked ? [] : rows.map((r) => r.id))} /> : null}
						<Pager page={page} pages={list.data?.data?.totalPages ?? 1} onChange={(p) => (setPage(p), setSelected([]))} />
					</>
				) : null}

				{tab === 'customers' ? (
					<Card>
						{custs.isLoading ? (
							<Skeleton style={{ height: 160, margin: 16 }} />
						) : customers.length === 0 ? (
							<EmptyState title="No customers yet" message="Each customer's repayments and the commission they earned show here." />
						) : (
							customers.map((r, i) => (
								<View key={r.customer_id} style={[{ padding: 14, gap: 4 }, line(i)]}>
									<View style={{ flexDirection: 'row', justifyContent: 'space-between' }}>
										<Text weight="semibold" size={14} style={{ flex: 1 }}>
											{r.customer_name}
										</Text>
										<Text weight="bold" size={14}>
											{naira(r.total_commission)}
										</Text>
									</View>
									<Text tone="tertiary" size={12}>
										{r.total_transactions} repayments · sales {naira(r.total_sales)} · last {day(r.last_payment_date)}
									</Text>
									<Text tone="secondary" size={12}>
										Waiting {naira(r.pending)} · Approved {naira(r.approved)} · Paid {naira(r.paid)}
									</Text>
								</View>
							))
						)}
					</Card>
				) : null}

				{tab === 'agents' && isManager ? (
					<Card>
						{agentsQ.isLoading ? (
							<Skeleton style={{ height: 160, margin: 16 }} />
						) : agents.length === 0 ? (
							<EmptyState title="No agents yet" message="Each agent's commission shows here once their customers repay." />
						) : (
							agents.map((r, i) => (
								<View key={r.agent_id} style={[{ padding: 14, gap: 4 }, line(i)]}>
									<View style={{ flexDirection: 'row', justifyContent: 'space-between' }}>
										<Text weight="semibold" size={14} style={{ flex: 1 }}>
											{r.agent_name}
										</Text>
										<Text weight="bold" size={14}>
											{naira(r.total_commission)}
										</Text>
									</View>
									<Text tone="tertiary" size={12}>
										{r.total_customers} customers · {r.total_transactions} repayments · sales {naira(r.total_sales)} · last {day(r.last_activity_date)}
									</Text>
									<Text tone="secondary" size={12}>
										Waiting {naira(r.pending)} · Approved {naira(r.approved)} · Paid {naira(r.paid)}
									</Text>
								</View>
							))
						)}
					</Card>
				) : null}

				{tab === 'rules' ? (
					<View style={{ gap: 16 }}>
						<Card title="How commission is worked out" padded>
							<View style={{ gap: 8 }}>
								<Text tone="secondary" size={13}>
									When a customer pays their weekly instalment on a freezer, the margin on that payment is split three ways:
								</Text>
								{[
									['Freezer account', '50% of the margin'],
									['Stock account', '39.5% of the margin'],
									['The agent’s commission', '10.5% of the margin'],
								].map(([k, v]) => (
									<View key={k} style={{ flexDirection: 'row', justifyContent: 'space-between' }}>
										<Text size={13}>{k}</Text>
										<Text weight="semibold" size={13}>
											{v}
										</Text>
									</View>
								))}
								<Text tone="tertiary" size={12}>
									Example: a ₦600,000 freezer repaid at ₦3,846 a week has a weekly margin of ₦7,692, so the agent earns ₦808 a week, or ₦126,048 over three years (156 weeks).
								</Text>
							</View>
						</Card>
						<Card title="From repayment to payout" padded>
							<View style={{ gap: 10 }}>
								{[
									['Waiting for verification', 'A customer pays (bank transfer or Angaza code) and the commission is recorded.'],
									['Approved', 'A Sales Lead or Finance checks the payment against the bank statement and approves it.'],
									['Paid', 'Finance pays it out (bank transfer or payroll) and records the payout reference.'],
								].map(([title, text], i) => (
									<Text key={title} size={13}>
										<Text weight="semibold">
											{i + 1}. {title}
										</Text>{' '}
										<Text tone="secondary">{text}</Text>
									</Text>
								))}
							</View>
						</Card>
					</View>
				) : null}
			</View>
			{action ? <PayoutSheet action={action} records={picked} onClose={() => setAction(null)} onDone={() => (setAction(null), setSelected([]))} /> : null}
			{inspect ? <DetailSheet record={inspect} onClose={() => setInspect(null)} /> : null}
		</Page>
	);
}
