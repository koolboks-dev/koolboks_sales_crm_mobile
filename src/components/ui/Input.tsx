import React, { useState } from 'react';
import { Pressable, TextInput, View, type TextInputProps } from 'react-native';
import { Eye, EyeOff } from 'lucide-react-native';
import { useTheme } from '@/theme/ThemeContext';
import { FONT, RADIUS } from '@/theme/tokens';
import Text from './Text';

/** The web's Input / PasswordInput: a label, the field (orange when focused), an error under it. */
export default function Input({
	label,
	error,
	password = false,
	required = false,
	right,
	...rest
}: TextInputProps & { label?: string; error?: string; password?: boolean; required?: boolean; right?: React.ReactNode }) {
	const { colors } = useTheme();
	const [focused, setFocused] = useState(false);
	const [shown, setShown] = useState(false);
	return (
		<View style={{ gap: 6 }}>
			{label ? (
				<View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' }}>
					<Text weight="medium" size={14}>
						{label}
						{required ? <Text tone="error"> *</Text> : null}
					</Text>
					{right}
				</View>
			) : null}
			<View
				style={{
					flexDirection: 'row',
					alignItems: 'center',
					borderWidth: 1,
					borderRadius: RADIUS,
					borderColor: error ? colors.error : focused ? colors.brandOrange : colors.border,
					backgroundColor: colors.surface,
					paddingHorizontal: 14,
				}}
			>
				<TextInput
					{...rest}
					secureTextEntry={password && !shown}
					onFocus={(e) => {
						setFocused(true);
						rest.onFocus?.(e);
					}}
					onBlur={(e) => {
						setFocused(false);
						rest.onBlur?.(e);
					}}
					placeholderTextColor={colors.textTertiary}
					style={[{ flex: 1, height: 48, fontFamily: FONT.regular, fontSize: 16, color: colors.textPrimary }, rest.style]}
				/>
				{password ? (
					<Pressable onPress={() => setShown((s) => !s)} hitSlop={10} accessibilityRole="button" accessibilityLabel={shown ? 'Hide password' : 'Show password'}>
						{shown ? <EyeOff size={20} color={colors.textTertiary} /> : <Eye size={20} color={colors.textTertiary} />}
					</Pressable>
				) : null}
			</View>
			{error ? (
				<Text tone="error" size={12}>
					{error}
				</Text>
			) : null}
		</View>
	);
}
