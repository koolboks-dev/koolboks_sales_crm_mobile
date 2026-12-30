import React, { useMemo, useState } from 'react';
import { Pressable, View } from 'react-native';
import { router, type Href } from 'expo-router';
import { CalendarDays, X } from 'lucide-react-native';
import { useCan } from '@/contexts/PrivilegeContext';
import { orgErrorMessage } from '@/store/services/orgApi';
import { useGetStaffListQuery } from '@/store/services/staffApi';
import { lagosToday, useGetVisitPlansQuery, useRemoveVisitPlanMutation, type VisitPlan } from '@/store/services/visitPlansApi';
import { useApiError } from '@/hooks/useApiError';
import { toastError, toastSuccess } from '@/lib/toast';
import { useTheme } from '@/theme/ThemeContext';
import Page, { PageHeading } from '@/components/shell/Page';
import { Card, EmptyState, Select, Tag } from '@/components/ui/kit';
import Skeleton from '@/components/ui/Skeleton';
import Text from '@/components/ui/Text';
import Button from '@/components/ui/Button';
import DatePicker from '@/components/ui/DatePicker';

const AGENT_POSITIONS = ['FIELD_REP', 'MERCHANDISER', 'AMBASSADOR', 'TELESALES', 'DSA'];

/** Visit lists (web: app/sales/visit-lists): what each agent in your team visits or calls on a day. */
export default function VisitListsScreen() {
	const { colors } = useTheme();
	const [date, setDate] = useState(lagosToday());
	const [agentId, setAgentId] = useState('');
	const { data, isLoading, isError, error, isFetching, refetch } = useGetVisitPlansQuery({ date, agentId: agentId || undefined });
	useApiError(isError, error, "Couldn't load the lists.");
	const staffData = useGetStaffListQuery({ limit: 100 }).data;
	const agents = useMemo(() => (staffData?.data ?? []).filter((s) => s.profile && AGENT_POSITIONS.includes(s.profile.position)), [staffData]);
	const [remove] = useRemoveVisitPlanMutation();
	const canRemove = useCan('visitLists').delete;
	const groups = useMemo(() => {
		const m = new Map<string, { agent: VisitPlan['agent']; plans: VisitPlan[] }>();
		for (const p of data?.data ?? []) {
			if (!m.has(p.agent.id)) m.set(p.agent.id, { agent: p.agent, plans: [] });
			m.get(p.agent.id)!.plans.push(p);
		}
		return [...m.values()];
	}, [data]);
	const removePlan = async (p: VisitPlan) => {
		try {
			await remove(p.id).unwrap();
			toastSuccess(`${p.customer.name} taken off ${p.agent.name}'s list`);
		} catch (e) {
			toastError(orgErrorMessage(e));
		}
	};
	return (
		<Page>
			<PageHeading title="Visit lists" subtitle="Who each agent visits or calls on a day. Add customers from the Customers page." right={<Button title="Customers" size="sm" variant="outline" onPress={() => router.push('/sales/customers' as Href)} />} />
			<View style={{ gap: 12, marginBottom: 16 }}>
				<DatePicker
					label="Day"
					value={date}
					onChange={(v) => v && setDate(v)}
					required
					quickPicks={[
						['Today', 0],
						['Tomorrow', 1],
						['Yesterday', -1],
					]}
				/>
				<Select label="Agent" options={[{ value: '', label: 'Everyone in my team' }, ...agents.map((a) => ({ value: a.id, label: a.name }))]} value={agentId} onChange={setAgentId} />
			</View>
			{isError ? (
				<EmptyState icon={CalendarDays} title="Visit lists aren't available" message="Check your connection and try again." action={<Button title="Try again" variant="outline" onPress={() => refetch()} />} />
			) : isLoading ? (
				<View style={{ gap: 12 }}>
					<Skeleton style={{ height: 160 }} />
					<Skeleton style={{ height: 160 }} />
				</View>
			) : groups.length === 0 ? (
				<EmptyState icon={CalendarDays} title="Nothing planned for this day" message="On the Customers page, tick the customers to visit or call, then choose “Add to visit list”." />
			) : (
				<View style={{ gap: 16, opacity: isFetching ? 0.7 : 1 }}>
					{groups.map(({ agent, plans }) => (
						<Card
							key={agent.id}
							title={agent.name}
							aside={
								<Text tone="tertiary" size={13}>
									{plans.filter((p) => p.done).length} of {plans.length} done
								</Text>
							}
						>
							{plans.map((p, i) => (
								<View key={p.id} style={{ flexDirection: 'row', alignItems: 'flex-start', gap: 8, paddingHorizontal: 16, paddingVertical: 12, borderTopWidth: i ? 1 : 0, borderTopColor: colors.border }}>
									<View style={{ flex: 1, gap: 4 }}>
										<View style={{ flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', gap: 6 }}>
											<Text weight="medium" size={14}>
												{p.customer.name}
											</Text>
											<Tag text={p.kind === 'call' ? 'Call' : 'Visit'} />
											{p.period === 'week' ? <Tag text="This week" /> : null}
											{p.done ? <Tag text="Done" tone="ok" /> : null}
										</View>
										<Text tone="tertiary" size={12}>
											{[p.customer.category, p.customer.phone, p.customer.address].filter(Boolean).join(' · ')}
											{p.note ? ` · “${p.note}”` : ''}
										</Text>
									</View>
									{!p.done && canRemove ? (
										<Pressable onPress={() => void removePlan(p)} accessibilityRole="button" accessibilityLabel={`Take ${p.customer.name} off ${agent.name}'s list`} hitSlop={8} style={{ padding: 4 }}>
											<X size={18} color={colors.textTertiary} />
										</Pressable>
									) : null}
								</View>
							))}
						</Card>
					))}
				</View>
			)}
		</Page>
	);
}
