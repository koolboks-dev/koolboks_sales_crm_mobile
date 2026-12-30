import React from 'react';
import { Image, Pressable, View } from 'react-native';
import * as WebBrowser from 'expo-web-browser';
import { X } from 'lucide-react-native';
import { S4N_STATUS_LABEL, type S4nDecision, type S4nMedia, type S4nStatus } from '@/store/services/scrap4newApi';
import { useTheme } from '@/theme/ThemeContext';
import Text from '@/components/ui/Text';

// The web's scrap4new/S4nUi: stage colours, status and decision pills,
// money and dates, and media thumbnails.

const TZ = 'Africa/Lagos';
export const STAGE_COLOR: Record<S4nStatus, string> = {
	submitted: '#64748B',
	under_evaluation: '#0EA5E9',
	price_approval: '#B45309',
	offer_generated: '#3B82F6',
	needs_time: '#F59E0B',
	price_review: '#D97706',
	accepted: '#16A34A',
	freezer_selection: '#0D9488',
	koolbuy_form: '#2563EB',
	credit_assessment: '#6366F1',
	debit_mandate: '#9333EA',
	sales_order: '#0891B2',
	delivery_scheduled: '#EA580C',
	completed: '#059669',
	declined: '#DC2626',
	closed: '#94A3B8',
};
export const soft = (hex: string, alpha = 0.14) => {
	const n = parseInt(hex.slice(1), 16);
	return `rgba(${(n >> 16) & 255}, ${(n >> 8) & 255}, ${n & 255}, ${alpha})`;
};
export const CONDITION_COLOR = (v?: string | null) => (v === 'Working' || v === 'working' ? '#16A34A' : '#DC2626');
export const CLEANLINESS_COLOR: Record<string, string> = { Excellent: '#16A34A', Good: '#2563EB', Fair: '#D97706', Poor: '#DC2626' };
export const shortDay = (iso?: string | null) => (iso ? new Date(iso.length === 10 ? `${iso}T12:00:00` : iso).toLocaleDateString('en-GB', { day: '2-digit', month: 'short', year: 'numeric', timeZone: TZ }) : '—');
export const dayTime = (iso?: string | null) => (iso ? new Date(iso).toLocaleString('en-GB', { day: '2-digit', month: 'short', hour: '2-digit', minute: '2-digit', timeZone: TZ }) : '—');
export const todayYmd = () => new Date().toLocaleDateString('en-CA', { timeZone: TZ });
export const nowHm = () => new Date().toLocaleTimeString('en-GB', { hour: '2-digit', minute: '2-digit', hour12: false, timeZone: TZ });
export const COMPONENT_WORD = { solar_panel: 'Solar panels', battery: 'Battery' } as const;
export const BATTERY_WORD: Record<string, string> = { tubular: 'Tubular', lithium_ion: 'Lithium-ion' };

export function Pill({ text, color }: { text: string; color: string }) {
	return (
		<Text size={12} weight="semibold" style={{ alignSelf: 'flex-start', paddingHorizontal: 8, paddingVertical: 2, borderRadius: 999, overflow: 'hidden', backgroundColor: soft(color), color }}>
			{text}
		</Text>
	);
}
export function StatusPill({ status, label }: { status: S4nStatus; label?: string }) {
	return <Pill text={label ?? S4N_STATUS_LABEL[status] ?? status} color={STAGE_COLOR[status] ?? '#94A3B8'} />;
}
const DECISION_COLOR: Record<S4nDecision, string> = { pending: '#94A3B8', accepted: '#16A34A', rejected: '#DC2626', needs_time: '#D97706' };
const DECISION_WORD: Record<S4nDecision, string> = { pending: 'Pending', accepted: 'Accepted', rejected: 'Rejected', needs_time: 'Needs time' };
export function DecisionPill({ decision }: { decision: S4nDecision }) {
	return <Pill text={DECISION_WORD[decision] ?? decision} color={DECISION_COLOR[decision] ?? '#94A3B8'} />;
}

/** Photo and video thumbnails; tap to open, × to remove (when onRemove is given). */
export function Thumbs({ media, onRemove, size = 64 }: { media: (S4nMedia & { url?: string | null })[]; onRemove?: (ref: string) => void; size?: number }) {
	const { colors } = useTheme();
	if (!media.length) return null;
	return (
		<View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 6 }}>
			{media.map((m, i) => (
				<View key={m.ref}>
					<Pressable onPress={() => m.url && void WebBrowser.openBrowserAsync(m.url)} accessibilityRole="imagebutton" accessibilityLabel={`${m.kind} ${i + 1}`}>
						{m.kind === 'photo' && m.url ? (
							<Image source={{ uri: m.url }} style={{ width: size, height: size, borderRadius: 8, backgroundColor: colors.background }} />
						) : (
							<View style={{ width: size, height: size, borderRadius: 8, backgroundColor: '#111827', alignItems: 'center', justifyContent: 'center' }}>
								<Text size={18} style={{ color: '#fff' }}>
									{m.kind === 'video' ? '▶' : '📷'}
								</Text>
							</View>
						)}
					</Pressable>
					{onRemove ? (
						<Pressable onPress={() => onRemove(m.ref)} accessibilityRole="button" accessibilityLabel={`Remove ${m.kind} ${i + 1}`} hitSlop={6} style={{ position: 'absolute', top: -6, right: -6, width: 20, height: 20, borderRadius: 10, backgroundColor: colors.error, alignItems: 'center', justifyContent: 'center' }}>
							<X size={12} color="#fff" />
						</Pressable>
					) : null}
				</View>
			))}
		</View>
	);
}
