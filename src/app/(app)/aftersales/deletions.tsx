import React, { useState } from 'react';
import { View } from 'react-native';
import { router, useLocalSearchParams } from 'expo-router';
import { Trash2 } from 'lucide-react-native';
import { usePrivilege } from '@/contexts/PrivilegeContext';
import { useApiError } from '@/hooks/useApiError';
import { useDecideDeletionMutation, useGetDeletionRequestsQuery, type DeletionRequest } from '@/store/services/aftersalesApi';
import { apiErrorMessage, toastError, toastSuccess } from '@/lib/toast';
import { useTheme } from '@/theme/ThemeContext';
import Page, { PageHeading } from '@/components/shell/Page';
import { AccessRestricted } from '@/components/ui/StatePanel';
import { EmptyState, Segmented, TextArea } from '@/components/ui/kit';
import Button from '@/components/ui/Button';
import Sheet from '@/components/ui/Sheet';
import Skeleton from '@/components/ui/Skeleton';
import Text from '@/components/ui/Text';
import PhotoGallery from '@/components/features/activity/PhotoGallery';
import { Pill, when } from '@/components/features/aftersales/AfterSalesUi';

type Show = 'pending' | 'approved' | 'rejected' | 'all';
const STATUS: Record<DeletionRequest['status'], { color: string; label: string }> = {
	pending: { color: '#b45309', label: 'Waiting' },
	approved: { color: '#15803d', label: 'Approved: deleted' },
	rejected: { color: '#b91c1c', label: 'Rejected: kept' },
};

function DecideSheet({ d, approve, onClose }: { d: DeletionRequest; approve: boolean; onClose: () => void }) {
	const [note, setNote] = useState('');
	const [decide, { isLoading }] = useDecideDeletionMutation();
	const what = d.kind === 'job' ? `ticket ${d.job.jobNumber ?? ''}` : `this photo on ${d.job.jobNumber ?? 'the ticket'}`;
	const save = async () => {
		try {
			await decide({ id: d.id, approve, note: note.trim() || undefined }).unwrap();
			toastSuccess(approve ? `Approved: ${what} is deleted. ${d.requestedBy.name ?? 'They'} has been told.` : `Rejected: ${what} stays. ${d.requestedBy.name ?? 'They'} has been told.`);
			onClose();
		} catch (e) {
			toastError(apiErrorMessage(e));
		}
	};
	return (
		<Sheet visible onClose={onClose} title={approve ? `Delete ${what}?` : `Keep ${what}?`}>
			<View style={{ padding: 16, gap: 12 }}>
				<Text tone="secondary" size={13}>
					{approve
						? d.kind === 'job'
							? 'The ticket leaves the lists, the dashboard and the Sheet page. Its timeline keeps who asked and who approved.'
							: "The photo comes off the ticket. The ticket's timeline keeps who asked and who approved."
						: 'Nothing is deleted. The person who asked is told it was rejected.'}
				</Text>
				<TextArea label="Note for them (optional)" value={note} onChangeText={setNote} rows={3} placeholder={approve ? 'e.g. Duplicate of AS-1020' : 'e.g. This photo is the only proof of the repair'} />
				<Button title={approve ? 'Approve and delete' : 'Reject'} variant={approve ? 'danger' : 'primary'} onPress={save} loading={isLoading} />
			</View>
		</Sheet>
	);
}

