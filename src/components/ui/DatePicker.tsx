import React, { useState } from 'react';
import { Pressable, View } from 'react-native';
import { Calendar, ChevronLeft, ChevronRight } from 'lucide-react-native';
import { useTheme } from '@/theme/ThemeContext';
import { RADIUS } from '@/theme/tokens';
import { lagosToday } from '@/store/services/visitPlansApi';
import { addDays } from '@/utils/fieldActivity';
import Text from './Text';
import Sheet from './Sheet';
import Button from './Button';

// The web's components/ui/DatePicker.tsx: a field that opens a month calendar;
// the value is 'YYYY-MM-DD', with min / max and quick picks ("Today", "Yesterday").

const MONTHS = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];
const DOW = ['Mo', 'Tu', 'We', 'Th', 'Fr', 'Sa', 'Su'];
const pad = (n: number) => String(n).padStart(2, '0');

/** "Mon 1 Dec 2026". */
export const longDay = (ymd: string) => new Date(`${ymd}T12:00:00Z`).toLocaleDateString('en-GB', { weekday: 'short', day: 'numeric', month: 'short', year: 'numeric', timeZone: 'UTC' });

export default function DatePicker({
	label,
	value,
	onChange,
	min,
	max,
	placeholder = 'Pick a date',
	quickPicks,
	required = false,
}: {
	label?: string;
	value: string | null | undefined;
	onChange: (v: string | null) => void;
	min?: string;
	max?: string;
	placeholder?: string;
	/** [label, days from today]. */
	quickPicks?: [string, number][];
	required?: boolean;
}) {
	const { colors } = useTheme();
	const [open, setOpen] = useState(false);
	const start = value || max || lagosToday();
	const [month, setMonth] = useState(start.slice(0, 7));
	const [y, m] = month.split('-').map(Number) as [number, number];
	const first = new Date(Date.UTC(y, m - 1, 1));
	const lead = (first.getUTCDay() + 6) % 7;
	const days = new Date(Date.UTC(y, m, 0)).getUTCDate();
	const cells: (string | null)[] = [...Array.from({ length: lead }, () => null), ...Array.from({ length: days }, (_, i) => `${month}-${pad(i + 1)}`)];
	while (cells.length % 7) cells.push(null);
	const shift = (n: number) => {
		const d = new Date(Date.UTC(y, m - 1 + n, 1));
		setMonth(`${d.getUTCFullYear()}-${pad(d.getUTCMonth() + 1)}`);
	};
	const allowed = (d: string) => (!min || d >= min) && (!max || d <= max);
	const pick = (d: string) => {
		onChange(d);
		setOpen(false);
	};
	const today = lagosToday();

	return (
		<View style={{ gap: 6 }}>
			{label ? (
				<Text weight="medium" size={13} tone="secondary">
					{label}
					{required ? <Text tone="error"> *</Text> : null}
				</Text>
			) : null}
			<Pressable
				onPress={() => {
					setMonth((value || max || today).slice(0, 7));
					setOpen(true);
				}}
				accessibilityRole="button"
				accessibilityLabel={`${label ?? 'Date'}: ${value ? longDay(value) : 'none'}`}
				style={{ flexDirection: 'row', alignItems: 'center', gap: 8, minHeight: 44, paddingHorizontal: 12, borderWidth: 1, borderColor: colors.border, borderRadius: RADIUS, backgroundColor: colors.surface }}
			>
				<Calendar size={16} color={colors.textTertiary} />
				<Text size={14} tone={value ? 'primary' : 'tertiary'} numberOfLines={1} style={{ flex: 1 }}>
					{value ? longDay(value) : placeholder}
				</Text>
			</Pressable>
			<Sheet visible={open} onClose={() => setOpen(false)} title={label ?? 'Pick a date'}>
				<View style={{ padding: 16, gap: 12 }}>
					{quickPicks?.length ? (
						<View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
							{quickPicks.map(([l, n]) => {
								const d = addDays(today, n);
								return (
									<Pressable key={l} disabled={!allowed(d)} onPress={() => pick(d)} accessibilityRole="button" style={{ paddingHorizontal: 12, paddingVertical: 6, borderRadius: 999, borderWidth: 1, borderColor: value === d ? colors.brandOrange : colors.border, backgroundColor: value === d ? colors.brandOrangeSoft : 'transparent', opacity: allowed(d) ? 1 : 0.4 }}>
										<Text size={13}>{l}</Text>
									</Pressable>
								);
							})}
						</View>
					) : null}
					<View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }}>
						<Pressable onPress={() => shift(-1)} accessibilityRole="button" accessibilityLabel="Previous month" style={{ padding: 8 }}>
							<ChevronLeft size={20} color={colors.textSecondary} />
						</Pressable>
						<Text weight="semibold" size={15}>
							{MONTHS[m - 1]} {y}
						</Text>
						<Pressable onPress={() => shift(1)} accessibilityRole="button" accessibilityLabel="Next month" style={{ padding: 8 }}>
							<ChevronRight size={20} color={colors.textSecondary} />
						</Pressable>
					</View>
					<View style={{ flexDirection: 'row' }}>
						{DOW.map((d) => (
							<Text key={d} tone="tertiary" size={12} style={{ flex: 1, textAlign: 'center' }}>
								{d}
							</Text>
						))}
					</View>
					<View style={{ flexDirection: 'row', flexWrap: 'wrap' }}>
						{cells.map((d, i) => {
							if (!d) return <View key={`e${i}`} style={{ width: `${100 / 7}%`, height: 42 }} />;
							const on = d === value;
							const ok = allowed(d);
							return (
								<Pressable key={d} disabled={!ok} onPress={() => pick(d)} accessibilityRole="button" accessibilityLabel={longDay(d)} accessibilityState={{ selected: on, disabled: !ok }} style={{ width: `${100 / 7}%`, height: 42, alignItems: 'center', justifyContent: 'center' }}>
									<View style={{ width: 36, height: 36, borderRadius: 18, alignItems: 'center', justifyContent: 'center', backgroundColor: on ? colors.primary : 'transparent', borderWidth: d === today && !on ? 1 : 0, borderColor: colors.brandOrange }}>
										<Text size={14} weight={on ? 'semibold' : 'regular'} style={{ color: on ? colors.onPrimary : ok ? colors.textPrimary : colors.textTertiary, opacity: ok ? 1 : 0.4 }}>
											{Number(d.slice(8))}
										</Text>
									</View>
								</Pressable>
							);
						})}
					</View>
					{!required && value ? (
						<Button
							title="Clear"
							variant="ghost"
							onPress={() => {
								onChange(null);
								setOpen(false);
							}}
						/>
					) : null}
				</View>
			</Sheet>
		</View>
	);
}
