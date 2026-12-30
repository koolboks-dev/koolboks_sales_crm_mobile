import React, { useEffect, useState } from 'react';
import { Pressable, ScrollView, View } from 'react-native';
import { router, useLocalSearchParams, type Href } from 'expo-router';
import { ChevronRight, ClipboardList } from 'lucide-react-native';
import { useConvertProspectMutation, useGetProspectByIdQuery, useGetProspectStatsQuery, useGetProspectsQuery, type Prospect, type ProspectStatus } from '@/store/services/prospectsApi';
import { useApiError } from '@/hooks/useApiError';
import { toastError, toastSuccess } from '@/lib/toast';
import { useTheme } from '@/theme/ThemeContext';
import { RADIUS } from '@/theme/tokens';
import Page, { PageHeading } from '@/components/shell/Page';
import { Card, EmptyState, Pager, SearchBox, Select, Tag } from '@/components/ui/kit';
import Skeleton from '@/components/ui/Skeleton';
import Text from '@/components/ui/Text';
import Button from '@/components/ui/Button';
import { AngazaDecisionBadge, ProspectStatusBadge } from '@/components/features/sales-support/SalesSupportUi';
import { AssignedTo, ProspectReviewSheet, useAssignment } from '@/components/features/sales-support/ProspectReview';

type Filter = ProspectStatus | 'all';
type StatKey = 'total' | 'pendingReview' | 'underReview' | 'resubmitted' | 'documentationVerified' | 'approved' | 'needsRevision' | 'rejected' | 'converted';
const TILES: { value: Filter; label: string; stat: StatKey }[] = [
	{ value: 'all', label: 'All prospects', stat: 'total' },
	{ value: 'pending_review', label: 'Submitted', stat: 'pendingReview' },
	{ value: 'under_review', label: 'Under review', stat: 'underReview' },
	{ value: 'needs_revision', label: 'Correction required', stat: 'needsRevision' },
	{ value: 'resubmitted', label: 'Resubmitted', stat: 'resubmitted' },
	{ value: 'documentation_verified', label: 'Awaiting Angaza', stat: 'documentationVerified' },
	{ value: 'approved', label: 'Verified', stat: 'approved' },
	{ value: 'rejected', label: 'Rejected', stat: 'rejected' },
	{ value: 'converted', label: 'Converted', stat: 'converted' },
];
const PAGE = 20;
const shortDate = (iso: string) => new Date(iso).toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric' });

/**
 * Sales Support (web: app/sales/sales-support): check each prospect's
 * documents, send corrections back, confirm Angaza, then make them customers.
 */
