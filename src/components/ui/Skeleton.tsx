import React, { useEffect, useState } from 'react';
import { Animated, View, type ViewStyle } from 'react-native';
import { useTheme } from '@/theme/ThemeContext';
import { RADIUS } from '@/theme/tokens';

/** A loading placeholder that gently pulses (web: components/ui/Skeleton.tsx). */
export default function Skeleton({ style }: { style?: ViewStyle }) {
	const { colors } = useTheme();
	const [pulse] = useState(() => new Animated.Value(0.55));
	useEffect(() => {
		const loop = Animated.loop(
			Animated.sequence([
				Animated.timing(pulse, { toValue: 1, duration: 700, useNativeDriver: true }),
				Animated.timing(pulse, { toValue: 0.55, duration: 700, useNativeDriver: true }),
			]),
		);
		loop.start();
		return () => loop.stop();
	}, [pulse]);
	return <Animated.View style={[{ backgroundColor: colors.skeleton, borderRadius: 6, opacity: pulse }, style]} />;
}

/** A page still loading (web: DashboardSkeleton): a heading, a few cards. */
export function PageSkeleton() {
	return (
		<View style={{ gap: 16 }} accessibilityLabel="Loading" accessibilityRole="progressbar">
			<Skeleton style={{ height: 26, width: '55%' }} />
			<Skeleton style={{ height: 14, width: '80%' }} />
			<View style={{ flexDirection: 'row', gap: 12 }}>
				<Skeleton style={{ height: 88, flex: 1, borderRadius: RADIUS }} />
				<Skeleton style={{ height: 88, flex: 1, borderRadius: RADIUS }} />
			</View>
			<Skeleton style={{ height: 180, borderRadius: RADIUS }} />
			<Skeleton style={{ height: 120, borderRadius: RADIUS }} />
		</View>
	);
}
