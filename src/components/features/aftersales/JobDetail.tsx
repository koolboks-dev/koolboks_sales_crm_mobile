import React, { useState } from 'react';
import { Linking, View } from 'react-native';
import { router, type Href } from 'expo-router';
import * as WebBrowser from 'expo-web-browser';
import { Copy, MapPin, Paperclip, Pencil, Phone, Trash2, Undo2, UserPlus } from 'lucide-react-native';
import { apiBaseUrl } from '@/utils/apiBase';
import { usePrivilege } from '@/contexts/PrivilegeContext';
import { useAuth } from '@/contexts/AuthContext';
import { onJob, useCloneJobMutation, useGetCustomerVisitsQuery, useGetJobTicketAttachmentLinkMutation, useDeleteJobMutation, useGetJobQuery, useRequestJobDeletionMutation, useSendJobBackToCsMutation, useSetRmcCommentMutation, type Job } from '@/store/services/aftersalesApi';
import { useGetJobPaymentQuery } from '@/store/services/aftersalesPaymentsApi';
import { apiErrorMessage, toastError, toastSuccess } from '@/lib/toast';
import { useTheme } from '@/theme/ThemeContext';
import { Card, EmptyState, TextArea } from '@/components/ui/kit';
import Button from '@/components/ui/Button';
import Sheet from '@/components/ui/Sheet';
import Skeleton from '@/components/ui/Skeleton';
import Text from '@/components/ui/Text';
import { AccessRestricted } from '@/components/ui/StatePanel';
import AssignEngineerSheet, { ASSIGNABLE } from './AssignEngineerSheet';
import JobFormSheet from './JobFormSheet';
import VisitCheckSheet, { FOLLOW_UP_TEXT } from './VisitCheckSheet';
import ReassignRmcSheet, { RMC_MOVABLE } from './ReassignRmcSheet';
import { AcceptBanner, CompletedNote, EngineerNotes, EvidencePhotos, ReviewCard, ReviewNote, TroubleshootCard, VisitSteps } from './JobWork';
import { GoingHomeCard, TripCard } from './Trips';
import JobVisitMap from './JobVisitMap';
import EmptyNote from './EmptyNote';
import { useQueuedForJob } from './offlineJobs';
import { isNetworkFailure } from '@/lib/sendQueue';
import { Field, Fields, JobStatusBadge, Note, Pill, day, naira, nextStep, turnaround, when } from './AfterSalesUi';

/**
 * One job on the phone (the web's JobDetail): the client, the request, who handles it, the engineer's
 * visit step by step (with GPS and photos), On my way and Going home, the RMC's call and review, and
 * everything that happened. The engineer works the visit here; the RMC assigns and reviews.
 */
