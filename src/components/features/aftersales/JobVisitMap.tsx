import React, { useMemo } from 'react';
import { Linking, Pressable, View } from 'react-native';
import { MapPin } from 'lucide-react-native';
import { type Job, type JobStep, type PhotoSlot, slotOf } from '@/store/services/aftersalesApi';
import { useTheme } from '@/theme/ThemeContext';
import MapboxMap, { type MapRoute } from '@/components/ui/MapboxMap';
import Text from '@/components/ui/Text';
import { STEPS } from './JobWork';
import { when } from './AfterSalesUi';

// The web's JobVisitMap: where the engineer was on the job (for the RMC and admins).

const PHOTO_NAME: Record<PhotoSlot, string> = {
	ppe: 'Engineer with the freezer (PPE)',
	unit: 'Before work',
	repair: 'The repair',
	test: 'The test',
	confirm: 'Customer’s sign-off',
	completion: 'The finished job',
};

interface VisitPoint {
	id: string;
	title: string;
	lat: number;
	lng: number;
	accuracy: number | null;
	at: string | null;
	photo?: string;
}

const ok = (lat: unknown, lng: unknown): lat is number => typeof lat === 'number' && typeof lng === 'number' && Number.isFinite(lat) && Number.isFinite(lng) && !(lat === 0 && lng === 0);

/** Every place the engineer captured: each stage in visit order (or the check-in alone, for older jobs), then the photos' own GPS. */
const visitPoints = (job: Job): VisitPoint[] => {
	const out: VisitPoint[] = [];
	const photos = job.photos as Record<string, { url: string; lat?: number | null; lng?: number | null; takenAt?: string } | undefined> & { extra?: Job['photos']['extra'] };
	for (const s of STEPS) {
		const g = job.stageGps?.[s.step as JobStep];
		if (g && ok(g.lat, g.lng)) out.push({ id: `stage-${s.step}`, title: s.title, lat: g.lat, lng: g.lng, accuracy: g.accuracy, at: g.at, photo: photos?.[slotOf(s.step as JobStep)]?.url });
	}
	if (!out.length && job.checkIn && ok(job.checkIn.lat, job.checkIn.lng)) {
		out.push({ id: 'stage-check-in', title: 'Check in', lat: job.checkIn.lat, lng: job.checkIn.lng, accuracy: job.checkIn.accuracyM, at: job.checkedInAt, photo: photos?.ppe?.url });
	}
	for (const [slot, p] of Object.entries(photos ?? {})) {
		if (slot === 'extra' || !p || Array.isArray(p) || !('url' in p) || !ok(p.lat, p.lng)) continue;
		out.push({ id: `photo-${slot}`, title: `Photo: ${PHOTO_NAME[slot as PhotoSlot] ?? slot}`, lat: p.lat as number, lng: p.lng as number, accuracy: null, at: p.takenAt ?? null, photo: p.url });
	}
	for (const p of photos?.extra ?? []) {
		if (ok(p.lat, p.lng)) out.push({ id: `extra-${p.id}`, title: `Photo: ${p.label || 'Evidence'}`, lat: p.lat as number, lng: p.lng as number, accuracy: null, at: p.takenAt ?? null, photo: p.url });
	}
	return out;
};

/**
 * The trail: every point in the order it was captured (stages and photos together); points without a
 * time keep their place after the timed ones. The same place twice in a row (a stage and its photo) is one stop.
 */
const trailOf = (points: VisitPoint[]): VisitPoint[] => {
	const ms = (p: VisitPoint) => (p.at ? new Date(p.at).getTime() : NaN);
	const sorted = points
		.map((p, i) => ({ p, i }))
		.sort((a, b) => {
			const x = ms(a.p);
			const y = ms(b.p);
			if (Number.isFinite(x) && Number.isFinite(y) && x !== y) return x - y;
			if (Number.isFinite(x) !== Number.isFinite(y)) return Number.isFinite(x) ? -1 : 1;
			return a.i - b.i;
		})
		.map(({ p }) => p);
	const out: VisitPoint[] = [];
	for (const p of sorted) {
		const prev = out[out.length - 1];
		if (prev && Math.abs(prev.lat - p.lat) < 1e-6 && Math.abs(prev.lng - p.lng) < 1e-6) out[out.length - 1] = { ...prev, title: `${prev.title} + ${p.title}`, photo: prev.photo ?? p.photo };
		else out.push({ ...p });
	}
	return out;
};

const metres = (m: number | null) => (m == null ? null : m < 1000 ? `±${Math.round(m)} m` : `±${(m / 1000).toFixed(1)} km`);

/** One trail through every point the engineer captured, numbered in the order taken (1 → 2 → 3…), with the list underneath. */
export default function JobVisitMap({ job }: { job: Job }) {
	const { colors } = useTheme();
	const stops = useMemo(() => trailOf(visitPoints(job)), [job]);
	const routes = useMemo<MapRoute[]>(() => [{ id: job.id, label: job.engineerName || 'The engineer', color: '#F57E16', points: stops.map((p) => ({ lat: p.lat, lng: p.lng, title: `${p.title}${p.at ? ` · ${when(p.at)}` : ''}`, photo: p.photo })) }], [job.id, job.engineerName, stops]);
	if (!stops.length) {
		return (
			<View style={{ flexDirection: 'row', alignItems: 'center', gap: 8, padding: 16 }}>
				<MapPin size={16} color={colors.textTertiary} />
				<Text tone="tertiary" size={13} style={{ flex: 1 }}>
					No location captured yet. The engineer’s GPS shows here once they check in.
				</Text>
			</View>
		);
	}
	const fitKey = stops.map((p) => `${p.lat},${p.lng}`).join('|');
	return (
		<View>
			<View style={{ padding: 12 }}>
				<MapboxMap routes={routes} pins={[]} fitKey={fitKey} height={300} label="Where the engineer was" />
			</View>
			{stops.map((p, n) => (
				<View key={p.id} style={{ flexDirection: 'row', alignItems: 'flex-start', gap: 10, paddingHorizontal: 16, paddingVertical: 10, borderTopWidth: 1, borderTopColor: colors.border }}>
					<View style={{ width: 20, height: 20, borderRadius: 10, marginTop: 1, backgroundColor: '#F57E16', alignItems: 'center', justifyContent: 'center' }}>
						<Text size={11} weight="semibold" style={{ color: '#fff' }}>
							{n + 1}
						</Text>
					</View>
					<View style={{ flex: 1, gap: 2 }}>
						<Text weight="medium" size={13}>
							{p.title}
						</Text>
						<Text tone="tertiary" size={12}>
							{[p.at && when(p.at), `${p.lat.toFixed(5)}, ${p.lng.toFixed(5)}`, metres(p.accuracy)].filter(Boolean).join(' · ')}
						</Text>
					</View>
					<Pressable onPress={() => void Linking.openURL(`https://www.google.com/maps/search/?api=1&query=${p.lat},${p.lng}`)} accessibilityRole="link" accessibilityLabel={`Open ${p.title} in Google Maps`} hitSlop={8}>
						<Text tone="orange" size={13}>
							Open
						</Text>
					</Pressable>
				</View>
			))}
		</View>
	);
}
