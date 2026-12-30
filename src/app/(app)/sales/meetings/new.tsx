import React, { useMemo, useRef, useState } from 'react';
import { View } from 'react-native';
import { router, type Href } from 'expo-router';
import { Users } from 'lucide-react-native';
import { useGetMyStaffQuery } from '@/store/services/customersApi';
import { useGetStaffListQuery } from '@/store/services/staffApi';
import { orgErrorMessage, orgFieldErrors } from '@/store/services/orgApi';
import { lagosToday } from '@/store/services/visitPlansApi';
import { LEAD_TEAMS, MANAGER_POSITIONS, TRAINERS, useCreateMeetingMutation, useGetStandardAgendaQuery, type MeetingKind } from '@/store/services/managerApi';
import { useGps } from '@/hooks/useGps';
import { newClientRef } from '@/lib/sendQueue';
import { toastError, toastSuccess } from '@/lib/toast';
import Page, { PageHeading } from '@/components/shell/Page';
import { Card, Chip, EmptyState, Segmented, TextArea } from '@/components/ui/kit';
import Text from '@/components/ui/Text';
import Input from '@/components/ui/Input';
import Button from '@/components/ui/Button';
import { ActionsEditor, toActions, type ActionDraft } from '@/components/features/manager/ManagerUi';

/** Log a team meeting or a training (web: app/sales/meetings/new): the standard agenda, who attended, actions. */
export default function NewMeetingScreen() {
	const today = lagosToday();
	const me = useGetMyStaffQuery().data?.data;
	const canLog = Boolean(me?.profile && MANAGER_POSITIONS.includes(me.profile.position));
	const [kind, setKind] = useState<MeetingKind>('team_meeting');
	const [title, setTitle] = useState('');
	const standard = useGetStandardAgendaQuery().data?.data;
	const [agendaNotes, setAgendaNotes] = useState<Record<number, string>>({});
	const agenda = (standard ?? []).map((item, i) => ({ item, notes: agendaNotes[i] ?? '' }));
	const [attendees, setAttendees] = useState<Set<string>>(new Set());
	const [notes, setNotes] = useState('');
	const [actions, setActions] = useState<ActionDraft[]>([]);
	const [errors, setErrors] = useState<Record<string, string>>({});
	const clientRef = useRef(newClientRef());
	const { point } = useGps();
	const [create, { isLoading }] = useCreateMeetingMutation();
	const staffData = useGetStaffListQuery({ limit: 100 }).data;
	const myPosition = me?.profile?.position ?? '';
	const canTrain = TRAINERS.includes(myPosition);
	const team = useMemo(() => (staffData?.data ?? []).filter((s) => s.profile && s.id !== me?.id && (LEAD_TEAMS[myPosition] ? LEAD_TEAMS[myPosition]!.includes(s.profile.position) : !['NSM', 'RSM'].includes(s.profile.position))), [staffData, me?.id, myPosition]);

	const save = async () => {
		try {
			const r = await create({
				kind,
				title: title.trim() || undefined,
				agenda: agenda.filter((a) => a.item.trim()).map((a) => ({ item: a.item.trim(), notes: a.notes.trim() || undefined })),
				attendeeIds: [...attendees],
				notes: notes.trim() || undefined,
				lat: 'lat' in point ? point.lat : undefined,
				lng: 'lng' in point ? point.lng : undefined,
				actions: toActions(actions),
				clientRef: clientRef.current,
			}).unwrap();
			toastSuccess(`${r.data.kind === 'training' ? 'Training' : 'Meeting'} saved`);
			router.replace('/sales/meetings' as Href);
		} catch (err) {
			const fe = orgFieldErrors(err);
			if (Object.keys(fe).length) setErrors(fe);
			toastError(orgErrorMessage(err));
		}
	};

	if (!me)
		return (
			<Page>
				<Text tone="tertiary">Loading…</Text>
			</Page>
		);
	if (!canLog)
		return (
			<Page>
				<EmptyState icon={Users} title="Meetings are logged by managers" message="BUHs, RSMs, channel leads and the Channel Lead Coordinator log their team meetings and training." />
			</Page>
		);
	const owners = [{ value: me.id, label: `${me.name} (me)` }, ...team.filter((s) => attendees.has(s.id)).map((s) => ({ value: s.id, label: s.name }))];
	return (
		<Page>
			<PageHeading title="Log a meeting" subtitle="Notes against the agenda, who came, and what everyone agreed to do." />
			<View style={{ gap: 20 }}>
				{canTrain ? <Segmented label="Kind" value={kind} onChange={setKind} stretch options={[{ value: 'team_meeting', label: 'Team meeting' }, { value: 'training', label: 'Training' }]} /> : null}
				<Input label="Title" value={title} onChangeText={setTitle} placeholder={kind === 'training' ? 'e.g. Objection handling' : 'Optional'} error={errors.title} />
				<Card title={`Who attended (${attendees.size})`} padded>
					{team.length === 0 ? (
						<Text tone="tertiary" size={13}>
							Nobody in your team yet.
						</Text>
					) : (
						<View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
							{team.map((s) => {
								const on = attendees.has(s.id);
								return (
									<Chip
										key={s.id}
										on={on}
										onPress={() =>
											setAttendees((prev) => {
												const next = new Set(prev);
												if (on) next.delete(s.id);
												else next.add(s.id);
												return next;
											})
										}
										label={`${s.name} · ${s.profile!.positionLabel}`}
									/>
								);
							})}
						</View>
					)}
					{errors.attendeeIds ? <Text tone="error" size={12}>{errors.attendeeIds}</Text> : null}
				</Card>
				<Card title="Agenda" padded>
					<View style={{ gap: 12 }}>
						{agenda.map((a, i) => (
							<TextArea key={i} label={`${i + 1}. ${a.item}`} value={a.notes} onChangeText={(v) => setAgendaNotes((n) => ({ ...n, [i]: v }))} rows={2} placeholder="Notes" />
						))}
					</View>
				</Card>
				<TextArea label="Other notes" value={notes} onChangeText={setNotes} />
				<View style={{ gap: 8 }}>
					<Text weight="semibold" size={15}>
						Actions
					</Text>
					<ActionsEditor value={actions} onChange={setActions} owners={owners} today={today} />
				</View>
				<Button size="lg" title={`Save ${kind === 'training' ? 'training' : 'meeting'}`} loading={isLoading} onPress={save} />
			</View>
		</Page>
	);
}