export default function JobDetail({ id }: { id: string }) {
	const { colors } = useTheme();
	const { canAccess, canAction } = usePrivilege();
	const { user } = useAuth();
	const canView = canAccess('jobs', 'view') || canAccess('myJobs', 'view') || canAccess('jobSheet', 'view') || canAccess('assignmentCentre', 'view');
	const { data, isLoading, isError, error, refetch } = useGetJobQuery(id, { skip: !canView, pollingInterval: 60_000 });
	const job = data?.data;
	// Saved on this phone, waiting for a signal (steps, photos): the job already shows them.
	const waiting = useQueuedForJob(id);
	const [assigning, setAssigning] = useState(false);
	const [editing, setEditing] = useState(false);
	const [movingRmc, setMovingRmc] = useState(false);
	const [sheet, setSheet] = useState<'delete' | 'sendBack' | 'comment' | null>(null);
	const [reason, setReason] = useState('');
	const [remove, removing] = useDeleteJobMutation();
	const [askDelete, asking] = useRequestJobDeletionMutation();
	const [sendBack, sending] = useSendJobBackToCsMutation();
	const [clone, cloning] = useCloneJobMutation();
	const [saveComment, savingComment] = useSetRmcCommentMutation();

	if (!canView) return <AccessRestricted />;
	if (isLoading) return <View style={{ gap: 12 }}>{[0, 1, 2].map((i) => <Skeleton key={i} style={{ height: 140 }} />)}</View>;
	if ((isError || !job) && isNetworkFailure(error))
		return <EmptyState title="No signal" message="This job isn't saved on your phone yet. Jobs on My jobs are kept on the phone once you've opened My jobs with a signal." action={<Button title="Try again" variant="outline" onPress={() => refetch()} />} />;
	if (isError || !job) return <EmptyState title="Job not found" message="It may have been removed, or it's assigned to someone else." action={<Button title="Try again" variant="outline" onPress={() => refetch()} />} />;

	const me = String(user?.id ?? user?._id ?? '');
	const onHold = Boolean(job.pendingDeletion?.job) && !canAccess('deletionApprovals', 'edit');
	const canEdit = canAccess('jobs', 'edit') && !onHold;
	const mine = onJob(job, me);
	const rmcSide = !mine && (job.rmcId === me || canEdit);
	const oversees = rmcSide || canAccess('allJobs', 'view');
	const finished = ['completed', 'closed', 'cancelled'].includes(job.status);
	const noVisit = job.troubleshoot?.outcome === 'resolved_remotely' && !job.checkedInAt;
	const canWork = !noVisit && !finished && job.status !== 'assigned' && !onHold && ((mine && canAccess('myJobs', 'edit')) || canEdit);
	const canDelete = canAccess('jobs', 'delete') && canAccess('deletionApprovals', 'edit');
	const canRequestDelete = !canDelete && (canAccess('jobs', 'delete') || canAction('jobs', 'request_delete'));
	const assignable = !onHold && ASSIGNABLE.includes(job.status) && (canAction('jobs', 'assign_engineer') || (job.rmcId === me && !mine && (canAccess('myJobs', 'edit') || canEdit)));
	const backable = canAction('jobs', 'send_back_cs') && !onHold && !finished && Boolean(job.ticket) && job.ticket?.status !== 'closed';
	const clonable = canAction('jobs', 'clone_job') && !onHold;
	const pendingDelete = job.pendingDeletion?.job ?? null;
	const tel = job.customerPhone?.replace(/[^\d+]/g, '');
	const tracking = { mine, canStart: canAccess('myJobs', 'edit'), oversees: oversees || canAccess('liveTracking', 'view') };

	const doDelete = async () => {
		try {
			if (canRequestDelete) {
				await askDelete({ id: job.id, reason: reason.trim() || undefined }).unwrap();
				toastSuccess(`Sent for approval: ${job.jobNumber} is deleted once an admin approves it`);
				setSheet(null);
				return;
			}
			await remove(job.id).unwrap();
			toastSuccess(`${job.jobNumber} removed`);
			router.back();
		} catch (e) {
			toastError(apiErrorMessage(e));
		}
	};
	const doSendBack = async () => {
		if (!reason.trim()) return toastError('Say what Customer Success needs to find out');
		try {
			const r = await sendBack({ id: job.id, reason: reason.trim() }).unwrap();
			toastSuccess(`${r.ticket.number} is back with Customer Success: ${job.jobNumber} waits as Pending until they escalate it again`);
			setSheet(null);
		} catch (e) {
			toastError(apiErrorMessage(e));
		}
	};
	const doClone = async () => {
		try {
			const r = await clone({ id: job.id }).unwrap();
			toastSuccess(`${r.data.jobNumber} made from ${job.jobNumber}`);
			router.push(`/aftersales/job/${r.data.id}` as Href);
		} catch (e) {
			toastError(apiErrorMessage(e));
		}
	};
	const doComment = async () => {
		try {
			await saveComment({ id: job.id, comment: reason.trim() }).unwrap();
			toastSuccess('Comment saved');
			setSheet(null);
		} catch (e) {
			toastError(apiErrorMessage(e));
		}
	};
	const openSheet = (s: 'delete' | 'sendBack' | 'comment') => (setReason(s === 'comment' ? (job.rmcComment?.text ?? '') : ''), setSheet(s));

	return (
		<View style={{ gap: 14 }}>
			{waiting.length ? (
				<Note tone="brand" title={`${waiting.length} saved on this phone`}>
					{`${waiting.some((i) => i.state === 'attention') ? 'Something here needs you: tap the bar at the top to see it. ' : ''}${waiting.map((i) => i.label).join(' · ')}. ${waiting.length === 1 ? 'It shows here already and is sent by itself' : 'They show here already and are sent by themselves'} when you're back online.`}
				</Note>
			) : null}
			<View style={{ gap: 6 }}>
				<Text weight="bold" size={20} accessibilityRole="header">
					{job.jobNumber} · {job.contactName || 'No name'}
				</Text>
				<View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 6 }}>
					<JobStatusBadge status={job.status} />
					{job.parFlag ? <Pill text="PAR" color="#b45309" /> : null}
					{job.escalated ? <Pill text="Escalated" color={colors.error} /> : null}
				</View>
				<Text tone="tertiary" size={13}>
					Logged {when(job.createdAt)}
					{job.source === 'sheet' ? ' from Google Sheets' : job.source === 'import' ? ' from a spreadsheet' : ''} · next: {nextStep(job)}
				</Text>
				{pendingDelete ? (
					<Note tone="warn">{`Deletion pending: ${pendingDelete.requestedBy ?? 'Someone'} asked to delete this ticket${pendingDelete.requestedAt ? ` on ${when(pendingDelete.requestedAt)}` : ''}${pendingDelete.reason ? ` (“${pendingDelete.reason}”)` : ''}. Waiting for approval${onHold ? ": it's closed for work until then" : ''}.`}</Note>
				) : null}
				<View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
					{tel ? <Button title="Call" size="sm" variant="outline" icon={<Phone size={15} color={colors.textPrimary} />} onPress={() => void Linking.openURL(`tel:${tel}`)} /> : null}
					{job.customerAddress ? <Button title="Directions" size="sm" variant="outline" icon={<MapPin size={15} color={colors.textPrimary} />} onPress={() => void Linking.openURL(`https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(job.customerAddress ?? '')}`)} /> : null}
					{assignable ? <Button title={job.engineerName ? 'Reassign engineer' : 'Assign engineer'} size="sm" icon={<UserPlus size={15} color="#fff" />} onPress={() => setAssigning(true)} /> : null}
					{canEdit ? <Button title="Edit" size="sm" variant="outline" icon={<Pencil size={15} color={colors.textPrimary} />} onPress={() => setEditing(true)} /> : null}
					{canAction('jobs', 'reassign_rmc') && !onHold && RMC_MOVABLE.includes(job.status) ? <Button title="Reassign RMC" size="sm" variant="outline" onPress={() => setMovingRmc(true)} /> : null}
					{backable ? <Button title="Send back to CS" size="sm" variant="outline" icon={<Undo2 size={15} color={colors.textPrimary} />} onPress={() => openSheet('sendBack')} /> : null}
					{clonable ? <Button title="Clone" size="sm" variant="outline" icon={<Copy size={15} color={colors.textPrimary} />} onPress={doClone} loading={cloning.isLoading} /> : null}
					{canDelete || (canRequestDelete && !pendingDelete) ? <Button title="Remove" size="sm" variant="outline" icon={<Trash2 size={15} color={colors.error} />} onPress={() => openSheet('delete')} /> : null}
				</View>
			</View>

			{!noVisit && !onHold && mine && job.status === 'assigned' && canAccess('myJobs', 'edit') ? <AcceptBanner job={job} /> : null}
			{!noVisit && !finished ? <TripCard job={job} {...tracking} /> : null}
			<ReviewNote job={job} />
			{rmcSide && canEdit && job.status === 'pending_review' ? <ReviewCard job={job} /> : null}
			{job.status === 'completed' ? <CompletedNote job={job} /> : null}
			{/* Going home: after the job, live location to the engineer's house (the float pays the route). */}
			{/* Return trip from this job: the trip, live, for the engineer and the RMC (the engineer starts it from My jobs, as on the web). */}
			<GoingHomeCard job={job} {...tracking} canStart={false} />
			{rmcSide && (canEdit || job.troubleshoot) ? <TroubleshootCard job={job} canEdit={canEdit} /> : null}
			{job.checkedInAt && (canAccess('visitChecks', 'view') || job.visitCheck) ? <Verification job={job} canCall={canAccess('visitChecks', 'edit') && !mine} /> : null}
			{canAction('jobs', 'customer_visits') && canAccess('jobs', 'view') ? <CustomerVisits job={job} /> : null}
			{job.ticket ? <TicketRequest job={job} /> : null}
			{noVisit ? (
				<Card title="The engineer's visit">
					<Text tone="secondary" size={13} style={{ padding: 16 }}>
						No visit needed: the RMC resolved it on the troubleshooting call{job.troubleshoot?.at ? ` (${when(job.troubleshoot.at)})` : ''}.
					</Text>
				</Card>
			) : (
				<>
					<VisitSteps key={`${job.id}-${canWork}`} job={job} canWork={canWork} canEdit={canEdit} />
					{oversees ? (
						<Card title="Where the engineer was">
							<JobVisitMap job={job} />
						</Card>
					) : null}
					<EvidencePhotos job={job} canAdd={!onHold && !['closed', 'cancelled'].includes(job.status) && ((mine && canAccess('myJobs', 'edit')) || canEdit)} canEditAll={canEdit} canAskDelete={canAccess('myJobs', 'delete')} userId={me} />
				</>
			)}
			<EngineerNotes job={job} canAdd={!onHold && job.status !== 'cancelled' && ((mine && canAccess('myJobs', 'edit')) || canEdit || job.rmcId === me)} canEditAll={canEdit} userId={me} />

			{'rmcComment' in job ? (
				<Card title="RMC's comments" aside={job.canWriteRmcComment ? <Button title={job.rmcComment ? 'Edit' : 'Add comment'} size="sm" variant="ghost" onPress={() => openSheet('comment')} /> : undefined}>
					<View style={{ padding: 16, gap: 4 }}>
						{job.rmcComment ? <Text size={14}>{job.rmcComment.text}</Text> : <EmptyNote kind="comment">No RMC comment yet.</EmptyNote>}
						{job.rmcComment?.by ? (
							<Text tone="tertiary" size={12}>
								{job.rmcComment.by.name}
								{job.rmcComment.at ? `, ${when(job.rmcComment.at)}` : ''}
							</Text>
						) : null}
					</View>
				</Card>
			) : null}
			<Card title="Client">
				<Fields>
					<Field label="Name">{job.contactName}</Field>
					<Field label="Phone">{job.customerPhone}</Field>
					<Field label="Address" wide>
						{job.customerAddress}
					</Field>
					<Field label="Client type">{job.clientType}</Field>
				</Fields>
			</Card>
			<Card title={job.ticket ? 'Job details' : 'Request'}>
				<Fields>
					<Field label="Task type">{job.taskType}</Field>
					<Field label="Request ID">{job.requestCode}</Field>
					{!job.ticket ? (
						<>
							<Field label="Angaza ID">{job.angazaId}</Field>
							<Field label="Model serial number">{job.productSerial}</Field>
							<Field label="Installation date">{job.regDate ? day(job.regDate) : null}</Field>
						</>
					) : null}
					<Field label="Product issue">{job.productIssue}</Field>
					<Field label="Model / size">{job.issueType}</Field>
					<Field label="Category">{job.productCategory}</Field>
					<Field label="Warranty">{job.warrantyStatus}</Field>
					<Field label="Summary" wide>
						{job.summary}
					</Field>
					<Field label="Desk request owner">{job.deskRequestOwner}</Field>
					<Field label="Request owner">{job.requestOwner}</Field>
				</Fields>
			</Card>
			<Card title="Handling">
				<Fields>
					<Field label={job.coEngineers?.length ? 'Engineers' : 'Engineer'} wide>
						{job.coEngineers?.length ? `${job.engineerName} (lead), ${job.coEngineers.map((e) => e.name).join(', ')}` : job.engineerName}
					</Field>
					<Field label="RMC">{job.rmcName}</Field>
					<Field label="Region">{job.region}</Field>
					<Field label="Territory">{job.territory}</Field>
					<Field label="Assigned">{job.dateAssigned ? when(job.dateAssigned) : null}</Field>
					<Field label="Completed">{job.completedAt ? when(job.completedAt) : null}</Field>
					<Field label="Turnaround">{job.turnaroundHours != null ? turnaround(job.turnaroundHours) : null}</Field>
					<Field label="Cost">{job.cost != null ? `${naira(job.cost)}${job.costStatus ? ` (${job.costStatus})` : ''}` : null}</Field>
					{job.reasonIncomplete ? (
						<Field label="Pending because" wide>
							{[job.reasonIncomplete, job.pendingOn && `waiting on ${job.pendingOn}`].filter(Boolean).join(', ')}
						</Field>
					) : null}
					{job.warrantyEndDate ? <Field label="Warranty ends">{day(job.warrantyEndDate)}</Field> : null}
				</Fields>
			</Card>
			<JobPayment jobId={job.id} />
			{job.components?.length ? (
				<Card title="Parts used">
					{job.components.map((c) => (
						<View key={c.id} style={{ flexDirection: 'row', justifyContent: 'space-between', paddingHorizontal: 16, paddingVertical: 10, borderTopWidth: 1, borderTopColor: colors.border }}>
							<Text>{c.name}</Text>
							<Text tone="secondary">× {c.quantity}</Text>
						</View>
					))}
				</Card>
			) : null}
			{job.updates ? (
				<Card title="Updates">
					<Text tone="secondary" size={13} style={{ padding: 16 }}>
						{job.updates}
					</Text>
				</Card>
			) : null}
			<Card title="What happened">
				{(job.events ?? []).map((e, i) => (
					<View key={e.id} style={{ paddingHorizontal: 16, paddingVertical: 10, borderTopWidth: i ? 1 : 0, borderTopColor: colors.border }}>
						<Text size={14}>{e.message}</Text>
						<Text tone="tertiary" size={12}>
							{[e.actorName, when(e.createdAt)].filter(Boolean).join(' · ')}
						</Text>
					</View>
				))}
			</Card>

			<AssignEngineerSheet job={assigning ? job : null} onClose={() => setAssigning(false)} />
			{editing ? <JobFormSheet job={job} onClose={() => setEditing(false)} /> : null}
			{movingRmc ? <ReassignRmcSheet job={job} onClose={() => setMovingRmc(false)} /> : null}
			<Sheet visible={sheet !== null} onClose={() => setSheet(null)} title={sheet === 'delete' ? (canRequestDelete ? `Ask to delete ${job.jobNumber}?` : `Remove ${job.jobNumber}?`) : sheet === 'sendBack' ? `Send ${job.jobNumber} back to Customer Success?` : "RMC's comments"}>
				<View style={{ padding: 16, gap: 12 }}>
					<Text tone="secondary" size={13}>
						{sheet === 'delete'
							? canRequestDelete
								? 'It goes to Deletion approvals and is deleted once an admin approves it. Until then it stays, closed for work.'
								: 'The job and its history are removed.'
							: sheet === 'sendBack'
								? `Its ticket${job.ticket?.number ? ` (${job.ticket.number})` : ''} goes back to Customer Success to investigate, and its agent is told why. The job waits as Pending until they escalate it again.`
								: 'Shown to admins on Service requests.'}
					</Text>
					{sheet !== 'delete' || canRequestDelete ? <TextArea label={sheet === 'sendBack' ? 'Why are you sending it back? *' : sheet === 'comment' ? 'Comment' : 'Why? (optional)'} value={reason} onChangeText={setReason} rows={3} max={2000} /> : null}
					<Button
						title={sheet === 'delete' ? (canRequestDelete ? 'Send for approval' : 'Remove') : sheet === 'sendBack' ? 'Send back' : 'Save'}
						variant={sheet === 'delete' ? 'danger' : 'primary'}
						loading={removing.isLoading || asking.isLoading || sending.isLoading || savingComment.isLoading}
						onPress={sheet === 'delete' ? doDelete : sheet === 'sendBack' ? doSendBack : doComment}
					/>
				</View>
			</Sheet>
		</View>
	);
}

