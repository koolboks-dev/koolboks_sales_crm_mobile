import React, { useMemo, useState } from 'react';
import { Alert, Linking, Pressable, Share, Switch, View } from 'react-native';
import { ArrowDown, ArrowUp, Check, Copy, Download, ExternalLink, Link2, Plus, Trash2 } from 'lucide-react-native';
import { useCan, usePrivilege } from '@/contexts/PrivilegeContext';
import { useApiError } from '@/hooks/useApiError';
import { toastError, toastSuccess } from '@/lib/toast';
import { shareDownload } from '@/lib/exportSheet';
import { WEB_URL } from '@/config';
import { apiBaseUrl } from '@/utils/apiBase';
import { useAppSelector } from '@/store/store';
import { orgErrorMessage } from '@/store/services/orgApi';
import { useDeleteFormResponseMutation, useGetFormQuery, useGetFormResponsesQuery, useUpdateFormMutation, type CrmForm, type FormDepartment } from '@/store/services/formsApi';
import { DEPARTMENT_LABEL } from '@/utils/permissionModules';
import {
	ACCENTS,
	DEFAULT_CLOSED_MESSAGE,
	DEFAULT_CONFIRMATION,
	FIELD_LABEL,
	FIELD_TYPES,
	answerText,
	builderProblems,
	hasOptions,
	mayHaveOther,
	newField,
	newFieldId,
	optionCounts,
	scoredCells,
	syncCloze,
	type FormAccent,
	type FormField,
	type FormFieldType,
	type FormSettings,
	type FormStyle,
	type MatrixCell,
} from '@/utils/forms';
import { useTheme } from '@/theme/ThemeContext';
import Page from '@/components/shell/Page';
import { Card, EmptyState, Pager, ProgressBar, Segmented, Select, TextArea } from '@/components/ui/kit';
import Button from '@/components/ui/Button';
import DatePicker from '@/components/ui/DatePicker';
import Input from '@/components/ui/Input';
import Skeleton from '@/components/ui/Skeleton';
import Text from '@/components/ui/Text';
import ImagePreview, { type PreviewImage } from '@/components/ui/ImagePreview';

// The web's forms/FormBuilder on the phone: one form's questions, its settings and its responses.
// Changes are saved with Save; opening or closing it saves straight away.

export type FormTab = 'questions' | 'settings' | 'responses';

interface Draft {
	title: string;
	description: string;
	fields: FormField[];
	style: FormStyle;
	settings: FormSettings & { payoutClosure?: boolean };
	acceptingResponses: boolean;
	/** YYYY-MM-DD: takes responses until the end of that day (Lagos). */
	closesOn: string;
	showIn: FormDepartment[];
}

const toDraft = (f: CrmForm): Draft => ({
	title: f.title,
	description: f.description,
	fields: f.fields,
	style: f.style,
	settings: f.settings,
	acceptingResponses: f.acceptingResponses,
	closesOn: f.closesAt ? new Date(new Date(f.closesAt).getTime() + 3600000 - 1).toISOString().slice(0, 10) : '',
	showIn: [...(f.showIn ?? [])].sort(),
});
const closesAtOf = (ymd: string) => (ymd ? new Date(`${ymd}T23:59:59+01:00`).toISOString() : null);
const publicLink = (id: string) => `${WEB_URL}/f/${id}`;

type EditorProps = { id: string; tab: FormTab; onTab: (t: FormTab) => void; onBack: () => void };

export default function FormEditor(props: EditorProps) {
	const { data, isLoading, isError, error } = useGetFormQuery(props.id);
	useApiError(isError, error, "Couldn't load the form.");
	const form = data?.data;
	if (isError)
		return (
			<Page>
				<EmptyState title="This form isn't available" message="It may have been deleted, or it isn't shown in your department." action={<Button title="Back to forms" variant="outline" onPress={props.onBack} />} />
			</Page>
		);
	if (isLoading || !form)
		return (
			<Page>
				<View style={{ gap: 12 }}>
					<Skeleton style={{ height: 64 }} />
					<Skeleton style={{ height: 160 }} />
				</View>
			</Page>
		);
	// Keyed by the form: the draft starts from it once, and later reloads don't wipe unsaved edits.
	return <Editor key={form.id} form={form} {...props} />;
}

