import React, { useEffect, useEffectEvent, useMemo, useState } from 'react';
import { Animated, Easing, Modal, Pressable, View } from 'react-native';
import * as Haptics from 'expo-haptics';
import { X } from 'lucide-react-native';
import { useActiveDepartment } from '@/hooks/useActiveDepartment';
import { textOn, useGetActiveAnnouncementsQuery, useMarkAnnouncementViewedMutation, type Announcement } from '@/store/services/announcementsApi';
import { useTheme } from '@/theme/ThemeContext';
import Text from '@/components/ui/Text';
import Button from '@/components/ui/Button';

// The web's announcements/AnnouncementLayer + AnnouncementDisplay: shows the
// signed-in person the announcements meant for them, on every screen.
//   banner   shown once, then marked seen
//   modal    shown until "Got it" (marked dismissed)
//   marquee  scrolls at the top until it ends or the person closes it
// A sound plays on the web; the phone gives a short buzz instead.

type Shown = Pick<Announcement, 'id' | 'title' | 'message' | 'color' | 'displaySeconds' | 'style'> & { sound?: Announcement['sound'] };

const previewListeners = new Set<(a: Shown) => void>();
/** Show an announcement on this screen only, without recording anything (the form's Preview). */
export const previewAnnouncement = (a: Shown) => previewListeners.forEach((l) => l(a));

// Already handled this session (survives screen changes).
const shownThisSession = new Set<string>();

const buzz = (a: Shown) => {
	if (a.sound && a.sound !== 'none') void Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success).catch(() => undefined);
};

export function BannerCard({ a, onDone }: { a: Shown; onDone: () => void }) {
	const fg = textOn(a.color);
	const done = useEffectEvent(onDone);
	useEffect(() => {
		const t = setTimeout(() => done(), Math.max(3, a.displaySeconds) * 1000);
		return () => clearTimeout(t);
	}, [a.id, a.displaySeconds]);
	return (
		<View accessibilityRole="alert" style={{ flexDirection: 'row', gap: 10, padding: 14, borderRadius: 12, backgroundColor: a.color, shadowColor: '#000', shadowOpacity: 0.15, shadowRadius: 10, elevation: 6 }}>
			<View style={{ flex: 1, gap: 2 }}>
				<Text weight="semibold" size={14} style={{ color: fg }}>
					{a.title}
				</Text>
				<Text size={13} style={{ color: fg }} numberOfLines={4}>
					{a.message}
				</Text>
			</View>
			<Pressable onPress={onDone} accessibilityRole="button" accessibilityLabel="Close" hitSlop={10}>
				<X size={18} color={fg} />
			</Pressable>
		</View>
	);
}

export function MarqueeStrip({ items, onClose, once, onEnd }: { items: Shown[]; onClose?: (id: string) => void; once?: boolean; onEnd?: () => void }) {
	const [width, setWidth] = useState(0);
	const [textWidth, setTextWidth] = useState(0);
	const [x] = useState(() => new Animated.Value(0));
	const first = items[0];
	const text = items.map((a) => `${a.title}: ${a.message.replace(/\s+/g, ' ')}`).join('     •     ');
	const ended = useEffectEvent(() => onEnd?.());
	useEffect(() => {
		if (!width || !textWidth) return;
		x.setValue(width);
		const run = Animated.timing(x, { toValue: -textWidth, duration: ((width + textWidth) / 60) * 1000, easing: Easing.linear, useNativeDriver: true });
		const anim = once ? run : Animated.loop(run);
		anim.start(({ finished }) => {
			if (finished && once) ended();
		});
		return () => anim.stop();
	}, [width, textWidth, x, once]);
	if (!first) return null;
	const fg = textOn(first.color);
	return (
		<View accessibilityRole="text" accessibilityLabel={text} onLayout={(e) => setWidth(e.nativeEvent.layout.width)} style={{ flexDirection: 'row', alignItems: 'center', height: 34, backgroundColor: first.color, overflow: 'hidden' }}>
			<Animated.View style={{ flexDirection: 'row', width: 10000, transform: [{ translateX: x }], position: 'absolute', left: 0 }}>
				<Text weight="medium" size={13} numberOfLines={1} onLayout={(e) => setTextWidth(e.nativeEvent.layout.width)} style={{ color: fg }}>
					{text}
				</Text>
			</Animated.View>
			{onClose ? (
				<Pressable onPress={() => items.forEach((a) => onClose(a.id))} accessibilityRole="button" accessibilityLabel="Close" hitSlop={8} style={{ marginLeft: 'auto', paddingHorizontal: 10, height: '100%', justifyContent: 'center', backgroundColor: first.color }}>
					<X size={16} color={fg} />
				</Pressable>
			) : null}
		</View>
	);
}

