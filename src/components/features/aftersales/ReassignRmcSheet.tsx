import React, { useState } from 'react';
import { View } from 'react-native';
import { router } from 'expo-router';
import { useGetRmcsQuery, useReassignJobRmcMutation, type Job } from '@/store/services/aftersalesApi';
import { apiErrorMessage, toastError, toastSuccess } from '@/lib/toast';
import { useTheme } from '@/theme/ThemeContext';
import { Select, TextArea } from '@/components/ui/kit';
import Button from '@/components/ui/Button';
import Sheet from '@/components/ui/Sheet';
import Text from '@/components/ui/Text';

/** Statuses a job can still move to another RMC from (the API's canMoveRmc). */
export const RMC_MOVABLE = ['new', 'assigned', 'accepted', 'in_progress', 'awaiting_customer', 'awaiting_payment', 'pending', 'rework'];
const low = (s: string | null | undefined) => (s ?? '').trim().toLowerCase();

/** Reassign RMC (web: ReassignRmcModal): the job went to the wrong RMC; it moves to another, as New. */
export default function ReassignRmcSheet({ job, onClose }: { job: Job; onClose: () => void }) {
	const { colors } = useTheme();
	const { data, isLoading } = useGetRmcsQuery();
	const [reassign, { isLoading: saving }] = useReassignJobRmcMutation();
	const [rmc, setRmc] = useState('');
	const [note, setNote] = useState('');
	const isCurrent = (r: { name: string; memberId: string | null }) => (r.memberId ? r.memberId === job.rmcId : !job.rmcId && low(r.name) === low(job.rmcName));
	const covers = (r: { regions: string[] }) => Boolean(job.region) && r.regions.some((g) => low(g) === low(job.region));
	const rmcs = (data?.data.rmcs ?? []).filter((r) => !isCurrent(r)).sort((a, b) => Number(covers(b)) - Number(covers(a)) || a.name.localeCompare(b.name));
	const picked = rmcs.find((r) => r.name === rmc);
	const submit = async () => {
		if (!rmc) return toastError('Pick the RMC');
		try {
			const r = await reassign({ id: job.id, rmc, note: note.trim() || undefined }).unwrap();
			onClose();
			if (r.left) {
				toastSuccess(`${job.jobNumber} moved to ${rmc}. It's in their care now and has left your list.`);
				router.replace('/aftersales/jobs');
			} else toastSuccess(`${job.jobNumber} moved to ${rmc}`);
		} catch (e) {
			toastError(apiErrorMessage(e));
		}
	};
	const points = ["The new RMC gets it on their My jobs as a new task (New) and gives it to one of their own region's engineers.", job.engineerName ? `${job.engineerName} comes off it (the old RMC gave it to them).` : null, job.ticket ? `Its Customer Success ticket ${job.ticket.number} moves to the new RMC too.` : null].filter(Boolean);
	return (
		<Sheet visible onClose={onClose} title={`Reassign ${job.jobNumber} to another RMC`} maxHeight="90%">
			<View style={{ padding: 16, gap: 12 }}>
				<Text tone="secondary" size={14}>
					Now with <Text weight="semibold">{job.rmcName || 'no RMC'}</Text>
					{job.region ? ` · ${job.region}` : ''}.
				</Text>
				<Select
					label="Move it to *"
					value={rmc}
					onChange={setRmc}
					placeholder={isLoading ? 'Loading the RMCs…' : rmcs.length ? 'Pick the RMC' : 'No other RMCs (RMCs and regions page)'}
					options={rmcs.map((r) => ({ value: r.name, label: `${r.name}${r.regions.length ? ` · ${r.regions.join(', ')}` : ''}${covers(r) ? ` (covers ${job.region})` : ''}` }))}
				/>
				{picked && !picked.memberId ? (
					<Text size={12} style={{ color: colors.warning }}>
						{picked.name} isn’t linked to a team member on the RMCs page. It goes to the After Sales person with that name; if there isn’t one, link them on the RMCs page first.
					</Text>
				) : null}
				<TextArea label="Why (optional)" placeholder="e.g. The customer is in Ibadan, not Lagos" value={note} onChangeText={setNote} max={500} rows={3} />
				{points.map((p) => (
					<Text key={p} tone="secondary" size={13}>
						• {p}
					</Text>
				))}
				<Button title="Reassign" onPress={submit} loading={saving} />
			</View>
		</Sheet>
	);
}
