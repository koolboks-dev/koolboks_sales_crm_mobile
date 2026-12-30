import React, { useState } from 'react';
import { Pressable, View } from 'react-native';
import { router, type Href } from 'expo-router';
import { Check } from 'lucide-react-native';
import { apiMessage, MOODS, useAnswerMoodMutation, useClosePollMutation, useGetMyMoodQuery, useGetOnboardingQuery, useGetPollsQuery, useHideOnboardingMutation, useTickOnboardingMutation, useVotePollMutation, type Poll } from '@/store/services/teamApi';
import { toastError, toastSuccess } from '@/lib/toast';
import { useTheme } from '@/theme/ThemeContext';
import { Card, ProgressBar, TextArea } from '@/components/ui/kit';
import Button from '@/components/ui/Button';
import Text from '@/components/ui/Text';

/**
 * On home pages (web: components/features/team/TeamHighlights): the newcomer's checklist, polls to
 * vote on, and (late in the week) the mood check. Each hides itself when there's nothing.
 */
export default function TeamHighlights() {
	return (
		<>
			<OnboardingCard />
			<PollsWaiting />
			<MoodAsk />
		</>
	);
}

/** The newcomer's first-weeks checklist (only for people who joined in the last 30 days). */
export function OnboardingCard() {
	const { colors } = useTheme();
	const ob = useGetOnboardingQuery().data?.data;
	const [tick] = useTickOnboardingMutation();
	const [hide] = useHideOnboardingMutation();
	if (!ob) return null;
	const all = ob.done === ob.total;
	const toggle = async (key: string, done: boolean) => {
		try {
			await tick({ key, done }).unwrap();
		} catch (e) {
			toastError(apiMessage(e, 'Couldn’t save that. Try again.'));
		}
	};
	return (
		<Card title={all ? '🎉 You’re all set' : '🎒 Your first weeks'} aside={<Text tone="tertiary" size={12}>{`${ob.done} of ${ob.total}`}</Text>}>
			<View style={{ padding: 16, gap: 10 }}>
				<ProgressBar pct={ob.total ? (ob.done / ob.total) * 100 : 0} color={colors.brandOrange} label="Checklist done" />
				{ob.items.map((i) => (
					<View key={i.key} style={{ flexDirection: 'row', alignItems: 'flex-start', gap: 10 }}>
						<Pressable
							onPress={() => (!i.auto ? void toggle(i.key, !i.done) : undefined)}
							disabled={i.auto}
							accessibilityRole="checkbox"
							accessibilityState={{ checked: i.done, disabled: i.auto }}
							accessibilityLabel={i.done ? `Untick ${i.label}` : `Tick ${i.label}`}
							hitSlop={8}
							style={{ marginTop: 1, width: 22, height: 22, borderRadius: 11, borderWidth: 1, alignItems: 'center', justifyContent: 'center', borderColor: i.done ? colors.brandOrange : colors.border, backgroundColor: i.done ? colors.brandOrange : 'transparent' }}
						>
							{i.done ? <Check size={14} color="#fff" /> : null}
						</Pressable>
						<View style={{ flex: 1 }}>
							<Text
								size={14}
								style={i.done ? { textDecorationLine: 'line-through' } : i.link ? { color: colors.brandOrangeText } : undefined}
								onPress={i.link && !i.done ? () => router.push(i.link as Href) : undefined}
							>
								{i.label}
							</Text>
							{!i.done ? (
								<Text tone="tertiary" size={12}>
									{i.hint}
								</Text>
							) : null}
						</View>
					</View>
				))}
				{all ? <Button title="Hide this" size="sm" variant="ghost" onPress={() => void hide()} /> : null}
			</View>
		</Card>
	);
}

const closesLine = (p: Poll) => (!p.open ? 'Closed' : !p.closesAt ? 'Open' : `Closes ${new Date(p.closesAt).toLocaleDateString('en-GB', { weekday: 'short', day: 'numeric', month: 'short' })}`);