export function MustClickDialog({ a, busy, onGotIt, count }: { a: Shown; busy?: boolean; onGotIt: () => void; count?: { at: number; of: number } }) {
	const { colors } = useTheme();
	return (
		<Modal visible transparent animationType="fade" onRequestClose={() => undefined}>
			<View style={{ flex: 1, backgroundColor: 'rgba(0,0,0,0.45)', alignItems: 'center', justifyContent: 'center', padding: 24 }}>
				<View accessibilityViewIsModal style={{ width: '100%', maxWidth: 420, borderRadius: 14, overflow: 'hidden', backgroundColor: colors.surface }}>
					<View style={{ height: 8, backgroundColor: a.color }} />
					<View style={{ padding: 20, gap: 10 }}>
						{count && count.of > 1 ? (
							<Text tone="tertiary" size={12}>
								{count.at} of {count.of}
							</Text>
						) : null}
						<Text weight="semibold" size={18} accessibilityRole="header">
							{a.title}
						</Text>
						<Text size={14}>{a.message}</Text>
						<Button title="Got it" loading={busy} onPress={onGotIt} style={{ marginTop: 8 }} />
					</View>
				</View>
			</View>
		</Modal>
	);
}

/** Rendered once by the signed-in frame. */
export default function AnnouncementLayer() {
	const { active: department } = useActiveDepartment();
	const { data, refetch } = useGetActiveAnnouncementsQuery({ department: department ?? undefined }, { pollingInterval: 5 * 60_000, skip: !department });
	const [markViewed] = useMarkAnnouncementViewedMutation();
	const [banners, setBanners] = useState<Shown[]>([]);
	const [closed, setClosed] = useState<Set<string>>(() => new Set());
	const [preview, setPreview] = useState<Shown | null>(null);
	const [busy, setBusy] = useState(false);

	// Check again when the next scheduled one starts (within the day).
	const nextStartsAt = data?.nextStartsAt;
	useEffect(() => {
		if (!nextStartsAt) return;
		const wait = new Date(nextStartsAt).getTime() - Date.now() + 1000;
		if (wait > 24 * 3600_000) return;
		const t = setTimeout(() => void refetch(), Math.max(1000, wait));
		return () => clearTimeout(t);
	}, [nextStartsAt, refetch]);

	useEffect(() => {
		const onPreview = (a: Shown) => {
			buzz(a);
			if (a.style === 'banner') setBanners((b) => [...b.filter((x) => x.id !== a.id), a]);
			else setPreview(a);
		};
		previewListeners.add(onPreview);
		return () => void previewListeners.delete(onPreview);
	}, []);

	const active = useMemo(() => (data?.data ?? []).filter((a) => !closed.has(a.id)), [data, closed]);

	// New ones: buzz, record that they were seen, and queue banners.
	useEffect(() => {
		const fresh = active.filter((a) => !shownThisSession.has(a.id));
		if (!fresh.length) return;
		for (const a of fresh) shownThisSession.add(a.id);
		const loud = fresh.find((a) => a.sound !== 'none');
		if (loud) buzz(loud);
		for (const a of fresh) markViewed({ id: a.id }).unwrap().catch(() => shownThisSession.delete(a.id));
		const newBanners = fresh.filter((a) => a.style === 'banner');
		if (newBanners.length) setTimeout(() => setBanners((b) => [...b, ...newBanners.filter((n) => !b.some((x) => x.id === n.id))]), 0);
	}, [active, markViewed]);

	const close = (id: string) => {
		setClosed((s) => new Set(s).add(id));
		markViewed({ id, dismissed: true })
			.unwrap()
			.catch(() => undefined);
	};

	const modals = active.filter((a) => a.style === 'modal');
	const modal = preview?.style === 'modal' ? preview : modals[0];
	const marquees = active.filter((a) => a.style === 'marquee');

	const gotIt = () => {
		if (!modal) return;
		if (modal === preview) return setPreview(null);
		setBusy(true);
		setClosed((s) => new Set(s).add(modal.id));
		markViewed({ id: modal.id, dismissed: true })
			.unwrap()
			.catch(() => undefined)
			.finally(() => setBusy(false));
	};

	return (
		<>
			{marquees.length ? <MarqueeStrip items={marquees} onClose={close} /> : null}
			{preview?.style === 'marquee' ? <MarqueeStrip items={[preview]} once onEnd={() => setPreview(null)} onClose={() => setPreview(null)} /> : null}
			{banners.length ? (
				<View pointerEvents="box-none" style={{ position: 'absolute', top: 96, left: 12, right: 12, zIndex: 60, gap: 8 }}>
					{banners.slice(0, 3).map((a) => (
						<BannerCard key={a.id} a={a} onDone={() => setBanners((b) => b.filter((x) => x.id !== a.id))} />
					))}
				</View>
			) : null}
			{modal ? <MustClickDialog a={modal} busy={busy} onGotIt={gotIt} count={modal === preview ? undefined : { at: 1, of: modals.length }} /> : null}
		</>
	);
}
