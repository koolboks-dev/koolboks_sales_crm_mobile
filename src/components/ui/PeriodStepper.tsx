import React from 'react';
import { Pressable, View } from 'react-native';
import { ChevronLeft, ChevronRight } from 'lucide-react-native';
import { useTheme } from '@/theme/ThemeContext';
import Text from './Text';

/** "‹ 1 Dec – 7 Dec ›": step a period back and forth (the web pages' Earlier / Later buttons). */
export default function PeriodStepper({ label, onPrev, onNext, canNext = true }: { label: string; onPrev: () => void; onNext: () => void; canNext?: boolean }) {
	const { colors } = useTheme();
	const btn = (dir: 'prev' | 'next') => {
		const disabled = dir === 'next' && !canNext;
		const Icon = dir === 'prev' ? ChevronLeft : ChevronRight;
		return (
			<Pressable
				onPress={dir === 'prev' ? onPrev : onNext}
				disabled={disabled}
				accessibilityRole="button"
				accessibilityLabel={dir === 'prev' ? 'Earlier' : 'Later'}
				style={{ width: 44, height: 44, alignItems: 'center', justifyContent: 'center', opacity: disabled ? 0.35 : 1 }}
			>
				<Icon size={20} color={colors.textSecondary} />
			</Pressable>
		);
	};
	return (
		<View style={{ flexDirection: 'row', alignItems: 'center' }}>
			{btn('prev')}
			<Text weight="medium" size={14} style={{ minWidth: 140, textAlign: 'center' }}>
				{label}
			</Text>
			{btn('next')}
		</View>
	);
}
