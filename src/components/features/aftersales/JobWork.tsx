import React, { useRef, useState } from 'react';
import { Alert, Image, Pressable, View } from 'react-native';
import { CheckCircle2, ChevronDown, ChevronUp, Trash2 } from 'lucide-react-native';
import {
	isCustomStep,
	slotOf,
	useAcceptJobMutation,
	useAddEngineerNoteMutation,
	useAddJobPhotoMutation,
	useGetAfterSalesOptionsQuery,
	useRecordJobStepMutation,
	useRemoveEngineerNoteMutation,
	useRemoveJobPhotoMutation,
	useReviewJobMutation,
	useSaveJobDraftMutation,
	useTroubleshootJobMutation,
	useUploadJobPhotoMutation,
	type BuiltInStep,
	type Job,
	type JobPhoto,
	type JobStage,
	type JobStep,
	type PhotoSlot,
	type ReviewOutcome,
	type TroubleshootOutcome,
} from '@/store/services/aftersalesApi';
import { useAuth } from '@/contexts/AuthContext';
import { useGps, type Gps } from '@/hooks/useGps';
import { enqueue, isNetworkFailure, newClientRef, type QueuedKind } from '@/lib/sendQueue';
import type { PhonePhoto } from '@/lib/upload';
import { apiErrorMessage, toastError, toastSuccess } from '@/lib/toast';
import { useTheme } from '@/theme/ThemeContext';
import { Card, Select, TextArea } from '@/components/ui/kit';
import Input from '@/components/ui/Input';
import Button from '@/components/ui/Button';
import DatePicker from '@/components/ui/DatePicker';
import PhotoPicker from '@/components/ui/PhotoPicker';
import { stepPatch, useQueueJobAction } from './offlineJobs';
import Sheet from '@/components/ui/Sheet';
import Text from '@/components/ui/Text';
import ImagePreview from '@/components/ui/ImagePreview';
import { Choice, Note, Tick, when } from './AfterSalesUi';
import EmptyNote from './EmptyNote';

// The engineer's visit and the RMC's part of a job on the phone: the web's JobSteps, WorkflowPanels,
// EvidencePhotos and EngineerNotes.

// --- The visit's steps ---

export const STEPS: { step: BuiltInStep; title: string; doneAt: (j: Job) => string | null }[] = [
	{ step: 'check-in', title: 'Check in', doneAt: (j) => j.checkedInAt },
	{ step: 'diagnosis', title: 'Diagnosis', doneAt: (j) => j.diagnosedAt },
	{ step: 'repair', title: 'Repair and parts', doneAt: (j) => j.repairedAt },
	{ step: 'test', title: 'Test', doneAt: (j) => j.testedAt },
	{ step: 'confirm', title: 'Customer confirmation', doneAt: (j) => j.confirmedAt },
	{ step: 'close', title: 'Submit the report', doneAt: (j) => j.submittedAt ?? (j.status === 'pending' ? j.checkedOutAt : null) },
];

/** The stages when a task type hasn't set its own (the API's defaultStages). */
export const DEFAULT_STAGES: JobStage[] = STEPS.map(({ step, title }) => {
	const photo = step === 'check-in' || step === 'diagnosis' || step === 'close';
	return {
		step,
		enabled: true,
		title,
		photo: photo ? 'required' : 'off',
		photoLabel: step === 'check-in' ? 'Photo: you with the freezer, in dress code / PPE' : step === 'diagnosis' ? 'Photo: the freezer / unit being fixed' : 'Photo: the finished job',
		location: photo ? 'optional' : 'off',
	};
});

export const stagesOf = (job: Job): JobStage[] => (job.stages?.length ? job.stages : DEFAULT_STAGES);

export type JobStepItem = { step: JobStep; title: string; doneAt: (j: Job) => string | null; process?: string };
/** The steps a job goes through: its task type's stages, in order, with its own stages. */
export const jobSteps = (job: Job): JobStepItem[] => {
	const stages = stagesOf(job);
	const missing = STEPS.filter((s) => !stages.some((x) => x.step === s.step));
	return [...stages, ...missing.map((s) => ({ step: s.step, enabled: true, title: s.title }) as JobStage)].flatMap((st): JobStepItem[] => {
		if (!st.enabled) return [];
		if (isCustomStep(st.step)) {
			const id = st.step;
			return [{ step: id, title: st.title, process: st.process, doneAt: (j: Job) => j.customSteps?.[id]?.at ?? null }];
		}
		const s = STEPS.find((x) => x.step === st.step);
		return s ? [{ ...s, title: st.title || s.title }] : [];
	});
};

/** Where and when a photo was taken (its URL comes once it's uploaded). */
export const photoMeta = (gps: Gps): Omit<JobPhoto, 'url'> => ({ lat: gps.state === 'ok' ? gps.lat : null, lng: gps.state === 'ok' ? gps.lng : null, takenAt: new Date().toISOString(), source: 'camera' });

/** Upload a photo, tagged with where and when it was taken. */
export const useJobPhoto = () => {
	const [upload] = useUploadJobPhotoMutation();
	return async (photo: PhonePhoto | undefined, gps: Gps): Promise<JobPhoto | undefined> => {
		if (!photo) return undefined;
		const r = await upload({ uri: photo.uri, name: photo.name, type: photo.type } as unknown as File).unwrap();
		return { ...photoMeta(gps), url: r.data.url };
	};
};

/** Keep a step, a call or an acceptance on the phone without signal (sent by the send queue). */
const useQueueJob = () => {
	const { user } = useAuth();
	return (kind: QueuedKind, path: string, body: Record<string, unknown>, label: string) => {
		const userId = String(user?.id ?? user?._id ?? '');
		if (!userId) return false;
		const id = String(body.clientRef ?? newClientRef());
		return enqueue({ id, userId, kind, path, body: { ...body, clientRef: id }, label });
	};
};
const SAVED_OFFLINE = "No signal: saved on your phone. It's sent when you're back online.";

