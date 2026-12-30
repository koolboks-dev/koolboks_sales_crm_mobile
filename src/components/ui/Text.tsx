import React from 'react';
import { Text as RNText, type TextProps } from 'react-native';
import { useTheme } from '@/theme/ThemeContext';
import { FONT } from '@/theme/tokens';

type Weight = 'regular' | 'medium' | 'semibold' | 'bold';
type Tone = 'primary' | 'secondary' | 'tertiary' | 'orange' | 'error' | 'onPrimary';

/** Work Sans text in the web's colours (DESIGN.md §4): body 14px, captions 12px. */
export default function Text({ weight = 'regular', tone = 'primary', size = 14, style, ...rest }: TextProps & { weight?: Weight; tone?: Tone; size?: number }) {
	const { colors } = useTheme();
	const color = {
		primary: colors.textPrimary,
		secondary: colors.textSecondary,
		tertiary: colors.textTertiary,
		orange: colors.brandOrangeText,
		error: colors.error,
		onPrimary: colors.onPrimary,
	}[tone];
	return <RNText {...rest} style={[{ fontFamily: FONT[weight], fontSize: size, color, lineHeight: Math.round(size * 1.45) }, style]} />;
}