/** The engineer payment on the job, until it's paid (the web's JobPaymentCard, read only). */
function JobPayment({ jobId }: { jobId: string }) {
	const { data } = useGetJobPaymentQuery(jobId);
	const p = data?.data;
	if (!p) return null;
	return (
		<Card title="Engineer payment">
			<Fields>
				<Field label="Engineer">{p.engineer.name}</Field>
				<Field label="Amount">{naira(p.amount)}</Field>
				<Field label="Status">{p.statusLabel}</Field>
				<Field label="Paid">{p.paidAt ? when(p.paidAt) : null}</Field>
				{p.note ? (
					<Field label="Note" wide>
						{p.note}
					</Field>
				) : null}
			</Fields>
		</Card>
	);
}

/** The customer verification call: what the customer said, and Call the customer (web: JobDetail Verification). */
function Verification({ job, canCall }: { job: Job; canCall: boolean }) {
	const { colors } = useTheme();
	const [calling, setCalling] = useState(false);
	const v = job.verification;
	const called = Boolean(job.visitCheck);
	const lines = called
		? [
				job.visitCheck === 'unreachable' ? "Couldn't reach the customer" : null,
				v?.visitConfirmed != null ? (v.visitConfirmed ? 'The engineer came' : "The customer says the engineer didn't come") : null,
				v?.workDone != null ? (v.workDone ? 'Work done to their satisfaction' : 'Not happy with the work') : null,
				v?.rating ? `Rated ${v.rating} / 5 on the call` : null,
				v?.dispute ? `Disputed: ${v.disputeNote ?? ''}` : null,
				v?.followUp && v.followUp !== 'none' ? `Next: ${FOLLOW_UP_TEXT[v.followUp]}` : null,
				job.visitCheckNote,
			].filter(Boolean)
		: [];
	return (
		<Card padded title="Customer verification" aside={canCall ? <Button title={called ? 'Call again' : 'Call the customer'} size="sm" variant={called ? 'outline' : 'primary'} onPress={() => setCalling(true)} /> : undefined}>
			<View style={{ gap: 4 }}>
				<Text weight="medium" size={13} style={{ color: v?.dispute || job.visitCheck === 'not_confirmed' ? colors.error : colors.textPrimary }}>
					{called ? job.visitCheckLabel : 'Not called yet'}
					{job.visitCheckedAt ? ` · ${when(job.visitCheckedAt)}` : ''}
					{v?.attempts && v.attempts > 1 ? ` · ${v.attempts} attempts` : ''}
				</Text>
				{lines.map((l) => (
					<Text key={l} tone="secondary" size={13}>
						{l}
					</Text>
				))}
				{!called ? (
					<Text tone="tertiary" size={13}>
						Call {job.visitContactName || job.contactName || 'the customer'} to confirm the visit and the work.
					</Text>
				) : null}
			</View>
			{calling ? <VisitCheckSheet job={job} onClose={() => setCalling(false)} /> : null}
		</Card>
	);
}