/** One poll: pick and vote, then the results (after voting, when closed, or for the asker). */
export function PollCard({ poll }: { poll: Poll }) {
	const { colors } = useTheme();
	const [picked, setPicked] = useState<number[]>(poll.mine ?? []);
	const [changing, setChanging] = useState(false);
	const [vote, { isLoading }] = useVotePollMutation();
	const [close] = useClosePollMutation();
	const voting = poll.open && (!poll.mine || changing);
	const total = poll.options.reduce((n, o) => n + (o.votes ?? 0), 0);
	const top = Math.max(0, ...poll.options.map((o) => o.votes ?? 0));
	const pick = (i: number) => setPicked(poll.multi ? (picked.includes(i) ? picked.filter((x) => x !== i) : [...picked, i]) : [i]);
	const send = async () => {
		if (!picked.length) return toastError('Pick a choice first');
		try {
			await vote({ id: poll.id, choices: picked }).unwrap();
			setChanging(false);
			toastSuccess('Vote counted');
		} catch (e) {
			toastError(apiMessage(e, 'Couldn’t count your vote. Try again.'));
		}
	};
	const end = async () => {
		try {
			await close(poll.id).unwrap();
			toastSuccess('Poll closed');
		} catch (e) {
			toastError(apiMessage(e, 'Couldn’t close the poll.'));
		}
	};
	return (
		<View style={{ borderWidth: 1, borderColor: colors.border, borderRadius: 10, padding: 12, gap: 8 }}>
			<Text weight="medium" size={15}>
				📊 {poll.question}
			</Text>
			<Text tone="tertiary" size={12}>
				{[poll.author.name, poll.department ?? 'Everyone', closesLine(poll), poll.anonymous ? 'Anonymous' : null, poll.multi ? 'Pick any' : null].filter(Boolean).join(' · ')}
			</Text>
			{poll.options.map((o) => {
				const mine = (poll.mine ?? []).includes(o.index);
				if (voting) {
					const on = picked.includes(o.index);
					return (
						<Pressable
							key={o.index}
							onPress={() => pick(o.index)}
							accessibilityRole={poll.multi ? 'checkbox' : 'radio'}
							accessibilityState={{ checked: on }}
							style={{ borderWidth: 1, borderRadius: 8, paddingHorizontal: 12, paddingVertical: 10, borderColor: on ? colors.brandOrange : colors.border, backgroundColor: on ? colors.brandOrangeSoft : 'transparent' }}
						>
							<Text size={14}>{o.label}</Text>
						</Pressable>
					);
				}
				const pct = total ? Math.round(((o.votes ?? 0) / total) * 100) : 0;
				return (
					<View key={o.index} style={{ borderWidth: 1, borderRadius: 8, overflow: 'hidden', borderColor: mine ? colors.brandOrange : colors.border }}>
						<View style={{ position: 'absolute', top: 0, bottom: 0, left: 0, width: `${pct}%`, backgroundColor: (o.votes ?? 0) === top && top > 0 ? colors.brandOrangeSoft : colors.border, opacity: 0.8 }} />
						<View style={{ paddingHorizontal: 12, paddingVertical: 8 }}>
							<View style={{ flexDirection: 'row', justifyContent: 'space-between', gap: 10 }}>
								<Text size={14} style={{ flex: 1 }}>
									{o.label}
									{mine ? ' ✓' : ''}
								</Text>
								{poll.showResults ? (
									<Text tone="tertiary" size={12}>
										{pct}% · {o.votes}
									</Text>
								) : null}
							</View>
							{o.voters?.length ? (
								<Text tone="tertiary" size={11}>
									{o.voters.join(', ')}
								</Text>
							) : null}
						</View>
					</View>
				);
			})}
			<View style={{ flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', gap: 8 }}>
				{voting ? <Button title={poll.mine ? 'Change vote' : 'Vote'} size="sm" onPress={send} loading={isLoading} /> : null}
				{poll.open && poll.mine && !changing ? <Button title="Change my vote" size="sm" variant="outline" onPress={() => setChanging(true)} /> : null}
				{poll.open && poll.isAuthor ? <Button title="Close poll" size="sm" variant="outline" onPress={end} /> : null}
				<Text tone="tertiary" size={12} style={{ marginLeft: 'auto' }}>
					{poll.voters} vote{poll.voters === 1 ? '' : 's'}
				</Text>
			</View>
		</View>
	);
}

/** Open polls you haven't voted on (hidden when there are none). */
export function PollsWaiting() {
	const polls = useGetPollsQuery().data?.data ?? [];
	const shown = polls.filter((p) => p.open && !p.mine).slice(0, 2);
	if (!shown.length) return null;
	return (
		<Card title="📊 Polls waiting for your vote">
			<View style={{ padding: 16, gap: 12 }}>
				{shown.map((p) => (
					<PollCard key={p.id} poll={p} />
				))}
			</View>
		</Card>
	);
}

/** "How was your week?": five faces and an optional note, Thursday to Sunday until answered. */
export function MoodAsk() {
	const { colors } = useTheme();
	const me = useGetMyMoodQuery().data?.data;
	const [mood, setMood] = useState<number | null>(null);
	const [note, setNote] = useState('');
	const [editing, setEditing] = useState(false);
	const [answer, { isLoading }] = useAnswerMoodMutation();
	if (!me || !me.ask) return null;
	const send = async () => {
		if (!mood) return toastError('Pick a face first');
		try {
			await answer({ mood, note: note.trim() || undefined }).unwrap();
			setEditing(false);
			toastSuccess('Thanks! Only the team’s answers added up are ever shown.');
		} catch (e) {
			toastError(apiMessage(e, 'Couldn’t save your answer. Try again.'));
		}
	};
	const answered = me.answer && !editing;
	return (
		<Card title="How was your week?">
			<View style={{ padding: 16, gap: 10 }}>
				{answered ? (
					<View style={{ flexDirection: 'row', alignItems: 'center', gap: 10 }}>
						<Text size={14} style={{ flex: 1 }}>
							<Text size={22}>{MOODS[me.answer!.mood - 1].emoji}</Text> You said {MOODS[me.answer!.mood - 1].label.toLowerCase()} this week.
						</Text>
						<Button title="Change" size="sm" variant="outline" onPress={() => (setMood(me.answer!.mood), setNote(me.answer!.note ?? ''), setEditing(true))} />
					</View>
				) : (
					<>
						<View style={{ flexDirection: 'row', gap: 4 }} accessibilityRole="radiogroup" accessibilityLabel="Your week">
							{MOODS.map((m) => (
								<Pressable
									key={m.value}
									onPress={() => setMood(m.value)}
									accessibilityRole="radio"
									accessibilityState={{ checked: mood === m.value }}
									accessibilityLabel={m.label}
									style={{ flex: 1, alignItems: 'center', paddingVertical: 8, borderRadius: 8, borderWidth: 1, borderColor: mood === m.value ? colors.brandOrange : 'transparent', backgroundColor: mood === m.value ? colors.brandOrangeSoft : 'transparent' }}
								>
									<Text size={26}>{m.emoji}</Text>
									<Text tone="tertiary" size={11}>
										{m.label}
									</Text>
								</Pressable>
							))}
						</View>
						{mood ? (
							<>
								<TextArea label="Anything to add? (optional, shared without your name)" value={note} onChangeText={(v) => setNote(v.slice(0, 280))} rows={2} max={280} />
								<Button title="Send" size="sm" onPress={send} loading={isLoading} />
							</>
						) : null}
						<Text tone="tertiary" size={11}>
							Anonymous: your manager only sees the team’s answers added up, and only when 3 or more people answered.
						</Text>
					</>
				)}
			</View>
		</Card>
	);
}
