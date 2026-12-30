import React, { useEffect, useState } from 'react';
import { Pressable, View } from 'react-native';
import { router, type Href } from 'expo-router';
import * as Location from 'expo-location';
import { AlertTriangle, Clock3, CloudRain, Heart } from 'lucide-react-native';
import { useGetWeatherQuery } from '@/store/services/weatherApi';
import { useGetOutTodayQuery, type OutToday } from '@/store/services/teamApi';
import { KUDOS_KINDS, useGetMostAppreciatedQuery, useGetMyKudosQuery, useGiveKudosMutation, type Kudos, type KudosKind } from '@/store/services/kudosApi';
import { useGetChatPeopleQuery } from '@/store/services/chatApi';
import { KS_SLA_LABEL, naira, useGetKsDealsQuery, useGetKsMeQuery, type KsSla, type KsStatus } from '@/store/services/koolspaceApi';
import { useAuth } from '@/contexts/AuthContext';
import { toastError, toastSuccess } from '@/lib/toast';
import { useTheme } from '@/theme/ThemeContext';
import { RADIUS } from '@/theme/tokens';
import Text from '@/components/ui/Text';
import Button from '@/components/ui/Button';
import Sheet from '@/components/ui/Sheet';
import RankBadge from '@/components/ui/RankBadge';
import { Card, PersonAvatar, Select, Tag, TextArea } from '@/components/ui/kit';

// The cards at the foot of My day and the other home pages (web:
// birthday/BirthdayDayCard, weather/WeatherCard, team/OutTodayStrip,
// kudos/KudosCard + GiveKudosModal, koolspace/MyKoolSpaceCard).

/** My day on their birthday: a cake and a greeting, all day. */
export function BirthdayDayCard({ name }: { name?: string }) {
	const { colors } = useTheme();
	return (
		<View style={{ flexDirection: 'row', alignItems: 'center', gap: 16, padding: 16, borderRadius: RADIUS, borderWidth: 1, borderColor: colors.brandOrange, backgroundColor: colors.brandOrangeSoft }}>
			<Text size={44} style={{ lineHeight: 52 }} accessibilityElementsHidden>
				🎂
			</Text>
			<View style={{ flex: 1 }}>
				<Text weight="semibold" size={17}>
					Happy birthday{name ? `, ${name}` : ''}! 🎉
				</Text>
				<Text tone="secondary" size={13}>
					Everyone at Koolboks wishes you a great day. Enjoy it!
				</Text>
			</View>
		</View>
	);
}

type At = { lat: number; lng: number };
const SOURCE: Record<string, string> = { here: 'Where you are', 'check-in': 'Near your last check-in', visit: 'Near your last visit' };

