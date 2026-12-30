import React from 'react';
import { Pressable, View } from 'react-native';
import { Check, Plus, Trash } from 'lucide-react-native';
import { useGetListItemsQuery, type AssessedPosition } from '@/store/services/listsApi';
import type { ActionInput, ManagerAction } from '@/store/services/managerApi';
import { shortDay } from '@/utils/fieldActivity';
import { useTheme } from '@/theme/ThemeContext';
import { RADIUS } from '@/theme/tokens';
import Text from '@/components/ui/Text';
import Input from '@/components/ui/Input';
import DatePicker from '@/components/ui/DatePicker';
import { Card, Select } from '@/components/ui/kit';

// The web's components/features/manager/ManagerUi.tsx: pieces shared by the
// coaching and meeting forms and the team check-in.

export const scoreColor = (n: number, max = 5) => (n / max <= 0.4 ? '#DC3545' : n / max <= 0.6 ? '#FD7E14' : '#6C8B7D');

/** A 1–5 score picker. */
export function ScorePicker({ value, onChange, label, max = 5 }: { value: number | null; onChange: (v: number | null) => void; label: string; max?: number }) {
	const { colors } = useTheme();
	return (
		<View accessibilityRole="radiogroup" accessibilityLabel={label} style={{ flexDirection: 'row', gap: 6 }}>
			{Array.from({ length: max }, (_, i) => i + 1).map((n) => {
				const on = value === n;
				return (
					<Pressable key={n} onPress={() => onChange(on ? null : n)} accessibilityRole="radio" accessibilityState={{ checked: on }} accessibilityLabel={`${n}`} style={{ width: 40, height: 40, borderRadius: RADIUS - 4, borderWidth: 1, borderColor: colors.border, alignItems: 'center', justifyContent: 'center', backgroundColor: on ? scoreColor(n, max) : colors.surface }}>
						<Text weight="semibold" size={14} style={{ color: on ? '#FFFFFF' : colors.textSecondary }}>
							{n}
						</Text>
					</Pressable>
				);
			})}
		</View>
	);
}

/** A score badge (e.g. on a list). */
export function ScoreBadge({ score }: { score: number | null }) {
	if (score == null) return null;
	return (
		<View style={{ paddingHorizontal: 8, paddingVertical: 1, borderRadius: 999, backgroundColor: scoreColor(Math.round(score)) }}>
			<Text weight="semibold" size={12} style={{ color: '#FFFFFF' }}>
				{score.toFixed(1)}
			</Text>
		</View>
	);
}

/** Scores being entered: criterion id → 1–5 (or not scored) and a comment. */
export type ScoreDraft = Record<string, { score: number | null; comment: string }>;

/** The scored criteria, ready for the API. */
export const toScores = (scores: ScoreDraft) =>
	Object.entries(scores)
		.filter(([, v]) => v.score != null)
		.map(([criterionId, v]) => ({ criterionId, score: v.score!, comment: v.comment.trim() || undefined }));

/** The quality assessment of the person worked with or observed: 1–5 against their position's checklist. */
export function QualityAssessment({ position, positionLabel, scores, onChange, hint }: { position: string; positionLabel: string; scores: ScoreDraft; onChange: (next: ScoreDraft) => void; hint?: string }) {
	const { colors } = useTheme();
	const { data, isLoading } = useGetListItemsQuery({ list: 'assessment-criteria', position: position as AssessedPosition });
	const criteria = data?.data ?? [];
	const set = (id: string, patch: Partial<{ score: number | null; comment: string }>) => onChange({ ...scores, [id]: { score: scores[id]?.score ?? null, comment: scores[id]?.comment ?? '', ...patch } });
	return (
		<Card title={`Quality assessment: ${positionLabel}`} padded>
			<View style={{ gap: 16 }}>
				{hint ? (
					<Text tone="tertiary" size={12}>
						{hint}
					</Text>
				) : null}
				{isLoading ? null : criteria.length === 0 ? (
					<Text tone="secondary" size={13}>
						There&apos;s no checklist for a {positionLabel} yet. Add criteria in Settings → Lists → Assessment criteria, or describe how it went below.
					</Text>
				) : (
					criteria.map((c, i) => (
						<View key={c.id} style={{ gap: 8, paddingTop: i ? 12 : 0, borderTopWidth: i ? 1 : 0, borderTopColor: colors.border }}>
							<View>
								<Text weight="medium" size={14}>
									{c.name}
								</Text>
								{c.description ? (
									<Text tone="tertiary" size={12}>
										{c.description}
									</Text>
								) : null}
							</View>
							<ScorePicker label={c.name} value={scores[c.id]?.score ?? null} onChange={(v) => set(c.id, { score: v })} />
							{scores[c.id]?.score != null ? <Input label="Comment" value={scores[c.id]!.comment} onChangeText={(v) => set(c.id, { comment: v })} placeholder="Optional" /> : null}
						</View>
					))
				)}
			</View>
		</Card>
	);
}

