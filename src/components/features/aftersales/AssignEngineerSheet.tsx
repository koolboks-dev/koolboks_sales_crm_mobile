import React, { useState } from 'react';
import { Pressable, View } from 'react-native';
import { useAuth } from '@/contexts/AuthContext';
import { type Job, useAssignAsRmcMutation, useGetRmcEngineersQuery } from '@/store/services/aftersalesApi';
import { enqueue, isNetworkFailure, newClientRef } from '@/lib/sendQueue';
import { apiErrorMessage, toastError, toastSuccess } from '@/lib/toast';
import { useTheme } from '@/theme/ThemeContext';
import Sheet from '@/components/ui/Sheet';
import Button from '@/components/ui/Button';
import Skeleton from '@/components/ui/Skeleton';
import Text from '@/components/ui/Text';
import { Tag } from '@/components/ui/kit';

/** Statuses a job can still be (re)assigned in (the API's ASSIGNABLE). */
export const ASSIGNABLE = ['new', 'assigned', 'accepted', 'awaiting_customer', 'awaiting_payment', 'pending', 'rework'];
const CO_MAX = 5;

/**
 * The web's AssignEngineerModal: the job's RMC (or Service requests → Assign to engineers) gives it to a
 * lead engineer and up to five going with them, the best placed first; or takes it themselves.
 */