/** Weather where you're working: now, today's range, the next hours, any rain warning. Hidden without a location. */
export function WeatherCard({ at }: { at?: At | null }) {
	const { colors } = useTheme();
	// Without one from the page: the phone's, only when location is already allowed (no prompt just for the weather).
	const [quiet, setQuiet] = useState<At | null>(null);
	useEffect(() => {
		if (at) return;
		let live = true;
		void (async () => {
			const p = await Location.getForegroundPermissionsAsync().catch(() => null);
			if (!p?.granted) return;
			const pos = (await Location.getLastKnownPositionAsync({ maxAge: 30 * 60 * 1000 }).catch(() => null)) ?? (await Location.getCurrentPositionAsync({ accuracy: Location.Accuracy.Balanced }).catch(() => null));
			if (pos && live) setQuiet({ lat: pos.coords.latitude, lng: pos.coords.longitude });
		})();
		return () => {
			live = false;
		};
	}, [at]);
	const where = at ?? quiet ?? undefined;
	const w = useGetWeatherQuery(where, { pollingInterval: 30 * 60 * 1000 }).data?.data;
	if (!w || w.source === 'none' || !w.current) return null;
	return (
		<View style={{ padding: 16, gap: 12, borderRadius: RADIUS, borderWidth: 1, borderColor: colors.border, backgroundColor: colors.surface }}>
			<View style={{ flexDirection: 'row', alignItems: 'center', gap: 12 }}>
				<Text size={30} style={{ lineHeight: 36 }}>
					{w.current.emoji}
				</Text>
				<View>
					<Text weight="semibold" size={20}>
						{w.current.temp}°{' '}
						<Text size={14}>{w.current.label}</Text>
					</Text>
					<Text tone="tertiary" size={12}>
						{SOURCE[w.source] ?? 'Your area'}
						{w.today ? ` · ${w.today.min}°–${w.today.max}°` : ''}
						{w.today?.rainChance != null ? ` · rain ${w.today.rainChance}%` : ''}
					</Text>
				</View>
			</View>
			{w.warning ? (
				<View accessibilityRole="alert" style={{ flexDirection: 'row', gap: 8, padding: 10, borderRadius: RADIUS, backgroundColor: 'rgba(245,126,22,0.12)' }}>
					<CloudRain size={16} color={colors.brandOrange} />
					<Text size={13} style={{ flex: 1 }}>
						<Text weight="bold" size={13}>
							{w.warning.text}.
						</Text>{' '}
						Plan outdoor visits and installs around it, and keep freezers and panels covered.
					</Text>
				</View>
			) : null}
			{w.hours && w.hours.length > 0 ? (
				<View style={{ flexDirection: 'row' }}>
					{w.hours.slice(0, 6).map((h) => (
						<View key={h.time} style={{ flex: 1, alignItems: 'center', paddingVertical: 4 }} accessibilityLabel={`${h.hour}: ${h.label}, ${h.temp}°, rain ${h.rainChance}%`}>
							<Text tone="tertiary" size={11}>
								{h.hour}
							</Text>
							<Text size={17}>{h.emoji}</Text>
							<Text size={12}>{h.temp}°</Text>
							<Text size={10} style={{ color: h.rainChance >= 60 ? colors.brandOrange : colors.textTertiary }}>
								{h.rainChance}%
							</Text>
						</View>
					))}
				</View>
			) : null}
		</View>
	);
}

type Group = 'onLeave' | 'dayOff' | 'inField';
const GROUPS: { key: Group; label: string; emoji: string }[] = [
	{ key: 'onLeave', label: 'On leave', emoji: '🌴' },
	{ key: 'dayOff', label: 'Day off', emoji: '🏠' },
	{ key: 'inField', label: 'Out in the field', emoji: '📍' },
];
const shortDate = (ymd: string) => new Date(`${ymd}T12:00:00Z`).toLocaleDateString('en-GB', { weekday: 'short', day: 'numeric', month: 'short', timeZone: 'UTC' });
const detail = (d: OutToday, g: Group, i: number) => {
	if (g === 'onLeave') {
		const p = d.onLeave[i]!;
		return `${p.sick ? '🤒 ' : ''}${p.type} · back ${shortDate(p.back)}`;
	}
	if (g === 'inField') return `${d.inField[i]!.visits} visit${d.inField[i]!.visits === 1 ? '' : 's'} today`;
	return 'Not working today';
};

/** Who's out today: on leave, day off, out on visits; tap a group for the names. */
export function OutTodayStrip() {
	const { colors } = useTheme();
	const d = useGetOutTodayQuery(undefined, { pollingInterval: 10 * 60 * 1000 }).data?.data;
	const [open, setOpen] = useState<Group | null>(null);
	if (!d) return null;
	const total = d.counts.onLeave + d.counts.dayOff + d.counts.inField;
	if (!total) return null;
	const people = open ? d[open] : [];
	return (
		<View style={{ padding: 12, gap: 10, borderRadius: RADIUS, borderWidth: 1, borderColor: colors.border, backgroundColor: colors.surface }}>
			<View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' }}>
				<Text weight="semibold" size={13}>
					Who&apos;s out today
				</Text>
				<Pressable onPress={() => router.push('/team' as Href)} accessibilityRole="link" hitSlop={8}>
					<Text tone="orange" size={13}>
						Team
					</Text>
				</Pressable>
			</View>
			<View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
				{GROUPS.map((g) => {
					const n = d.counts[g.key];
					const on = open === g.key;
					return (
						<Pressable
							key={g.key}
							disabled={!n}
							onPress={() => setOpen(on ? null : g.key)}
							accessibilityRole="button"
							accessibilityState={{ expanded: on, disabled: !n }}
							style={{ flexDirection: 'row', alignItems: 'center', gap: 6, paddingVertical: 4, paddingLeft: 6, paddingRight: 12, borderRadius: 999, borderWidth: 1, borderColor: on ? colors.brandOrange : colors.border, backgroundColor: on ? colors.brandOrangeSoft : 'transparent', opacity: n ? 1 : 0.5 }}
						>
							<View style={{ flexDirection: 'row' }}>
								{d[g.key].length ? d[g.key].slice(0, 3).map((p, i) => <View key={p.id} style={{ marginLeft: i ? -6 : 0 }}><PersonAvatar name={p.name} uri={p.avatar} size={20} /></View>) : <Text size={13}>{g.emoji}</Text>}
							</View>
							<Text size={12}>
								{n} {g.label.toLowerCase()}
								{g.key === 'onLeave' && d.counts.sick ? ` (${d.counts.sick} sick)` : ''}
							</Text>
						</Pressable>
					);
				})}
			</View>
			{open ? (
				<View style={{ gap: 10 }}>
					{people.length ? (
						people.map((p, i) => (
							<View key={p.id} style={{ flexDirection: 'row', alignItems: 'center', gap: 10 }}>
								<PersonAvatar name={p.name} uri={p.avatar} size={32} />
								<View style={{ flex: 1 }}>
									<Text size={14} numberOfLines={1}>
										{p.name}
									</Text>
									<Text tone="tertiary" size={12} numberOfLines={1}>
										{[[p.role, p.department].filter(Boolean).join(' · '), detail(d, open, i)].filter(Boolean).join(' · ')}
									</Text>
								</View>
							</View>
						))
					) : (
						<Text tone="tertiary" size={13}>
							Nobody.
						</Text>
					)}
				</View>
			) : null}
		</View>
	);
}