/** What a finished step recorded, in a line or two. */
export function StepSummary({ job, step }: { job: Job; step: JobStep }) {
	const t = (s: string | null | undefined) =>
		s ? (
			<Text tone="secondary" size={13}>
				{s}
			</Text>
		) : null;
	switch (step) {
		case 'check-in':
			return t(
				[
					job.checkIn ? `At ${job.checkInLocation} (about ${job.checkIn.accuracyM ?? '?'} m)` : 'No GPS was captured',
					job.visitContactPhone && `Met ${job.visitContactName ?? 'the customer'} · ${job.visitContactPhone}`,
					job.visitFormText,
					job.visitCheck && `Admin: ${job.visitCheckLabel}${job.visitCheckNote ? ` (${job.visitCheckNote})` : ''}`,
				]
					.filter(Boolean)
					.join('\n'),
			);
		case 'diagnosis':
			return t(job.diagnosis);
		case 'repair':
			return t([job.repairNotes, job.componentsText && `Parts: ${job.componentsText}`].filter(Boolean).join('\n'));
		case 'test':
			return t(`${job.testResult === 'passed' ? 'Passed' : 'Failed'}${job.testNotes ? `: ${job.testNotes}` : ''}`);
		case 'confirm':
			return t(
				job.customerConfirmed
					? `Confirmed${job.customerSignoffName ? ` by ${job.customerSignoffName}` : ''}${job.customerRating ? `, ${job.customerRating}/5` : ''}${job.customerFeedback ? `: “${job.customerFeedback}”` : ''}`
					: `Not confirmed${job.customerFeedback ? `: ${job.customerFeedback}` : ''}`,
			);
		case 'close':
			return t(
				job.submittedAt && job.status !== 'pending'
					? `Report submitted${job.parFlag ? ` · on PAR${job.parRenewalDate ? `, renewal ${job.parRenewalDate}` : ''}` : ''}`
					: `Pending: ${job.reasonIncomplete ?? ''}${job.pendingOn ? ` (waiting on ${job.pendingOn})` : ''}${job.parFlag ? ' · on PAR' : ''}`,
			);
		default: {
			const done = isCustomStep(step) ? job.customSteps?.[step] : null;
			return done ? t([done.notes || 'Done', done.byName && `By ${done.byName}`].filter(Boolean).join('\n')) : null;
		}
	}
}

/** Where the phone is, for a step that saves it. */
function GpsLine({ gps, onRetry, note }: { gps: Gps; onRetry: () => void; note: string }) {
	const { colors } = useTheme();
	return (
		<View style={{ flexDirection: 'row', alignItems: 'center', gap: 8, borderWidth: 1, borderColor: colors.border, borderRadius: 10, padding: 10 }}>
			<View style={{ width: 8, height: 8, borderRadius: 4, backgroundColor: gps.state === 'ok' ? colors.success : gps.state === 'error' ? colors.error : colors.warning }} />
			<Text size={12} tone="secondary" style={{ flex: 1 }}>
				{gps.state === 'ok' ? `Location ±${gps.accuracy} m · ${note}` : gps.state === 'locating' ? 'Getting your location…' : gps.message || 'No location'}
			</Text>
			{gps.state === 'error' ? <Button title="Try again" size="sm" variant="ghost" onPress={onRetry} /> : null}
		</View>
	);
}