/** Deletion approvals (web: app/aftersales/deletions): tickets RMCs asked to delete and photos engineers deleted; nothing goes until approved. */
export default function DeletionApprovals() {
	const { colors } = useTheme();
	const { canAccess } = usePrivilege();
	const canView = canAccess('deletionApprovals', 'view');
	const openId = useLocalSearchParams<{ open?: string }>().open ?? '';
	const [show, setShow] = useState<Show>('pending');
	const [deciding, setDeciding] = useState<{ d: DeletionRequest; approve: boolean } | null>(null);
	const res = useGetDeletionRequestsQuery({ status: show }, { skip: !canView, pollingInterval: 60_000 });
	useApiError(res.isError, res.error, "Couldn't load the deletion requests.");
	if (!canView) return <AccessRestricted />;
	const rows = res.data?.data ?? [];
	const canDecide = Boolean(res.data?.canDecide);
	return (
		<Page>
			<PageHeading title="Deletion approvals" subtitle="Tickets the RMCs asked to delete and photos engineers deleted. Nothing is deleted until it's approved here; the person who asked is told either way." />
			<View style={{ gap: 12 }}>
				<Segmented
					label="Show"
					size="sm"
					stretch
					value={show}
					onChange={setShow}
					options={[
						{ value: 'pending', label: 'Waiting' },
						{ value: 'approved', label: 'Approved' },
						{ value: 'rejected', label: 'Rejected' },
						{ value: 'all', label: 'All' },
					]}
				/>
				{!canDecide && show === 'pending' && rows.length > 0 ? (
					<Text tone="tertiary" size={13}>
						You can see these. Approving or rejecting needs Deletion approvals → Edit.
					</Text>
				) : null}
				{res.isLoading ? (
					[0, 1, 2].map((i) => <Skeleton key={i} style={{ height: 90 }} />)
				) : rows.length === 0 ? (
					<EmptyState icon={Trash2} title={show === 'pending' ? 'Nothing waiting' : 'Nothing here yet'} message={show === 'pending' ? "When an RMC asks to delete a ticket, or an engineer deletes a photo, it waits here for approval and you're notified." : 'Decided requests show here.'} />
				) : (
					rows.map((d) => (
						<View key={d.id} style={{ borderWidth: 1, borderRadius: 12, padding: 14, gap: 8, borderColor: d.id === openId ? colors.brandOrange : colors.border, backgroundColor: d.id === openId ? colors.brandOrangeSoft : colors.surface }}>
							<View style={{ flexDirection: 'row', gap: 10 }}>
								{d.kind === 'photo' && d.photo?.url ? (
									<PhotoGallery photos={[{ url: d.photo.url, label: d.photo.label ?? 'Evidence photo' }]} size={64} />
								) : (
									<View style={{ width: 64, height: 64, borderRadius: 8, alignItems: 'center', justifyContent: 'center', backgroundColor: 'rgba(239,68,68,0.08)' }}>
										<Text size={12} weight="semibold" style={{ color: colors.error }}>
											Ticket
										</Text>
									</View>
								)}
								<View style={{ flex: 1, gap: 3 }}>
									<Text size={14}>
										<Text weight="semibold">{d.requestedBy.name ?? 'Someone'}</Text> asked to delete {d.kind === 'job' ? 'the ticket' : `a photo${d.photo?.label ? ` (${d.photo.label})` : ''}`}{' '}
										{d.job.deleted && d.kind === 'job' ? (
											d.job.jobNumber
										) : (
											<Text weight="semibold" tone="orange" onPress={() => router.push(`/aftersales/job/${d.job.id}`)}>
												{d.job.jobNumber}
											</Text>
										)}
										{d.job.customer ? ` · ${d.job.customer}` : ''}
									</Text>
									<Text tone="tertiary" size={12}>
										{when(d.requestedAt)}
										{d.job.rmc ? ` · RMC ${d.job.rmc}` : ''}
										{d.job.engineer ? ` · Engineer ${d.job.engineer}` : ''}
										{d.photo?.addedBy ? ` · photo by ${d.photo.addedBy}` : ''}
									</Text>
								</View>
							</View>
							{d.reason ? (
								<Text tone="secondary" size={13}>
									“{d.reason}”
								</Text>
							) : null}
							{d.status !== 'pending' ? (
								<Text tone="tertiary" size={12}>
									{d.status === 'approved' ? 'Approved' : 'Rejected'} by {d.decidedBy?.name ?? 'someone'} {d.decidedAt ? when(d.decidedAt) : ''}
									{d.decisionNote ? `: “${d.decisionNote}”` : ''}
								</Text>
							) : null}
							{d.status === 'pending' && canDecide ? (
								<View style={{ flexDirection: 'row', gap: 10 }}>
									<Button title="Reject" variant="outline" size="sm" onPress={() => setDeciding({ d, approve: false })} style={{ flex: 1 }} />
									<Button title="Approve delete" variant="danger" size="sm" onPress={() => setDeciding({ d, approve: true })} style={{ flex: 1 }} />
								</View>
							) : (
								<Pill text={STATUS[d.status].label} color={STATUS[d.status].color} />
							)}
						</View>
					))
				)}
			</View>
			{deciding ? <DecideSheet d={deciding.d} approve={deciding.approve} onClose={() => setDeciding(null)} /> : null}
		</Page>
	);
}
