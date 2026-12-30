import React from 'react';
import * as S from 'react-native-svg';
import { useTheme } from '@/theme/ThemeContext';

// The web's illustrations colour their shapes with CSS variables (var(--ill-surface) and the rest,
// from app/globals.css, flipped for dark mode). These shapes read the same names from the palette
// below, so the artwork is copied from the web as is.

const LIGHT = { 'ill-bg': '#FEF1E6', 'ill-surface': '#FFFFFF', 'ill-ink': '#050711', 'ill-accent': '#F57E16', 'ill-accent-soft': '#FCD3AE', 'ill-muted': '#E9ECEF' };
const DARK = { ...LIGHT, 'ill-bg': 'rgba(245, 126, 22, 0.12)', 'ill-surface': '#1E293B', 'ill-ink': '#F1F5F9', 'ill-accent-soft': '#7C3F0B', 'ill-muted': '#334155' };
type Palette = typeof LIGHT;

const resolve = (v: unknown, p: Palette) => (typeof v === 'string' && v.startsWith('var(--') ? (p[v.slice(6, -1) as keyof Palette] ?? v) : v);

/** A react-native-svg shape whose fill, stroke and stop colour may be one of the illustration tokens. */
function themed<P extends object>(Shape: React.ComponentType<P>) {
	const Themed = (props: P & { fill?: unknown; stroke?: unknown; stopColor?: unknown }) => {
		const { isDarkMode } = useTheme();
		const p = isDarkMode ? DARK : LIGHT;
		return <Shape {...props} fill={resolve(props.fill, p)} stroke={resolve(props.stroke, p)} stopColor={resolve(props.stopColor, p)} />;
	};
	return Themed as unknown as React.ComponentType<P & { key?: React.Key }>;
}

export const Circle = themed(S.Circle);
export const Ellipse = themed(S.Ellipse);
export const G = themed(S.G);
export const Path = themed(S.Path);
export const Polygon = themed(S.Polygon);
export const Rect = themed(S.Rect);
// A gradient reads its stops' props directly (it doesn't render them), so a wrapper never runs:
// stops take a real colour (illColor) rather than a var(--ill-…) token.
export const Stop = S.Stop;
/** The illustration token's colour in the current theme (for gradient stops). */
export const useIllColor = (token: keyof typeof LIGHT) => {
	const { isDarkMode } = useTheme();
	return (isDarkMode ? DARK : LIGHT)[token];
};
export const SvgText = themed(S.Text);
export const Defs = S.Defs;
export const RadialGradient = S.RadialGradient;