/** The form for one step. */
export function StepForm({ job, step, onDone }: { job: Job; step: JobStep; onDone: () => void }) {
	const { colors } = useTheme();
	const stage = stagesOf(job).find((s) => s.step === step) ?? DEFAULT_STAGES.find((s) => s.step === step)!;
	const photoOn = stage.photo !== 'off';
	const locationOn = stage.location !== 'off';
	const { gps, locate } = useGps(photoOn || locationOn);
	const photo = useJobPhoto();
	const queueAction = useQueueJobAction();
	const [record] = useRecordJobStepMutation();
	const [saveDraftCall, { isLoading: savingDraft }] = useSaveJobDraftMutation();
	const opts = useGetAfterSalesOptionsQuery().data?.data;
	const [busy, setBusy] = useState(false);
	const [files, setFiles] = useState<PhonePhoto[]>([]);
	const draft = (job.draft?.[step] ?? {}) as Record<string, string>;
	const [text, setText] = useState(draft.text ?? (step === 'diagnosis' ? (job.diagnosis ?? '') : step === 'repair' ? (job.repairNotes ?? '') : ''));
	const [note, setNote] = useState(draft.note ?? '');
	const [parRenewalDate, setParRenewalDate] = useState(job.parRenewalDate ?? '');
	const clientRef = useRef(newClientRef());
	const [parts, setParts] = useState<{ name: string; quantity: string }[]>(job.components?.length ? job.components.map((c) => ({ name: c.name, quantity: String(c.quantity) })) : []);
	const [result, setResult] = useState<'passed' | 'failed' | ''>('');
	const [confirmed, setConfirmed] = useState<'yes' | 'no' | ''>('');
	const [rating, setRating] = useState('');
	const [signoff, setSignoff] = useState('');
	const [outcome, setOutcome] = useState<'completed' | 'pending' | ''>('');
	const [reason, setReason] = useState('');
	const [pendingOn, setPendingOn] = useState('');
	const [par, setPar] = useState(job.parFlag);
	const [contactName, setContactName] = useState(job.visitContactName ?? job.contactName ?? '');
	const [contactPhone, setContactPhone] = useState(job.visitContactPhone ?? job.customerPhone ?? '');
	const unit = {
		angazaId: job.ticket?.angazaId || job.angazaId || null,
		serialNo: job.ticket?.serial || job.productSerial || '',
		model: job.ticket?.productModel || job.issueType || '',
	};
	const [form, setForm] = useState({
		...(draft.form ? (draft.form as unknown as Record<string, string>) : {}),
		addressVisited: job.visitForm?.addressVisited ?? (job.ticket?.customer.address || job.customerAddress || ''),
		serialNo: unit.serialNo,
		model: unit.model,
		powerSource: job.visitForm?.powerSource ?? '',
		customerReport: job.visitForm?.customerReport ?? '',
		unitCondition: job.visitForm?.unitCondition ?? '',
		customerAvailability: job.visitForm?.customerAvailability ?? '',
		visitNotes: job.visitForm?.visitNotes ?? '',
	});
	const setField = (k: keyof typeof form) => (v: string) => setForm((f) => ({ ...f, [k]: v }));
	const [error, setError] = useState<Record<string, string>>({});
	const lastDone = isCustomStep(step) ? (job.customSteps?.[step]?.at ?? null) : (STEPS.find((s) => s.step === step)?.doneAt(job) ?? null);
	const slot = slotOf(step);
	const photoNeeded = stage.photo === 'required' && !job.photos?.[slot]?.url;
	const submitLabel = job.evidence?.labels?.completion;
	const missingNow = (job.evidence?.missing ?? []).filter((m) => !(step === 'close' && files.length > 0 && m === submitLabel));
	const [evidenceException, setEvidenceException] = useState('');

	const saveDraft = async () => {
		try {
			await saveDraftCall({ id: job.id, draft: { ...(job.draft ?? {}), [step]: { text, note, form, contactName, contactPhone } } }).unwrap();
			toastSuccess('Draft saved');
		} catch (err) {
			toastError(apiErrorMessage(err));
		}
	};

	const submit = async () => {
		const e: Record<string, string> = {};
		if (photoNeeded && files.length === 0) e.photo = 'Take the photo';
		if (stage.location === 'required' && gps.state !== 'ok') e.gps = `Turn on your location: ${stage.title} needs it`;
		if (step === 'close' && outcome === 'completed' && missingNow.length && evidenceException.trim().length < 5) e.evidenceException = 'Say why the photos are missing';
		if (step === 'check-in' && contactPhone.replace(/\D/g, '').length < 7) e.contactPhone = "Enter the customer's phone number";
		if (step === 'check-in' && !form.addressVisited.trim()) e.addressVisited = "Confirm the address you're at";
		if ((step === 'diagnosis' || step === 'repair') && !text.trim()) e.text = step === 'diagnosis' ? "Say what's wrong" : 'Say what you did';
		if (step === 'repair' && parts.some((p) => !p.name.trim())) e.parts = 'Name every part, or remove the empty line';
		if (step === 'test' && !result) e.result = 'Pick passed or failed';
		if (step === 'confirm' && !confirmed) e.confirmed = 'Did the customer confirm?';
		if (step === 'close' && !outcome) e.outcome = 'Is the job done?';
		if (step === 'close' && outcome === 'pending' && !reason) e.reason = "Say why it's still pending";
		setError(e);
		if (Object.keys(e).length) return toastError(Object.values(e)[0]);
		setBusy(true);
		const makeBody = (p?: JobPhoto | Omit<JobPhoto, 'url'>): Record<string, unknown> => {
			const base = {
				note: note.trim() || undefined,
				clientRef: clientRef.current,
				photo: p,
				...(locationOn && gps.state === 'ok' ? { lat: gps.lat, lng: gps.lng, accuracy: gps.accuracy } : {}),
			};
			if (isCustomStep(step)) return { ...base, notes: text.trim() || undefined };
			if (step === 'check-in')
				return {
					...base,
					lat: gps.state === 'ok' ? gps.lat : null,
					lng: gps.state === 'ok' ? gps.lng : null,
					accuracy: gps.state === 'ok' ? gps.accuracy : null,
					contactName: contactName.trim() || undefined,
					contactPhone: contactPhone.trim(),
					form,
				};
			if (step === 'diagnosis') return { ...base, diagnosis: text.trim() };
			if (step === 'repair') return { ...base, repairNotes: text.trim(), components: parts.filter((x) => x.name.trim()).map((x) => ({ name: x.name.trim(), quantity: Math.max(1, Number(x.quantity) || 1) })) };
			if (step === 'test') return { ...base, result, notes: text.trim() || undefined };
			if (step === 'confirm') return { ...base, confirmed: confirmed === 'yes', rating: rating ? Number(rating) : null, feedback: text.trim() || undefined, signoffName: signoff.trim() || undefined };
			return {
				...base,
				outcome,
				reasonIncomplete: outcome === 'pending' ? reason : undefined,
				pendingOn: outcome === 'pending' ? pendingOn.trim() || undefined : undefined,
				parFlag: par,
				parRenewalDate: par && parRenewalDate ? parRenewalDate : undefined,
				workSummary: text.trim() || undefined,
				evidenceException: outcome === 'completed' && missingNow.length ? evidenceException.trim() : undefined,
			};
		};
		let uploaded: JobPhoto | undefined;
		try {
			uploaded = photoOn && files.length ? await photo(files[0], gps) : undefined;
			await record({ id: job.id, step, body: makeBody(uploaded) }).unwrap();
			clientRef.current = newClientRef();
			toastSuccess(step === 'close' ? (outcome === 'completed' ? 'Report sent to the RMC. Well done.' : 'Job left pending') : 'Saved');
			onDone();
		} catch (err) {
			// No signal: the step waits on the phone, with its photo (kept on the phone and uploaded first
			// when the signal is back), and the job moves on here straight away, the photo showing.
			if (isNetworkFailure(err)) {
				const keepPhoto = photoOn && files.length > 0 && !uploaded ? files[0] : undefined;
				const meta = keepPhoto ? photoMeta(gps) : undefined;
				const body = makeBody(uploaded ?? meta);
				const kept = queueAction({
					job,
					kind: 'jobstep',
					path: `api/v1/aftersales/jobs/${job.id}/steps/${step}`,
					body,
					label: `${stage.title || 'Visit step'}: ${job.jobNumber}`,
					clientRef: clientRef.current,
					patch: { ...stepPatch(job, step, body), ...(uploaded ? { photos: { ...(job.photos ?? {}), [slot]: uploaded } } : {}) },
					photo: keepPhoto,
					showPhoto: (j, uri) => ({ photos: { ...(j.photos ?? {}), [slot]: { ...meta, url: uri } } }),
				});
				if (kept) {
					clientRef.current = newClientRef();
					toastSuccess(SAVED_OFFLINE);
					onDone();
				} else toastError("Couldn't save it on this phone (its storage may be full). Your answers are still here: try again, or Save draft.");
			} else toastError(apiErrorMessage(err));
		} finally {
			setBusy(false);
		}
	};

	const yesNo = <T extends string>(o: [T, string][]) => o.map(([value, label]) => ({ value, label }));
	return (
		<View style={{ gap: 14, paddingTop: 12 }}>
			{photoOn || locationOn ? <GpsLine gps={gps} onRetry={locate} note={!locationOn ? 'saved with the photo' : stage.location === 'required' ? `needed for ${stage.title}` : `saved with ${stage.title}`} /> : null}
			{error.gps ? (
				<Text tone="error" size={12}>
					{error.gps}
				</Text>
			) : null}
			{step === 'check-in' ? (
				<>
					<Input label="Who you met" value={contactName} onChangeText={setContactName} placeholder="Customer's name" />
					<Input label="Their phone number" keyboardType="phone-pad" value={contactPhone} onChangeText={setContactPhone} required error={error.contactPhone} />
					<Input label="Address visited" value={form.addressVisited} onChangeText={setField('addressVisited')} placeholder="Where you are now" required error={error.addressVisited} />
					<Text tone="tertiary" size={12}>
						{job.ticket?.customer.address || job.customerAddress ? "From the ticket. Check it's where you are, and correct it if not." : 'No address on the ticket: type where you are.'}
					</Text>
					<View style={{ borderWidth: 1, borderColor: colors.border, borderRadius: 10, padding: 12, gap: 6 }}>
						<Text tone="tertiary" size={12}>
							The unit, from the ticket (Customer Success fills these in)
						</Text>
						{(
							[
								['Angaza ID', unit.angazaId],
								['Serial number', unit.serialNo || null],
								['Model / size', unit.model || null],
							] as const
						).map(([l, v]) => (
							<Text key={l} size={13}>
								<Text tone="tertiary" size={13}>{`${l}: `}</Text>
								{v ?? 'Not given'}
							</Text>
						))}
					</View>
					<Select label="Power" value={form.powerSource} onChange={setField('powerSource')} placeholder="Not checked" options={['Solar', 'Grid (NEPA)', 'Solar and grid', 'Generator'].map((o) => ({ value: o, label: o }))} />
					<Select label="Condition on arrival" value={form.unitCondition} onChange={setField('unitCondition')} placeholder="Not checked" options={['Not working', 'Working, but with a fault', 'Working well', 'Physically damaged'].map((o) => ({ value: o, label: o }))} />
					<TextArea label="What the customer reports" value={form.customerReport} onChangeText={setField('customerReport')} rows={2} placeholder="The problem in the customer's words" />
					<Input label="When the customer is available" value={form.customerAvailability} onChangeText={setField('customerAvailability')} placeholder="e.g. Weekdays after 4pm" />
					<Input label="Visit notes" value={form.visitNotes} onChangeText={setField('visitNotes')} placeholder="e.g. Gate code, landmark, who to ask for" />
				</>
			) : null}
			{photoOn ? <PhotoPicker label={job.photos?.[slot]?.url ? `${stage.photoLabel} (taken; add one to replace it)` : stage.photoLabel} files={files} onChange={setFiles} max={1} required={photoNeeded} error={error.photo} /> : null}
			{isCustomStep(step) ? (
				<>
					{stage.process ? (
						<Note title="What to do">
							<Text size={14}>{stage.process}</Text>
						</Note>
					) : null}
					<TextArea label="What you did (optional)" value={text} onChangeText={setText} rows={3} placeholder="e.g. Readings, what you found, anything the RMC should know" />
				</>
			) : null}
			{step === 'diagnosis' ? <TextArea label="What's wrong *" value={text} onChangeText={setText} rows={3} error={error.text} placeholder="e.g. Battery in deep discharge; compressor not starting" /> : null}
			{step === 'repair' ? (
				<>
					<TextArea label="What you did *" value={text} onChangeText={setText} rows={3} error={error.text} placeholder="e.g. Replaced the battery and fuse, recharged" />
					<Text weight="medium">Parts and components used</Text>
					{parts.map((p, i) => (
						<View key={i} style={{ flexDirection: 'row', alignItems: 'flex-end', gap: 8 }}>
							<View style={{ flex: 1 }}>
								<Select label={i === 0 ? 'Part' : undefined} value={p.name} placeholder="Pick a part" options={[...new Set([p.name, ...(opts?.parts ?? [])].filter(Boolean))].map((n) => ({ value: n, label: n }))} onChange={(v) => setParts((cur) => cur.map((x, k) => (k === i ? { ...x, name: v } : x)))} />
							</View>
							<View style={{ width: 70 }}>
								<Input label={i === 0 ? 'How many' : undefined} keyboardType="number-pad" value={p.quantity} onChangeText={(q) => setParts((cur) => cur.map((x, k) => (k === i ? { ...x, quantity: q } : x)))} />
							</View>
							<Pressable onPress={() => setParts((cur) => cur.filter((_, k) => k !== i))} accessibilityRole="button" accessibilityLabel="Remove part" style={{ padding: 12 }}>
								<Trash2 size={18} color={colors.error} />
							</Pressable>
						</View>
					))}
					{error.parts ? (
						<Text tone="error" size={12}>
							{error.parts}
						</Text>
					) : null}
					<Input label="Or type a part not in the list" placeholder="Type, then tap Add" onSubmitEditing={(e) => e.nativeEvent.text.trim() && setParts((cur) => [...cur, { name: e.nativeEvent.text.trim(), quantity: '1' }])} />
					<Button title="Add a part" variant="outline" size="sm" onPress={() => setParts((cur) => [...cur, { name: '', quantity: '1' }])} />
				</>
			) : null}
			{step === 'test' ? (
				<>
					<Choice label="Test result" required value={result} onChange={setResult} options={yesNo<'passed' | 'failed'>([['passed', 'Passed: working well'], ['failed', 'Failed: still not right']])} error={error.result} />
					<TextArea label="Notes" value={text} onChangeText={setText} rows={2} placeholder="Temperature reached, readings…" />
				</>
			) : null}
			{step === 'confirm' ? (
				<>
					<Choice label="Did the customer confirm the work?" required value={confirmed} onChange={setConfirmed} options={yesNo<'yes' | 'no'>([['yes', 'Yes, they confirmed'], ['no', "No, they're not satisfied"]])} error={error.confirmed} />
					<Input label="Name of the person who signed off" value={signoff} onChangeText={setSignoff} />
					<Select label="Customer rating" value={rating} onChange={setRating} placeholder="Not rated" options={['1', '2', '3', '4', '5'].map((r) => ({ value: r, label: `${r} / 5` }))} />
					<TextArea label="Customer feedback" value={text} onChangeText={setText} rows={2} />
				</>
			) : null}
			{step === 'close' ? (
				<>
					<Choice label="Is the job done?" required value={outcome} onChange={setOutcome} options={yesNo<'completed' | 'pending'>([['completed', 'Yes: send the report to the RMC'], ['pending', 'No, still pending']])} error={error.outcome} />
					{outcome === 'pending' ? (
						<>
							<Select label="Why it's pending *" value={reason} onChange={setReason} options={(opts?.pendingReasons ?? []).map((r) => ({ value: r, label: r }))} />
							{error.reason ? (
								<Text tone="error" size={12}>
									{error.reason}
								</Text>
							) : null}
							<Input label="Waiting on" value={pendingOn} onChangeText={setPendingOn} placeholder="e.g. Warehouse, Brazers" />
						</>
					) : null}
					{outcome === 'completed' && missingNow.length > 0 ? (
						<Note tone="warn">
							<Text size={13}>Still missing: {missingNow.join(', ')}. Add them under Photos on this job, or say why you can&apos;t. The RMC decides whether to accept it.</Text>
							<TextArea label="Why the photos are missing *" value={evidenceException} onChangeText={setEvidenceException} rows={2} error={error.evidenceException} placeholder="e.g. The customer didn't allow photos inside the shop" />
						</Note>
					) : null}
					<TextArea label="Summary of the work" value={text} onChangeText={setText} rows={2} />
					<Tick label="Customer is on PAR (unresolved or owing)" value={par} onChange={setPar} />
					{par ? <DatePicker label="When will they renew the monthly payment?" value={parRenewalDate} onChange={(v) => setParRenewalDate(v ?? '')} /> : null}
				</>
			) : null}
			<Input label="Note for the updates column (optional)" value={note} onChangeText={setNote} />
			<View style={{ flexDirection: 'row', gap: 10 }}>
				{step !== 'test' && step !== 'confirm' ? <Button title="Save draft" variant="outline" onPress={saveDraft} loading={savingDraft} style={{ flex: 1 }} /> : null}
				<Button title={step === 'check-in' ? 'Check in' : step === 'close' ? 'Submit report' : isCustomStep(step) ? 'Mark done' : 'Save'} onPress={submit} loading={busy} style={{ flex: 1 }} />
			</View>
			{lastDone ? (
				<Text tone="tertiary" size={12}>
					Last recorded {when(lastDone)}. Saving again records it again.
				</Text>
			) : null}
		</View>
	);
}

