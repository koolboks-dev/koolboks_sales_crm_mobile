import React from 'react';
import { ActivityIndicator, Pressable, View, type ViewStyle } from 'react-native';
import { useTheme } from '@/theme/ThemeContext';
import { RADIUS } from '@/theme/tokens';
import Text from './Text';

type Variant = 'primary' | 'outline' | 'ghost' | 'danger';

/** The web's Button: charcoal filled (white in dark mode), outline, ghost, danger. */
export default function Button({
	title,
	onPress,
	variant = 'primary',
	loading = false,
	disabled = false,
	icon,
	style,
	size = 'md',
}: {
	title: string;
	onPress?: () => void;
	variant?: Variant;
	loading?: boolean;
	disabled?: boolean;
	icon?: React.ReactNode;
	style?: ViewStyle;
	size?: 'sm' | 'md' | 'lg';
}) {
	const { colors } = useTheme();
	const bg = variant === 'primary' ? colors.primary : variant === 'danger' ? colors.error : 'transparent';
	const fg = variant === 'primary' ? colors.onPrimary : variant === 'danger' ? '#FFFFFF' : colors.textPrimary;
	const height = size === 'lg' ? 52 : size === 'sm' ? 36 : 44;
	return (
		<Pressable
			onPress={onPress}
			disabled={disabled || loading}
			accessibilityRole="button"
			accessibilityState={{ disabled: disabled || loading, busy: loading }}
			style={({ pressed }) => [
				{
					height,
					borderRadius: RADIUS,
					paddingHorizontal: 16,
					backgroundColor: bg,
					borderWidth: variant === 'outline' ? 1 : 0,
					borderColor: colors.border,
					alignItems: 'center',
					justifyContent: 'center',
					opacity: disabled ? 0.5 : pressed ? 0.85 : 1,
				},
				style,
			]}
		>
			{loading ? (
				<ActivityIndicator color={fg} />
			) : (
				<View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
					{icon}
					<Text weight="semibold" size={size === 'sm' ? 13 : 14} style={{ color: fg }}>
						{title}
					</Text>
				</View>
			)}
		</Pressable>
	);
}
