import React, { useRef, useState } from 'react';
import { Pressable, View } from 'react-native';
import { router, useLocalSearchParams, type Href } from 'expo-router';
import * as DocumentPicker from 'expo-document-picker';
import { AlertTriangle, ChevronRight, Paperclip, X } from 'lucide-react-native';
import { useApiError } from '@/hooks/useApiError';
import { useGetProspectByIdQuery, useGetProspectHistoryQuery, useGetProspectsQuery, useProspectStepMutation, useUpdateProspectNotesMutation, useUploadProspectDocumentMutation, type Prospect, type ProspectDocument } from '@/store/services/prospectsApi';
import { pickPhoto, takePhoto } from '@/lib/upload';
import { toastError, toastSuccess } from '@/lib/toast';
import { useTheme } from '@/theme/ThemeContext';
import { RADIUS } from '@/theme/tokens';
import Page, { PageHeading } from '@/components/shell/Page';
import { Card, EmptyState, Pager, Segmented, TextArea } from '@/components/ui/kit';
import Skeleton from '@/components/ui/Skeleton';
import Text from '@/components/ui/Text';
import Button from '@/components/ui/Button';
import Sheet from '@/components/ui/Sheet';
import { AngazaDecisionBadge, ProspectStatusBadge, VerificationHistory, VerificationSteps, errorText } from '@/components/features/sales-support/SalesSupportUi';
import ProspectPipeline from '@/components/features/sales-support/ProspectPipeline';

const PAGE = 20;
const NOTES_MAX = 2000;
const PER_ITEM = 10;
const shortDate = (iso: string) => new Date(iso).toLocaleDateString('en-GB', { day: 'numeric', month: 'short', timeZone: 'Africa/Lagos' });
type PickedFile = { uri: string; name: string; type: string };

/**
 * My prospects (web: app/sales/my-prospects): what the agent submitted, where
 * each is in Sales Support's verification, and the corrections asked for,
 * answered and resubmitted from here.
 */