export interface ActionDraft extends ActionInput {
	key: number;
}
let nextKey = 1;
export const newAction = (ownerId: string): ActionDraft => ({ key: nextKey++, description: '', ownerId, dueDate: '' });

/** Drafts to the API body (blank rows dropped). */
export const toActions = (drafts: ActionDraft[]): ActionInput[] => drafts.filter((a) => a.description.trim() && a.ownerId).map((a) => ({ description: a.description.trim(), ownerId: a.ownerId, dueDate: a.dueDate || undefined }));

/** Agreed actions: what, who owns it, by when. */
export function ActionsEditor({ value, onChange, owners, today }: { value: ActionDraft[]; onChange: (next: ActionDraft[]) => void; owners: { value: string; label: string }[]; today: string }) {
	const { colors } = useTheme();
	const set = (key: number, patch: Partial<ActionDraft>) => onChange(value.map((a) => (a.key === key ? { ...a, ...patch } : a)));
	return (
		<View style={{ gap: 12 }}>
			{value.length === 0 ? (
				<Text tone="tertiary" size={13}>
					None yet.
				</Text>
			) : null}
			{value.map((a) => (
				<View key={a.key} style={{ gap: 10, padding: 12, borderRadius: RADIUS, borderWidth: 1, borderColor: colors.border }}>
					<Input label="What" value={a.description} onChangeText={(v) => set(a.key, { description: v })} placeholder="e.g. Ask for the order on every visit" />
					<Select label="Owner" options={owners} value={a.ownerId} onChange={(v) => set(a.key, { ownerId: v })} />
					<DatePicker
						label="By"
						value={a.dueDate ?? ''}
						min={today}
						onChange={(v) => set(a.key, { dueDate: v ?? '' })}
						placeholder="No due date"
						quickPicks={[
							['Tomorrow', 1],
							['In a week', 7],
							['In 2 weeks', 14],
						]}
					/>
					<Pressable onPress={() => onChange(value.filter((x) => x.key !== a.key))} accessibilityRole="button" style={{ flexDirection: 'row', alignItems: 'center', gap: 6, alignSelf: 'flex-start' }}>
						<Trash size={14} color={colors.error} />
						<Text tone="error" size={13}>
							Remove
						</Text>
					</Pressable>
				</View>
			))}
			<Pressable onPress={() => onChange([...value, newAction(owners[0]?.value ?? '')])} accessibilityRole="button" style={{ flexDirection: 'row', alignItems: 'center', gap: 6, alignSelf: 'flex-start' }}>
				<Plus size={16} color={colors.brandOrangeText} />
				<Text tone="orange" weight="medium" size={14}>
					Add an action
				</Text>
			</Pressable>
		</View>
	);
}

/** A list of actions with a tick for the owner or manager. */
export function ActionList({ actions, today, onToggle }: { actions: ManagerAction[]; today: string; onToggle?: (a: ManagerAction, done: boolean) => void }) {
	const { colors } = useTheme();
	if (!actions.length)
		return (
			<Text tone="tertiary" size={13}>
				No actions.
			</Text>
		);
	return (
		<View style={{ gap: 10 }}>
			{actions.map((a) => {
				const late = !a.done && a.dueDate && a.dueDate < today;
				return (
					<Pressable key={a.id} disabled={!onToggle} onPress={() => onToggle?.(a, !a.done)} accessibilityRole={onToggle ? 'checkbox' : undefined} accessibilityState={{ checked: a.done }} style={{ flexDirection: 'row', gap: 12, alignItems: 'flex-start' }}>
						{onToggle ? (
							<View style={{ width: 20, height: 20, marginTop: 1, borderRadius: 4, borderWidth: 1.5, borderColor: a.done ? colors.primary : colors.borderStrong, backgroundColor: a.done ? colors.primary : 'transparent', alignItems: 'center', justifyContent: 'center' }}>
								{a.done ? <Check size={13} color={colors.onPrimary} strokeWidth={3} /> : null}
							</View>
						) : null}
						<View style={{ flex: 1, opacity: a.done ? 0.6 : 1 }}>
							<Text size={14} style={{ textDecorationLine: a.done ? 'line-through' : 'none' }}>
								{a.description}
							</Text>
							<Text size={12} style={{ color: late ? colors.error : colors.textTertiary }}>
								{a.owner.name}
								{a.dueDate ? ` · by ${shortDay(a.dueDate)}` : ''}
								{late ? ' · overdue' : ''}
							</Text>
						</View>
					</Pressable>
				);
			})}
		</View>
	);
}
