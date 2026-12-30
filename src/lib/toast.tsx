import React, { useEffect, useState } from 'react';
import { Animated, Pressable, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { CircleAlert, CircleCheck, Info } from 'lucide-react-native';
import { useTheme } from '@/theme/ThemeContext';
import { RADIUS } from '@/theme/tokens';
import Text from '@/components/ui/Text';

// The web's toasts (utils/toastWithSound: toastSuccess, toastError, toastInfo),
// the same calls, shown at the top of the phone's screen for a few seconds.

type Kind = 'success' | 'error' | 'info' | 'warn';
type Toast = { id: number; kind: Kind; message: string };
let next = 1;
let current: Toast | null = null;
const listeners = new Set<(t: Toast | null) => void>();
const show = (kind: Kind, message: string) => {
	current = { id: next++, kind, message };
	listeners.forEach((l) => l(current));
};
export const toastSuccess = (message: string) => show('success', message);
export const toastError = (message: string) => show('error', message);
export const toastInfo = (message: string) => show('info', message);
export const toastWarning = (message: string) => show('warn', message);

/** The API's message for a failed request, else a fallback (web: orgErrorMessage / useApiError). */
export const apiErrorMessage = (err: unknown, fallback = 'Something went wrong. Please try again.') => {
	const e = err as { data?: { message?: string; error?: string }; status?: number | string };
	if (e?.data?.message) return e.data.message;
	if (e?.data?.error) return e.data.error;
	if (e?.status === 'FETCH_ERROR') return 'Unable to reach the server. Please check your connection and try again.';
	return fallback;
};

/** Mounted once, at the top of the app. */
export function ToastHost() {
	const { colors } = useTheme();
	const insets = useSafeAreaInsets();
	const [toast, setToast] = useState<Toast | null>(null);
	const [y] = useState(() => new Animated.Value(-120));
	useEffect(() => {
		const l = (t: Toast | null) => setToast(t);
		listeners.add(l);
		return () => {
			listeners.delete(l);
		};
	}, []);
	useEffect(() => {
		if (!toast) return;
		Animated.spring(y, { toValue: 0, useNativeDriver: true, speed: 16, bounciness: 6 }).start();
		const t = setTimeout(() => Animated.timing(y, { toValue: -120, duration: 200, useNativeDriver: true }).start(() => setToast((c) => (c?.id === toast.id ? null : c))), 3500);
		return () => clearTimeout(t);
	}, [toast, y]);
	if (!toast) return null;
	const Icon = toast.kind === 'success' ? CircleCheck : toast.kind === 'info' ? Info : CircleAlert;
	const tint = toast.kind === 'success' ? colors.statusOn : toast.kind === 'error' ? colors.error : toast.kind === 'warn' ? colors.warning : colors.brandOrange;
	return (
		<Animated.View pointerEvents="box-none" style={{ position: 'absolute', top: insets.top + 8, left: 12, right: 12, zIndex: 100, transform: [{ translateY: y }] }}>
			<Pressable
				onPress={() => setToast(null)}
				accessibilityLiveRegion="polite"
				accessibilityRole="alert"
				style={{ flexDirection: 'row', alignItems: 'center', gap: 10, padding: 14, borderRadius: RADIUS, backgroundColor: colors.surface, borderWidth: 1, borderColor: colors.border, shadowColor: '#000', shadowOpacity: 0.15, shadowRadius: 12, shadowOffset: { width: 0, height: 4 }, elevation: 8 }}
			>
				<Icon size={20} color={tint} />
				<View style={{ flex: 1 }}>
					<Text size={14} weight="medium">
						{toast.message}
					</Text>
				</View>
			</Pressable>
		</Animated.View>
	);
}