export default function MyProspectsScreen() {
	const { colors } = useTheme();
	const params = useLocalSearchParams<{ prospectId?: string; view?: string }>();
	const [page, setPage] = useState(1);
	const [onlyCorrections, setOnlyCorrections] = useState(false);
	const [openId, setOpenId] = useState<string | null>(params.prospectId ?? null);
	const [view, setView] = useState<'list' | 'pipeline'>(params.view === 'pipeline' ? 'pipeline' : 'list');
	const { data, isLoading, isError, error, refetch } = useGetProspectsQuery({ page, limit: PAGE, status: onlyCorrections ? 'needs_revision' : undefined });
	useApiError(isError, error, "Couldn't load your prospects.");
	const rows = data?.data ?? [];
	const waiting = (data as { stats?: { needsRevision?: number } } | undefined)?.stats?.needsRevision ?? 0;
	return (
		<Page>
			<PageHeading title="My prospects" subtitle="The prospects you submitted, where each one is in verification, and anything Sales Support asked you to fix." right={<Button title="Add prospect" size="sm" onPress={() => router.push('/sales/add-prospect' as Href)} />} />
			<View style={{ gap: 16 }}>
				<Segmented
					label="View"
					size="sm"
					value={view}
					onChange={setView}
					options={[
						{ value: 'list', label: 'Prospects' },
						{ value: 'pipeline', label: 'Pipeline and payments' },
					]}
				/>
				{view === 'pipeline' ? (
					<ProspectPipeline onOpen={setOpenId} />
				) : (
					<>
						{waiting > 0 ? (
							<Pressable onPress={() => (setOnlyCorrections((v) => !v), setPage(1))} accessibilityRole="button" style={{ flexDirection: 'row', alignItems: 'center', gap: 10, padding: 12, borderRadius: RADIUS, backgroundColor: colors.brandOrangeSoft }}>
								<AlertTriangle size={18} color={colors.brandOrangeText} />
								<Text size={13} style={{ flex: 1 }}>
									{waiting} prospect{waiting === 1 ? ' needs' : 's need'} a correction from you.
								</Text>
								<Text tone="orange" weight="semibold" size={13}>
									{onlyCorrections ? 'Show all' : 'Show them'}
								</Text>
							</Pressable>
						) : null}
						<Card>
							{isLoading ? (
								<View style={{ padding: 16, gap: 12 }}>
									{[0, 1, 2, 3].map((i) => (
										<Skeleton key={i} style={{ height: 48 }} />
									))}
								</View>
							) : isError ? (
								<EmptyState title="Your prospects aren't available" message="Check your connection and try again." action={<Button title="Try again" variant="outline" onPress={() => refetch()} />} />
							) : rows.length === 0 ? (
								<EmptyState title={onlyCorrections ? 'Nothing to correct' : 'No prospects yet'} message={onlyCorrections ? 'Every correction has been sent.' : 'Prospects you submit from a visit or call show here with their verification status.'} />
							) : (
								rows.map((p, i) => (
									<Pressable key={p.id} onPress={() => setOpenId(p.id)} accessibilityRole="button" style={({ pressed }) => ({ flexDirection: 'row', alignItems: 'center', gap: 10, padding: 14, borderTopWidth: i ? 1 : 0, borderTopColor: colors.border, backgroundColor: pressed ? colors.background : 'transparent' })}>
										<View style={{ flex: 1, gap: 4 }}>
											<Text weight="semibold" size={14}>
												{p.customerName}
											</Text>
											<Text tone="tertiary" size={12}>
												{[p.phone, `submitted ${shortDate(p.createdAt)}`].join(' · ')}
												{p.status === 'needs_revision' && p.openCorrections ? ` · ${p.openCorrections} to fix` : ''}
											</Text>
											<View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 6 }}>
												<ProspectStatusBadge status={p.status} rejectionReason={p.rejectionReason} />
												<AngazaDecisionBadge status={p.status} rejectionReason={p.rejectionReason} decision={p.angaza?.prospectStatus} />
											</View>
										</View>
										<ChevronRight size={18} color={colors.textTertiary} />
									</Pressable>
								))
							)}
						</Card>
						<Pager page={page} pages={data?.pagination.pages ?? 1} onChange={setPage} />
					</>
				)}
			</View>
			{openId ? <MyProspect id={openId} onClose={() => setOpenId(null)} /> : null}
		</Page>
	);
}

function MyProspect({ id, onClose }: { id: string; onClose: () => void }) {
	const { data, isLoading, isError } = useGetProspectByIdQuery(id);
	const p = data?.data;
	return (
		<Sheet visible onClose={onClose} title={p?.customerName ?? 'Prospect'} maxHeight="95%">
			<View style={{ padding: 16, gap: 20 }}>
				{isLoading ? (
					<Skeleton style={{ height: 200 }} />
				) : isError || !p ? (
					<Text tone="secondary">This prospect isn&apos;t available.</Text>
				) : (
					<>
						<View style={{ gap: 6 }}>
							<ProspectStatusBadge status={p.status} rejectionReason={p.rejectionReason} size="md" />
							{p.rejectionReason ? (
								<Text tone="secondary" size={13}>
									{p.rejectionReason}
								</Text>
							) : null}
						</View>
						<VerificationSteps p={p} />
						<AgentNotes p={p} />
						{p.status === 'needs_revision' ? <Resubmit p={p} onDone={onClose} /> : null}
						<VerificationHistory id={p.id} />
					</>
				)}
			</View>
		</Sheet>
	);
}

