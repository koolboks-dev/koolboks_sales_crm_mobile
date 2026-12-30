import React, { useEffect, useMemo, useState } from 'react';
import { Pressable, ScrollView, View } from 'react-native';
import { useAuth } from '@/contexts/AuthContext';
import { useApiError } from '@/hooks/useApiError';
import { formatNaira } from '@/utils/fieldActivity';
import { useGetStaffListQuery } from '@/store/services/staffApi';
import { useGetProspectPipelineQuery, type PipelineRow, type PipelineStage } from '@/store/services/prospectsApi';
import { useTheme } from '@/theme/ThemeContext';
import { RADIUS } from '@/theme/tokens';
import Text from '@/components/ui/Text';
import Skeleton from '@/components/ui/Skeleton';
import { Card, EmptyState, Pager, SearchBox, Select, Tag } from '@/components/ui/kit';

// The web's components/features/sales-support/ProspectPipeline.tsx.

const PAGE = 30;
const STAGES: { value: PipelineStage; label: string }[] = [
	{ value: 'verification', label: 'In verification' },
	{ value: 'correction', label: 'Needs a correction' },
	{ value: 'approved', label: 'Approved' },
	{ value: 'customer', label: 'Customers' },
	{ value: 'rejected', label: 'Rejected' },
];
const day = (iso: string | null) => (iso ? new Date(iso).toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric', timeZone: 'Africa/Lagos' }) : '');
const naira = (n: number | null | undefined) => (n == null ? '—' : formatNaira(n));

function Fact({ label, value }: { label: string; value: React.ReactNode }) {
	return (
		<View style={{ minWidth: '45%', flexGrow: 1 }}>
			<Text tone="tertiary" size={11}>
				{label}
			</Text>
			{typeof value === 'string' ? (
				<Text weight="medium" size={13}>
					{value}
				</Text>
			) : (
				value
			)}
		</View>
	);
}

function PipelineItem({ r, showAgent, onOpen, first }: { r: PipelineRow; showAgent: boolean; onOpen?: () => void; first: boolean }) {
	const { colors } = useTheme();
	const p = r.plan;
	const installment = p.orderType === 'Flex';
	const when = r.convertedAt ? `customer since ${day(r.convertedAt)}` : r.verifiedAt ? `verified ${day(r.verifiedAt)}` : `submitted ${day(r.submittedAt)}`;
	return (
		<Pressable disabled={!onOpen} onPress={onOpen} style={({ pressed }) => ({ padding: 14, gap: 10, borderTopWidth: first ? 0 : 1, borderTopColor: colors.border, backgroundColor: pressed ? colors.background : 'transparent' })}>
			<View style={{ flexDirection: 'row', alignItems: 'flex-start', gap: 8 }}>
				<View style={{ flex: 1 }}>
					<Text weight="semibold" size={14}>
						{r.customerName}
					</Text>
					<Text tone="tertiary" size={12}>
						{[r.phone, when, showAgent ? r.agent.name : null].filter(Boolean).join(' · ')}
					</Text>
				</View>
				<Tag text={r.stageLabel} tone={r.stage === 'customer' ? 'ok' : r.stage === 'correction' ? 'warn' : r.stage === 'rejected' ? 'error' : undefined} />
			</View>
			{p.amount != null || p.orderType ? (
				<View style={{ flexDirection: 'row', flexWrap: 'wrap', rowGap: 8, columnGap: 12 }}>
					<Fact label="Order" value={[p.orderType, p.product].filter(Boolean).join(' · ') || '—'} />
					<Fact label="Amount" value={naira(p.amount)} />
					{installment ? (
						<>
							<Fact label={`Deposit${p.paymentPlan ? ` (${p.paymentPlan})` : ''}`} value={naira(p.deposit)} />
							<Fact label={p.subscriptionDuration ? `Monthly, over ${p.subscriptionDuration}` : 'Monthly instalment'} value={naira(p.monthlyInstalment)} />
						</>
					) : null}
					{r.payments ? (
						<>
							<Fact label={`Paid (${r.payments.count} payment${r.payments.count === 1 ? '' : 's'})`} value={naira(r.payments.total)} />
							<Fact label="Last payment" value={r.payments.lastPaidOn ? day(r.payments.lastPaidOn) : '—'} />
							<Fact label="Balance" value={naira(r.balance)} />
							<Fact label="Next payment due" value={<Tag text="Coming soon" />} />
						</>
					) : null}
				</View>
			) : null}
		</Pressable>
	);
}

/** Everyone the agent prospected, by stage, through to customers, with their plan and the payments recorded. */
export default function ProspectPipeline({ onOpen }: { onOpen: (id: string) => void }) {
	const { colors } = useTheme();
	const { user } = useAuth();
	const [who, setWho] = useState('');
	const [stage, setStage] = useState<PipelineStage | ''>('');
	const [search, setSearch] = useState('');
	const [query, setQuery] = useState('');
	const [page, setPage] = useState(1);
	useEffect(() => {
		const t = setTimeout(() => {
			setQuery(search.trim());
			setPage(1);
		}, 300);
		return () => clearTimeout(t);
	}, [search]);
	const { data, isLoading, isError, error, refetch } = useGetProspectPipelineQuery({ who: who || undefined, stage: stage || undefined, search: query || undefined, page, limit: PAGE });
	useApiError(isError, error, "Couldn't load your pipeline.");
	const everyone = Boolean(data?.everyone);
	const staff = useGetStaffListQuery({}, { skip: !everyone }).data?.data;
	const peopleOptions = useMemo(() => (everyone ? (staff ?? []).map((s) => ({ id: s.id, name: s.name })) : (data?.people ?? [])).map((p) => ({ value: p.id, label: p.name })), [everyone, staff, data?.people]);
	const canPick = everyone || peopleOptions.length > 0;
	const me = String(user?.id ?? '');
	const stages = data?.stages;
	const totals = data?.totals;
	const rows = data?.data ?? [];
	const tile = (label: string, count: number | undefined, active: boolean, onPress: () => void, warn = false) => (
		<Pressable key={label} onPress={onPress} accessibilityRole="button" accessibilityState={{ selected: active }} style={{ minWidth: 96, padding: 10, borderRadius: RADIUS, borderWidth: 1, borderColor: active ? colors.brandOrange : colors.border, backgroundColor: active ? colors.brandOrangeSoft : colors.surface }}>
			<Text weight="semibold" size={18} style={{ color: warn && count ? colors.warning : colors.textPrimary }}>
				{count ?? '–'}
			</Text>
			<Text tone="secondary" size={12}>
				{label}
			</Text>
		</Pressable>
	);
	return (
		<View style={{ gap: 14 }}>
			{canPick ? <Select label="Whose pipeline" options={[{ value: '', label: 'Mine' }, { value: 'team', label: everyone ? 'Everyone' : 'My team' }, ...peopleOptions]} value={who} onChange={(v) => (setWho(v), setPage(1))} /> : null}
			<SearchBox value={search} onChangeText={setSearch} placeholder="Search by customer name or phone" />
			<ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 8 }}>
				{tile('All', stages?.total, !stage, () => (setStage(''), setPage(1)))}
				{STAGES.map((s) => tile(s.label, stages?.[s.value], stage === s.value, () => (setStage(s.value), setPage(1)), s.value === 'correction'))}
			</ScrollView>
			{totals && totals.customers > 0 ? (
				<Text tone="secondary" size={13}>
					{totals.customers} customer{totals.customers === 1 ? '' : 's'} worth <Text weight="bold">{naira(totals.amountWon)}</Text> · <Text weight="bold">{naira(totals.collected)}</Text> collected so far (payments recorded in the CRM)
				</Text>
			) : null}
			<Text tone="tertiary" size={12}>
				<Text weight="bold" size={12}>
					Coming soon:
				</Text>{' '}
				payment history, outstanding balances and next due dates from the Debit Mandate records.
			</Text>
			<Card>
				{isLoading ? (
					<View style={{ padding: 16, gap: 12 }}>
						{[0, 1, 2].map((i) => (
							<Skeleton key={i} style={{ height: 56 }} />
						))}
					</View>
				) : isError ? (
					<EmptyState title="The pipeline isn't available" message="Check your connection and try again." />
				) : rows.length === 0 ? (
					<EmptyState title={query ? 'Nothing matches' : stage ? `Nobody ${STAGES.find((s) => s.value === stage)?.label.toLowerCase()}` : 'No customers in the pipeline yet'} message={query ? 'Try another name or phone number.' : 'Customers you prospect show here, from verification through to their payments.'} />
				) : (
					rows.map((r, i) => <PipelineItem key={r.id} r={r} first={i === 0} showAgent={Boolean(who)} onOpen={r.agent.id === me ? () => onOpen(r.id) : undefined} />)
				)}
			</Card>
			<Pager page={page} pages={data?.pagination.totalPages ?? 1} onChange={setPage} />
			{isError ? <Text tone="orange" onPress={() => refetch()}>Try again</Text> : null}
			<Text tone="tertiary" size={12}>
				Deposit and monthly instalment are worked out from the prospect forms (amount, payment plan and duration).
			</Text>
		</View>
	);
}
