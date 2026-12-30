import React, { useState } from 'react';
import { Linking, Pressable, View } from 'react-native';
import { CircleAlert, CircleCheck, Circle, Paperclip, Plus, X } from 'lucide-react-native';
import { useConvertProspectMutation, useGetProspectByIdQuery, useGetProspectHistoryQuery, useProspectStepMutation, type Prospect, type ProspectDocument, type ProspectStatus } from '@/store/services/prospectsApi';
import { toastError, toastSuccess } from '@/lib/toast';
import { useTheme } from '@/theme/ThemeContext';
import { RADIUS } from '@/theme/tokens';
import Text from '@/components/ui/Text';
import Input from '@/components/ui/Input';
import Button from '@/components/ui/Button';
import { TextArea } from '@/components/ui/kit';

// The web's components/features/sales-support: ProspectStatusBadge,
// AngazaDecisionBadge and VerificationPanel (steps, history, actions).

export const when = (iso?: string | null) => (iso ? new Date(iso).toLocaleString('en-GB', { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit', timeZone: 'Africa/Lagos' }) : '');
export const errorText = (e: unknown, fallback: string) => {
	const d = (e as { data?: { message?: string; errors?: { message?: string }[] } })?.data;
	return d?.errors?.[0]?.message || (d?.message && d.message !== 'Invalid request' ? d.message : '') || fallback;
};

type PillStyle = { bg: string; fg: string; border?: string; dashed?: boolean };
const ANGAZA_REJECTED: { label: string; s: PillStyle } = { label: 'Rejected on Angaza', s: { bg: '#DC3545', fg: '#FFFFFF', border: '#DC3545' } };

function Pill({ label, s, size = 'sm' }: { label: string; s: PillStyle; size?: 'sm' | 'md' }) {
	return (
		<View style={{ alignSelf: 'flex-start', paddingHorizontal: size === 'md' ? 10 : 8, paddingVertical: size === 'md' ? 3 : 1, borderRadius: 999, backgroundColor: s.bg, borderWidth: s.border ? 1 : 0, borderColor: s.border, borderStyle: s.dashed ? 'dashed' : 'solid' }}>
			<Text weight="semibold" size={size === 'md' ? 12 : 11} style={{ color: s.fg, lineHeight: size === 'md' ? 16 : 15 }}>
				{label}
			</Text>
		</View>
	);
}

/** A prospect's status, in the web's pill colours. */
export function ProspectStatusBadge({ status, rejectionReason, size = 'sm' }: { status: ProspectStatus | string; rejectionReason?: string | null; size?: 'sm' | 'md' }) {
	const { colors } = useTheme();
	const CONFIG: Record<string, { label: string; s: PillStyle }> = {
		pending_review: { label: 'Submitted', s: { bg: colors.background, fg: colors.textPrimary, border: colors.border } },
		under_review: { label: 'Under review', s: { bg: colors.background, fg: colors.textPrimary, border: colors.borderStrong } },
		resubmitted: { label: 'Resubmitted', s: { bg: colors.background, fg: colors.brandOrangeText, border: colors.brandOrange } },
		documentation_verified: { label: 'Documents verified', s: { bg: 'rgba(22,163,74,0.12)', fg: '#15803D', border: 'rgba(22,163,74,0.45)' } },
		approved: { label: 'Verification complete', s: { bg: '#166534', fg: '#FFFFFF', border: '#166534' } },
		needs_revision: { label: 'Correction required', s: { bg: 'transparent', fg: colors.brandOrangeText, border: colors.brandOrange, dashed: true } },
		rejected: { label: 'Rejected', s: { bg: colors.border, fg: colors.textTertiary } },
		converted: { label: 'Converted', s: { bg: colors.textPrimary, fg: colors.surface } },
	};
	const angazaRejected = status.toLowerCase() === 'rejected' && /^Rejected on Angaza/i.test(rejectionReason ?? '');
	const c = (angazaRejected ? ANGAZA_REJECTED : CONFIG[status.toLowerCase()]) ?? { label: status.replace(/_/g, ' '), s: { bg: colors.border, fg: colors.textSecondary } };
	return <Pill label={c.label} s={c.s} size={size} />;
}

/** Angaza's decision on the registration, beside the status. */
export function AngazaDecisionBadge({ status, rejectionReason, decision }: { status: ProspectStatus | string; rejectionReason?: string | null; decision?: string | null }) {
	const d = String(decision ?? '').toUpperCase();
	const approved = d === 'APPROVED' || d === 'APPROVAL_UNNECESSARY';
	const rejectedShown = status.toLowerCase() === 'rejected' && /^Rejected on Angaza/i.test(rejectionReason ?? '');
	if (!approved && (d !== 'REJECTED' || rejectedShown)) return null;
	return approved ? <Pill label="Approved on Angaza" s={{ bg: 'rgba(22,163,74,0.12)', fg: '#15803D', border: 'rgba(22,163,74,0.45)' }} /> : <Pill label={ANGAZA_REJECTED.label} s={ANGAZA_REJECTED.s} />;
}

const EVENT_LABEL: Record<string, string> = {
	submitted: 'Submitted',
	review_started: 'Review started',
	correction_requested: 'Correction requested',
	resubmitted: 'Resubmitted by the agent',
	documents_verified: 'Documents verified',
	angaza_registered: 'Angaza registration confirmed',
	angaza_not_registered: 'Not registered on Angaza',
	completed: 'Verification complete',
	sent_to_credit: 'Sent to Credit (KoolSpace)',
	credit_approved: 'Credit approved: sent to Sales Order',
	credit_rejected: 'Credit rejected',
	rejected: 'Rejected',
	converted: 'Made a customer',
	status: 'Status changed',
	notes_updated: "Agent's notes updated",
};

/** Who did each part of the verification, shown separately. */
export function VerificationSteps({ p }: { p: Prospect }) {
	const { colors } = useTheme();
	const angaza = p.angaza;
	const deal = p.koolspaceDeal;
	const past = Boolean(deal && (deal.status !== 'open' || !['prospecting', 'credit'].includes(deal.stage)));
	const rejected = deal?.status === 'rejected';
	const steps: { done: boolean; warn?: boolean; label: string; who?: string; at?: string | null; extra?: string }[] = [
		{ done: true, label: 'Submitted', who: p.submitter?.name, at: p.createdAt },
		{ done: Boolean(p.documentsVerifiedAt), label: 'Documents verified', who: p.documentsVerifiedBy?.name, at: p.documentsVerifiedAt },
		{ done: angaza?.status === 'registered', warn: angaza?.status === 'not_registered', label: angaza?.status === 'not_registered' ? 'Not registered on Angaza' : 'Registered on Angaza', who: angaza?.checkedBy?.name, at: angaza?.checkedAt, extra: angaza?.reference ? `Ref ${angaza.reference}` : (angaza?.notes ?? undefined) },
		{ done: Boolean(p.completedAt), label: 'Verification complete', who: p.completedBy?.name, at: p.completedAt },
		...(p.source === 'koolspace'
			? [
					{ done: Boolean(p.creditSentAt), label: 'Sent to Credit', who: p.creditSentBy?.name, at: p.creditSentAt, extra: p.creditNote ?? undefined },
					{ done: past && !rejected, warn: rejected, label: rejected ? 'Credit rejected' : 'Sent to Sales Order', extra: deal && past ? `${deal.code} · ${deal.status === 'open' ? deal.stageLabel : deal.statusLabel}` : deal?.stage === 'credit' ? 'With Credit now' : undefined },
				]
			: []),
	];
	return (
		<View style={{ gap: 10 }}>
			{steps.map((s) => (
				<View key={s.label} style={{ flexDirection: 'row', gap: 10 }}>
					{s.warn ? <CircleAlert size={18} color={colors.warning} /> : s.done ? <CircleCheck size={18} color={colors.statusOn} /> : <Circle size={18} color={colors.textTertiary} />}
					<View style={{ flex: 1 }}>
						<Text weight="medium" size={14}>
							{s.label}
						</Text>
						<Text tone="tertiary" size={12}>
							{s.who ? `${s.who} · ${when(s.at)}` : s.done || s.warn ? when(s.at) : 'Not yet'}
						</Text>
						{s.extra ? (
							<Text tone="secondary" size={12}>
								{s.extra}
							</Text>
						) : null}
					</View>
				</View>
			))}
		</View>
	);
}

const filesForCorrection = (docs: ProspectDocument[], c: { id: string; documentType: string | null }) => docs.filter((d) => d.correctionId === c.id || (!d.correctionId && c.documentType && d.type === `correction.${c.documentType}`));

/** Correction requests (open and answered) and the full history. */
export function VerificationHistory({ id }: { id: string }) {
	const { colors } = useTheme();
	const { data, isLoading } = useGetProspectHistoryQuery(id);
	const docs = useGetProspectByIdQuery(id).data?.data.documents ?? [];
	const h = data?.data;
	if (isLoading || !h) return null;
	return (
		<View style={{ gap: 16 }}>
			{h.corrections.length > 0 ? (
				<View style={{ gap: 8 }}>
					<Text weight="semibold" size={14}>
						Correction requests
					</Text>
					{h.corrections.map((c) => (
						<View key={c.id} style={{ padding: 10, gap: 4, borderRadius: RADIUS, borderWidth: 1, borderColor: c.resolvedAt ? colors.border : colors.brandOrange }}>
							<Text size={13}>
								{c.documentType ? <Text weight="bold" size={13}>{`${c.documentType}: `}</Text> : null}
								{c.issue}
							</Text>
							<Text tone="tertiary" size={12}>
								Asked by {c.requestedBy?.name ?? 'Sales Support'} · {when(c.requestedAt)}
								{c.resolvedAt ? ` · answered ${when(c.resolvedAt)}${c.response ? `: “${c.response}”` : ''}` : ' · waiting for the agent'}
							</Text>
							{c.resolvedAt
								? filesForCorrection(docs, c).map((d, i) => (
										<Pressable key={`${d.url}-${i}`} onPress={() => void Linking.openURL(d.url)} style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
											<Paperclip size={12} color={colors.brandOrangeText} />
											<Text tone="orange" size={12}>
												{d.name || d.title}
											</Text>
										</Pressable>
									))
								: null}
						</View>
					))}
				</View>
			) : null}
			<View style={{ gap: 6 }}>
				<Text weight="semibold" size={14}>
					History
				</Text>
				{h.events.map((e, i) => (
					<View key={`${e.kind}-${i}`}>
						<Text size={13}>
							{EVENT_LABEL[e.kind] ?? e.kind}
							<Text tone="tertiary" size={13}>
								{' '}
								· {e.actor?.name ?? 'Sales Support'} · {when(e.at)}
							</Text>
						</Text>
						{e.note ? (
							<Text tone="secondary" size={12}>
								{e.note}
							</Text>
						) : null}
					</View>
				))}
			</View>
		</View>
	);
}

/** The reviewer's actions for the prospect's current step (only what the workflow allows next). */
export function VerificationActions({ p, documents, note, onDone }: { p: Prospect; documents: () => ProspectDocument[]; note: string; onDone: () => void }) {
	const { colors } = useTheme();
	const [step, { isLoading }] = useProspectStepMutation();
	const [convert, { isLoading: converting }] = useConvertProspectMutation();
	const [mode, setMode] = useState<null | 'corrections' | 'reject' | 'convert'>(null);
	const [issues, setIssues] = useState<{ documentType: string; issue: string }[]>([{ documentType: '', issue: '' }]);
	const [reason, setReason] = useState('');
	const [angazaRef, setAngazaRef] = useState(p.angaza?.reference ?? '');
	const [angazaNote, setAngazaNote] = useState(p.angaza?.notes ?? '');
	const s = p.status;
	const run = async (fn: () => Promise<unknown>, done: string) => {
		try {
			await fn();
			toastSuccess(done);
			setMode(null);
			onDone();
		} catch (e) {
			toastError(errorText(e, "Couldn't save that step."));
		}
	};
	const open = ['pending_review', 'under_review', 'resubmitted'].includes(s);
	const canCorrect = open || s === 'documentation_verified';
	const canReject = !['approved', 'converted', 'rejected'].includes(s);
	const angazaOk = p.angaza?.status === 'registered';

	if (mode === 'corrections') {
		const filled = issues.filter((i) => i.issue.trim().length >= 3);
		return (
			<View style={{ gap: 10 }}>
				<Text weight="semibold" size={14}>
					What must the agent fix?
				</Text>
				{issues.map((i, k) => (
					<View key={k} style={{ gap: 8, padding: 10, borderRadius: RADIUS, borderWidth: 1, borderColor: colors.border }}>
						<Input label="Document (optional)" value={i.documentType} onChangeText={(v) => setIssues((all) => all.map((x, j) => (j === k ? { ...x, documentType: v } : x)))} placeholder="e.g. Guarantor ID" />
						<Input label="The problem" value={i.issue} onChangeText={(v) => setIssues((all) => all.map((x, j) => (j === k ? { ...x, issue: v } : x)))} placeholder="e.g. The photo is blurry; retake it in daylight" />
						{issues.length > 1 ? (
							<Pressable onPress={() => setIssues((all) => all.filter((_, j) => j !== k))} style={{ flexDirection: 'row', alignItems: 'center', gap: 4 }}>
								<X size={14} color={colors.error} />
								<Text tone="error" size={12}>
									Remove
								</Text>
							</Pressable>
						) : null}
					</View>
				))}
				<Pressable onPress={() => setIssues((all) => [...all, { documentType: '', issue: '' }])} style={{ flexDirection: 'row', alignItems: 'center', gap: 4 }}>
					<Plus size={14} color={colors.brandOrangeText} />
					<Text tone="orange" size={13}>
						Another
					</Text>
				</Pressable>
				<View style={{ flexDirection: 'row', gap: 8 }}>
					<Button title="Cancel" size="sm" variant="outline" onPress={() => setMode(null)} />
					<Button
						title="Send to the agent"
						size="sm"
						loading={isLoading}
						disabled={!filled.length}
						onPress={() => run(() => step({ id: p.id, step: 'corrections', body: { issues: filled.map((i) => ({ documentType: i.documentType.trim() || null, issue: i.issue.trim() })), note: note.trim() || undefined } }).unwrap(), `Sent back to ${p.submitter?.name ?? 'the agent'}`)}
					/>
				</View>
			</View>
		);
	}
	if (mode === 'reject')
		return (
			<View style={{ gap: 10 }}>
				<TextArea label="Why is it rejected?" value={reason} onChangeText={setReason} rows={2} placeholder="e.g. Duplicate of an existing customer" />
				<View style={{ flexDirection: 'row', gap: 8 }}>
					<Button title="Cancel" size="sm" variant="outline" onPress={() => setMode(null)} />
					<Button title="Reject" size="sm" variant="danger" loading={isLoading} disabled={reason.trim().length < 3} onPress={() => run(() => step({ id: p.id, step: 'reject', body: { reason: reason.trim() } }).unwrap(), 'Prospect rejected')} />
				</View>
			</View>
		);
	if (mode === 'convert')
		return (
			<View style={{ gap: 10 }}>
				<Text size={14}>
					Make {p.customerName} ({p.phone}) a customer?
				</Text>
				<View style={{ flexDirection: 'row', gap: 8 }}>
					<Button title="Cancel" size="sm" variant="outline" onPress={() => setMode(null)} />
					<Button title="Make a customer" size="sm" loading={converting} onPress={() => run(() => convert(p.id).unwrap(), `${p.customerName} is now a customer`)} />
				</View>
			</View>
		);
	return (
		<View style={{ gap: 12 }}>
			{s === 'documentation_verified' ? (
				<View style={{ gap: 10, padding: 12, borderRadius: RADIUS, borderWidth: 1, borderColor: colors.border }}>
					<Text weight="semibold" size={14}>
						Angaza registration
					</Text>
					<Text tone="tertiary" size={12}>
						Check the customer on Angaza and record it. Verification can only be completed once the registration is confirmed.
					</Text>
					<Input label="Angaza reference" value={angazaRef} onChangeText={setAngazaRef} placeholder="Account or customer number" />
					<Input label="Notes" value={angazaNote} onChangeText={setAngazaNote} placeholder="Why not registered, or anything to note" />
					<View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
						<Button title="Registered on Angaza" size="sm" variant="outline" loading={isLoading} onPress={() => run(() => step({ id: p.id, step: 'angaza', body: { registered: true, reference: angazaRef.trim() || undefined, notes: angazaNote.trim() || undefined } }).unwrap(), 'Angaza registration confirmed')} />
						<Button title="Not registered" size="sm" variant="outline" loading={isLoading} disabled={angazaNote.trim().length < 3} onPress={() => run(() => step({ id: p.id, step: 'angaza', body: { registered: false, notes: angazaNote.trim() } }).unwrap(), 'Recorded: not registered on Angaza')} />
					</View>
				</View>
			) : null}
			<View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
				{(s === 'pending_review' || s === 'resubmitted') ? <Button title="Start review" size="sm" variant="outline" loading={isLoading} onPress={() => run(() => step({ id: p.id, step: 'review' }).unwrap(), 'Review started')} /> : null}
				{open ? <Button title="Verify documents" size="sm" loading={isLoading} onPress={() => run(() => step({ id: p.id, step: 'verify-documents', body: { note: note.trim() || undefined, documents: documents() } }).unwrap(), 'Documents verified; Angaza is next')} /> : null}
				{s === 'documentation_verified' ? <Button title="Complete verification" size="sm" loading={isLoading} disabled={!angazaOk} onPress={() => run(() => step({ id: p.id, step: 'complete', body: { note: note.trim() || undefined } }).unwrap(), 'Verification complete')} /> : null}
				{s === 'approved' && !p.convertedCustomerId ? <Button title="Make a customer" size="sm" onPress={() => setMode('convert')} /> : null}
				{canCorrect ? <Button title="Ask for corrections" size="sm" variant="outline" onPress={() => setMode('corrections')} /> : null}
				{canReject ? <Button title="Reject" size="sm" variant="ghost" onPress={() => setMode('reject')} /> : null}
			</View>
			{s === 'needs_revision' ? (
				<Text tone="tertiary" size={13}>
					Waiting for {p.submitter?.name ?? 'the agent'} to send the corrections.
				</Text>
			) : null}
		</View>
	);
}
