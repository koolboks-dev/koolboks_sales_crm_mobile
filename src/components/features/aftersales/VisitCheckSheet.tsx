import React, { useState } from 'react';
import { View } from 'react-native';
import { useCheckVisitMutation, type FollowUp, type Job } from '@/store/services/aftersalesApi';
import { apiErrorMessage, toastError, toastSuccess } from '@/lib/toast';
import { Select, TextArea } from '@/components/ui/kit';
import Button from '@/components/ui/Button';
import Input from '@/components/ui/Input';
import Sheet from '@/components/ui/Sheet';
import { Choice, Tick } from '@/components/features/aftersales/AfterSalesUi';

// The customer verification call (web: VisitCheckModal): reached or not, the visit and the work
// confirmed, any dispute, and what happens next.

const FOLLOW_UPS: { value: FollowUp; label: string }[] = [
	{ value: 'none', label: 'Nothing more' },
	{ value: 'callback', label: 'Call the customer back' },
	{ value: 'revisit', label: 'Book a follow-up visit (back to the engineer)' },
	{ value: 'rework', label: 'Send back for rework' },
	{ value: 'escalate', label: 'Escalate' },
];
export const FOLLOW_UP_TEXT = { none: '', callback: 'call back', revisit: 'follow-up visit', rework: 'sent back for rework', escalate: 'escalated' } as const;
const YES_NO = [
	{ value: 'yes' as const, label: 'Yes' },
	{ value: 'no' as const, label: 'No' },
];

export default function VisitCheckSheet({ job, onClose }: { job: Job; onClose: () => void }) {
	const [reached, setReached] = useState<'yes' | 'no' | ''>('');
	const [came, setCame] = useState<'yes' | 'no' | ''>('');
	const [done, setDone] = useState<'yes' | 'no' | ''>('');
	const [rating, setRating] = useState('');
	const [dispute, setDispute] = useState(false);
	const [disputeNote, setDisputeNote] = useState('');
	const [followUp, setFollowUp] = useState<FollowUp>('none');
	const [note, setNote] = useState('');
	const [error, setError] = useState<Record<string, string>>({});
	const [save, { isLoading }] = useCheckVisitMutation();
	const submit = async () => {
		const e: Record<string, string> = {};
		if (!reached) e.reached = 'Did you reach the customer?';
		if (reached === 'yes' && !came) e.came = 'Did the engineer come?';
		if (dispute && !disputeNote.trim()) e.disputeNote = 'Say what the customer disputes';
		setError(e);
		if (Object.keys(e).length) return toastError(Object.values(e)[0]);
		try {
			await save(
				reached === 'no'
					? { id: job.id, reached: false, note: note.trim() || undefined }
					: {
							id: job.id,
							reached: true,
							visitConfirmed: came === 'yes',
							workDone: done ? done === 'yes' : undefined,
							rating: rating ? Number(rating) : undefined,
							dispute,
							disputeNote: dispute ? disputeNote.trim() : undefined,
							followUp,
							note: note.trim() || undefined,
						},
			).unwrap();
			toastSuccess(reached === 'no' ? 'Noted: it stays on the list to call again' : 'Call recorded');
			onClose();
		} catch (err) {
			toastError(apiErrorMessage(err));
		}
	};
	return (
		<Sheet visible onClose={onClose} title={`Call ${job.visitContactName || job.contactName || 'the customer'}`} maxHeight="92%">
			<View style={{ padding: 16, gap: 14 }}>
				<Choice label="Did you reach the customer?" required value={reached} onChange={setReached} options={[{ value: 'yes', label: 'Yes' }, { value: 'no', label: "No, couldn't reach them" }]} error={error.reached} />
				{reached === 'yes' ? (
					<>
						<Choice label={`Did ${job.engineerName ?? 'the engineer'} come?`} required value={came} onChange={setCame} options={YES_NO} error={error.came} />
						<Choice label="Is the work done to their satisfaction?" value={done} onChange={setDone} options={YES_NO} />
						<Select label="Customer's rating" value={rating} onChange={setRating} options={[{ value: '', label: 'Not given' }, ...[5, 4, 3, 2, 1].map((n) => ({ value: String(n), label: `${n} / 5` }))]} />
						<Tick label="The customer disputes the visit or the work" value={dispute} onChange={setDispute} />
						{dispute ? <TextArea label="What they dispute *" value={disputeNote} onChangeText={setDisputeNote} rows={2} error={error.disputeNote} /> : null}
						<Choice label="What happens next?" value={followUp} onChange={setFollowUp} options={FOLLOW_UPS} />
					</>
				) : null}
				<Input label="Note (optional)" value={note} onChangeText={setNote} placeholder={reached === 'no' ? 'e.g. Phone switched off' : 'e.g. Spoke to Bridget, happy with the repair'} />
				<Button title="Save the call" onPress={submit} loading={isLoading} />
			</View>
		</Sheet>
	);
}