/** The visit, step by step: done steps show what was recorded; the engineer opens the next to record it. */
export function VisitSteps({ job, canWork, canEdit }: { job: Job; canWork: boolean; canEdit: boolean }) {
	const { colors } = useTheme();
	const steps = jobSteps(job);
	const [openStep, setOpenStep] = useState<JobStep | null>(() => (canWork ? (steps.find((s) => !s.doneAt(job))?.step ?? null) : null));
	const [viewStep, setViewStep] = useState<JobStep | null>('diagnosis');
	return (
		<Card title="The engineer's visit" aside={job.engineerName ? <Text tone="tertiary" size={12}>{job.coEngineers?.length ? `${job.engineerName} (lead), ${job.coEngineers.map((e) => e.name).join(', ')}` : job.engineerName}</Text> : undefined}>
			{!job.engineerName ? (
				<Text size={13} style={{ color: colors.warning, paddingHorizontal: 16, paddingTop: 12 }}>
					No engineer yet.{canEdit ? ' Edit the job on the web to assign one, or use Assign.' : ''}
				</Text>
			) : null}
			{steps.map((s, i) => {
				const doneAt = s.doneAt(job);
				const open = openStep === s.step && canWork;
				const shown = viewStep === s.step;
				return (
					<View key={s.step} style={{ paddingHorizontal: 16, paddingVertical: 14, borderTopWidth: i ? 1 : 0, borderTopColor: colors.border, flexDirection: 'row', gap: 12 }}>
						<View style={{ width: 28, height: 28, borderRadius: 14, alignItems: 'center', justifyContent: 'center', backgroundColor: doneAt ? 'rgba(108,139,125,0.16)' : colors.brandOrangeSoft }}>
							{doneAt ? <CheckCircle2 size={16} color={colors.success} /> : <Text weight="semibold" size={12} style={{ color: colors.brandOrangeText }}>{i + 1}</Text>}
						</View>
						<View style={{ flex: 1, gap: 4 }}>
							<View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
								<Pressable disabled={!doneAt} onPress={() => setViewStep(shown ? null : s.step)} accessibilityRole={doneAt ? 'button' : undefined} accessibilityState={{ expanded: shown }} style={{ flex: 1, flexDirection: 'row', alignItems: 'center', gap: 4 }}>
									<Text weight={s.step === 'diagnosis' ? 'semibold' : 'regular'} tone={s.step === 'diagnosis' ? 'primary' : 'secondary'}>
										{s.title}
									</Text>
									{doneAt ? shown ? <ChevronUp size={14} color={colors.textTertiary} /> : <ChevronDown size={14} color={colors.textTertiary} /> : null}
								</Pressable>
								{canWork ? <Button title={open ? 'Hide' : doneAt ? 'Update' : 'Record'} size="sm" variant="ghost" onPress={() => setOpenStep(open ? null : s.step)} /> : null}
							</View>
							{doneAt ? (
								<Text tone="tertiary" size={12}>
									{when(doneAt)}
								</Text>
							) : null}
							{doneAt && shown && !open ? <StepSummary job={job} step={s.step} /> : null}
							{open ? (
								<StepForm
									key={`${s.step}-${doneAt ?? 'new'}`}
									job={job}
									step={s.step}
									onDone={() => {
										const next = steps.slice(i + 1).find((x) => !x.doneAt(job));
										setOpenStep(s.step === 'close' ? null : (next?.step ?? null));
									}}
								/>
							) : null}
						</View>
					</View>
				);
			})}
		</Card>
	);
}