/** The agent's notes for Sales Support, editable until the prospect is a customer or rejected. */
function AgentNotes({ p }: { p: Prospect }) {
	const saved = p.questions?.notes ?? '';
	const [draft, setDraft] = useState<string | null>(null);
	const text = draft ?? saved;
	const [save, { isLoading }] = useUpdateProspectNotesMutation();
	const finished = p.status === 'converted' || p.status === 'rejected';
	if (finished && !saved) return null;
	if (finished)
		return (
			<View style={{ gap: 4 }}>
				<Text weight="semibold" size={14}>
					Additional notes
				</Text>
				<Text tone="secondary" size={13}>
					{saved}
				</Text>
			</View>
		);
	const changed = text.trim() !== saved.trim();
	const send = async () => {
		try {
			await save({ id: p.id, notes: text.trim() }).unwrap();
			setDraft(null);
			toastSuccess(text.trim() ? 'Notes saved. Sales Support can see them.' : 'Notes cleared');
		} catch (e) {
			toastError(errorText(e, "Couldn't save the notes. Try again."));
		}
	};
	return (
		<View style={{ gap: 8 }}>
			<TextArea label="Additional notes for Sales Support" value={text} onChangeText={setDraft} max={NOTES_MAX} placeholder="Anything Sales Support should know or act on: what you saw, issues, the customer's requests…" />
			{changed ? (
				<View style={{ flexDirection: 'row', gap: 8 }}>
					<Button title="Cancel" size="sm" variant="outline" disabled={isLoading} onPress={() => setDraft(null)} />
					<Button title="Save notes" size="sm" loading={isLoading} onPress={send} />
				</View>
			) : null}
		</View>
	);
}