export default function AssignEngineerSheet({ job, onClose }: { job: Job | null; onClose: () => void }) {
	const { colors } = useTheme();
	const { user } = useAuth();
	const { data, isLoading } = useGetRmcEngineersQuery(job?.id ?? '', { skip: !job });
	const [assign] = useAssignAsRmcMutation();
	const [busy, setBusy] = useState<string | null>(null);
	const [teamFor, setTeamFor] = useState<string | null>(null);
	const [lead, setLead] = useState<string | null>(null);
	const [others, setOthers] = useState<string[]>([]);
	if (job && teamFor !== job.id) {
		setTeamFor(job.id);
		setLead(job.engineerId);
		setOthers((job.coEngineers ?? []).map((e) => e.id));
	}
	const regions = data?.data.regions ?? [];
	const engineers = data?.data.engineers ?? [];
	const self = data?.data.self ?? null;
	const nameOf = (id: string) => engineers.find((e) => e.id === id)?.name ?? (self?.id === id ? self.name : null) ?? job?.coEngineers?.find((e) => e.id === id)?.name ?? (job?.engineerId === id ? job.engineerName : null) ?? 'Engineer';
	const toggle = (id: string) => {
		if (id === lead) {
			setLead(others[0] ?? null);
			setOthers(others.slice(1));
		} else if (others.includes(id)) setOthers(others.filter((x) => x !== id));
		else if (!lead) setLead(id);
		else if (others.length >= CO_MAX) toastError(`At most ${CO_MAX} engineers can go with the lead`);
		else setOthers([...others, id]);
	};
	// Make one on the team the lead; the lead before goes with them (web: Make lead).
	const makeLead = (id: string) => {
		if (!lead || id === lead) return setLead(id);
		setOthers([lead, ...others.filter((x) => x !== id)]);
		setLead(id);
	};
	const sameTeam = Boolean(job) && lead === job?.engineerId && others.join('|') === (job?.coEngineers ?? []).map((e) => e.id).join('|');

	const pick = async (engineerId: string, mine = false, coEngineerIds?: string[]) => {
		if (!job) return;
		setBusy(engineerId);
		const name = nameOf(engineerId);
		try {
			await assign({ id: job.id, engineerId, coEngineerIds }).unwrap();
			toastSuccess(mine ? `${job.jobNumber} is yours. It's on your My jobs.` : coEngineerIds?.length ? `${job.jobNumber} assigned to ${name}, with ${coEngineerIds.map(nameOf).join(', ')}` : `${job.jobNumber} assigned to ${name}`);
			onClose();
		} catch (e) {
			const userId = String(user?.id ?? user?._id ?? '');
			if (isNetworkFailure(e) && userId) {
				const id = newClientRef();
				enqueue({ id, userId, kind: 'jobassign', path: `api/v1/aftersales/jobs/${job.id}/assign`, body: { engineerId, coEngineerIds, clientRef: id }, label: `Assign ${job.jobNumber} to ${name}` });
				toastSuccess(`No signal: ${job.jobNumber} goes to ${name} when you're back online.`);
				onClose();
			} else toastError(apiErrorMessage(e));
		} finally {
			setBusy(null);
		}
	};

	return (
		<Sheet visible={Boolean(job)} onClose={onClose} title={job ? `Assign ${job.jobNumber}` : 'Assign'} maxHeight="92%">
			{job ? (
				<View style={{ padding: 16, gap: 12 }}>
					<Text weight="semibold">{job.contactName || 'No name'}</Text>
					<Text tone="secondary" size={13}>
						{[job.engineerName ? `Now with ${job.engineerNames ?? job.engineerName}` : 'No engineer yet', regions.length ? `engineers covering ${regions.join(', ')} first` : null].filter(Boolean).join(' · ')}
					</Text>
					{self ? (
						<View style={{ borderWidth: 1, borderColor: colors.brandOrange, backgroundColor: colors.brandOrangeSoft, borderRadius: 10, padding: 12, gap: 8 }}>
							<Text weight="medium">{job.engineerId === self.id ? "It's with you" : 'Do it yourself'}</Text>
							<Text tone="secondary" size={12}>
								{job.engineerId === self.id ? 'It is on your My jobs. Pick an engineer below to hand it over.' : "It goes on your own My jobs, to accept and work like an engineer's."}
							</Text>
							{job.engineerId !== self.id ? <Button title="Assign to me" size="sm" onPress={() => pick(self.id, true)} loading={busy === self.id} /> : null}
						</View>
					) : null}
					<Text tone="tertiary" size={12}>
						Tap engineers to make the team: the first one leads, up to {CO_MAX} go with them. Make lead puts one of them in front.
					</Text>
					{isLoading ? (
						[0, 1, 2].map((i) => <Skeleton key={i} style={{ height: 64 }} />)
					) : engineers.length ? (
						engineers.map((e) => {
							const isLead = lead === e.id;
							const on = isLead || others.includes(e.id);
							return (
								<Pressable
									key={e.id}
									onPress={() => toggle(e.id)}
									onLongPress={() => makeLead(e.id)}
									accessibilityRole="checkbox"
									accessibilityState={{ checked: on }}
									style={{ borderWidth: 1, borderRadius: 10, padding: 12, gap: 4, borderColor: on ? colors.brandOrange : colors.border, backgroundColor: on ? colors.brandOrangeSoft : colors.surface }}
								>
									<View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
										<Text weight="medium" style={{ flex: 1 }}>
											{e.name}
										</Text>
										{isLead ? <Tag text="Lead" tone="ok" /> : on ? <Tag text="Going" /> : null}
										{on && !isLead ? <Button title="Make lead" size="sm" variant="ghost" disabled={Boolean(busy)} onPress={() => makeLead(e.id)} /> : null}
										{e.availability !== 'available' ? <Tag text={e.availability.replace('_', ' ')} tone="warn" /> : null}
									</View>
									<Text tone="tertiary" size={12}>
										{[`${e.openJobs} open job${e.openJobs === 1 ? '' : 's'}`, e.regions.join(', ') || e.lastRegion, ...e.reasons].filter(Boolean).join(' · ')}
									</Text>
								</Pressable>
							);
						})
					) : (
						<Text tone="tertiary" size={13}>
							No engineers cover this region yet. If you don’t cover a region yet, ask an admin to link you to one on After Sales’ RMCs page.
						</Text>
					)}
					<Button title={lead ? `Assign to ${nameOf(lead)}${others.length ? ` +${others.length}` : ''}` : 'Pick an engineer'} disabled={!lead || sameTeam} loading={Boolean(lead && busy === lead)} onPress={() => lead && pick(lead, false, others)} />
				</View>
			) : null}
		</Sheet>
	);
}
