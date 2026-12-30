import React, { useEffect, useState } from 'react';
import { Animated, Pressable, View } from 'react-native';
import { router, type Href } from 'expo-router';
import { BlurView } from 'expo-blur';
import * as Haptics from 'expo-haptics';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useTheme } from '@/theme/ThemeContext';
import { useTabs } from '@/navigation/useTabs';
import NavIcon from '@/components/ui/NavIcon';
import Text from '@/components/ui/Text';

/** The bar's height plus its gap from the bottom: what a page leaves free under its last line. */
export const TAB_BAR_SPACE = 76;

/**
 * The phone's bottom tab bar (web: components/layout/AgentTabBar.tsx and the
 * .glass-tabbar styles): a floating "liquid glass" bar, 12px off the edges,
 * blurred behind; the open tab sits in a glass pill that slides across.
 */
export default function TabBar() {
	const { colors, isDarkMode } = useTheme();
	const insets = useSafeAreaInsets();
	const { tabs, activeIndex } = useTabs();
	const [width, setWidth] = useState(0);
	const slot = tabs.length ? width / tabs.length : 0;
	const [x] = useState(() => new Animated.Value(0));
	const [opacity] = useState(() => new Animated.Value(0));
	useEffect(() => {
		Animated.parallel([
			Animated.spring(x, { toValue: Math.max(0, activeIndex) * slot, useNativeDriver: true, speed: 14, bounciness: 8 }),
			Animated.timing(opacity, { toValue: activeIndex < 0 ? 0 : 1, duration: 200, useNativeDriver: true }),
		]).start();
	}, [activeIndex, slot, x, opacity]);
	if (tabs.length === 0) return null;

	const inactive = isDarkMode ? '#AAB2BC' : '#5C636A';
	const activeColor = isDarkMode ? '#FFA552' : colors.brandOrangeText;
	return (
		<View
			pointerEvents="box-none"
			style={{ position: 'absolute', left: 12, right: 12, bottom: Math.max(12, insets.bottom - 10), zIndex: 40 }}
		>
			<View
				style={{
					borderRadius: 999,
					overflow: 'hidden',
					borderWidth: 1,
					borderColor: isDarkMode ? 'rgba(255,255,255,0.14)' : 'rgba(255,255,255,0.7)',
					shadowColor: '#050711',
					shadowOpacity: isDarkMode ? 0.5 : 0.14,
					shadowRadius: 15,
					shadowOffset: { width: 0, height: 10 },
					elevation: 10,
					backgroundColor: isDarkMode ? 'rgba(22,26,34,0.75)' : 'rgba(255,255,255,0.72)',
				}}
			>
				<BlurView intensity={40} tint={isDarkMode ? 'dark' : 'light'} style={{ padding: 3 }}>
					<View style={{ flexDirection: 'row' }} onLayout={(e) => setWidth(e.nativeEvent.layout.width)} accessibilityRole="tablist">
						{slot > 0 ? (
							<Animated.View
								pointerEvents="none"
								style={{
									position: 'absolute',
									top: 0,
									bottom: 0,
									left: 0,
									width: slot,
									borderRadius: 999,
									opacity,
									transform: [{ translateX: x }],
									backgroundColor: isDarkMode ? 'rgba(255,255,255,0.12)' : 'rgba(255,255,255,0.92)',
									borderWidth: 1,
									borderColor: isDarkMode ? 'rgba(245,126,22,0.35)' : 'rgba(245,126,22,0.18)',
								}}
							/>
						) : null}
						{tabs.map((t, i) => {
							const on = i === activeIndex;
							return (
								<Pressable
									key={t.href}
									accessibilityRole="tab"
									accessibilityState={{ selected: on }}
									accessibilityLabel={t.label}
									onPress={() => {
										if (on) return;
										void Haptics.selectionAsync();
										router.push(t.href as Href);
									}}
									style={({ pressed }) => ({ flex: 1, minWidth: 0, height: 50, alignItems: 'center', justifyContent: 'center', gap: 2, transform: [{ scale: pressed ? 0.92 : 1 }] })}
								>
									<NavIcon name={t.icon} size={19} color={on ? activeColor : inactive} strokeWidth={on ? 2 : 1.7} />
									<Text weight="semibold" size={10} numberOfLines={1} style={{ color: on ? activeColor : inactive, lineHeight: 12, paddingHorizontal: 4 }}>
										{t.label}
									</Text>
								</Pressable>
							);
						})}
					</View>
				</BlurView>
			</View>
		</View>
	);
}