// --- The RMC's part (the web's WorkflowPanels) ---

const TROUBLESHOOT: { value: TroubleshootOutcome; label: string }[] = [
	{ value: 'resolved_remotely', label: 'Resolved on the phone (job done)' },
	{ value: 'visit_required', label: 'A visit is needed' },
	{ value: 'awaiting_customer', label: 'Waiting for the customer' },
	{ value: 'awaiting_payment', label: 'Waiting for payment / approval' },
	{ value: 'escalated', label: 'Escalate' },
];
const TROUBLESHOOT_TEXT = Object.fromEntries(TROUBLESHOOT.map((o) => [o.value, o.label])) as Record<TroubleshootOutcome, string>;
const REVIEW: { value: ReviewOutcome; label: string }[] = [
	{ value: 'approved', label: 'Approve: the job is done' },
	{ value: 'more_info', label: 'Ask the engineer for more information' },
	{ value: 'rework', label: 'Send back for rework' },
	{ value: 'follow_up', label: 'Book a follow-up visit' },
];
const REVIEW_TEXT = Object.fromEntries(REVIEW.map((o) => [o.value, o.label])) as Record<ReviewOutcome, string>;
const RMC_COMMENT_MAX = 2000;

/** The RMC calls the customer to troubleshoot before anyone is sent out. */
export function TroubleshootCard({ job, canEdit }: { job: Job; canEdit: boolean }) {
	const [open, setOpen] = useState(canEdit && !job.troubleshoot && ['new', 'awaiting_customer', 'awaiting_payment'].includes(job.status));
	const [outcome, setOutcome] = useState<TroubleshootOutcome | ''>('');
	const [notes, setNotes] = useState('');
	const [consultation, setConsultation] = useState(job.consultationRequired || /out/i.test(job.warrantyStatus ?? ''));
	const fields = job.callFields ?? [];
	const [answers, setAnswers] = useState<Record<string, string>>(() => Object.fromEntries((job.troubleshoot?.answers ?? []).map((a) => [a.label, a.value])));
	const [tried, setTried] = useState(false);
	const missing = fields.filter((f) => f.required && !(answers[f.label] ?? '').trim());
	const [save, { isLoading }] = useTroubleshootJobMutation();
	const queueJob = useQueueJob();
	const answer = (label: string) => (v: string) => setAnswers((a) => ({ ...a, [label]: v }));
	const submit = async () => {
		setTried(true);
		if (!outcome) return toastError('Pick what came of the call');
		if (missing.length) return toastError(`Answer "${missing[0].label}"`);
		const body = { outcome, notes: notes.trim() || undefined, consultationRequired: consultation, answers: fields.map((f) => ({ label: f.label, value: (answers[f.label] ?? '').trim() })).filter((a) => a.value) };
		const done = () => (setOpen(false), setOutcome(''), setNotes(''), setTried(false));
		try {
			await save({ id: job.id, ...body }).unwrap();
			toastSuccess(outcome === 'resolved_remotely' ? 'Call recorded: the job is done, no visit needed' : 'Call recorded');
			done();
		} catch (e) {
			if (isNetworkFailure(e) && queueJob('jobcall', `api/v1/aftersales/jobs/${job.id}/troubleshoot`, { ...body, clientRef: newClientRef() }, `RMC call: ${job.jobNumber}`)) {
				toastSuccess(SAVED_OFFLINE);
				done();
			} else toastError(apiErrorMessage(e));
		}
	};
	return (
		<Card title="RMC troubleshooting call" aside={canEdit && !open ? <Button title={job.troubleshoot ? 'Record another' : 'Record the call'} size="sm" variant="ghost" onPress={() => setOpen(true)} /> : undefined}>
			<View style={{ padding: 16, gap: 12 }}>
				{job.troubleshoot ? (
					<Text tone="secondary" size={13}>
						<Text weight="semibold" size={13}>
							{TROUBLESHOOT_TEXT[job.troubleshoot.outcome]}
						</Text>
						{` · ${when(job.troubleshoot.at)}`}
						{job.troubleshoot.notes ? `\n${job.troubleshoot.notes}` : ''}
					</Text>
				) : !open ? (
					<Text tone="tertiary" size={13}>
						Call the customer first: some problems are solved on the phone.
					</Text>
				) : null}
				{job.troubleshoot?.answers?.map((a) => (
					<Text key={a.label} size={13}>
						<Text tone="tertiary" size={13}>{`${a.label}: `}</Text>
						{a.value}
					</Text>
				))}
				{job.consultationRequired || job.escalated ? (
					<Text size={13} style={{ color: '#b45309' }}>
						{[job.escalated && 'Escalated', job.consultationRequired && (job.consultationPaid ? 'Consultation paid' : 'Out of warranty: consultation to be paid')].filter(Boolean).join(' · ')}
					</Text>
				) : null}
				{open ? (
					<>
						{fields.map((f) => {
							const err = tried && f.required && !(answers[f.label] ?? '').trim() ? 'Answer this' : undefined;
							return f.type === 'yesno' ? (
								<Choice key={f.label} label={f.label} required={f.required} value={answers[f.label] ?? ''} onChange={answer(f.label)} options={[{ value: 'Yes', label: 'Yes' }, { value: 'No', label: 'No' }]} error={err} />
							) : f.type === 'choice' ? (
								<Select key={f.label} label={`${f.label}${f.required ? ' *' : ''}`} value={answers[f.label] ?? ''} onChange={answer(f.label)} placeholder="Pick one" options={f.options.map((o) => ({ value: o, label: o }))} />
							) : (
								<Input key={f.label} label={f.label} required={f.required} value={answers[f.label] ?? ''} onChangeText={answer(f.label)} error={err} />
							);
						})}
						<Choice label="What came of the call?" required value={outcome} onChange={setOutcome} options={TROUBLESHOOT} />
						<TextArea label="Notes" value={notes} onChangeText={setNotes} rows={3} placeholder="What you tried with the customer" />
						<Tick label="Out of warranty: the customer pays for the consultation" value={consultation} onChange={setConsultation} />
						<View style={{ flexDirection: 'row', gap: 10 }}>
							<Button title="Cancel" variant="outline" onPress={() => setOpen(false)} style={{ flex: 1 }} />
							<Button title="Save" onPress={submit} loading={isLoading} style={{ flex: 1 }} />
						</View>
					</>
				) : null}
			</View>
		</Card>
	);
}