/** "2h ago", "3d ago", "12 Nov". */
export const when = (iso: string) => {
	const mins = Math.max(0, Math.round((Date.now() - Date.parse(iso)) / 60000));
	if (mins < 1) return 'just now';
	if (mins < 60) return `${mins}m ago`;
	if (mins < 60 * 24) return `${Math.round(mins / 60)}h ago`;
	if (mins < 60 * 24 * 7) return `${Math.round(mins / 1440)}d ago`;
	return new Date(iso).toLocaleDateString('en-GB', { day: 'numeric', month: 'short' });
};

export function KudosLine({ k, show = 'from' }: { k: Kudos; show?: 'from' | 'to' | 'both' }) {
	const who = show === 'both' ? `${k.from.name} → ${k.to.name}` : show === 'from' ? `From ${k.from.name}` : `To ${k.to.name}`;
	return (
		<View style={{ flexDirection: 'row', gap: 12, paddingVertical: 10 }}>
			<Text size={20}>{k.emoji}</Text>
			<View style={{ flex: 1 }}>
				<Text size={14}>“{k.reason}”</Text>
				<Text tone="tertiary" size={12}>
					{who} · {k.kindLabel} · {when(k.createdAt)}
				</Text>
			</View>
		</View>
	);
}

const MAX_REASON = 280;