function Editor({ form, id, tab, onTab, onBack }: EditorProps & { form: CrmForm }) {
	const { colors } = useTheme();
	const can = useCan('forms');
	const [draft, setDraft] = useState<Draft>(() => toDraft(form));
	const [problems, setProblems] = useState<Record<string, string>>({});
	const [update, { isLoading: saving }] = useUpdateFormMutation();
	const saved = useMemo(() => JSON.stringify(toDraft(form)), [form]);
	const dirty = JSON.stringify(draft) !== saved;

	const set = <K extends keyof Draft>(k: K, v: Draft[K]) => setDraft((d) => ({ ...d, [k]: v }));
	const setFields = (fn: (f: FormField[]) => FormField[]) => setDraft((d) => ({ ...d, fields: fn(d.fields) }));
	const save = async () => {
		const p = builderProblems(draft.fields);
		if (!draft.title.trim()) p.__title = 'Give the form a title';
		setProblems(p);
		if (Object.keys(p).length) {
			onTab('questions');
			return toastError('Some questions need another look');
		}
		try {
			const r = await update({
				id,
				title: draft.title.trim(),
				description: draft.description,
				fields: draft.fields.map((f) => ({ ...f, options: f.options?.map((o) => o.trim()).filter(Boolean) })),
				style: draft.style,
				settings: draft.settings,
				acceptingResponses: draft.acceptingResponses,
				closesAt: closesAtOf(draft.closesOn),
				showIn: draft.showIn,
			}).unwrap();
			setDraft(toDraft(r.data));
			toastSuccess('Form saved');
		} catch (e) {
			toastError(orgErrorMessage(e));
		}
	};
	const toggleOpen = async (on: boolean) => {
		try {
			await update({ id, acceptingResponses: on }).unwrap();
			setDraft((d) => ({ ...d, acceptingResponses: on }));
			toastSuccess(on ? 'The form is taking responses' : 'The form is closed: no more responses');
		} catch (e) {
			toastError(orgErrorMessage(e));
		}
	};
	const leave = () =>
		dirty
			? Alert.alert('Leave without saving?', 'Your changes to this form are lost.', [
					{ text: 'Keep editing', style: 'cancel' },
					{ text: 'Leave', style: 'destructive', onPress: onBack },
				])
			: onBack();
	const share = () => void Share.share({ message: `${form.title}: ${publicLink(id)}`, url: publicLink(id) }).catch(() => toastError("The link couldn't be shared."));

	return (
		<Page>
			<View style={{ gap: 12 }}>
				<Button title="Back to forms" size="sm" variant="ghost" onPress={leave} style={{ alignSelf: 'flex-start' }} />
				<View style={{ gap: 2 }}>
					<Text weight="semibold" size={20}>
						{form.title}
					</Text>
					<Text size={13} style={{ color: form.open ? colors.success : colors.textTertiary }}>
						{form.open ? 'Taking responses' : 'Closed'} · {form.responseCount ?? 0} response{form.responseCount === 1 ? '' : 's'}
						{dirty ? ' · Unsaved changes' : ''}
					</Text>
				</View>
				{can.edit ? <Toggle label="Accepting responses" value={draft.acceptingResponses} onChange={(v) => void toggleOpen(v)} disabled={saving} /> : null}
				<View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
					<Button title="Share link" size="sm" variant="outline" icon={<Link2 size={14} color={colors.textPrimary} />} onPress={share} />
					<Button title="Open / preview" size="sm" variant="outline" icon={<ExternalLink size={14} color={colors.textPrimary} />} onPress={() => void Linking.openURL(publicLink(id))} />
					{can.edit && tab !== 'responses' ? <Button title="Save" size="sm" onPress={save} loading={saving} disabled={!dirty} /> : null}
				</View>
				<Segmented
					label="Form"
					stretch
					size="sm"
					value={tab}
					onChange={onTab}
					options={[
						{ value: 'questions', label: 'Questions' },
						{ value: 'settings', label: 'Settings' },
						{ value: 'responses', label: `Responses${form.responseCount ? ` (${form.responseCount})` : ''}` },
					]}
				/>
				{tab === 'questions' ? <Questions draft={draft} set={set} setFields={setFields} problems={problems} readOnly={!can.edit} /> : null}
				{tab === 'settings' ? <Settings draft={draft} set={set} readOnly={!can.edit} department={form.department} /> : null}
				{tab === 'responses' ? <Responses form={form} canDelete={can.delete} /> : null}
			</View>
		</Page>
	);
}

function Toggle({ label, about, value, onChange, disabled }: { label: string; about?: string; value: boolean; onChange: (v: boolean) => void; disabled?: boolean }) {
	const { colors } = useTheme();
	return (
		<View style={{ flexDirection: 'row', alignItems: 'center', gap: 12 }}>
			<View style={{ flex: 1 }}>
				<Text weight="medium" size={14}>
					{label}
				</Text>
				{about ? (
					<Text tone="tertiary" size={12}>
						{about}
					</Text>
				) : null}
			</View>
			<Switch value={value} onValueChange={onChange} disabled={disabled} accessibilityLabel={label} trackColor={{ true: colors.primary, false: colors.border }} />
		</View>
	);
}