/** The assigned engineer accepts the job before going out. */
export function AcceptBanner({ job }: { job: Job }) {
	const [accept, { isLoading }] = useAcceptJobMutation();
	const queueJob = useQueueJob();
	return (
		<Note tone="brand">
			<Text size={14}>This job was assigned to you{job.dateAssigned ? ` on ${when(job.dateAssigned)}` : ''}. Accept it to let the RMC know you&apos;re on it.</Text>
			<Button
				title="Accept job"
				loading={isLoading}
				onPress={async () => {
					try {
						await accept(job.id).unwrap();
						toastSuccess('Job accepted');
					} catch (e) {
						if (isNetworkFailure(e) && queueJob('jobaccept', `api/v1/aftersales/jobs/${job.id}/accept`, { clientRef: newClientRef() }, `Accept: ${job.jobNumber}`)) toastSuccess(SAVED_OFFLINE);
						else toastError(apiErrorMessage(e));
					}
				}}
			/>
		</Note>
	);
}

/** The RMC reviews the engineer's report and evidence. */
export function ReviewCard({ job }: { job: Job }) {
	const [outcome, setOutcome] = useState<ReviewOutcome | ''>('');
	const [note, setNote] = useState('');
	const [comment, setComment] = useState(job.rmcComment?.text ?? '');
	const [commentError, setCommentError] = useState('');
	const [acceptReason, setAcceptReason] = useState(false);
	const [save, { isLoading }] = useReviewJobMutation();
	const exception = job.evidenceException?.status === 'requested' ? job.evidenceException : null;
	const submit = async () => {
		if (!outcome) return toastError('Pick an outcome');
		if (outcome !== 'approved' && !note.trim()) return toastError('Say what the engineer needs to do');
		if (outcome === 'approved' && exception && !acceptReason) return toastError("Accept the engineer's reason for the missing photos, or send the job back");
		if (!comment.trim()) {
			setCommentError("Write the RMC's comments");
			return toastError("Write the RMC's comments");
		}
		try {
			await save({ id: job.id, outcome, note: note.trim() || undefined, approveException: exception ? acceptReason : undefined, rmcComment: comment.trim() }).unwrap();
			toastSuccess(outcome === 'approved' ? 'Approved: job completed' : 'Sent to the engineer');
			setOutcome('');
			setNote('');
		} catch (e) {
			toastError(apiErrorMessage(e));
		}
	};
	return (
		<Card title="Review the engineer's report">
			<View style={{ padding: 16, gap: 12 }}>
				<Text tone="secondary" size={13}>
					Submitted {when(job.submittedAt)}. Check the visit steps and photos below before approving.
					{job.reworkCount ? ` Sent back ${job.reworkCount} time${job.reworkCount === 1 ? '' : 's'} before.` : ''}
				</Text>
				{exception ? (
					<Note tone="warn">
						<Text size={13}>
							Submitted without {exception.missing.join(', ')}. The engineer says: “{exception.reason}”
						</Text>
						{outcome === 'approved' ? <Tick label="Accept this reason and approve without the photos" value={acceptReason} onChange={setAcceptReason} /> : null}
					</Note>
				) : null}
				<Choice label="Outcome" required value={outcome} onChange={setOutcome} options={REVIEW} />
				<TextArea label="Note to the engineer" value={note} onChangeText={setNote} rows={2} placeholder="Needed unless you approve" />
				<TextArea
					label="RMC's comments *"
					value={comment}
					onChangeText={(v) => {
						setComment(v.slice(0, RMC_COMMENT_MAX));
						if (v.trim()) setCommentError('');
					}}
					error={commentError || undefined}
					rows={2}
					placeholder="Shown to admins on Service requests"
				/>
				<Button title="Save review" onPress={submit} loading={isLoading} />
			</View>
		</Card>
	);
}

