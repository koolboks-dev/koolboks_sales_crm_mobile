import React from 'react';
import { Text, View } from 'react-native';
import { useTheme } from '@/theme/ThemeContext';
import { BRAND, FONT } from '@/theme/tokens';

/**
 * The product wordmark (web: components/ui/BrandMark.tsx, DESIGN.md §6):
 * KOOLBOKS in Koolboks orange, OPERATING SYSTEM small and spaced out under it,
 * its O leaning forward. `afterLogo`: just "OS" (beside the logo).
 */
export default function Wordmark({ size = 19, afterLogo = false }: { size?: number; afterLogo?: boolean }) {
	const { colors } = useTheme();
	const ink = colors.dark ? '#F1F5F9' : BRAND.charcoal;
	const lean = { transform: [{ skewX: '-12deg' }] };
	if (afterLogo)
		return (
			<View style={{ flexDirection: 'row' }} accessibilityLabel="Koolboks OS" accessibilityRole="image">
				<Text style={[{ fontFamily: FONT.brand, fontSize: size, color: ink }, lean]}>O</Text>
				<Text style={{ fontFamily: FONT.brand, fontSize: size, color: ink }}>S</Text>
			</View>
		);
	const small = size * 0.475;
	return (
		<View accessibilityLabel="Koolboks Operating System" accessibilityRole="image" style={{ gap: size * 0.22 }}>
			<Text style={{ fontFamily: FONT.brand, fontSize: size, lineHeight: size, color: BRAND.orange }}>KOOLBOKS</Text>
			<View style={{ flexDirection: 'row' }}>
				<Text style={[{ fontFamily: FONT.brand, fontSize: small, lineHeight: small, letterSpacing: small * 0.17, color: ink }, lean]}>O</Text>
				<Text style={{ fontFamily: FONT.brand, fontSize: small, lineHeight: small, letterSpacing: small * 0.17, color: ink }}>PERATING SYSTEM</Text>
			</View>
		</View>
	);
}