const iconButton = (label: string, Icon: typeof Plus, onPress: () => void, color: string, disabled = false) => (
	<Pressable key={label} onPress={onPress} disabled={disabled} accessibilityRole="button" accessibilityLabel={label} hitSlop={6} style={{ padding: 6, opacity: disabled ? 0.35 : 1 }}>
		<Icon size={17} color={color} />
	</Pressable>
);

// --------------------------------------------------------------- questions

function Questions({ draft, set, setFields, problems, readOnly }: { draft: Draft; set: <K extends keyof Draft>(k: K, v: Draft[K]) => void; setFields: (fn: (f: FormField[]) => FormField[]) => void; problems: Record<string, string>; readOnly: boolean }) {
	const { colors } = useTheme();
	const [adding, setAdding] = useState<FormFieldType | ''>('');
	const move = (i: number, by: number) =>
		setFields((fs) => {
			const j = i + by;
			if (j < 0 || j >= fs.length) return fs;
			const next = [...fs];
			[next[i], next[j]] = [next[j]!, next[i]!];
			return next;
		});
	return (
		<View style={{ gap: 12 }}>
			<Card>
				<View style={{ height: 6, borderTopLeftRadius: 12, borderTopRightRadius: 12, backgroundColor: ACCENTS[draft.style.accentColor]?.fill ?? colors.brandOrange }} />
				<View style={{ padding: 14, gap: 12 }}>
					<Input label="Form title" required value={draft.title} onChangeText={(v) => set('title', v)} error={problems.__title} editable={!readOnly} />
					<TextArea label="Description" value={draft.description} onChangeText={(v) => set('description', v)} placeholder="What it's for, and anything people should know" rows={3} />
				</View>
			</Card>
			{draft.fields.length === 0 ? <EmptyState title="No questions yet" message="Add the first question below." /> : null}
			{draft.fields.map((f, i) => (
				<QuestionCard
					key={f.id}
					field={f}
					index={i}
					count={draft.fields.length}
					problem={problems[f.id]}
					readOnly={readOnly}
					onChange={(next) => setFields((fs) => fs.map((x, j) => (j === i ? next : x)))}
					onMove={(by) => move(i, by)}
					onCopy={() => setFields((fs) => [...fs.slice(0, i + 1), { ...f, id: newFieldId(f.type), label: f.label ? `${f.label} (copy)` : '' }, ...fs.slice(i + 1)])}
					onDelete={() => setFields((fs) => fs.filter((_, j) => j !== i))}
				/>
			))}
			{!readOnly ? (
				<View style={{ gap: 10, padding: 12, borderRadius: 12, borderWidth: 1, borderStyle: 'dashed', borderColor: colors.borderStrong }}>
					<Select label="Add a question" placeholder="Pick a kind of question" options={FIELD_TYPES.map((t) => ({ value: t.type, label: `${t.label} · ${t.about}` }))} value={adding} onChange={setAdding} />
					<Button
						title="Add"
						icon={<Plus size={16} color="#fff" />}
						disabled={!adding}
						onPress={() => {
							if (!adding) return;
							setFields((fs) => [...fs, newField(adding, draft.settings.requiredByDefault)]);
							setAdding('');
						}}
					/>
				</View>
			) : null}
		</View>
	);
}

const MATRIX_CELLS: { value: MatrixCell; label: string }[] = [
	{ value: 'one', label: 'One choice per row' },
	{ value: 'many', label: 'Many choices per row' },
	{ value: 'rating', label: 'A score from 1 to 5' },
	{ value: 'star', label: 'Stars' },
	{ value: 'dropdown', label: 'A dropdown per row' },
	{ value: 'grid', label: 'A number per cell' },
	{ value: 'text', label: 'Text per cell' },
];