/** A completed job: Customer Success follows up with the customer and closes it. */
export function CompletedNote({ job }: { job: Job }) {
	const ticket = job.requestCode && /^(TK|IQ|RQ)-\d+$/i.test(job.requestCode) ? job.requestCode : null;
	return (
		<Note>
			{`${job.review?.outcome === 'approved' ? `Approved ${when(job.review.at)}.` : 'The job is completed.'} ${ticket ? `Customer Success follows up with the customer on ${ticket} and closes the job.` : 'Customer Success closes the job.'}${job.parFlag && job.parRenewalDate ? ` On PAR: renewal promised for ${job.parRenewalDate}.` : ''}`}
		</Note>
	);
}

/** The latest review, for the engineer to act on. */
export function ReviewNote({ job }: { job: Job }) {
	if (!job.review || job.review.outcome === 'approved' || !['rework', 'in_progress', 'assigned'].includes(job.status)) return null;
	return <Note tone="error" title={REVIEW_TEXT[job.review.outcome]}>{job.review.note ?? undefined}</Note>;
}

// --- Photos and notes ---

const SLOT_LABEL: Record<PhotoSlot, string> = { ppe: 'Engineer / PPE', unit: 'Before work', repair: 'Repair', test: 'Test', confirm: 'Customer sign-off', completion: 'After work' };
const SLOTS = Object.keys(SLOT_LABEL) as PhotoSlot[];

function PhotoTile({ p, label, onOpen, onRemove, pendingDelete }: { p: JobPhoto; label: string; onOpen: () => void; onRemove?: () => void; pendingDelete?: boolean }) {
	const { colors } = useTheme();
	return (
		<View style={{ width: '48%', borderWidth: 1, borderColor: colors.border, borderRadius: 10, overflow: 'hidden' }}>
			<Pressable onPress={onOpen} accessibilityRole="imagebutton" accessibilityLabel={`View ${label}`}>
				<Image source={{ uri: p.url }} style={{ width: '100%', height: 120, backgroundColor: colors.background }} resizeMode="cover" />
			</Pressable>
			<View style={{ padding: 8, gap: 2 }}>
				<Text weight="semibold" size={12} numberOfLines={1}>
					{label}
				</Text>
				<Text tone="tertiary" size={11}>
					{when(p.takenAt)}
					{p.byName ? ` · ${p.byName}` : ''}
					{p.lat != null && p.lng != null ? '' : ' · no GPS'}
				</Text>
				{pendingDelete ? (
					<Text size={11} style={{ color: '#b45309' }}>
						Deletion pending
					</Text>
				) : onRemove ? (
					<Text size={12} tone="error" onPress={onRemove} accessibilityRole="button">
						Remove
					</Text>
				) : null}
			</View>
		</View>
	);
}

/** The job's photos (each stage's and extra evidence), and what the task type still needs. */
export function EvidencePhotos({ job, canAdd, canEditAll, canAskDelete, userId }: { job: Job; canAdd: boolean; canEditAll: boolean; canAskDelete: boolean; userId?: string }) {
	const [viewing, setViewing] = useState<number | null>(null);
	const [adding, setAdding] = useState(false);
	const [files, setFiles] = useState<PhonePhoto[]>([]);
	const [label, setLabel] = useState('');
	const [busy, setBusy] = useState(false);
	const { gps } = useGps(adding);
	const upload = useJobPhoto();
	const queueAction = useQueueJobAction();
	const [add] = useAddJobPhotoMutation();
	const [remove] = useRemoveJobPhotoMutation();
	const [deleting, setDeleting] = useState<{ id: string; label: string } | null>(null);
	const [reason, setReason] = useState('');
	const slots = SLOTS.filter((k) => job.photos?.[k]?.url);
	const labelOf = (k: PhotoSlot) => job.evidence?.labels?.[k] ?? SLOT_LABEL[k];
	const extra = job.photos?.extra ?? [];
	const missing = job.evidence?.missing ?? [];
	const pendingIds = job.pendingDeletion?.photoIds ?? [];
	const asksApproval = !canEditAll;
	const save = async () => {
		if (!files.length) return toastError('Take the photo');
		setBusy(true);
		try {
			const photo = await upload(files[0], gps);
			if (photo) await add({ id: job.id, photo, label: label.trim() || undefined }).unwrap();
			toastSuccess('Photo added');
			setFiles([]);
			setLabel('');
			setAdding(false);
		} catch (e) {
			if (!isNetworkFailure(e)) return toastError(apiErrorMessage(e));
			// No signal: the photo is kept on the phone and shows on the job now; it's uploaded when the signal is back.
			const ref = newClientRef();
			const meta = photoMeta(gps);
			const kept = queueAction({
				job,
				kind: 'jobphoto',
				path: `api/v1/aftersales/jobs/${job.id}/photos`,
				body: { photo: meta, label: label.trim() || undefined },
				label: `Photo: ${job.jobNumber}`,
				clientRef: ref,
				photo: files[0],
				showPhoto: (j, uri) => ({ photos: { ...(j.photos ?? {}), extra: [...(j.photos?.extra ?? []), { ...meta, id: ref, url: uri, label: label.trim() || null }] } }),
			});
			if (!kept) return toastError("Couldn't keep the photo on this phone (its storage may be full).");
			toastSuccess(SAVED_OFFLINE);
			setFiles([]);
			setLabel('');
			setAdding(false);
		} finally {
			setBusy(false);
		}
	};
	const confirmRemove = async () => {
		if (!deleting) return;
		if (asksApproval && !reason.trim()) return toastError('Say why you want to delete it');
		try {
			const r = await remove({ id: job.id, photoId: deleting.id, reason: reason.trim() || undefined }).unwrap();
			toastSuccess(r.pendingApproval ? 'Sent for approval: the photo is deleted once an admin approves it' : 'Photo removed');
			setDeleting(null);
		} catch (e) {
			toastError(apiErrorMessage(e));
		}
	};
	const removable = (by?: string | null) => canEditAll || (canAskDelete && by && by === userId);
	return (
		<Card title="Photos" aside={canAdd && !adding ? <Button title="Add a photo" size="sm" variant="ghost" onPress={() => setAdding(true)} /> : undefined}>
			<View style={{ padding: 16, gap: 12 }}>
				{missing.length ? (
					<Text size={13} style={{ color: '#b45309' }}>
						Still needed: {missing.join(', ')}
					</Text>
				) : null}
				{job.evidenceException ? (
					<Text tone="secondary" size={13}>
						Missing photos {job.evidenceException.status === 'requested' ? 'explained' : job.evidenceException.status}: “{job.evidenceException.reason}”
					</Text>
				) : null}
				{adding ? (
					<View style={{ gap: 10 }}>
						<PhotoPicker label="Photo" files={files} onChange={setFiles} max={1} required />
						<Input label="What it shows (optional)" value={label} onChangeText={setLabel} placeholder="e.g. Serial plate, wiring" />
						<View style={{ flexDirection: 'row', gap: 10 }}>
							<Button title="Cancel" variant="outline" onPress={() => setAdding(false)} style={{ flex: 1 }} />
							<Button title="Save photo" onPress={save} loading={busy} style={{ flex: 1 }} />
						</View>
					</View>
				) : null}
				{slots.length || extra.length ? (
					<View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 10, justifyContent: 'space-between' }}>
						{slots.map((k, i) => (
							<PhotoTile key={k} p={job.photos[k]!} label={labelOf(k)} onOpen={() => setViewing(i)} />
						))}
						{extra.map((p, i) => (
							<PhotoTile key={p.id} p={p} label={p.label || 'Evidence'} onOpen={() => setViewing(slots.length + i)} pendingDelete={pendingIds.includes(p.id)} onRemove={removable(p.by) ? () => (setReason(''), setDeleting({ id: p.id, label: p.label || 'Evidence' })) : undefined} />
						))}
					</View>
				) : !adding ? (
					<Text tone="tertiary" size={13}>
						No photos yet.
					</Text>
				) : null}
				{/* Every photo of the job in one preview, in the order shown: Previous / Next go through them. */}
				<ImagePreview images={[...slots.map((k) => ({ url: job.photos[k]!.url, label: labelOf(k) })), ...extra.map((p) => ({ url: p.url, label: p.label || 'Evidence' }))]} index={viewing} onClose={() => setViewing(null)} />
			</View>
			<Sheet visible={Boolean(deleting)} onClose={() => setDeleting(null)} title={`Delete “${deleting?.label ?? ''}”?`}>
				<View style={{ padding: 16, gap: 12 }}>
					<Text tone="secondary" size={13}>
						{asksApproval ? 'It goes to Deletion approvals: the photo is deleted once an admin approves it.' : 'The photo is removed from the job.'}
					</Text>
					<TextArea label={asksApproval ? 'Why? *' : 'Why? (optional)'} value={reason} onChangeText={setReason} rows={2} />
					<Button title={asksApproval ? 'Send for approval' : 'Delete'} variant="danger" onPress={confirmRemove} />
				</View>
			</Sheet>
		</Card>
	);
}

