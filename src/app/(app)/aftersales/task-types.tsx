import React, { useState } from 'react';
import { Pressable, View } from 'react-native';
import { ChevronDown, ChevronUp, Plus, Trash2 } from 'lucide-react-native';
import { usePrivilege } from '@/contexts/PrivilegeContext';
import { useApiError } from '@/hooks/useApiError';
import { isCustomStep, newCustomStep, slotOf, useGetTaskTypesQuery, useSaveTaskTypesMutation, type BuiltInStep, type CallField, type JobStage, type StageMode, type TaskTypeRule } from '@/store/services/aftersalesApi';
import { apiErrorMessage, toastError, toastSuccess } from '@/lib/toast';
import { useTheme } from '@/theme/ThemeContext';
import Page, { PageHeading } from '@/components/shell/Page';
import { AccessRestricted } from '@/components/ui/StatePanel';
import { Card, EmptyState, Segmented, Select, TextArea } from '@/components/ui/kit';
import Button from '@/components/ui/Button';
import Input from '@/components/ui/Input';
import Skeleton from '@/components/ui/Skeleton';
import Text from '@/components/ui/Text';
import { Tick } from '@/components/features/aftersales/AfterSalesUi';
import { DEFAULT_STAGES } from '@/components/features/aftersales/JobWork';

const MODES: { value: StageMode; label: string }[] = [
	{ value: 'off', label: 'Off' },
	{ value: 'optional', label: 'Optional' },
	{ value: 'required', label: 'Required' },
];
const MAX_CUSTOM = 10;
const AFTER: Exclude<BuiltInStep, 'close'>[] = ['check-in', 'diagnosis', 'repair', 'test', 'confirm'];
const ordered = (stages: JobStage[]) => {
	const builtIn = stages.filter((s) => !isCustomStep(s.step));
	const own = stages.filter((s) => isCustomStep(s.step));
	return builtIn.flatMap((b) => [b, ...own.filter((c) => (c.after ?? 'confirm') === b.step)]);
};
const ABOUT: Record<BuiltInStep, string> = {
	'check-in': 'Arriving at the customer: who they met, the unit, the visit form',
	diagnosis: "What's wrong",
	repair: 'What was done, and the parts used',
	test: 'Passed or failed, with readings',
	confirm: "The customer's sign-off and rating",
	close: 'Done or pending, sent to the RMC (always used)',
};
const fresh = (): TaskTypeRule => ({ name: '', requiredPhotos: [], minExtraPhotos: 0, active: true, stages: DEFAULT_STAGES.map((s) => ({ ...s })), callFields: [] });
const FIELD_TYPES: { value: CallField['type']; label: string }[] = [
	{ value: 'yesno', label: 'Yes or No' },
	{ value: 'choice', label: 'Pick from a list' },
	{ value: 'text', label: 'Type an answer' },
];
const newQuestion = (): CallField => ({ label: '', type: 'yesno', options: [], required: false });
const callSummary = (t: TaskTypeRule) => {
	const n = t.callFields.length;
	if (!n) return 'No questions: the RMC records the outcome and notes only';
	const req = t.callFields.filter((f) => f.required).length;
	return `${n} question${n === 1 ? '' : 's'}${req ? ` · ${req} required` : ''}: ${t.callFields.map((f) => f.label).filter(Boolean).join(' · ')}`;
};
const requiredOf = (stages: JobStage[]) => stages.filter((s) => s.enabled && s.photo === 'required').map((s) => slotOf(s.step));
const summary = (t: TaskTypeRule) => {
	const used = t.stages.filter((s) => s.enabled);
	const photos = used.filter((s) => s.photo === 'required').length;
	const gps = used.filter((s) => s.location === 'required').length;
	return [used.map((s) => s.title).join(' → '), `${photos} photo${photos === 1 ? '' : 's'} required`, gps ? `location required at ${gps}` : 'location optional'].join(' · ');
};

/**
 * Task types and photos (web: app/aftersales/task-types): each task type's RMC call questions, the stages
 * the engineer goes through, and the photos and location each stage needs. The API enforces all of it.
 */