function QuestionCard({ field: f, index, count, problem, readOnly, onChange, onMove, onCopy, onDelete }: { field: FormField; index: number; count: number; problem?: string; readOnly: boolean; onChange: (f: FormField) => void; onMove: (by: number) => void; onCopy: () => void; onDelete: () => void }) {
	const { colors } = useTheme();
	const set = <K extends keyof FormField>(k: K, v: FormField[K]) => onChange({ ...f, [k]: v });
	const changeType = (type: FormFieldType) => {
		const next: FormField = { ...newField(type, f.required), id: f.id, label: f.label, helpText: f.helpText };
		if (hasOptions(type) && hasOptions(f.type)) {
			next.options = f.options;
			if (mayHaveOther(type)) next.allowOther = f.allowOther;
		}
		onChange(next);
	};
	const isSection = f.type === 'section';
	const kinds = FIELD_TYPES.some((t) => t.type === f.type) ? FIELD_TYPES : [...FIELD_TYPES, { type: f.type, label: FIELD_LABEL[f.type], about: '' }];
	const num = (v: number | undefined) => (v == null ? '' : String(v));
	return (
		<View accessibilityLabel={`Question ${index + 1}`} style={{ borderWidth: 1, borderLeftWidth: isSection ? 4 : 1, borderRadius: 12, borderColor: problem ? colors.error : colors.border, borderLeftColor: isSection ? colors.brandOrange : problem ? colors.error : colors.border, backgroundColor: colors.surface }}>
			<View style={{ padding: 14, gap: 12 }}>
				<Input label={isSection ? 'Section title' : 'Question'} value={f.label} onChangeText={(v) => set('label', v)} required={!isSection} editable={!readOnly} />
				{!readOnly ? <Select label="Kind" options={kinds.map((t) => ({ value: t.type, label: t.label }))} value={f.type} onChange={changeType} /> : null}
				{isSection ? (
					<TextArea label="Under the title" value={f.sectionSubtitle ?? ''} onChangeText={(v) => set('sectionSubtitle', v)} rows={2} />
				) : (
					<Input label="Help text" value={f.helpText ?? ''} onChangeText={(v) => set('helpText', v)} placeholder="Shown under the question (optional)" editable={!readOnly} />
				)}
				{f.type === 'rating' ? (
					<>
						<Select label="Scores" options={[{ value: '5', label: '1 to 5' }, { value: '10', label: '0 to 10' }]} value={String(f.scale ?? 5)} onChange={(v) => set('scale', v === '10' ? 10 : 5)} />
						<Input label="Lowest means" value={f.low ?? ''} onChangeText={(v) => set('low', v)} placeholder="e.g. Not at all" editable={!readOnly} />
						<Input label="Highest means" value={f.high ?? ''} onChangeText={(v) => set('high', v)} placeholder="e.g. Very" editable={!readOnly} />
						<Toggle label="Show as stars" value={f.look === 'star'} onChange={(v) => set('look', v ? 'star' : undefined)} disabled={readOnly} />
					</>
				) : null}
				{f.type === 'slider' ? (
					<>
						<View style={{ flexDirection: 'row', gap: 8 }}>
							{(
								[
									['Lowest', 'min'],
									['Highest', 'max'],
									['Step', 'step'],
								] as const
							).map(([l, k]) => (
								<View key={k} style={{ flex: 1 }}>
									<Input label={l} keyboardType="numeric" value={num(f[k])} onChangeText={(v) => set(k, v === '' ? undefined : Number(v))} editable={!readOnly} />
								</View>
							))}
						</View>
						<Input label="Lowest means" value={f.low ?? ''} onChangeText={(v) => set('low', v)} editable={!readOnly} />
						<Input label="Highest means" value={f.high ?? ''} onChangeText={(v) => set('high', v)} editable={!readOnly} />
					</>
				) : null}
				{f.type === 'sum' ? <Input label="They add up to" keyboardType="numeric" value={String(f.total ?? 100)} onChangeText={(v) => set('total', Number(v) || 0)} editable={!readOnly} /> : null}
				{f.type === 'matrix' ? (
					<Select
						label="Answers"
						options={MATRIX_CELLS}
						value={f.cell ?? 'one'}
						onChange={(cell) => onChange({ ...f, cell, columns: scoredCells(cell) ? ['1', '2', '3', '4', '5'] : scoredCells(f.cell) ? ['Column 1', 'Column 2', 'Column 3'] : f.columns })}
					/>
				) : null}
				{f.type === 'imagechoice' ? <Toggle label="Let people pick more than one" value={Boolean(f.many)} onChange={(v) => set('many', v || undefined)} disabled={readOnly} /> : null}
				{f.type === 'multitext' || f.type === 'matrix' ? <Lines label={f.type === 'multitext' ? 'Boxes' : 'Rows'} word={f.type === 'multitext' ? 'Box' : 'Row'} lines={f.rows ?? []} onChange={(v) => set('rows', v)} readOnly={readOnly} /> : null}
				{f.type === 'matrix' && !scoredCells(f.cell) ? <Lines label="Columns" word="Column" lines={f.columns ?? []} onChange={(v) => set('columns', v)} readOnly={readOnly} /> : null}
				{hasOptions(f.type) ? (
					<>
						<Lines label="Options" word="Option" lines={f.options ?? []} onChange={(o) => set('options', o)} readOnly={readOnly} />
						{f.allowOther ? (
							<View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
								<Text tone="secondary" size={13} style={{ flex: 1, borderWidth: 1, borderStyle: 'dashed', borderColor: colors.borderStrong, borderRadius: 8, padding: 10 }}>
									Other: people type their own answer
								</Text>
								{!readOnly ? iconButton('Remove "Other"', Trash2, () => set('allowOther', undefined), colors.textSecondary) : null}
							</View>
						) : !readOnly && mayHaveOther(f.type) ? (
							<Button title='Add "Other"' size="sm" variant="ghost" onPress={() => set('allowOther', true)} style={{ alignSelf: 'flex-start' }} />
						) : null}
					</>
				) : null}
				{f.type === 'cloze' ? (
					<>
						<TextArea label="Paragraph" value={f.clozeTemplate ?? ''} onChangeText={(v) => onChange(syncCloze({ ...f, clozeTemplate: v }))} rows={3} placeholder="I, {{name}}, received {{product}} on {{date}}." />
						<Text tone="tertiary" size={12}>
							Put each blank in double braces, like {'{{name}}'}. Each blank becomes its own box.
						</Text>
						{(f.clozeVariables ?? []).map((v, j) => (
							<View key={v.key} style={{ flexDirection: 'row', gap: 8 }}>
								<View style={{ flex: 1 }}>
									<Input label={`Blank "${v.key}"`} value={v.label} onChangeText={(x) => set('clozeVariables', (f.clozeVariables ?? []).map((y, k) => (k === j ? { ...y, label: x } : y)))} editable={!readOnly} />
								</View>
								<Select
									style={{ width: 120 }}
									label="Answer"
									options={[
										{ value: 'text', label: 'Text' },
										{ value: 'number', label: 'Number' },
										{ value: 'date', label: 'Date' },
									]}
									value={v.type ?? 'text'}
									onChange={(x) => set('clozeVariables', (f.clozeVariables ?? []).map((y, k) => (k === j ? { ...y, type: x as 'text' | 'number' | 'date' } : y)))}
								/>
							</View>
						))}
					</>
				) : null}
				{problem ? (
					<Text size={13} style={{ color: colors.error }} accessibilityRole="alert">
						{problem}
					</Text>
				) : null}
			</View>
			<View style={{ flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', gap: 4, borderTopWidth: 1, borderTopColor: colors.border, paddingHorizontal: 10, paddingVertical: 6 }}>
				<Text tone="tertiary" size={12} style={{ flex: 1 }}>
					{index + 1} · {FIELD_LABEL[f.type]}
				</Text>
				{!readOnly ? (
					<>
						{!isSection ? (
							<View style={{ flexDirection: 'row', alignItems: 'center', gap: 4 }}>
								<Text tone="secondary" size={12}>
									Required
								</Text>
								<Switch value={Boolean(f.required)} onValueChange={(v) => set('required', v)} accessibilityLabel="Required" trackColor={{ true: colors.primary, false: colors.border }} />
							</View>
						) : null}
						{iconButton('Move up', ArrowUp, () => onMove(-1), colors.textSecondary, index === 0)}
						{iconButton('Move down', ArrowDown, () => onMove(1), colors.textSecondary, index === count - 1)}
						{iconButton('Duplicate', Copy, onCopy, colors.textSecondary)}
						{iconButton('Delete', Trash2, onDelete, colors.error)}
					</>
				) : null}
			</View>
		</View>
	);
}

/** A choice question's options, a matrix's rows or columns, or several boxes' names. */
function Lines({ label, word, lines, onChange, readOnly }: { label: string; word: string; lines: string[]; onChange: (v: string[]) => void; readOnly: boolean }) {
	const { colors } = useTheme();
	return (
		<View style={{ gap: 8 }}>
			<Text weight="medium" size={13}>
				{label}
			</Text>
			{lines.map((l, i) => (
				<View key={i} style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
					<View style={{ flex: 1 }}>
						<Input value={l} onChangeText={(v) => onChange(lines.map((x, j) => (j === i ? v : x)))} placeholder={`${word} ${i + 1}`} editable={!readOnly} accessibilityLabel={`${word} ${i + 1}`} />
					</View>
					{!readOnly ? iconButton(`Remove ${word.toLowerCase()} ${i + 1}`, Trash2, () => onChange(lines.filter((_, j) => j !== i)), colors.textSecondary, lines.length <= 1) : null}
				</View>
			))}
			{!readOnly ? <Button title={`Add ${word.toLowerCase()}`} size="sm" variant="ghost" onPress={() => onChange([...lines, `${word} ${lines.length + 1}`])} style={{ alignSelf: 'flex-start' }} /> : null}
		</View>
	);
}

// ---------------------------------------------------------------- settings

const SHOW_IN: FormDepartment[] = ['SALES', 'AFTER_SALES', 'CUSTOMER_SUCCESS', 'REPOSSESSION'];

function Settings({ draft, set, readOnly, department }: { draft: Draft; set: <K extends keyof Draft>(k: K, v: Draft[K]) => void; readOnly: boolean; department: string | null }) {
	const { colors } = useTheme();
	const { departments, seesAllDepartments } = usePrivilege();
	const s = draft.settings;
	const setS = <K extends keyof Draft['settings']>(k: K, v: Draft['settings'][K]) => set('settings', { ...s, [k]: v });
	const setStyle = <K extends keyof FormStyle>(k: K, v: FormStyle[K]) => set('style', { ...draft.style, [k]: v });
	// Today in Lagos, for the earliest closing date.
	const [today] = useState(() => new Date(Date.now() + 3600000).toISOString().slice(0, 10));
	const mine = (c: FormDepartment) => seesAllDepartments || departments.some((d) => d.code === c);
	const shown = SHOW_IN.filter((c) => mine(c) || draft.showIn.includes(c));
	const reach = [department, ...draft.showIn];
	return (
		<View style={{ gap: 12 }}>
			<Card title="Show in departments">
				<View style={{ padding: 14, gap: 10 }}>
					<Text tone="secondary" size={13}>
						It’s always in Forms for you. Tick a department to also list it, with its responses, in that department’s Forms tab, for its people with Forms access.
					</Text>
					{shown.length === 0 ? (
						<Text tone="tertiary" size={13}>
							You’re not in a department yet, so it stays here.
						</Text>
					) : (
						<View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
							{shown.map((c) => {
								const on = draft.showIn.includes(c);
								const locked = readOnly || !mine(c);
								return (
									<Pressable
										key={c}
										disabled={locked}
										onPress={() => set('showIn', on ? draft.showIn.filter((x) => x !== c) : [...draft.showIn, c].sort())}
										accessibilityRole="checkbox"
										accessibilityState={{ checked: on, disabled: locked }}
										style={{ flexDirection: 'row', alignItems: 'center', gap: 6, paddingHorizontal: 12, paddingVertical: 7, borderRadius: 999, borderWidth: 1, opacity: locked ? 0.6 : 1, borderColor: on ? colors.brandOrange : colors.border, backgroundColor: on ? colors.brandOrangeSoft : 'transparent' }}
									>
										<View style={{ width: 16, height: 16, borderRadius: 4, borderWidth: 1, alignItems: 'center', justifyContent: 'center', borderColor: on ? colors.brandOrange : colors.borderStrong, backgroundColor: on ? colors.brandOrange : 'transparent' }}>{on ? <Check size={12} color="#fff" strokeWidth={3} /> : null}</View>
										<Text weight="medium" size={13} style={{ color: on ? colors.brandOrangeText : colors.textSecondary }}>
											{DEPARTMENT_LABEL[c]}
										</Text>
									</Pressable>
								);
							})}
						</View>
					)}
				</View>
			</Card>
			<Card title="Responses">
				<View style={{ padding: 14, gap: 14 }}>
					<Toggle label="Accepting responses" about="Off: the link shows the closed message instead of the questions." value={draft.acceptingResponses} onChange={(v) => set('acceptingResponses', v)} disabled={readOnly} />
					<DatePicker label="Close automatically after" value={draft.closesOn} onChange={(v) => set('closesOn', v ?? '')} min={today} placeholder="Never" />
					{draft.closesOn && !readOnly ? <Button title="Clear the closing date" size="sm" variant="ghost" onPress={() => set('closesOn', '')} style={{ alignSelf: 'flex-start' }} /> : null}
					<Toggle label="Collect email addresses" about="People must give their email to send it." value={s.collectEmails === 'responder'} onChange={(v) => setS('collectEmails', v ? 'responder' : 'none')} disabled={readOnly} />
					<Toggle label={'Show "Submit another response"'} about="After sending, people can fill it in again." value={s.showSubmitAnother} onChange={(v) => setS('showSubmitAnother', v)} disabled={readOnly} />
					{reach.some((c) => c === 'AFTER_SALES' || c === 'CUSTOMER_SUCCESS') ? (
						<Toggle
							label="Send responses to the Escalation sheet"
							about={'Each response drops in as a new row on the Escalation sheet Customer Success and After Sales share. Questions match the columns by name; a new question becomes a new column.'}
							value={Boolean(s.escalation)}
							onChange={(v) => setS('escalation', v)}
							disabled={readOnly}
						/>
					) : null}
					{reach.includes('CREDIT') ? (
						<Toggle label="Send responses to Debit Mandates as payout closure requests" about="Credit → Payout closure → New request opens this form; each response becomes a cancellation request and a row on the Payout closure sheet." value={Boolean(s.payoutClosure)} onChange={(v) => setS('payoutClosure', v)} disabled={readOnly} />
					) : null}
					<TextArea label="Thank-you message" value={s.confirmationMessage} onChangeText={(v) => setS('confirmationMessage', v)} placeholder={DEFAULT_CONFIRMATION} rows={2} />
					<TextArea label="Message while it's closed" value={s.closedMessage} onChangeText={(v) => setS('closedMessage', v)} placeholder={DEFAULT_CLOSED_MESSAGE} rows={2} />
				</View>
			</Card>
			<Card title="Questions">
				<View style={{ padding: 14, gap: 14 }}>
					<Toggle label="Show a progress bar" about="How much of the form they have filled in." value={s.showProgressBar} onChange={(v) => setS('showProgressBar', v)} disabled={readOnly} />
					<Toggle label="Shuffle the questions" about="A different order for each person (sections keep their questions)." value={s.shuffleQuestions} onChange={(v) => setS('shuffleQuestions', v)} disabled={readOnly} />
					<Toggle label="New questions are required" about="Questions you add start as required." value={s.requiredByDefault} onChange={(v) => setS('requiredByDefault', v)} disabled={readOnly} />
				</View>
			</Card>
			<Card title="Look">
				<View style={{ padding: 14, gap: 12 }}>
					<Select label="Colour" options={(Object.keys(ACCENTS) as FormAccent[]).map((k) => ({ value: k, label: ACCENTS[k].label }))} value={draft.style.accentColor} onChange={(v) => !readOnly && setStyle('accentColor', v)} />
					<Select
						label="Background"
						options={[
							{ value: 'none', label: 'Plain' },
							{ value: 'subtle-blue', label: 'Soft blue' },
							{ value: 'subtle-emerald', label: 'Soft green' },
							{ value: 'subtle-purple', label: 'Soft purple' },
							{ value: 'subtle-amber', label: 'Soft amber' },
							{ value: 'mesh', label: 'Orange and blue glow' },
						]}
						value={draft.style.backgroundGradient}
						onChange={(v) => !readOnly && setStyle('backgroundGradient', v as FormStyle['backgroundGradient'])}
					/>
					<Select
						label="Spacing"
						options={[
							{ value: 'compact', label: 'Compact' },
							{ value: 'normal', label: 'Normal' },
							{ value: 'spacious', label: 'Spacious' },
						]}
						value={draft.style.density}
						onChange={(v) => !readOnly && setStyle('density', v as FormStyle['density'])}
					/>
					<Input label="Banner label" value={draft.style.bannerTitle ?? ''} onChangeText={(v) => setStyle('bannerTitle', v)} placeholder="e.g. KOOLBOKS AFTER SALES" editable={!readOnly} />
				</View>
			</Card>
		</View>
	);
}

// --------------------------------------------------------------- responses

const PAGE = 20;

/** The responses, newest first: a summary of the choice questions, each response's answers, download, delete. */
function Responses({ form, canDelete }: { form: CrmForm; canDelete: boolean }) {
	const { colors } = useTheme();
	const token = useAppSelector((s) => s.auth.token);
	const [page, setPage] = useState(1);
	const { data, isLoading, isFetching, isError, error, refetch } = useGetFormResponsesQuery({ id: form.id, page, limit: PAGE });
	useApiError(isError, error, "Couldn't load the responses.");
	const all = useGetFormResponsesQuery({ id: form.id, page: 1, limit: 500 }).data?.data ?? [];
	const [remove] = useDeleteFormResponseMutation();
	const [exporting, setExporting] = useState<'xlsx' | 'csv' | null>(null);
	const [preview, setPreview] = useState<{ images: PreviewImage[]; at: number } | null>(null);
	const abs = (url: string) => (url.startsWith('http') ? url : `${apiBaseUrl()}${url}`);
	// Every picture uploaded in the responses on this page, for Previous / Next in the preview.
	const pictures: PreviewImage[] = (data?.data ?? []).flatMap((r) => Object.values(r.files ?? {}).filter((x) => x.url && /\.(jpe?g|png|webp|gif|heic)$/i.test(x.name)).map((x) => ({ url: abs(x.url!), label: x.name })));
	const rows = data?.data ?? [];
	const questions = form.fields.filter((f) => f.type !== 'section');
	const choices = questions.filter((f) => f.type === 'radio' || f.type === 'dropdown' || f.type === 'checkboxes');
	const download = async (format: 'xlsx' | 'csv') => {
		setExporting(format);
		try {
			const safe = form.title.replace(/[^\w\- ]+/g, '').trim() || 'responses';
			await shareDownload(`${apiBaseUrl()}/api/v1/forms/${form.id}/responses/export?format=${format}`, token, `${safe}.${format}`);
		} catch (e) {
			toastError(e instanceof Error ? e.message : "Couldn't download the responses.");
		} finally {
			setExporting(null);
		}
	};
	const del = (responseId: string) =>
		Alert.alert('Delete this response?', 'Its answers, photos and signatures are deleted. This can’t be undone.', [
			{ text: 'Cancel', style: 'cancel' },
			{
				text: 'Delete',
				style: 'destructive',
				onPress: async () => {
					try {
						await remove({ id: form.id, responseId }).unwrap();
						toastSuccess('Response deleted');
					} catch (e) {
						toastError(orgErrorMessage(e));
					}
				},
			},
		]);
	if (isError) return <EmptyState title="Responses aren't available" message="Check your connection and try again." action={<Button title="Try again" variant="outline" onPress={() => refetch()} />} />;
	if (isLoading) return <Skeleton style={{ height: 160 }} />;
	if (!rows.length) return <EmptyState title="No responses yet" message="Share the form's link: answers show here as they come in." />;
	return (
		<View style={{ gap: 12, opacity: isFetching ? 0.7 : 1 }}>
			<View style={{ flexDirection: 'row', gap: 8 }}>
				<Button title="Excel" size="sm" variant="outline" icon={<Download size={14} color={colors.textPrimary} />} loading={exporting === 'xlsx'} onPress={() => void download('xlsx')} style={{ flex: 1 }} />
				<Button title="CSV" size="sm" variant="outline" icon={<Download size={14} color={colors.textPrimary} />} loading={exporting === 'csv'} onPress={() => void download('csv')} style={{ flex: 1 }} />
			</View>
			{choices.length && all.length ? (
				<Card title="Summary">
					<View style={{ padding: 14, gap: 14 }}>
						{choices.map((f) => {
							const c = optionCounts(
								f,
								all.map((r) => r.answers),
							);
							const total = c.values.reduce((a, b) => a + b, 0);
							return (
								<View key={f.id} style={{ gap: 6 }}>
									<Text weight="medium" size={13}>
										{f.label}
									</Text>
									{c.labels.map((l, i) => (
										<View key={l} style={{ gap: 2 }}>
											<View style={{ flexDirection: 'row', justifyContent: 'space-between' }}>
												<Text size={12}>{l}</Text>
												<Text tone="tertiary" size={12}>
													{c.values[i]}
												</Text>
											</View>
											<ProgressBar pct={total ? (c.values[i]! / total) * 100 : 0} color={colors.brandOrange} label={l} />
										</View>
									))}
								</View>
							);
						})}
					</View>
				</Card>
			) : null}
			{rows.map((r) => (
				<Card key={r.id}>
					<View style={{ padding: 14, gap: 8 }}>
						<View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
							<Text weight="semibold" size={13} style={{ flex: 1 }}>
								{[r.submitterName, r.submitterEmail].filter(Boolean).join(' · ') || 'Anonymous'}
								<Text tone="tertiary" size={12}>{` · ${new Date(r.submittedAt).toLocaleString('en-NG', { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit', timeZone: 'Africa/Lagos' })}`}</Text>
							</Text>
							{canDelete ? iconButton('Delete this response', Trash2, () => del(r.id), colors.error) : null}
						</View>
						{questions.map((f) => {
							const text = answerText(f, r.answers);
							const said = JSON.stringify(r.answers[f.id] ?? '');
							const files = Object.entries(r.files ?? {}).filter(([uploadId, x]) => x.url && said.includes(uploadId)).map(([, x]) => x);
							return (
								<View key={f.id} style={{ gap: 1 }}>
									<Text tone="tertiary" size={12}>
										{f.label || FIELD_LABEL[f.type]}
									</Text>
									<Text size={13}>{text || '—'}</Text>
									{files.map((x) => (
										<Text key={x.name} size={12} style={{ color: colors.brandOrangeText }} onPress={() => (/\.(jpe?g|png|webp|gif|heic)$/i.test(x.name) ? setPreview({ images: pictures, at: Math.max(0, pictures.findIndex((p) => p.label === x.name)) }) : void Linking.openURL(abs(x.url!)))} accessibilityRole="link">
											Open {x.name}
										</Text>
									))}
								</View>
							);
						})}
					</View>
				</Card>
			))}
			<ImagePreview images={preview?.images ?? []} index={preview ? preview.at : null} onClose={() => setPreview(null)} />
			{(data?.pagination.totalPages ?? 1) > 1 ? <Pager page={page} pages={data!.pagination.totalPages} onChange={setPage} /> : null}
		</View>
	);
}