/** Thank a teammate: who, what kind, and why (web: GiveKudosModal). */
export function GiveKudosSheet({ open, onClose, toId: preset }: { open: boolean; onClose: () => void; toId?: string }) {
	const { colors } = useTheme();
	const { user } = useAuth();
	const meId = String(user?._id ?? user?.id ?? '');
	const people = useGetChatPeopleQuery(undefined, { skip: !open }).data?.data ?? [];
	const [toId, setToId] = useState(preset ?? '');
	const [kind, setKind] = useState<KudosKind>('thanks');
	const [reason, setReason] = useState('');
	const [error, setError] = useState<string | null>(null);
	const [give, { isLoading }] = useGiveKudosMutation();
	const close = () => {
		setToId(preset ?? '');
		setKind('thanks');
		setReason('');
		setError(null);
		onClose();
	};
	const send = async () => {
		if (!toId) return setError('Pick who you’re thanking');
		if (!reason.trim()) return setError('Say what you’re thanking them for');
		try {
			const r = await give({ toId, kind, reason: reason.trim() }).unwrap();
			toastSuccess(`${r.data.emoji} Kudos sent to ${r.data.to.name}`);
			close();
		} catch (e) {
			toastError((e as { data?: { message?: string } })?.data?.message ?? 'Couldn’t send the kudos. Try again.');
		}
	};
	return (
		<Sheet visible={open} onClose={close} title="Say thanks">
			<View style={{ padding: 16, gap: 20 }}>
				<Select
					label="Who are you thanking?"
					placeholder="Pick a teammate"
					options={people.filter((p) => p.id !== meId).map((p) => ({ value: p.id, label: p.role ? `${p.name} · ${p.role}` : p.name }))}
					value={toId}
					onChange={(v) => {
						setToId(v);
						setError(null);
					}}
				/>
				<View style={{ gap: 8 }}>
					<Text weight="medium" size={13} tone="secondary">
						What for?
					</Text>
					<View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
						{KUDOS_KINDS.map((k) => {
							const on = kind === k.value;
							return (
								<Pressable key={k.value} onPress={() => setKind(k.value)} accessibilityRole="button" accessibilityState={{ selected: on }} style={{ paddingHorizontal: 12, paddingVertical: 6, borderRadius: 999, borderWidth: 1, borderColor: on ? colors.brandOrange : colors.border, backgroundColor: on ? colors.brandOrangeSoft : 'transparent' }}>
									<Text size={13} style={{ color: on ? colors.brandOrangeText : colors.textSecondary }}>
										{k.emoji} {k.label}
									</Text>
								</Pressable>
							);
						})}
					</View>
				</View>
				<TextArea
					label="Why? (they'll see this)"
					value={reason}
					onChangeText={(v) => {
						setReason(v);
						setError(null);
					}}
					max={MAX_REASON}
					placeholder="Thanks for covering my calls on Tuesday!"
					error={error}
				/>
				<View style={{ flexDirection: 'row', gap: 12 }}>
					<Button title="Cancel" variant="outline" style={{ flex: 1 }} onPress={close} />
					<Button title="Send kudos" style={{ flex: 1 }} loading={isLoading} onPress={send} />
				</View>
			</View>
		</Sheet>
	);
}

/** Kudos on My day: what you've been thanked for, this month's most appreciated, and Say thanks. */
export function KudosCard() {
	const { colors } = useTheme();
	const [open, setOpen] = useState(false);
	const mine = useGetMyKudosQuery().data?.data;
	const top = useGetMostAppreciatedQuery().data?.data?.people ?? [];
	const received = mine?.received.slice(0, 3) ?? [];
	return (
		<View style={{ padding: 16, borderRadius: RADIUS, borderWidth: 1, borderColor: colors.border, backgroundColor: colors.surface }}>
			<View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 12 }}>
				<View style={{ flexDirection: 'row', alignItems: 'center', gap: 8, flexShrink: 1 }}>
					<Heart size={16} color={colors.brandOrange} />
					<Text weight="semibold" size={15}>
						Kudos
					</Text>
					{mine && mine.counts.receivedThisMonth > 0 ? (
						<Text tone="tertiary" size={12}>
							{mine.counts.receivedThisMonth} for you this month
						</Text>
					) : null}
				</View>
				<Button title="Say thanks" size="sm" onPress={() => setOpen(true)} />
			</View>
			{received.length > 0 ? (
				<View style={{ marginTop: 8 }}>
					{received.map((k) => (
						<KudosLine key={k.id} k={k} />
					))}
				</View>
			) : (
				<Text tone="secondary" size={13} style={{ marginTop: 12 }}>
					Someone helped you out lately? Say thanks: it takes ten seconds and makes their day.
				</Text>
			)}
			{top.length > 0 ? (
				<View style={{ marginTop: 12, padding: 12, borderRadius: RADIUS, backgroundColor: colors.background }}>
					<Text weight="semibold" tone="tertiary" size={12} style={{ letterSpacing: 0.5 }}>
						MOST APPRECIATED THIS MONTH
					</Text>
					<View style={{ flexDirection: 'row', flexWrap: 'wrap', columnGap: 20, rowGap: 6, marginTop: 8 }}>
						{top.slice(0, 3).map((p) => (
							<View key={p.id} style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
								<RankBadge rank={p.rank} size={16} />
								<Text weight="medium" size={13}>
									{p.name}
								</Text>
								<Text tone="tertiary" size={13}>
									{p.kudos}
								</Text>
							</View>
						))}
					</View>
				</View>
			) : null}
			<Pressable onPress={() => router.push('/kudos' as Href)} accessibilityRole="link" style={{ marginTop: 12 }}>
				<Text tone="orange" weight="medium" size={13}>
					See all kudos →
				</Text>
			</Pressable>
			<GiveKudosSheet open={open} onClose={() => setOpen(false)} />
		</View>
	);
}