/** Answer the corrections (files and/or a reply for each) and send the prospect back for review. */
function Resubmit({ p, onDone }: { p: Prospect; onDone: () => void }) {
	const { colors } = useTheme();
	const history = useGetProspectHistoryQuery(p.id).data?.data;
	const open = (history?.corrections ?? []).filter((c) => !c.resolvedAt);
	const [answers, setAnswers] = useState<Record<string, string>>({});
	const [files, setFiles] = useState<Record<string, PickedFile[]>>({});
	const [note, setNote] = useState('');
	const [tried, setTried] = useState(false);
	const [progress, setProgress] = useState<{ done: number; total: number } | null>(null);
	const uploaded = useRef(new Map<string, { url: string; name: string }>());
	const [upload] = useUploadProspectDocumentMutation();
	const [step, { isLoading }] = useProspectStepMutation();
	const missing = (id: string) => !(files[id]?.length || answers[id]?.trim());
	const add = (id: string, f: PickedFile[]) =>
		setFiles((all) => {
			const have = all[id] ?? [];
			if (have.length + f.length > PER_ITEM) toastError(`Up to ${PER_ITEM} files for each item.`);
			return { ...all, [id]: [...have, ...f.filter((x) => !have.some((h) => h.uri === x.uri))].slice(0, PER_ITEM) };
		});
	const pick = async (id: string, from: 'camera' | 'library' | 'files') => {
		if (from === 'files') {
			const r = await DocumentPicker.getDocumentAsync({ multiple: true, type: ['image/*', 'application/pdf', 'application/msword', 'application/vnd.openxmlformats-officedocument.*', 'application/vnd.ms-excel'] });
			if (!r.canceled) add(id, r.assets.map((a) => ({ uri: a.uri, name: a.name, type: a.mimeType ?? 'application/octet-stream' })));
			return;
		}
		const ph = from === 'camera' ? await takePhoto() : await pickPhoto();
		if (ph === 'denied') return toastError('Camera access unavailable or denied. Please grant camera permission.');
		if (ph) add(id, [{ uri: ph.uri, name: ph.name, type: ph.type }]);
	};
	const send = async () => {
		setTried(true);
		if (open.some((c) => missing(c.id))) return toastError('Add a file or say what you changed for each item.');
		const queue = open.flatMap((c) => (files[c.id] ?? []).map((f) => ({ c, f })));
		try {
			setProgress({ done: 0, total: queue.length });
			const documents: ProspectDocument[] = [];
			let done = 0;
			for (const { c, f } of queue) {
				let got = uploaded.current.get(f.uri);
				if (!got) {
					const form = new FormData();
					form.append('file', f as unknown as Blob);
					try {
						got = (await upload(form).unwrap()).data;
					} catch (e) {
						throw new Error(`"${f.name}" didn't upload: ${errorText(e, 'check your connection')}`);
					}
					uploaded.current.set(f.uri, got);
				}
				documents.push({ type: 'correction', correctionId: c.id, title: (c.documentType || 'Correction').slice(0, 200), url: got.url, name: got.name || f.name, uploadedAt: new Date().toISOString() });
				setProgress({ done: ++done, total: queue.length });
			}
			await step({ id: p.id, step: 'resubmit', body: { note: note.trim() || undefined, documents: documents.length ? documents : undefined, answers: open.filter((c) => answers[c.id]?.trim()).map((c) => ({ correctionId: c.id, response: answers[c.id]!.trim() })) } }).unwrap();
			toastSuccess(queue.length ? `Sent back to Sales Support with ${queue.length} file${queue.length === 1 ? '' : 's'}` : 'Sent back to Sales Support');
			onDone();
		} catch (e) {
			toastError(e instanceof Error ? e.message : errorText(e, "Couldn't send the corrections. Try again."));
		} finally {
			setProgress(null);
		}
	};
	const busy = Boolean(progress) || isLoading;
	return (
		<View style={{ gap: 12, padding: 12, borderRadius: RADIUS, borderWidth: 1, borderColor: colors.brandOrange }}>
			<View>
				<Text weight="semibold" size={15}>
					What to fix
				</Text>
				<Text tone="tertiary" size={12}>
					Add every file asked for, then send them all together.
				</Text>
			</View>
			{open.map((c, k) => {
				const list = files[c.id] ?? [];
				const err = tried && missing(c.id);
				return (
					<View key={c.id} style={{ gap: 8, padding: 10, borderRadius: RADIUS, borderWidth: 1, borderColor: err ? colors.error : colors.border }}>
						<Text size={13}>
							{open.length > 1 ? `${k + 1}/${open.length} · ` : ''}
							{c.documentType ? <Text weight="bold" size={13}>{`${c.documentType}: `}</Text> : null}
							{c.issue}
						</Text>
						{list.map((f) => (
							<View key={f.uri} style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
								<Paperclip size={12} color={colors.textTertiary} />
								<Text size={12} numberOfLines={1} style={{ flex: 1 }}>
									{f.name}
								</Text>
								<Pressable onPress={() => setFiles((all) => ({ ...all, [c.id]: (all[c.id] ?? []).filter((x) => x.uri !== f.uri) }))} hitSlop={8} accessibilityLabel={`Remove ${f.name}`}>
									<X size={14} color={colors.textTertiary} />
								</Pressable>
							</View>
						))}
						<View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 6 }}>
							<Button title="Take photo" size="sm" variant="outline" disabled={busy} onPress={() => void pick(c.id, 'camera')} />
							<Button title="Gallery" size="sm" variant="outline" disabled={busy} onPress={() => void pick(c.id, 'library')} />
							<Button title="Files" size="sm" variant="outline" disabled={busy} onPress={() => void pick(c.id, 'files')} />
						</View>
						<TextArea label="What did you change? (optional with a file)" rows={2} value={answers[c.id] ?? ''} onChangeText={(v) => setAnswers((a) => ({ ...a, [c.id]: v }))} error={err ? 'Add a file or say what you changed' : null} />
					</View>
				);
			})}
			<TextArea label="Note for Sales Support (optional)" rows={2} value={note} onChangeText={setNote} />
			<Button title={progress ? `Uploading ${progress.done} of ${progress.total}…` : 'Send corrections'} loading={busy && !progress} disabled={busy} onPress={send} />
		</View>
	);
}
