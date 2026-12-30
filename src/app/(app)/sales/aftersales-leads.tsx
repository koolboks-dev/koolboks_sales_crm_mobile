import React, { useMemo, useState } from 'react';
import { View } from 'react-native';
import { useLocalSearchParams } from 'expo-router';
import { Wrench } from 'lucide-react-native';
import { useCloseAsLeadMutation, useGetSalesLeadsFromAfterSalesQuery, useTakeAsLeadMutation, type AsLead, type AsLeadStatus } from '@/store/services/aftersalesLeadsApi';
import { orgErrorMessage } from '@/store/services/orgApi';
import { useApiError } from '@/hooks/useApiError';
import { toastError, toastSuccess } from '@/lib/toast';
import Page, { PageHeading } from '@/components/shell/Page';
import { EmptyState, Pager, SearchBox, Segmented, TextArea } from '@/components/ui/kit';
import Skeleton from '@/components/ui/Skeleton';
import Button from '@/components/ui/Button';
import Sheet from '@/components/ui/Sheet';
import { LEAD_STATUS_LABEL, LeadCard } from '@/components/features/aftersales/LeadsUi';

const PAGE = 20;
function CloseLead({ lead, onClose }: { lead: AsLead; onClose: () => void }) {
	const [reason, setReason] = useState('');
	const [error, setError] = useState('');
	const [close, { isLoading }] = useCloseAsLeadMutation();
	const send = async () => {
		if (reason.trim().length < 3) return setError('Say why, so the person who found it knows');
		try {
			await close({ id: lead.id, reason: reason.trim() }).unwrap();
			toastSuccess(`${lead.customerName} closed; ${lead.createdBy.name} has been told`);
			onClose();
		} catch (e) {
			toastError(orgErrorMessage(e, "Couldn't close the lead."));
		}
	};
	return (
		<Sheet visible onClose={onClose} title={`Close ${lead.customerName}`}>
			<View style={{ padding: 16, gap: 14 }}>
				<TextArea label="Why is it closed?" placeholder="e.g. Already bought from a competitor; not reachable after 3 calls" value={reason} onChangeText={(v) => (setReason(v), setError(''))} max={300} error={error} />
				<View style={{ flexDirection: 'row', gap: 12 }}>
					<Button title="Cancel" variant="outline" style={{ flex: 1 }} disabled={isLoading} onPress={onClose} />
					<Button title="Close lead" style={{ flex: 1 }} loading={isLoading} onPress={send} />
				</View>
			</View>
		</Sheet>
	);
}

/** Sales → Leads from After Sales (web: app/sales/aftersales-leads): take one to make it your lead, or close it. */
export default function AfterSalesLeadsScreen() {
	const params = useLocalSearchParams<{ leadId?: string }>();
	const highlight = params.leadId;
	const [status, setStatus] = useState<AsLeadStatus | 'all'>(highlight ? 'all' : 'new');
	const [search, setSearch] = useState('');
	const [page, setPage] = useState(1);
	const [closing, setClosing] = useState<AsLead | null>(null);
	const list = useGetSalesLeadsFromAfterSalesQuery({ status: status === 'all' ? undefined : status, search: search.trim() || undefined, page, limit: PAGE });
	const [take, taking] = useTakeAsLeadMutation();
	useApiError(list.isError, list.error, "Couldn't load the leads from After Sales.");
	const leads = useMemo(() => list.data?.data ?? [], [list.data]);
	const counts = list.data?.counts ?? {};
	const takeIt = async (l: AsLead) => {
		try {
			const res = await take(l.id).unwrap();
			toastSuccess(res.linkedToExisting ? `${l.customerName} was already a customer; the lead is linked to them` : `${l.customerName} is now your lead in Customers`);
		} catch (e) {
			toastError(orgErrorMessage(e, "Couldn't take the lead."));
		}
	};
	const label = (s: AsLeadStatus) => `${LEAD_STATUS_LABEL[s]}${counts[s] ? ` (${counts[s]})` : ''}`;
	return (
		<Page>
			<PageHeading title="Leads from After Sales" subtitle="Customers the After Sales team met on jobs who might buy. Take one to make it your lead, or close it if it goes nowhere." />
			<View style={{ gap: 12, marginBottom: 16 }}>
				<Segmented label="Status" value={status} onChange={(v) => (setStatus(v), setPage(1))} options={[{ value: 'new', label: label('new') }, { value: 'taken', label: label('taken') }, { value: 'converted', label: label('converted') }, { value: 'lost', label: label('lost') }, { value: 'all', label: 'All' }]} />
				<SearchBox value={search} onChangeText={(v) => (setSearch(v), setPage(1))} placeholder="Search name, phone or interest" />
			</View>
			{list.isLoading ? (
				<Skeleton style={{ height: 160 }} />
			) : leads.length === 0 ? (
				<EmptyState icon={Wrench} title={status === 'new' && !search ? 'Nothing waiting' : 'No leads match'} message={status === 'new' && !search ? 'When someone in After Sales finds a customer in your area, it shows here and you get a notification.' : 'Try another status or search.'} />
			) : (
				<View style={{ gap: 12 }}>
					{leads.map((l) => (
						<LeadCard
							key={l.id}
							lead={l}
							showFinder
							highlight={l.id === highlight}
							actions={
								l.status === 'new' ? (
									<>
										<Button title="Close" size="sm" variant="outline" disabled={taking.isLoading} onPress={() => setClosing(l)} />
										<Button title="Take it" size="sm" loading={taking.isLoading && taking.originalArgs === l.id} onPress={() => void takeIt(l)} />
									</>
								) : l.status === 'taken' ? (
									<Button title="Close" size="sm" variant="outline" onPress={() => setClosing(l)} />
								) : undefined
							}
						/>
					))}
				</View>
			)}
			<Pager page={page} pages={list.data?.pagination.totalPages ?? 1} onChange={setPage} />
			{closing ? <CloseLead lead={closing} onClose={() => setClosing(null)} /> : null}
		</Page>
	);
}
