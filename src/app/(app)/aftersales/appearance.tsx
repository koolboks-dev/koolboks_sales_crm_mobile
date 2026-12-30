import React, { useState } from 'react';
import { Pressable, View } from 'react-native';
import { Image } from 'expo-image';
import { Camera } from 'lucide-react-native';
import { usePrivilege } from '@/contexts/PrivilegeContext';
import { useApiError } from '@/hooks/useApiError';
import { useGetAppearanceDayQuery, useRateAppearanceMutation, type AppearanceEngineer } from '@/store/services/aftersalesPerformanceApi';
import { lagosToday } from '@/store/services/visitPlansApi';
import { apiErrorMessage, toastError, toastSuccess } from '@/lib/toast';
import { useTheme } from '@/theme/ThemeContext';
import Page, { PageHeading } from '@/components/shell/Page';
import { AccessRestricted } from '@/components/ui/StatePanel';
import { EmptyState } from '@/components/ui/kit';
import Button from '@/components/ui/Button';
import DatePicker from '@/components/ui/DatePicker';
import Input from '@/components/ui/Input';
import Skeleton from '@/components/ui/Skeleton';
import Text from '@/components/ui/Text';
import ImagePreview from '@/components/ui/ImagePreview';

const time12 = (hhmm: string) => {
	const [h, m] = hhmm.split(':').map(Number);
	return `${h % 12 || 12}:${String(m).padStart(2, '0')} ${h < 12 ? 'AM' : 'PM'}`;
};
const CRITERIA = [
	{ key: 'dressing', label: 'Proper dressing', about: 'Corporate / professional appearance' },
	{ key: 'attire', label: 'Work attire / uniform', about: 'The right uniform or work clothes' },
	{ key: 'neatness', label: 'Neatness', about: 'General neatness and personal presentation' },
] as const;
type Scores = Record<(typeof CRITERIA)[number]['key'], number>;

function Score({ label, about, value, onChange, disabled }: { label: string; about: string; value: number; onChange: (n: number) => void; disabled: boolean }) {
	const { colors } = useTheme();
	return (
		<View style={{ gap: 6 }}>
			<View>
				<Text weight="medium" size={13}>
					{label}
				</Text>
				<Text tone="tertiary" size={12}>
					{about}
				</Text>
			</View>
			<View style={{ flexDirection: 'row', gap: 8 }} accessibilityRole="radiogroup" accessibilityLabel={label}>
				{[1, 2, 3, 4, 5].map((n) => {
					const on = value === n;
					return (
						<Pressable
							key={n}
							disabled={disabled}
							onPress={() => onChange(n)}
							accessibilityRole="radio"
							accessibilityState={{ checked: on, disabled }}
							style={{ width: 44, height: 44, borderRadius: 22, borderWidth: 1, alignItems: 'center', justifyContent: 'center', borderColor: on ? colors.brandOrange : colors.border, backgroundColor: on ? colors.brandOrange : colors.surface }}
						>
							<Text weight="semibold" size={14} style={{ color: on ? '#fff' : colors.textSecondary }}>
								{n}
							</Text>
						</Pressable>
					);
				})}
			</View>
		</View>
	);
}