const longDay = (ymd: string | null | undefined) => (ymd ? new Date(`${ymd.slice(0, 10)}T00:00:00Z`).toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric', timeZone: 'UTC' }) : null);

/** The same customer's other visits, newest first (Service requests → See a customer's other visits). */
function CustomerVisits({ job }: { job: Job }) {
	const { colors } = useTheme();
	const { data, isLoading, isError, refetch } = useGetCustomerVisitsQuery(job.id);
	const visits = data?.data.visits ?? [];
	const by = data?.data.matchedBy;
	return (
		<Card title={`Other visits${data ? ` (${visits.length})` : ''}`}>
			<View style={{ paddingHorizontal: 16, paddingBottom: 12, gap: 8 }}>
				{by ? (
					<Text tone="tertiary" size={12}>
						{by === 'angazaId' ? `Same Angaza ID: ${job.angazaId}` : `Same phone: ${job.customerPhone}`}
					</Text>
				) : null}
				{isError ? (
					<Text tone="tertiary" size={13} onPress={() => refetch()}>
						Couldn’t load them. Tap to try again.
					</Text>
				) : isLoading ? (
					<Skeleton style={{ height: 40 }} />
				) : visits.length === 0 ? (
					<EmptyNote kind="visits">No other visits yet: this is the customer’s only visit.</EmptyNote>
				) : (
					visits.map((v, i) => (
						<View key={v.id} style={{ paddingTop: i ? 8 : 0, borderTopWidth: i ? 1 : 0, borderTopColor: colors.border, gap: 2 }}>
							<View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
								<Text weight="medium" size={14} style={{ flex: 1, color: colors.brandOrangeText }} onPress={() => router.push(`/aftersales/job/${v.id}` as Href)}>
									{v.jobNumber} · {day(v.createdAt)}
								</Text>
								<JobStatusBadge status={v.status} />
							</View>
							<Text tone="tertiary" size={12} numberOfLines={1}>
								{[v.taskType, v.productIssue, v.engineerName ? `with ${v.engineerName}` : null].filter(Boolean).join(' · ') || '—'}
							</Text>
							{v.workSummary || v.diagnosis ? (
								<Text tone="secondary" size={12} numberOfLines={2}>
									{v.workSummary || v.diagnosis}
								</Text>
							) : null}
						</View>
					))
				)}
			</View>
		</Card>
	);
}

/** A job from a Customer Success complaint: the ticket as the agent filled it in (web: TicketRequest). */
function TicketRequest({ job }: { job: Job }) {
	const { colors } = useTheme();
	const t = job.ticket!;
	const [getLink] = useGetJobTicketAttachmentLinkMutation();
	const [opening, setOpening] = useState<number | null>(null);
	const open = async (index: number) => {
		setOpening(index);
		try {
			const l = (await getLink({ id: job.id, index }).unwrap()).data;
			await WebBrowser.openBrowserAsync(l.absolute ? l.url : `${apiBaseUrl().replace(/\/+$/, '')}/${l.url}`);
		} catch (e) {
			toastError(apiErrorMessage(e));
		} finally {
			setOpening(null);
		}
	};
	const warranty = t.warrantyStatus ?? (t.warranty ? (t.warranty.under ? `Under warranty until ${longDay(t.warranty.until)}` : `Out of warranty since ${longDay(t.warranty.until)}`) : null);
	return (
		<Card title={`Request · ${t.number}`} aside={<Text tone="tertiary" size={12}>{t.status.replace('_', ' ')}</Text>}>
			<Fields>
				<Field label="Subject" wide>
					{t.title}
				</Field>
				<Field label="Angaza ID">{t.angazaId}</Field>
				<Field label="Model serial number">{t.serial}</Field>
				<Field label="Model / size">{t.productModel}</Field>
				<Field label="Product type">{t.productType}</Field>
				<Field label="Task type">{t.taskType}</Field>
				<Field label="Freezer size">{t.freezerSize}</Field>
				<Field label="Issue type">{t.category}</Field>
				<Field label="Product issue">{t.productIssue}</Field>
				<Field label="Issue description" wide>
					{t.message}
				</Field>
				{t.impact ? (
					<Field label="Customer impact" wide>
						{t.impact}
					</Field>
				) : null}
				<Field label="Priority">{t.priority ? `${t.priority[0].toUpperCase()}${t.priority.slice(1)}` : null}</Field>
				<Field label="Issue severity">{t.severity}</Field>
				<Field label="Product">{t.product}</Field>
				<Field label="Installation date">{longDay(t.registrationDate)}</Field>
				<Field label="Warranty status">{warranty}</Field>
				<Field label="Territory">{t.territory}</Field>
				<Field label="Call status">{t.callStatus}</Field>
				<Field label="Action point">{t.actionPoint}</Field>
				<Field label="Resolution type">{t.resolutionType}</Field>
				<Field label="Alternate phone">{t.customer.altPhone}</Field>
				<Field label="Email">{t.customer.email}</Field>
				<Field label="Request channel">{t.channel}</Field>
				<Field label="Preferred contact">{t.preferredContact}</Field>
				<Field label="Agent name">{t.createdBy?.name}</Field>
				<Field label="Address" wide>
					{t.customer.address}
				</Field>
				<Field label="Logged">{when(t.createdAt)}</Field>
				{t.attachments.length ? (
					<Field label="Attachments" wide>
						<View style={{ gap: 6 }}>
							{t.attachments.map((f) => (
								<View key={f.index} style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
									<Paperclip size={14} color={colors.brandOrangeText} />
									<Text size={13} numberOfLines={1} style={{ flex: 1, color: colors.brandOrangeText }} onPress={() => opening === null && void open(f.index)}>
										{f.name}
										{opening === f.index ? ' · opening…' : ''}
									</Text>
								</View>
							))}
						</View>
					</Field>
				) : null}
			</Fields>
		</Card>
	);
}
