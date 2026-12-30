import React, { useEffect, useState } from 'react';
import { Keyboard, Modal, Platform, Pressable, ScrollView, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { X } from 'lucide-react-native';
import { useTheme } from '@/theme/ThemeContext';
import Text from './Text';

/**
 * Where the keyboard's top edge is on screen while it's open (null when closed). A modal's window
 * doesn't shrink for the keyboard (Android draws edge to edge, iOS never does), so the sheet moves
 * up by itself.
 */
const useKeyboardTop = (active: boolean) => {
	const [top, setTop] = useState<number | null>(null);
	useEffect(() => {
		if (!active) return;
		// iOS says before it moves (the sheet moves with it); Android once it's there.
		const show = Keyboard.addListener(Platform.OS === 'ios' ? 'keyboardWillShow' : 'keyboardDidShow', (e) => setTop(e.endCoordinates.screenY));
		const hide = Keyboard.addListener(Platform.OS === 'ios' ? 'keyboardWillHide' : 'keyboardDidHide', () => setTop(null));
		return () => {
			show.remove();
			hide.remove();
			setTop(null);
		};
	}, [active]);
	return top;
};

/**
 * A panel that slides up from the bottom, over a dimmed page: the phone's
 * version of the web's header dropdowns (department switch, profile menu,
 * notifications). A tap on the dimmed page or the × closes it. With the
 * keyboard open it sits on top of the keyboard, so what's typed stays in view.
 */
export default function Sheet({
	visible,
	onClose,
	title,
	children,
	scroll = true,
	maxHeight = '85%',
}: {
	visible: boolean;
	onClose: () => void;
	title?: string;
	children: React.ReactNode;
	scroll?: boolean;
	maxHeight?: `${number}%` | number;
}) {
	const { colors } = useTheme();
	const insets = useSafeAreaInsets();
	const keyboardTop = useKeyboardTop(visible);
	// The screen the modal fills; the keyboard covers whatever is below its top edge. Where the
	// window does shrink for it, this height shrinks too and nothing is added twice.
	const [screenHeight, setScreenHeight] = useState(0);
	const covered = keyboardTop != null && screenHeight ? Math.max(0, screenHeight - keyboardTop) : 0;
	return (
		<Modal visible={visible} transparent animationType="slide" onRequestClose={onClose} statusBarTranslucent>
			<View style={{ flex: 1, justifyContent: 'flex-end', paddingBottom: covered }} onLayout={(e) => setScreenHeight(e.nativeEvent.layout.height)}>
				<Pressable style={{ position: 'absolute', top: 0, left: 0, right: 0, bottom: 0, backgroundColor: colors.backdrop }} onPress={onClose} accessibilityLabel="Close" />
				<View
					style={{
						maxHeight,
						backgroundColor: colors.surface,
						borderTopLeftRadius: 20,
						borderTopRightRadius: 20,
						// Above the keyboard, the home indicator's space isn't needed.
						paddingBottom: covered ? 8 : insets.bottom + 8,
						// No taller than the room above the keyboard (under the status bar).
						...(covered ? { maxHeight: Math.max(160, screenHeight - covered - insets.top - 12) } : {}),
						borderWidth: 1,
						borderColor: colors.border,
					}}
				>
					<View style={{ alignItems: 'center', paddingTop: 8 }}>
						<View style={{ width: 40, height: 4, borderRadius: 2, backgroundColor: colors.borderStrong }} />
					</View>
					{title ? (
						<View style={{ flexDirection: 'row', alignItems: 'center', paddingHorizontal: 16, paddingVertical: 12, borderBottomWidth: 1, borderBottomColor: colors.border }}>
							<Text weight="semibold" size={16} style={{ flex: 1 }}>
								{title}
							</Text>
							<Pressable onPress={onClose} hitSlop={12} accessibilityRole="button" accessibilityLabel="Close">
								<X size={20} color={colors.textTertiary} />
							</Pressable>
						</View>
					) : null}
					{scroll ? (
						<ScrollView contentContainerStyle={{ paddingVertical: 8 }} keyboardShouldPersistTaps="handled" automaticallyAdjustKeyboardInsets={false}>
							{children}
						</ScrollView>
					) : (
						children
					)}
				</View>
			</View>
		</Modal>
	);
}

/** One tappable line of a sheet: an icon, a label, maybe something on the right. */
export function SheetRow({
	label,
	icon,
	onPress,
	selected = false,
	right,
	tone,
}: {
	label: string;
	icon?: React.ReactNode;
	onPress: () => void;
	selected?: boolean;
	right?: React.ReactNode;
	tone?: 'error';
}) {
	const { colors } = useTheme();
	return (
		<Pressable
			onPress={onPress}
			accessibilityRole="button"
			accessibilityState={{ selected }}
			style={({ pressed }) => ({
				flexDirection: 'row',
				alignItems: 'center',
				gap: 12,
				paddingHorizontal: 16,
				minHeight: 48,
				backgroundColor: selected ? colors.brandOrangeSoft : pressed ? colors.background : 'transparent',
			})}
		>
			{icon}
			<Text weight={selected ? 'semibold' : 'medium'} size={15} tone={tone === 'error' ? 'error' : selected ? 'primary' : 'secondary'} style={{ flex: 1 }}>
				{label}
			</Text>
			{right}
		</Pressable>
	);
}