function EngineerCard({ e, date, canRate, onView }: { e: AppearanceEngineer; date: string; canRate: boolean; onView: () => void }) {
	const { colors } = useTheme();
	const [scores, setScores] = useState<Scores>({ dressing: e.rating?.dressing ?? 0, attire: e.rating?.attire ?? 0, neatness: e.rating?.neatness ?? 0 });
	const [note, setNote] = useState(e.rating?.note ?? '');
	const [rate, { isLoading }] = useRateAppearanceMutation();
	// A new rating saved (or loaded): show it.
	const [shown, setShown] = useState(e.rating);
	if (shown !== e.rating) {
		setShown(e.rating);
		setScores({ dressing: e.rating?.dressing ?? 0, attire: e.rating?.attire ?? 0, neatness: e.rating?.neatness ?? 0 });
		setNote(e.rating?.note ?? '');
	}
	const save = async () => {
		if (!scores.dressing || !scores.attire || !scores.neatness) return toastError('Rate all three, 1 to 5');
		try {
			await rate({ memberId: e.id, date, ...scores, note: note.trim() || undefined }).unwrap();
			toastSuccess(`${e.name}: appearance rated`);
		} catch (err) {
			toastError(apiErrorMessage(err));
		}
	};
	const score = scores.dressing && scores.attire && scores.neatness ? Math.round(((scores.dressing + scores.attire + scores.neatness) / 3) * 10) / 10 : null;
	return (
		<View style={{ borderWidth: 1, borderColor: colors.border, borderRadius: 12, overflow: 'hidden', backgroundColor: colors.surface }}>
			{e.checkIn?.photoUrl ? (
				<Pressable onPress={onView} accessibilityRole="imagebutton" accessibilityLabel={`View ${e.name}'s clock-in picture`}>
					<Image source={{ uri: e.checkIn.photoUrl }} style={{ width: '100%', height: 240, backgroundColor: colors.background }} contentFit="cover" />
				</Pressable>
			) : (
				<View style={{ height: 120, alignItems: 'center', justifyContent: 'center', gap: 6, backgroundColor: colors.background }}>
					<Camera size={28} color={colors.textTertiary} />
					<Text tone="tertiary" size={13}>
						{e.checkIn ? 'Clocked in without a picture' : "Hasn't clocked in"}
					</Text>
				</View>
			)}
			<View style={{ padding: 14, gap: 12 }}>
				<View style={{ flexDirection: 'row', justifyContent: 'space-between', gap: 8 }}>
					<View style={{ flex: 1 }}>
						<Text weight="semibold">{e.name}</Text>
						<Text tone="tertiary" size={12}>
							{[e.roleName, e.checkIn ? `in at ${time12(e.checkIn.at)}` : null].filter(Boolean).join(' · ')}
						</Text>
					</View>
					{score != null ? (
						<Text weight="semibold" size={12} style={{ color: colors.brandOrangeText, backgroundColor: colors.brandOrangeSoft, paddingHorizontal: 10, paddingVertical: 3, borderRadius: 999, overflow: 'hidden', alignSelf: 'flex-start' }}>
							{score}/5
						</Text>
					) : null}
				</View>
				{e.checkIn ? (
					<>
						{CRITERIA.map((c) => (
							<Score key={c.key} label={c.label} about={c.about} value={scores[c.key]} onChange={(n) => setScores((s) => ({ ...s, [c.key]: n }))} disabled={!canRate} />
						))}
						{canRate ? (
							<>
								<Input label="Note (optional)" value={note} onChangeText={setNote} placeholder="e.g. No uniform today" />
								<Text tone="tertiary" size={12}>
									{e.rating?.ratedBy ? `Rated by ${e.rating.ratedBy}` : 'Not rated yet'}
								</Text>
								<Button title={e.rating ? 'Update' : 'Save rating'} onPress={save} loading={isLoading} />
							</>
						) : e.rating?.note ? (
							<Text tone="secondary" size={12}>
								{e.rating.note}
							</Text>
						) : null}
					</>
				) : null}
			</View>
		</View>
	);
}

/** Appearance review (web: app/aftersales/appearance): each Field Engineer's clock-in picture; rate dressing, attire and neatness, 1 to 5. */
export default function AppearanceReview() {
	const { canAccess } = usePrivilege();
	const canView = canAccess('appearanceRatings', 'view');
	const canRate = canAccess('appearanceRatings', 'edit');
	const [date, setDate] = useState(lagosToday());
	const { data, isLoading, isError, error } = useGetAppearanceDayQuery(date, { skip: !canView });
	useApiError(isError, error, "Couldn't load the clock-in pictures.");
	const [viewing, setViewing] = useState<string | null>(null);
	if (!canView) return <AccessRestricted />;
	const engineers = data?.data.engineers ?? [];
	const shots = engineers.filter((e) => e.checkIn?.photoUrl).map((e) => ({ url: e.checkIn!.photoUrl!, label: e.name }));
	const rated = engineers.filter((e) => e.rating).length;
	const checkedIn = engineers.filter((e) => e.checkIn).length;
	return (
		<Page>
			<PageHeading title="Appearance review" subtitle="Each Field Engineer's clock-in picture for the day. Rate their dressing, work attire and neatness; it counts in their performance." />
			<View style={{ gap: 12 }}>
				<DatePicker label="Day" value={date} max={lagosToday()} onChange={(v) => setDate(v || lagosToday())} />
				{!isLoading && engineers.length ? (
					<Text tone="tertiary" size={13}>
						{checkedIn} of {engineers.length} clocked in · {rated} rated
					</Text>
				) : null}
				{isError ? (
					<EmptyState title="The pictures aren't available" message="Check your connection and try again." />
				) : isLoading ? (
					[0, 1].map((i) => <Skeleton key={i} style={{ height: 320 }} />)
				) : engineers.length === 0 ? (
					<EmptyState title="No Field Engineers" message="Engineers (by role, or anyone given jobs as the engineer) show up here." />
				) : (
					engineers.map((e) => <EngineerCard key={`${e.id}-${date}`} e={e} date={date} canRate={canRate} onView={() => setViewing(e.checkIn?.photoUrl ?? null)} />)
				)}
			</View>
			{/* Every engineer's check-in picture in one preview: Previous / Next go engineer to engineer. */}
			<ImagePreview images={shots} index={viewing === null ? null : Math.max(0, shots.findIndex((x) => x.url === viewing))} onClose={() => setViewing(null)} />
		</Page>
	);
}