/** The engineer's notes on the job, each with any photos: any time, seen by everyone who opens it. */
export function EngineerNotes({ job, canAdd, canEditAll, userId }: { job: Job; canAdd: boolean; canEditAll: boolean; userId?: string }) {
	const [viewing, setViewing] = useState<number | null>(null);
	const notes = job.engineerNotes ?? [];
	// Every note's photos in one preview, newest note first as listed.
	const notePhotos = notes.flatMap((n) => n.photos.map((p, i) => ({ id: p.id, url: p.url, label: n.photos.length > 1 ? `Note photo ${i + 1}` : 'Note photo' })));
	const [adding, setAdding] = useState(false);
	const [text, setText] = useState('');
	const [files, setFiles] = useState<PhonePhoto[]>([]);
	const [busy, setBusy] = useState(false);
	const { gps } = useGps(adding);
	const upload = useJobPhoto();
	const [add] = useAddEngineerNoteMutation();
	const [remove] = useRemoveEngineerNoteMutation();
	const save = async () => {
		if (!text.trim() && !files.length) return toastError('Write a note or add a photo');
		setBusy(true);
		try {
			const photos: JobPhoto[] = [];
			for (const f of files) {
				const p = await upload(f, gps);
				if (p) photos.push(p);
			}
			await add({ id: job.id, note: text.trim() || undefined, photos: photos.length ? photos : undefined }).unwrap();
			toastSuccess('Note added');
			setText('');
			setFiles([]);
			setAdding(false);
		} catch (e) {
			toastError(isNetworkFailure(e) ? "No signal: the note couldn't be sent. Try again when you have a signal." : apiErrorMessage(e));
		} finally {
			setBusy(false);
		}
	};
	const removeNote = (noteId: string) =>
		Alert.alert('Delete this note?', 'Its photos go with it.', [
			{ text: 'Keep', style: 'cancel' },
			{
				text: 'Delete',
				style: 'destructive',
				onPress: async () => {
					try {
						await remove({ id: job.id, noteId }).unwrap();
						toastSuccess('Note removed');
					} catch (e) {
						toastError(apiErrorMessage(e));
					}
				},
			},
		]);
	return (
		<Card title="Engineer's notes" aside={canAdd && !adding ? <Button title="Add a note" size="sm" variant="ghost" onPress={() => setAdding(true)} /> : undefined}>
			<View style={{ padding: 16, gap: 12 }}>
				{adding ? (
					<View style={{ gap: 10 }}>
						<TextArea label="Note" value={text} onChangeText={setText} rows={3} max={4000} placeholder="What you found, what's left, anything the RMC should know" />
						<PhotoPicker label="Photos (optional)" files={files} onChange={setFiles} max={20} />
						<View style={{ flexDirection: 'row', gap: 10 }}>
							<Button title="Cancel" variant="outline" onPress={() => setAdding(false)} style={{ flex: 1 }} />
							<Button title="Save note" onPress={save} loading={busy} style={{ flex: 1 }} />
						</View>
					</View>
				) : null}
				{notes.length ? (
					notes.map((n) => (
						<View key={n.id} style={{ gap: 6 }}>
							{n.note ? <Text size={14}>{n.note}</Text> : null}
							{n.photos.length ? (
								<View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 6 }}>
									{n.photos.map((p) => (
										<Pressable key={p.id} onPress={() => setViewing(notePhotos.findIndex((x) => x.id === p.id))} accessibilityRole="imagebutton" accessibilityLabel="View note photo">
											<Image source={{ uri: p.url }} style={{ width: 72, height: 72, borderRadius: 8 }} />
										</Pressable>
									))}
								</View>
							) : null}
							<Text tone="tertiary" size={12}>
								{[n.byName, when(n.at)].filter(Boolean).join(' · ')}
								{canEditAll || (n.by && n.by === userId) ? (
									<Text tone="error" size={12} onPress={() => removeNote(n.id)}>
										{'   Delete'}
									</Text>
								) : null}
							</Text>
						</View>
					))
				) : !adding ? (
					<EmptyNote kind="note">No engineer notes yet. Notes and photos can be added at any time, before or after the job goes for review.</EmptyNote>
				) : null}
			</View>
			<ImagePreview images={notePhotos} index={viewing} onClose={() => setViewing(null)} />
		</Card>
	);
}
