import React, { useId } from 'react';
import Svg, { Circle, Defs, LinearGradient, Path, Stop, Text as SvgText } from 'react-native-svg';

/** Gold, silver and bronze: [light, mid, dark, text]. */
const METAL: Record<1 | 2 | 3, [string, string, string, string]> = {
	1: ['#FFE38A', '#F5B83D', '#C9851A', '#7A4A05'],
	2: ['#F4F6F8', '#C3CBD3', '#8E98A3', '#46505B'],
	3: ['#F5C9A0', '#D08A4E', '#9C5A27', '#5C2F0D'],
};
const LABEL = { 1: '1st place', 2: '2nd place', 3: '3rd place' } as const;

/** A medal for the top three (web: components/ui/RankBadge.tsx): an orange ribbon and a gold, silver or bronze disc. */
export default function RankBadge({ rank, size = 40 }: { rank: number; size?: number }) {
	const id = `${rank}${useId().replace(/[^a-zA-Z0-9]/g, '')}`;
	if (rank !== 1 && rank !== 2 && rank !== 3) return null;
	const [light, mid, dark, text] = METAL[rank];
	return (
		<Svg viewBox="0 0 40 48" width={size} height={(size * 48) / 40} accessibilityLabel={LABEL[rank]} accessibilityRole="image">
			<Defs>
				<LinearGradient id={`m${id}`} x1="0.2" y1="0" x2="0.8" y2="1">
					<Stop offset="0" stopColor={light} />
					<Stop offset="0.55" stopColor={mid} />
					<Stop offset="1" stopColor={dark} />
				</LinearGradient>
				<LinearGradient id={`r${id}`} x1="0" y1="0" x2="0" y2="1">
					<Stop offset="0" stopColor="#F79A45" />
					<Stop offset="1" stopColor="#E0670A" />
				</LinearGradient>
			</Defs>
			<Path d="M9 0h9l5 16h-9z" fill={`url(#r${id})`} />
			<Path d="M31 0h-9l-5 16h9z" fill="#C2560A" />
			<Path d="M18 0h4l-2 7z" fill="#B24E09" opacity={0.6} />
			<Circle cx="20" cy="31" r="15" fill={dark} />
			<Circle cx="20" cy="30" r="15" fill={`url(#m${id})`} />
			<Circle cx="20" cy="30" r="11.5" fill="none" stroke={light} strokeOpacity={0.85} strokeWidth={1.2} />
			<Path d="M10 25a11 11 0 0 1 7-6.5" stroke="#FFFFFF" strokeOpacity={0.7} strokeWidth={2} strokeLinecap="round" fill="none" />
			<SvgText x="20" y="35" textAnchor="middle" fontSize="14" fontWeight="800" fill={text}>
				{rank}
			</SvgText>
		</Svg>
	);
}