export default function TaskTypes() {
	const { colors } = useTheme();
	const { canAccess } = usePrivilege();
	const canView = canAccess('taskTypes', 'view');
	const canEdit = canAccess('taskTypes', 'edit');
	const { data, isLoading, isError, error } = useGetTaskTypesQuery(undefined, { skip: !canView });
	useApiError(isError, error, "Couldn't load the task types.");
	const [rows, setRows] = useState<TaskTypeRule[] | null>(null);
	const [open, setOpen] = useState<number | null>(null);
	const [openCall, setOpenCall] = useState<number | null>(null);
	const [save, { isLoading: saving }] = useSaveTaskTypesMutation();
	if (data && rows === null) setRows(data.data.taskTypes);
	if (!canView) return <AccessRestricted />;
	const list = rows ?? [];
	const isDefault = data?.data.taskTypes.some((t) => t.isDefault);
	const set = (i: number, patch: Partial<TaskTypeRule>) => setRows((cur) => (cur ?? []).map((r, k) => (k === i ? { ...r, ...patch } : r)));
	const setStage = (i: number, step: JobStage['step'], patch: Partial<JobStage>) => setRows((cur) => (cur ?? []).map((r, k) => (k === i ? { ...r, stages: ordered(r.stages.map((s) => (s.step === step ? { ...s, ...patch } : s))) } : r)));
	const addStage = (i: number) =>
		setRows((cur) => (cur ?? []).map((r, k) => (k === i ? { ...r, stages: ordered([...r.stages, { step: newCustomStep(), custom: true, enabled: true, title: '', process: '', after: 'confirm', photo: 'off', photoLabel: '', location: 'off' }]) } : r)));
	const removeStage = (i: number, step: JobStage['step']) => setRows((cur) => (cur ?? []).map((r, k) => (k === i ? { ...r, stages: r.stages.filter((s) => s.step !== step) } : r)));
	const setQuestion = (i: number, n: number, patch: Partial<CallField>) => setRows((cur) => (cur ?? []).map((r, k) => (k === i ? { ...r, callFields: r.callFields.map((f, m) => (m === n ? { ...f, ...patch } : f)) } : r)));
	const key = (l: TaskTypeRule[]) => JSON.stringify(l.map((r) => [r.name, r.minExtraPhotos, r.active, r.stages, r.callFields]));
	const dirty = Boolean(isDefault) || key(list) !== key(data?.data.taskTypes ?? []);
	const submit = async () => {
		const names = list.map((r) => r.name.trim().toLowerCase());
		if (names.some((n) => !n)) return toastError('Name every task type, or remove the empty line');
		if (new Set(names).size !== names.length) return toastError('Two task types have the same name');
		const unnamed = list.find((r) => r.stages.some((s) => (s.enabled || isCustomStep(s.step)) && !s.title.trim()));
		if (unnamed) return toastError(`Name every stage ${unnamed.name.trim()} uses`);
		for (const t of list) {
			const labels = t.callFields.map((f) => f.label.trim().toLowerCase());
			if (labels.some((l) => !l)) return toastError(`Write every call question for ${t.name.trim()}, or remove the empty one`);
			if (new Set(labels).size !== labels.length) return toastError(`${t.name.trim()} asks the same call question twice`);
			const noList = t.callFields.find((f) => f.type === 'choice' && !f.options.some((o) => o.trim()));
			if (noList) return toastError(`Give "${noList.label.trim()}" its choices (${t.name.trim()})`);
		}
		try {
			const r = await save(
				list.map((t) => ({
					...t,
					name: t.name.trim(),
					minExtraPhotos: Math.max(0, Math.min(10, Number(t.minExtraPhotos) || 0)),
					stages: t.stages.map((s) => ({ ...s, title: s.title.trim(), photoLabel: s.photoLabel.trim() })),
					requiredPhotos: requiredOf(t.stages),
					callFields: t.callFields.map((f) => ({ ...f, label: f.label.trim(), options: f.type === 'choice' ? f.options.map((o) => o.trim()).filter(Boolean) : [] })),
				})),
			).unwrap();
			setRows(r.data.taskTypes);
			toastSuccess('Task types saved');
		} catch (e) {
			toastError(apiErrorMessage(e));
		}
	};
	const Toggle = ({ on, title, sub, onPress }: { on: boolean; title: string; sub: string; onPress: () => void }) => (
		<Pressable onPress={onPress} accessibilityRole="button" accessibilityState={{ expanded: on }} style={{ flexDirection: 'row', alignItems: 'center', gap: 10, borderWidth: 1, borderColor: colors.border, borderRadius: 10, padding: 12 }}>
			<View style={{ flex: 1 }}>
				<Text weight="semibold" size={13}>
					{title}
				</Text>
				<Text tone="tertiary" size={12} numberOfLines={on ? undefined : 2}>
					{sub}
				</Text>
			</View>
			{on ? <ChevronUp size={18} color={colors.textTertiary} /> : <ChevronDown size={18} color={colors.textTertiary} />}
		</Pressable>
	);
	return (
		<Page>
			<PageHeading title="Task types and photos" subtitle="Each task type's RMC call questions, the stages the engineer goes through, and the photos and location each stage needs." />
			<View style={{ gap: 12 }}>
				{canEdit ? (
					<View style={{ flexDirection: 'row', gap: 10 }}>
						<Button title="Add task type" variant="outline" icon={<Plus size={16} color={colors.textPrimary} />} onPress={() => (setRows((cur) => [...(cur ?? []), fresh()]), setOpen(list.length))} style={{ flex: 1 }} />
						<Button title="Save" onPress={submit} loading={saving} disabled={!dirty} style={{ flex: 1 }} />
					</View>
				) : null}
				{isDefault ? (
					<Text tone="secondary" size={13}>
						These are the standard task types: every stage used, with photos at check-in, diagnosis and submit. Change them and save to use your own.
					</Text>
				) : null}
				{isLoading || rows === null ? (
					[0, 1, 2].map((i) => <Skeleton key={i} style={{ height: 90 }} />)
				) : list.length === 0 ? (
					<EmptyState title="No task types" message="Add the kinds of job the team does, and how the engineer works through each." />
				) : (
					list.map((t, i) => (
						<Card padded key={i}>
							<View style={{ gap: 12 }}>
								<Input label="Task type" value={t.name} onChangeText={(v) => set(i, { name: v })} editable={canEdit} placeholder="e.g. Installation Task" />
								<View style={{ flexDirection: 'row', gap: 10, alignItems: 'flex-end' }}>
									<View style={{ width: 120 }}>
										<Input label="Extra photos" keyboardType="number-pad" value={String(t.minExtraPhotos)} onChangeText={(v) => set(i, { minExtraPhotos: Number(v) || 0 })} editable={canEdit} />
									</View>
									<View style={{ flex: 1 }}>
										<Tick label="In use" value={t.active} onChange={(on) => canEdit && set(i, { active: on })} />
									</View>
									{canEdit ? (
										<Pressable onPress={() => setRows((cur) => (cur ?? []).filter((_, k) => k !== i))} accessibilityRole="button" accessibilityLabel={`Remove ${t.name || 'task type'}`} hitSlop={8} style={{ padding: 10 }}>
											<Trash2 size={18} color={colors.error} />
										</Pressable>
									) : null}
								</View>
								<Toggle on={open === i} title="Stages, photos and location" sub={summary(t)} onPress={() => setOpen(open === i ? null : i)} />
								{open === i ? (
									<View style={{ gap: 10 }}>
										{t.stages.map((s, n) => {
											const locked = s.step === 'close';
											const own = isCustomStep(s.step);
											return (
												<View key={s.step} style={{ borderWidth: 1, borderRadius: 10, padding: 12, gap: 10, borderColor: own ? colors.brandOrange : colors.border, opacity: s.enabled ? 1 : 0.75 }}>
													<View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
														<Text tone="tertiary" size={12} style={{ flex: 1 }}>
															Stage {n + 1} · {own ? "This task type's own stage" : ABOUT[s.step as BuiltInStep]}
														</Text>
														{own && canEdit ? (
															<Pressable onPress={() => removeStage(i, s.step)} accessibilityRole="button" accessibilityLabel={`Remove the stage ${s.title || 'with no name'}`} hitSlop={8}>
																<Trash2 size={16} color={colors.error} />
															</Pressable>
														) : null}
													</View>
													<Tick label={locked ? 'Always used' : 'Used for this task type'} value={s.enabled} onChange={(on) => canEdit && !locked && setStage(i, s.step, { enabled: on })} />
													{own || s.enabled ? <Input label="Stage name" required={own} value={s.title} onChangeText={(v) => setStage(i, s.step, { title: v })} editable={canEdit} placeholder={own ? 'e.g. Gas pressure check' : 'e.g. Installation'} /> : null}
													{own ? (
														<>
															<Select label="Comes after" value={s.after ?? 'confirm'} onChange={(v) => canEdit && setStage(i, s.step, { after: v as Exclude<BuiltInStep, 'close'> })} options={AFTER.map((a) => ({ value: a, label: t.stages.find((x) => x.step === a)?.title || ABOUT[a] }))} />
															<TextArea label="Process" value={s.process ?? ''} onChangeText={(v) => canEdit && setStage(i, s.step, { process: v })} rows={3} placeholder="What the engineer does at this stage, step by step. They see it on the visit." />
														</>
													) : null}
													{s.enabled ? (
														<>
															<Segmented label="Photo" size="sm" stretch value={s.photo} onChange={(v) => canEdit && setStage(i, s.step, { photo: v })} options={MODES} />
															{s.photo !== 'off' ? <Input label="What to photograph" value={s.photoLabel} onChangeText={(v) => setStage(i, s.step, { photoLabel: v })} editable={canEdit} placeholder="e.g. The installed freezer and solar panel" /> : null}
															<Segmented label="Location (GPS)" size="sm" stretch value={s.location} onChange={(v) => canEdit && setStage(i, s.step, { location: v })} options={MODES} />
														</>
													) : null}
												</View>
											);
										})}
										{canEdit && t.stages.filter((s) => isCustomStep(s.step)).length < MAX_CUSTOM ? <Button title="Add a stage" variant="outline" size="sm" icon={<Plus size={16} color={colors.textPrimary} />} onPress={() => addStage(i)} /> : null}
										<Text tone="tertiary" size={12}>
											A stage of this task type’s own has a name, its process, and where it comes in the visit; the engineer sees the process, notes what they did and marks it done. Required location means the stage can’t be saved without the phone’s GPS. Skipped stages don’t show to the engineer.
										</Text>
									</View>
								) : null}
								<Toggle on={openCall === i} title="RMC troubleshooting call questions" sub={callSummary(t)} onPress={() => setOpenCall(openCall === i ? null : i)} />
								{openCall === i ? (
									<View style={{ gap: 10 }}>
										<Text tone="tertiary" size={12}>
											What the RMC asks the customer on the call before anyone is sent out. Required questions must be answered to record the call.
										</Text>
										{t.callFields.map((f, n) => (
											<View key={n} style={{ borderWidth: 1, borderColor: colors.border, borderRadius: 10, padding: 12, gap: 10 }}>
												<Input label={`Question ${n + 1}`} value={f.label} onChangeText={(v) => setQuestion(i, n, { label: v })} editable={canEdit} placeholder="e.g. Is the freezer powering on?" />
												<Select label="Answer" value={f.type} onChange={(v) => canEdit && setQuestion(i, n, { type: v as CallField['type'] })} options={FIELD_TYPES} />
												{f.type === 'choice' ? <Input label="Choices (separated by commas)" value={f.options.join(', ')} onChangeText={(v) => setQuestion(i, n, { options: v.split(',').map((o) => o.trimStart()) })} editable={canEdit} placeholder="e.g. Not cooling, Not powering on, Noisy, Other" /> : null}
												<View style={{ flexDirection: 'row', gap: 10, alignItems: 'center' }}>
													<View style={{ flex: 1 }}>
														<Tick label="Required" value={f.required} onChange={(on) => canEdit && setQuestion(i, n, { required: on })} />
													</View>
													{canEdit ? <Button title="Remove" variant="ghost" size="sm" onPress={() => set(i, { callFields: t.callFields.filter((_, m) => m !== n) })} /> : null}
												</View>
											</View>
										))}
										{canEdit && t.callFields.length < 20 ? <Button title="Add question" variant="outline" size="sm" icon={<Plus size={16} color={colors.textPrimary} />} onPress={() => set(i, { callFields: [...t.callFields, newQuestion()] })} /> : null}
									</View>
								) : null}
							</View>
						</Card>
					))
				)}
			</View>
		</Page>
	);
}