export default function SalesSupportScreen() {
	const { colors } = useTheme();
	const params = useLocalSearchParams<{ q?: string; prospectId?: string }>();
	const [search, setSearch] = useState(params.q ?? '');
	const [query, setQuery] = useState(params.q ?? '');
	const [status, setStatus] = useState<Filter>('all');
	const [page, setPage] = useState(1);
	const [selected, setSelected] = useState<Prospect | null>(null);
	const [owner, setOwner] = useState('');
	const [source, setSource] = useState<'' | 'crm' | 'koolspace'>('');
	const { officers, canAssign } = useAssignment();
	const linked = useGetProspectByIdQuery(params.prospectId ?? '', { skip: !params.prospectId }).data?.data;
	const [linkedShown, setLinkedShown] = useState(false);
	const open = selected ?? (linked && !linkedShown ? linked : null);
	useEffect(() => {
		const t = setTimeout(() => (setQuery(search.trim()), setPage(1)), 300);
		return () => clearTimeout(t);
	}, [search]);
	const stats = useGetProspectStatsQuery();
	const list = useGetProspectsQuery({ search: query || undefined, status: status === 'all' ? undefined : status, assignment: owner === 'unassigned' || owner === 'mine' ? owner : undefined, assignedToId: owner && owner !== 'unassigned' && owner !== 'mine' ? owner : undefined, source: source || undefined, page, limit: PAGE });
	const [convert] = useConvertProspectMutation();
	useApiError(list.isError, list.error, "Couldn't load the prospects.");
	const s = stats.data?.data;
	const prospects = list.data?.data ?? [];
	const waiting = s?.unassigned ?? 0;
	const filtered = status !== 'all' || Boolean(query) || Boolean(owner) || Boolean(source);
	const makeCustomer = async (p: Prospect) => {
		try {
			await convert(p.id).unwrap();
			toastSuccess(`${p.customerName} is now a customer`);
		} catch (err) {
			toastError((err as { data?: { message?: string } })?.data?.message || "Couldn't convert the prospect");
		}
	};
	return (
		<Page>
			<PageHeading title="Sales Support" subtitle="Check each prospect's documents, send corrections back to the agent, confirm the Angaza registration, then make them customers." right={<Button title="Add prospect" size="sm" onPress={() => router.push('/sales/add-prospect' as Href)} />} />
			<View style={{ gap: 14 }}>
				<SearchBox value={search} onChangeText={setSearch} placeholder="Search name, phone or contact person" />
				<View style={{ flexDirection: 'row', gap: 12 }}>
					<Select style={{ flex: 1 }} label="From" options={[{ value: '', label: 'All prospects' }, { value: 'koolspace', label: 'KoolSpace (marketplace)' }, { value: 'crm', label: 'CRM prospect form' }]} value={source} onChange={(v) => (setSource(v as '' | 'crm' | 'koolspace'), setPage(1))} />
					<Select style={{ flex: 1 }} label="Assigned to" options={[{ value: '', label: 'Anyone' }, { value: 'unassigned', label: `Not assigned yet${waiting ? ` (${waiting})` : ''}` }, { value: 'mine', label: 'Assigned to me' }, ...officers.map((o) => ({ value: o.id, label: `${o.name}${o.isLead ? ' (Team Lead)' : ''}` }))]} value={owner} onChange={(v) => (setOwner(v), setPage(1))} />
				</View>
				<ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 8 }}>
					{TILES.map((t) => {
						const on = status === t.value;
						return (
							<Pressable key={t.value} onPress={() => (setStatus(t.value), setPage(1))} accessibilityRole="button" accessibilityState={{ selected: on }} style={{ minWidth: 100, padding: 10, borderRadius: RADIUS, borderWidth: 1, borderColor: on ? colors.brandOrange : colors.border, backgroundColor: on ? colors.brandOrangeSoft : colors.surface }}>
								<Text tone={on ? 'orange' : 'tertiary'} size={12} numberOfLines={1}>
									{t.label}
								</Text>
								<Text weight="bold" size={18}>
									{stats.isLoading || !s ? '–' : (s[t.stat] ?? 0)}
								</Text>
							</Pressable>
						);
					})}
				</ScrollView>
				<View style={{ flexDirection: 'row', alignItems: 'center' }}>
					<Text tone="tertiary" size={13} style={{ flex: 1 }}>
						{list.data?.pagination.total ?? 0} prospect{list.data?.pagination.total === 1 ? '' : 's'}
					</Text>
					{canAssign && waiting > 0 && owner !== 'unassigned' ? (
						<Text tone="orange" weight="medium" size={13} onPress={() => (setOwner('unassigned'), setPage(1))}>
							{waiting} waiting to be assigned
						</Text>
					) : null}
				</View>
				<Card style={{ opacity: list.isFetching && !list.isLoading ? 0.7 : 1 }}>
					{list.isError ? (
						<EmptyState icon={ClipboardList} title="Prospects aren't available" message="Check your connection and try again." action={<Button title="Try again" variant="outline" onPress={() => (void stats.refetch(), void list.refetch())} />} />
					) : list.isLoading ? (
						<Skeleton style={{ height: 200, margin: 16 }} />
					) : prospects.length === 0 ? (
						<EmptyState icon={ClipboardList} title={filtered ? 'No prospects match' : 'No prospects yet'} message={filtered ? 'Try a different search or status.' : 'Prospects the team drops on the table for review show up here.'} />
					) : (
						prospects.map((p, i) => (
							<Pressable key={p.id} onPress={() => setSelected(p)} accessibilityRole="button" style={({ pressed }) => ({ flexDirection: 'row', alignItems: 'center', gap: 8, padding: 14, borderTopWidth: i ? 1 : 0, borderTopColor: colors.border, backgroundColor: pressed ? colors.background : 'transparent' })}>
								<View style={{ flex: 1, gap: 4 }}>
									<Text weight="semibold" size={14}>
										{p.customerName}
									</Text>
									<View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 6 }}>
										<ProspectStatusBadge status={p.status} rejectionReason={p.rejectionReason} />
										<AngazaDecisionBadge status={p.status} rejectionReason={p.rejectionReason} decision={p.angaza?.prospectStatus} />
										{p.source === 'koolspace' ? <Tag text="KoolSpace" tone="ok" /> : null}
									</View>
									<Text tone="secondary" size={12}>
										{[p.contactPerson, p.phone].filter(Boolean).join(' · ')}
									</Text>
									<Text tone="tertiary" size={12}>
										By {p.submitter?.name || '—'}
										{[p.submitter?.businessUnit, shortDate(p.createdAt)].filter(Boolean).map((x) => ` · ${x}`).join('')}
									</Text>
									<View style={{ flexDirection: 'row', gap: 4 }}>
										<Text tone="tertiary" size={12}>
											Assigned to
										</Text>
										<AssignedTo p={p} />
									</View>
									{p.status === 'approved' && !p.convertedCustomerId ? <Button title="Make customer" size="sm" style={{ alignSelf: 'flex-start' }} onPress={() => void makeCustomer(p)} /> : null}
								</View>
								<ChevronRight size={18} color={colors.textTertiary} />
							</Pressable>
						))
					)}
				</Card>
				<Pager page={page} pages={list.data?.pagination.pages ?? 1} onChange={setPage} />
			</View>
			{open ? <ProspectReviewSheet prospect={open} onClose={() => (setSelected(null), setLinkedShown(true))} /> : null}
		</Page>
	);
}