/** A KoolSpace deal's status (web: koolspace/KsUi DealStatusPill). */
export function DealStatusPill({ status, label }: { status: KsStatus; label: string }) {
	return <Tag text={label} tone={status === 'active' ? 'ok' : status === 'rejected' || status === 'cancelled' ? 'error' : status === 'on_hold' ? 'warn' : undefined} />;
}

/** A KoolSpace deal's SLA (web: koolspace/KsUi SlaPill). */
export function SlaPill({ sla }: { sla: KsSla | undefined }) {
	const { colors } = useTheme();
	if (!sla) return null;
	const color = sla === 'breached' ? colors.error : sla === 'at_risk' ? colors.warning : colors.textSecondary;
	const Icon = sla === 'on_time' ? Clock3 : AlertTriangle;
	return (
		<View style={{ flexDirection: 'row', alignItems: 'center', gap: 4, paddingHorizontal: 8, paddingVertical: 1, borderRadius: 999, borderWidth: 1, borderColor: sla === 'on_time' ? colors.border : color, backgroundColor: colors.background }}>
			<Icon size={12} color={color} />
			<Text weight="medium" size={11} style={{ color, lineHeight: 15 }}>
				{KS_SLA_LABEL[sla]}
			</Text>
		</View>
	);
}

/** My day: the KoolSpace customers this agent prospected, with their stage and this week's buying. */
export function MyKoolSpaceCard() {
	const { colors } = useTheme();
	const me = useGetKsMeQuery();
	const deals = useGetKsDealsQuery({ mine: true, limit: 50 }, { skip: !me.data });
	if (!me.data || !deals.data) return null;
	const agent = me.data.data.agent;
	const items = deals.data.data.items.filter((d) => d.salesAgent.id === agent?.id && !['cancelled', 'rejected'].includes(d.status));
	if (items.length === 0 && !agent?.code) return null;
	const behind = items.filter((d) => {
		const w = d.marketplace?.summary?.this_week;
		return w?.target != null && Number(w.spent ?? 0) < Number(w.target);
	}).length;
	return (
		<Card
			title="My KoolSpace customers"
			aside={
				<View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
					{behind > 0 ? <Tag text={`${behind} behind this week`} tone="warn" /> : null}
					<Pressable onPress={() => router.push('/sales/koolspace-deals' as Href)} accessibilityRole="link">
						<Text tone="orange" weight="medium" size={13}>
							All
						</Text>
					</Pressable>
				</View>
			}
		>
			{agent?.code ? (
				<Text tone="tertiary" size={12} style={{ paddingHorizontal: 16, paddingTop: 12 }}>
					Your User ID{' '}
					<Text weight="bold" size={12}>
						{agent.code}
					</Text>
					. Customers who register or buy through your marketplace link show here.
				</Text>
			) : null}
			{items.length === 0 ? (
				<Text tone="secondary" size={13} style={{ padding: 16 }}>
					No KoolSpace customers yet.
				</Text>
			) : (
				<View style={{ paddingVertical: 4 }}>
					{items.slice(0, 8).map((d) => {
						const w = d.marketplace?.summary?.this_week;
						return (
							<Pressable key={d.id} onPress={() => router.push(`/sales/koolspace-deals/${d.id}` as Href)} accessibilityRole="button" style={({ pressed }) => ({ paddingHorizontal: 16, paddingVertical: 10, backgroundColor: pressed ? colors.background : 'transparent' })}>
								<View style={{ flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', gap: 6 }}>
									<Text weight="semibold" size={14} numberOfLines={1}>
										{d.businessName || d.customerName}
									</Text>
									<DealStatusPill status={d.status} label={d.statusLabel} />
									{['open', 'active'].includes(d.status) && d.sla ? <SlaPill sla={d.sla} /> : null}
								</View>
								<Text tone="secondary" size={12} numberOfLines={1}>
									{d.currentStageLabel} · {naira(d.weeklyTotal)}/week
									{w?.target != null ? ` · this week ${naira(Number(w.spent ?? 0))} of ${naira(Number(w.target))}` : d.marketplace ? ' · on the marketplace' : ' · not on the marketplace yet'}
								</Text>
							</Pressable>
						);
					})}
				</View>
			)}
		</Card>
	);
}
