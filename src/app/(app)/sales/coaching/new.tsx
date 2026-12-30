import React, { useMemo, useRef, useState } from 'react';
import { View } from 'react-native';
import { router, type Href } from 'expo-router';
import { GraduationCap } from 'lucide-react-native';
import { useGetMyStaffQuery } from '@/store/services/customersApi';
import { useGetStaffListQuery } from '@/store/services/staffApi';
import { orgErrorMessage, orgFieldErrors } from '@/store/services/orgApi';
import { lagosToday } from '@/store/services/visitPlansApi';
import { CHANNEL_MANAGER_TEAM, LEAD_TEAMS, SESSION_KINDS_FOR, SESSION_KIND_LABEL, useCreateSessionMutation, type SessionKind } from '@/store/services/managerApi';
import { useGps } from '@/hooks/useGps';
import { newClientRef } from '@/lib/sendQueue';
import { toastError, toastSuccess } from '@/lib/toast';
import Page, { PageHeading } from '@/components/shell/Page';
import { Chip, EmptyState, Select, TextArea } from '@/components/ui/kit';
import Text from '@/components/ui/Text';
import Button from '@/components/ui/Button';
import DatePicker from '@/components/ui/DatePicker';
import { GpsStrip } from '@/components/features/activity/LogParts';
import { ActionsEditor, QualityAssessment, toActions, toScores, type ActionDraft, type ScoreDraft } from '@/components/features/manager/ManagerUi';

/** Who each kind of session is with. */
const KIND_SUBJECTS: Record<SessionKind, string[] | null> = { field: null, observation: null, call_assessment: ['TELESALES', 'DSA'], call_plan_review: null, phone: null, buh_assessment: ['BUH'] };

/** Log a coaching session (web: app/sales/coaching/new): who, what kind, where, scores, gaps, actions, follow-up. */
export default function NewSessionScreen() {
	const today = lagosToday();
	const me = useGetMyStaffQuery().data?.data;
	const position = me?.profile?.position ?? '';
	const kinds = useMemo(() => SESSION_KINDS_FOR[position] ?? [], [position]);
	const [kindPick, setKind] = useState<SessionKind | ''>('');
	const kind = kindPick || kinds[0] || '';
	const [subjectId, setSubjectId] = useState('');
	const [scores, setScores] = useState<ScoreDraft>({});
	const [summary, setSummary] = useState('');
	const [strengths, setStrengths] = useState('');
	const [gaps, setGaps] = useState('');
	const [evidence, setEvidence] = useState('');
	const [followUpDate, setFollowUpDate] = useState('');
	const [actions, setActions] = useState<ActionDraft[]>([]);
	const [errors, setErrors] = useState<Record<string, string>>({});
	const clientRef = useRef(newClientRef());
	const { gps, locate, point } = useGps();
	const [create, { isLoading }] = useCreateSessionMutation();
	const staffData = useGetStaffListQuery({ limit: 100 }).data;
	const team = useMemo(() => {
		const allowed = kind ? KIND_SUBJECTS[kind] : null;
		return (staffData?.data ?? []).filter((s) => {
			if (!s.profile || s.id === me?.id) return false;
			if (LEAD_TEAMS[position] && !LEAD_TEAMS[position]!.includes(s.profile.position)) return false;
			if (allowed) return allowed.includes(s.profile.position);
			if (position === 'CHANNEL_MANAGER') return CHANNEL_MANAGER_TEAM.includes(s.profile.position);
			if (position === 'BUH') return !['NSM', 'RSM', 'BUH', 'DSA_LEAD', 'MERCH_LEAD', 'AMB_LEAD', 'CHANNEL_COORD'].includes(s.profile.position);
			if (LEAD_TEAMS[position]) return true;
			return s.profile.position !== 'RSM' && s.profile.position !== 'NSM';
		});
	}, [staffData, kind, me?.id, position]);
	const subject = team.find((s) => s.id === subjectId);

	const save = async () => {
		const e: Record<string, string> = {};
		if (!subjectId) e.subjectStaffId = 'Pick who the session was with';
		const scored = toScores(scores);
		if (!summary.trim() && scored.length === 0) e.summary = 'Score at least one criterion or say how it went';
		setErrors(e);
		if (Object.keys(e).length || !kind) return;
		try {
			const r = await create({ subjectStaffId: subjectId, kind, ...point, summary: summary.trim() || undefined, strengths: strengths.trim() || undefined, gaps: gaps.trim() || undefined, evidence: evidence.trim() || undefined, followUpDate: followUpDate || undefined, scores: scored, actions: toActions(actions), clientRef: clientRef.current }).unwrap();
			toastSuccess(`Session with ${r.data.subject.name} saved`);
			router.replace('/sales/coaching' as Href);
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
	if (!kinds.length)
		return (
			<Page>
				<EmptyState icon={GraduationCap} title="Sessions are logged by managers" message="BUHs, RSMs, channel leads and the Channel Lead Coordinator log coaching sessions with their team." />
			</Page>
		);
	const owners = [{ value: me.id, label: `${me.name} (me)` }, ...(subject ? [{ value: subject.id, label: subject.name }] : [])];
	return (
		<Page>
			<PageHeading title="Log a session" subtitle="Who you worked with, how they did, and what happens next." />
			<View style={{ gap: 20 }}>
				<GpsStrip gps={gps} onRetry={locate} note="The session is tagged here." />
				<View style={{ gap: 8 }}>
					<Text weight="medium" size={13} tone="secondary">
						Kind of session
					</Text>
					<View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
						{kinds.map((k) => (
							<Chip key={k} on={kind === k} onPress={() => setKind(k)} label={SESSION_KIND_LABEL[k]} />
						))}
					</View>
				</View>
				<View style={{ gap: 4 }}>
					<Select label="With *" options={team.map((s) => ({ value: s.id, label: `${s.name} · ${s.profile!.positionLabel}` }))} value={subjectId} onChange={(v) => (setSubjectId(v), setScores({}))} placeholder="Pick someone" />
					{errors.subjectStaffId ? <Text tone="error" size={12}>{errors.subjectStaffId}</Text> : null}
				</View>
				{subject?.profile ? <QualityAssessment position={subject.profile.position} positionLabel={subject.profile.positionLabel} scores={scores} onChange={setScores} /> : null}
				<TextArea label="How it went" value={summary} onChangeText={setSummary} error={errors.summary} />
				<TextArea label="Strengths" value={strengths} onChangeText={setStrengths} rows={2} />
				<TextArea label="Gaps" value={gaps} onChangeText={setGaps} rows={2} />
				{kind === 'buh_assessment' ? <TextArea label="Evidence" value={evidence} onChangeText={setEvidence} rows={2} placeholder="What you saw that supports the scores" /> : null}
				<View style={{ gap: 8 }}>
					<Text weight="semibold" size={15}>
						Actions
					</Text>
					<ActionsEditor value={actions} onChange={setActions} owners={owners} today={today} />
				</View>
				<View style={{ gap: 4 }}>
					<DatePicker label="Follow up on" value={followUpDate} min={today} onChange={(v) => setFollowUpDate(v ?? '')} placeholder="No follow-up date" quickPicks={[['In a week', 7], ['In 2 weeks', 14], ['In a month', 30]]} />
					<Text tone="tertiary" size={12}>
						When you&apos;ll check in on the actions.
					</Text>
				</View>
				<Button size="lg" title="Save session" loading={isLoading} onPress={save} />
			</View>
		</Page>
	);
}
