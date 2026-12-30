import React, { useEffect, useRef, useState } from 'react';
import { type ScrollViewInstance, Image, KeyboardAvoidingView, Linking, Platform, Pressable, ScrollView, TextInput, View } from 'react-native';
import { router, useLocalSearchParams, usePathname, type Href } from 'expo-router';
import * as DocumentPicker from 'expo-document-picker';
import { Camera, ChevronLeft, FileText, Globe, Image as ImageIcon, LayoutTemplate, MapPin, MessageCircle, Mic, Paperclip, SendHorizontal, SlidersHorizontal, Video, Zap } from 'lucide-react-native';
import { usePrivilege } from '@/contexts/PrivilegeContext';
import { useAuth } from '@/contexts/AuthContext';
import { useAppSelector } from '@/store/store';
import { toastError, toastSuccess } from '@/lib/toast';
import { pickPhoto, takePhoto } from '@/lib/upload';
import { apiBaseUrl } from '@/utils/apiBase';
import { orgErrorMessage } from '@/store/services/orgApi';
import {
	chatMediaPath,
	useGetConversationOwnersQuery,
	useGetConversationQuery,
	useGetConversationsQuery,
	useGetQuickRepliesQuery,
	useGetWaTemplatesQuery,
	useMarkConversationReadMutation,
	useReplyToConversationMutation,
	useRequestLocationMutation,
	useSendConversationMediaMutation,
	useSendTemplateToMutation,
	useSetHandoffMutation,
	type ChatChannel,
	type ChatDepartment,
	type ChatMessage,
	type ConversationFilter,
	type ConversationSummary,
	type WaTemplate,
} from '@/store/services/chatAdminApi';
import { useTheme } from '@/theme/ThemeContext';
import Page from '@/components/shell/Page';
import { AccessRestricted } from '@/components/ui/StatePanel';
import { Chip, EmptyState, SearchBox, Select } from '@/components/ui/kit';
import DatePicker from '@/components/ui/DatePicker';
import Skeleton from '@/components/ui/Skeleton';
import Text from '@/components/ui/Text';
import Input from '@/components/ui/Input';
import Button from '@/components/ui/Button';
import Sheet from '@/components/ui/Sheet';

// The web's chatAdmin/ChatInbox: the WhatsApp, Facebook and website chat
// inbox. The list, then one conversation (?phone=): read it, take it over from
// the bot or hand it back, reply with text, photos, documents, quick replies,
// a location request or a WhatsApp template. Refreshes every few seconds (the
// web listens on its live socket).

const FILTERS: { id: ConversationFilter; label: string }[] = [
	{ id: 'all', label: 'All' },
	{ id: 'unread', label: 'Unread' },
	{ id: 'mine', label: 'Mine' },
	{ id: 'unassigned', label: 'Unassigned' },
	{ id: 'agent', label: 'With a person' },
	{ id: 'bot', label: 'Bot' },
];
const CHANNELS: Record<ChatChannel, { label: string; color: string; icon: typeof MessageCircle }> = {
	whatsapp: { label: 'WhatsApp', color: '#25D366', icon: MessageCircle },
	web: { label: 'Website', color: '#2563EB', icon: Globe },
	messenger: { label: 'Facebook', color: '#0866FF', icon: MessageCircle },
};
const phoneLabel = (p: string) => {
	const m = /^\+(234|254|256)(\d{3})(\d{3})(\d+)$/.exec(p);
	return m ? `+${m[1]} ${m[2]} ${m[3]} ${m[4]}` : p;
};
const contactLabel = (phone: string, visitor?: { phone?: string | null } | null) => phoneLabel(visitor?.phone || phone);
const words = (s: string) => s.replace(/_/g, ' ').replace(/^\w/, (c) => c.toUpperCase());
const whenLabel = (iso?: string | null) => {
	if (!iso) return '—';
	const d = new Date(iso);
	const now = new Date();
	const time = d.toLocaleTimeString('en-GB', { hour: '2-digit', minute: '2-digit' });
	if (d.toDateString() === now.toDateString()) return time;
	if ((now.getTime() - d.getTime()) / 86400000 < 6) return `${d.toLocaleDateString('en-GB', { weekday: 'short' })} ${time}`;
	return d.toLocaleDateString('en-GB', { day: 'numeric', month: 'short', ...(d.getFullYear() !== now.getFullYear() ? { year: 'numeric' as const } : {}) });
};
const dateTimeLabel = (iso?: string | null) => (iso ? new Date(iso).toLocaleString('en-GB', { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' }) : '—');
const scoreColor = (q: number) => (q <= 4 ? '#dc2626' : q <= 7 ? '#d97706' : '#16a34a');
const MEDIA: { test: RegExp; label: string; Icon: typeof Camera }[] = [
	{ test: /^(image|photo|picture|sticker|gif)$/i, label: 'Photo', Icon: Camera },
	{ test: /^video$/i, label: 'Video', Icon: Video },
	{ test: /^(audio|voice|voice note|ptt)$/i, label: 'Voice note', Icon: Mic },
	{ test: /^(document|file|pdf)$/i, label: 'Document', Icon: FileText },
	{ test: /^location$/i, label: 'Location', Icon: MapPin },
];
const mediaOf = (kind: string | null | undefined, body: string | null) => {
	const bracket = body?.trim().match(/^\[([a-z ]+)\]\s*([\s\S]*)$/i);
	const k = kind || bracket?.[1];
	const m = k ? MEDIA.find((x) => x.test.test(k.trim())) : undefined;
	if (!m && !(kind && !body)) return null;
	return { label: m?.label ?? words(String(k)), Icon: m?.Icon ?? FileText, caption: bracket ? bracket[2]!.trim() : (body ?? '').trim() };
};
const part = (t: WaTemplate | undefined, type: string) => t?.components?.find((c) => c.type === type);
const variableCount = (t: WaTemplate | undefined) => new Set(part(t, 'BODY')?.text?.match(/\{\{\d+\}\}/g) ?? []).size;

function ModeBadge({ mode, by }: { mode: 'bot' | 'agent' | 'manual'; by?: string | null }) {
	const { colors } = useTheme();
	const look = { bot: { text: 'Bot', bg: colors.brandOrangeSoft, fg: colors.brandOrangeText }, agent: { text: by ? `With ${by}` : 'With a person', bg: '#dbeafe', fg: '#1d4ed8' }, manual: { text: 'Manual only', bg: colors.background, fg: colors.textSecondary } }[mode];
	return (
		<Text size={11} weight="semibold" style={{ paddingHorizontal: 7, paddingVertical: 2, borderRadius: 999, overflow: 'hidden', backgroundColor: look.bg, color: look.fg }}>
			{look.text}
		</Text>
	);
}
function Pill({ text, color }: { text: string; color?: string }) {
	const c = color ?? '#64748b';
	return (
		<Text size={11} weight="medium" style={{ paddingHorizontal: 7, paddingVertical: 1, borderRadius: 999, overflow: 'hidden', backgroundColor: `${c}22`, color: c, borderWidth: 1, borderColor: `${c}55` }}>
			{text}
		</Text>
	);
}

export default function ChatInbox({ department, title = 'Conversations' }: { department?: ChatDepartment; title?: string }) {
	const { canAccess } = usePrivilege();
	const pathname = usePathname();
	const params = useLocalSearchParams<{ phone?: string }>();
	const active = params.phone ?? null;
	const open = (phone: string | null) => router.replace((phone ? `${pathname}?phone=${encodeURIComponent(phone)}` : pathname) as Href);
	if (!canAccess('chatConversations', 'view'))
		return (
			<Page>
				<AccessRestricted />
			</Page>
		);
	return active ? <ConversationPane key={active} phone={active} onBack={() => open(null)} /> : <ConversationList department={department} title={title} onOpen={open} />;
}

function ConversationList({ department, title, onOpen }: { department?: ChatDepartment; title: string; onOpen: (phone: string) => void }) {
	const { colors } = useTheme();
	const [filter, setFilter] = useState<ConversationFilter>('all');
	const [channel, setChannel] = useState<ChatChannel | undefined>(undefined);
	const [ownerId, setOwnerId] = useState('');
	const [from, setFrom] = useState('');
	const [to, setTo] = useState('');
	const [filtersOpen, setFiltersOpen] = useState(false);
	const [q, setQ] = useState('');
	const [search, setSearch] = useState('');
	useEffect(() => {
		const t = setTimeout(() => setSearch(q.trim()), 300);
		return () => clearTimeout(t);
	}, [q]);
	const list = useGetConversationsQuery({ filter, q: search || undefined, department, channel, ownerId: ownerId || undefined, from: from || undefined, to: to || undefined, limit: 100 }, { pollingInterval: 15_000 });
	const owners = useGetConversationOwnersQuery({ department, channel });
	const rows = list.currentData?.data ?? [];
	const loading = list.isLoading || (list.isFetching && !list.currentData);
	const ownerName = owners.data?.data.find((o) => o.id === ownerId)?.name;
	const activeFilters = [filter !== 'all' ? FILTERS.find((f) => f.id === filter)?.label : null, channel ? CHANNELS[channel].label : null, ownerId ? (ownerName ?? 'One agent') : null, from || to ? [from, to].filter(Boolean).join(' – ') : null].filter(Boolean) as string[];
	const clear = () => (setFilter('all'), setChannel(undefined), setOwnerId(''), setFrom(''), setTo(''));
	const [emptyTitle, emptyBody] = search
		? ['No conversation matches', 'Try another name, number or email.']
		: activeFilters.length
			? ['No chats match these filters', 'Try fewer filters, or clear them.']
			: ['No conversations here yet', 'WhatsApp, Facebook and website chats show up as soon as customers write.'];
	return (
		<Page>
			<View style={{ gap: 10 }}>
				<Text weight="semibold" size={20} accessibilityRole="header">
					{title}
				</Text>
				<SearchBox value={q} onChangeText={setQ} placeholder="Search name or phone" />
				<View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
					<Pressable onPress={() => setFiltersOpen(true)} accessibilityRole="button" style={{ flexDirection: 'row', alignItems: 'center', gap: 6, paddingHorizontal: 10, paddingVertical: 6, borderRadius: 999, borderWidth: 1, borderColor: activeFilters.length ? colors.brandOrange : colors.border, backgroundColor: activeFilters.length ? colors.brandOrangeSoft : undefined }}>
						<SlidersHorizontal size={13} color={activeFilters.length ? colors.brandOrangeText : colors.textSecondary} />
						<Text size={12} style={{ color: activeFilters.length ? colors.brandOrangeText : colors.textSecondary }}>
							Filters{activeFilters.length ? ` · ${activeFilters.length}` : ''}
						</Text>
					</Pressable>
					{activeFilters.length ? (
						<>
							<Text tone="tertiary" size={12} numberOfLines={1} style={{ flex: 1 }}>
								{activeFilters.join(' · ')}
							</Text>
							<Pressable onPress={clear} accessibilityRole="button" hitSlop={6}>
								<Text size={12} style={{ color: colors.brandOrangeText }}>
									Clear
								</Text>
							</Pressable>
						</>
					) : null}
				</View>
				{loading ? (
					[0, 1, 2, 3].map((i) => <Skeleton key={i} style={{ height: 64 }} />)
				) : rows.length === 0 ? (
					<EmptyState icon={MessageCircle} title={emptyTitle} message={emptyBody} action={activeFilters.length && !search ? <Button title="Clear filters" variant="outline" onPress={clear} /> : undefined} />
				) : (
					<View style={{ borderRadius: 12, borderWidth: 1, borderColor: colors.border, overflow: 'hidden', backgroundColor: colors.surface }}>
						{rows.map((c, i) => (
							<ConversationRow key={c.phone} c={c} first={!i} onOpen={() => onOpen(c.phone)} />
						))}
					</View>
				)}
				{list.currentData ? (
					<Text tone="tertiary" size={12}>
						{list.currentData.total} conversation{list.currentData.total === 1 ? '' : 's'}
					</Text>
				) : null}
			</View>
			{filtersOpen ? (
				<Sheet visible onClose={() => setFiltersOpen(false)} title="Filter conversations">
					<View style={{ padding: 16, gap: 14 }}>
						<Text weight="medium" size={13}>
							Show
						</Text>
						<View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
							{FILTERS.map((f) => (
								<Chip key={f.id} on={filter === f.id} onPress={() => setFilter(f.id)} label={f.label} />
							))}
						</View>
						<Text weight="medium" size={13}>
							Channel
						</Text>
						<View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
							{[undefined, ...(Object.keys(CHANNELS) as ChatChannel[])].map((ch) => (
								<Chip key={ch ?? 'all'} on={channel === ch} onPress={() => setChannel(ch)} label={ch ? CHANNELS[ch].label : 'All channels'} />
							))}
						</View>
						<Select label="Agent" options={[{ value: '', label: 'Everyone' }, ...(owners.data?.data ?? []).map((o) => ({ value: o.id, label: `${o.name} (${o.chats})` }))]} value={ownerId} onChange={setOwnerId} placeholder={owners.isLoading ? 'Loading…' : 'Everyone'} />
						<Text tone="tertiary" size={12} style={{ marginTop: -8 }}>
							Whose chats: only the people whose chats you can see.
						</Text>
						<Text weight="medium" size={13}>
							Last message
						</Text>
						<View style={{ flexDirection: 'row', gap: 8 }}>
							<View style={{ flex: 1 }}>
								<DatePicker label="From" value={from} max={to || undefined} onChange={(v) => setFrom(v ?? '')} />
							</View>
							<View style={{ flex: 1 }}>
								<DatePicker label="To" value={to} min={from || undefined} onChange={(v) => setTo(v ?? '')} />
							</View>
						</View>
						<View style={{ flexDirection: 'row', gap: 8 }}>
							<Button title="Clear all" variant="outline" style={{ flex: 1 }} disabled={!activeFilters.length} onPress={clear} />
							<Button title={`Show ${list.currentData ? `${list.currentData.total} ` : ''}chat${list.currentData?.total === 1 ? '' : 's'}`} style={{ flex: 1 }} onPress={() => setFiltersOpen(false)} />
						</View>
					</View>
				</Sheet>
			) : null}
		</Page>
	);
}

function ConversationRow({ c, first, onOpen }: { c: ConversationSummary; first: boolean; onOpen: () => void }) {
	const { colors } = useTheme();
	const last = c.lastMessage;
	const media = mediaOf(last.mediaKind, last.body);
	const ch = CHANNELS[c.channel ?? 'whatsapp'];
	return (
		<Pressable onPress={onOpen} accessibilityRole="button" style={{ flexDirection: 'row', gap: 10, padding: 12, borderTopWidth: first ? 0 : 1, borderTopColor: colors.border }}>
			<View>
				<View style={{ width: 42, height: 42, borderRadius: 21, backgroundColor: colors.brandOrangeSoft, alignItems: 'center', justifyContent: 'center' }}>
					<Text weight="bold" size={16} style={{ color: colors.brandOrangeText }}>
						{(c.name || '#').slice(0, 1).toUpperCase()}
					</Text>
				</View>
				<View style={{ position: 'absolute', right: -2, bottom: -2, width: 18, height: 18, borderRadius: 9, backgroundColor: colors.surface, alignItems: 'center', justifyContent: 'center' }}>
					<ch.icon size={11} color={ch.color} />
				</View>
			</View>
			<View style={{ flex: 1, gap: 3 }}>
				<View style={{ flexDirection: 'row', gap: 6 }}>
					<Text weight={c.unread ? 'bold' : 'semibold'} size={14} numberOfLines={1} style={{ flex: 1 }}>
						{c.name || contactLabel(c.phone, c.visitor)}
					</Text>
					<Text tone="tertiary" size={11}>
						{whenLabel(c.lastMessageAt)}
					</Text>
				</View>
				<View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
					{media ? <media.Icon size={13} color={colors.textTertiary} /> : null}
					<Text tone="secondary" size={13} numberOfLines={1} style={{ flex: 1 }}>
						{last.direction === 'outbound' ? (last.sender === 'bot' ? 'Bot: ' : 'You: ') : ''}
						{media ? media.caption || media.label : (last.body ?? '')}
					</Text>
					{c.unread > 0 ? (
						<View accessibilityLabel={`${c.unread} unread`} style={{ minWidth: 20, height: 20, borderRadius: 10, paddingHorizontal: 5, backgroundColor: '#25D366', alignItems: 'center', justifyContent: 'center' }}>
							<Text size={11} weight="bold" style={{ color: '#fff' }}>
								{c.unread}
							</Text>
						</View>
					) : null}
				</View>
				<View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 4 }}>
					<ModeBadge mode={c.mode} by={c.handoffBy} />
					{c.owner?.name ? <Pill text={c.owner.name} /> : null}
					{c.score ? <Pill text={`AI ${c.score.quality}/10`} color={scoreColor(c.score.quality)} /> : null}
					{c.score?.likelyLost ? <Pill text="Likely lost" color="#dc2626" /> : null}
					{c.tags.slice(0, 2).map((t) => (
						<Pill key={t.id} text={t.name} color={t.color} />
					))}
				</View>
			</View>
		</Pressable>
	);
}

function ConversationPane({ phone, onBack }: { phone: string; onBack: () => void }) {
	const { colors } = useTheme();
	const { canAccess } = usePrivilege();
	const { user } = useAuth();
	const q = useGetConversationQuery(phone, { pollingInterval: 8_000 });
	const [markRead] = useMarkConversationReadMutation();
	const [handoff, { isLoading: switching }] = useSetHandoffMutation();
	const [scoreOpen, setScoreOpen] = useState(false);
	const scroll = useRef<ScrollViewInstance>(null);
	const c = q.data?.data;
	const canWrite = canAccess('chatConversations', 'edit');
	const count = c?.messages.length ?? 0;
	useEffect(() => {
		markRead(phone).catch(() => undefined);
	}, [phone, count, markRead]);
	const take = async (mode: 'agent' | 'bot') => {
		try {
			await handoff({ phone, mode, by: user?.name }).unwrap();
			toastSuccess(mode === 'agent' ? 'You have the conversation: the bot is quiet' : 'Handed back to the bot');
		} catch (e) {
			toastError(orgErrorMessage(e, "Couldn't change who answers."));
		}
	};
	return (
		<KeyboardAvoidingView style={{ flex: 1, backgroundColor: colors.background }} behavior={Platform.OS === 'ios' ? 'padding' : undefined} keyboardVerticalOffset={90}>
			<View style={{ flexDirection: 'row', alignItems: 'center', gap: 8, padding: 10, borderBottomWidth: 1, borderBottomColor: colors.border, backgroundColor: colors.surface }}>
				<Pressable onPress={onBack} accessibilityRole="button" accessibilityLabel="Back to conversations" hitSlop={8} style={{ padding: 4 }}>
					<ChevronLeft size={22} color={colors.textPrimary} />
				</Pressable>
				<View style={{ flex: 1 }}>
					<Text weight="semibold" size={15} numberOfLines={1}>
						{c ? c.name || contactLabel(c.phone, c.visitor) : 'Loading…'}
					</Text>
					{c ? (
						<Text tone="tertiary" size={11} numberOfLines={1}>
							{CHANNELS[c.channel ?? 'whatsapp'].label}
							{c.page ? ` · ${c.page.name ?? `Page ${c.page.id}`}` : ''} · {contactLabel(c.phone, c.visitor)}
							{c.visitor?.email ? ` · ${c.visitor.email}` : ''} · {c.owner ? `Owner: ${c.owner.name}` : 'Unassigned'}
						</Text>
					) : null}
				</View>
				{c ? <ModeBadge mode={c.mode} by={c.handoffBy} /> : null}
			</View>
			{q.isLoading ? (
				<View style={{ padding: 16, gap: 10 }}>
					{[0, 1, 2, 3].map((i) => (
						<Skeleton key={i} style={{ height: 48, width: i % 2 ? '60%' : '70%', alignSelf: i % 2 ? 'flex-end' : 'flex-start' }} />
					))}
				</View>
			) : !c ? (
				<Text tone="secondary" style={{ padding: 16 }}>
					This conversation isn’t yours to open.
				</Text>
			) : (
				<>
					{canWrite && !c.readOnly && c.mode !== 'manual' ? (
						<View style={{ flexDirection: 'row', padding: 8, gap: 8, backgroundColor: colors.surface }}>
							<Button title={c.mode === 'agent' ? 'Hand back to bot' : 'Take over'} size="sm" variant={c.mode === 'agent' ? 'outline' : 'primary'} disabled={switching} onPress={() => void take(c.mode === 'agent' ? 'bot' : 'agent')} />
						</View>
					) : null}
					{c.score ? (
						<Pressable onPress={() => setScoreOpen(!scoreOpen)} accessibilityRole="button" accessibilityState={{ expanded: scoreOpen }} style={{ paddingHorizontal: 12, paddingVertical: 8, gap: 4, backgroundColor: colors.surface, borderBottomWidth: 1, borderBottomColor: colors.border }}>
							<View style={{ flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', gap: 6 }}>
								<Text weight="semibold" size={12} style={{ color: scoreColor(c.score.quality) }}>
									AI score {c.score.quality}/10
								</Text>
								{c.score.likelyLost ? <Pill text="Likely lost" color="#dc2626" /> : null}
								<Text tone="secondary" size={12} numberOfLines={scoreOpen ? undefined : 1} style={{ flex: 1 }}>
									{c.score.issues.length ? c.score.issues.map(words).join(' · ') : 'No issues found'}
								</Text>
							</View>
							{scoreOpen ? (
								<Text tone="secondary" size={12}>
									{c.score.reasoning || 'No reason given.'} Read {dateTimeLabel(c.score.at)}
									{c.score.responder ? ` · answered by ${c.score.responder === 'bot' ? 'the bot' : c.score.responder === 'agent' ? 'a person' : c.score.responder}` : ''}
								</Text>
							) : null}
						</Pressable>
					) : null}
					<ScrollView ref={scroll} style={{ flex: 1 }} contentContainerStyle={{ padding: 12, gap: 6 }} onContentSizeChange={() => scroll.current?.scrollToEnd({ animated: false })}>
						{c.entry ? (
							<View style={{ padding: 10, borderRadius: 10, backgroundColor: colors.surface, gap: 4, borderWidth: 1, borderColor: colors.border }}>
								{c.entry.photoUrl ? <Image source={{ uri: c.entry.photoUrl }} resizeMode="cover" style={{ width: '100%', height: 140, borderRadius: 8 }} /> : null}
								<Text weight="medium" size={12}>
									Came from a {c.entry.source === 'ADS' ? 'Facebook ad' : c.entry.postId ? 'Facebook post' : 'Facebook link'}
									{c.entry.title ? `: ${c.entry.title}` : ''}
								</Text>
								{c.entry.text ? (
									<Text tone="secondary" size={12} numberOfLines={4}>
										{c.entry.text}
									</Text>
								) : null}
								{c.entry.permalink ? (
									<Pressable onPress={() => void Linking.openURL(c.entry!.permalink!)} accessibilityRole="link">
										<Text size={12} style={{ color: colors.brandOrangeText }}>
											Open on Facebook
										</Text>
									</Pressable>
								) : null}
								<Text tone="tertiary" size={11}>
									The bot answers about this product first.
								</Text>
							</View>
						) : null}
						{c.messages.map((m) => (
							<Bubble key={m.id} m={m} />
						))}
					</ScrollView>
					{c.readOnly ? (
						<Text tone="secondary" size={12} style={{ padding: 12, backgroundColor: colors.surface }}>
							Copied from the old chatbot, which still answers this WhatsApp number: reply from the old chatbot until the number moves to the CRM.
						</Text>
					) : canWrite ? (
						<Composer phone={phone} windowOpen={c.windowOpen} channel={c.channel ?? 'whatsapp'} botAnswering={c.mode === 'bot'} />
					) : (
						<Text tone="secondary" size={12} style={{ padding: 12, backgroundColor: colors.surface }}>
							You can read this conversation; your role doesn’t include replying.
						</Text>
					)}
				</>
			)}
		</KeyboardAvoidingView>
	);
}

function Bubble({ m }: { m: ChatMessage }) {
	const { colors, isDarkMode } = useTheme();
	const mine = m.direction === 'outbound';
	const bot = m.sender === 'bot';
	const who = bot ? (m.name ?? 'Bot') : m.sender === 'agent' ? (m.name ?? 'Agent') : m.sender === 'system' ? 'Automatic' : null;
	const bg = mine ? (isDarkMode ? '#005c4b' : '#d9fdd3') : colors.surface;
	return (
		<View style={{ alignSelf: mine ? 'flex-end' : 'flex-start', maxWidth: '82%', padding: 8, borderRadius: 10, backgroundColor: bg, gap: 3 }}>
			{who ? (
				<Text size={11} weight="semibold" style={{ color: colors.brandOrangeText }}>
					{bot ? '🤖 ' : ''}
					{who}
				</Text>
			) : null}
			{m.media ? <MediaView media={m.media} /> : null}
			{m.body ? (
				<Text size={14} selectable>
					{m.body}
				</Text>
			) : null}
			<Text tone="tertiary" size={10} style={{ alignSelf: 'flex-end' }}>
				{dateTimeLabel(m.at)}
				{mine && m.deliveryStatus ? `  ${m.deliveryStatus === 'read' ? '✓✓ read' : m.deliveryStatus === 'delivered' ? '✓✓' : m.deliveryStatus === 'failed' ? '⚠ not sent' : '✓'}` : ''}
			</Text>
			{m.deliveryStatus === 'failed' && m.deliveryError ? (
				<Text size={11} style={{ color: colors.error }}>
					{m.deliveryError}
				</Text>
			) : null}
		</View>
	);
}

function MediaView({ media }: { media: NonNullable<ChatMessage['media']> }) {
	const { colors } = useTheme();
	const token = useAppSelector((s) => (s as { auth?: { token?: string | null } }).auth?.token);
	const [failed, setFailed] = useState(false);
	const src = media.url ?? (media.mediaId ? `${apiBaseUrl().replace(/\/+$/, '')}/${chatMediaPath(media.mediaId).replace(/^\/+/, '')}` : null);
	const headers = !media.url && token ? { Authorization: `Bearer ${token}` } : undefined;
	if (media.kind === 'location')
		return media.lat != null ? (
			<Pressable onPress={() => void Linking.openURL(`https://www.google.com/maps?q=${media.lat},${media.lng}`)} accessibilityRole="link">
				<Text size={13} style={{ color: colors.brandOrangeText }}>
					📍 {media.label ?? 'Location'}
				</Text>
			</Pressable>
		) : (
			<Text size={13}>📍 {media.label}</Text>
		);
	if (media.kind === 'template') return <Text size={13}>📨 Template {media.name}</Text>;
	if (failed) return <Text tone="tertiary" size={12}>[{words(media.kind)} no longer available]</Text>;
	if (!src) return <Text size={13}>📎 {media.filename ?? words(media.kind)}</Text>;
	if (media.kind === 'image' || media.kind === 'sticker') return <Image source={{ uri: src, headers }} onError={() => setFailed(true)} resizeMode="cover" accessibilityLabel={media.caption ?? 'Photo'} style={{ width: 220, height: 220, borderRadius: 8 }} />;
	return (
		<Text size={13} style={{ color: colors.brandOrangeText }}>
			{media.kind === 'video' ? '🎬 Video' : media.kind === 'audio' ? '🎤 Voice note' : `📄 ${media.filename ?? 'Document'}`}
			<Text tone="tertiary" size={11}>
				{' '}
				(open on the web to play)
			</Text>
		</Text>
	);
}

const EMOJIS = ['👍', '❤️', '😂', '😮', '😢', '🙏', '😀', '😊', '😉', '🙂', '🤗', '👌', '✌️', '💪', '📞', '📍', '⏰', '🧊', '⚡', '☀️', '🚚', '💰', '📦'];

function Composer({ phone, windowOpen, channel, botAnswering }: { phone: string; windowOpen: boolean; channel: ChatChannel; botAnswering: boolean }) {
	const { colors } = useTheme();
	const { canAccess } = usePrivilege();
	const { user } = useAuth();
	const web = channel === 'web';
	const messenger = channel === 'messenger';
	const [text, setText] = useState('');
	const [templating, setTemplating] = useState(channel === 'whatsapp' && !windowOpen);
	const [panel, setPanel] = useState<'emoji' | 'quick' | 'attach' | null>(null);
	const [tookOver, setTookOver] = useState<string | null>(null);
	const [reply, { isLoading }] = useReplyToConversationMutation();
	const [sendMedia, { isLoading: uploading }] = useSendConversationMediaMutation();
	const [askLocation] = useRequestLocationMutation();
	const [handoff] = useSetHandoffMutation();
	const canQuick = canAccess('chatQuickReplies', 'view');
	const quick = useGetQuickRepliesQuery(undefined, { skip: !canQuick });
	const typing = (value: string) => {
		setText(value);
		if (!botAnswering || !value.trim() || tookOver === phone) return;
		setTookOver(phone);
		handoff({ phone, mode: 'agent', by: user?.name })
			.unwrap()
			.catch((e: unknown) => (setTookOver(null), toastError(orgErrorMessage(e, "Couldn't take the chat over from the bot: tap Take over."))));
	};
	const send = async () => {
		const body = text.trim();
		if (!body) return;
		try {
			await reply({ phone, text: body }).unwrap();
			setText('');
			setPanel(null);
		} catch (e) {
			toastError(orgErrorMessage(e, "Couldn't send it."));
		}
	};
	const upload = async (f: { uri: string; name: string; type: string }) => {
		const form = new FormData();
		form.append('file', f as unknown as Blob);
		if (text.trim()) form.append('caption', text.trim());
		try {
			await sendMedia({ phone, form }).unwrap();
			setText('');
			setPanel(null);
			toastSuccess('Sent');
		} catch (e) {
			toastError(orgErrorMessage(e, "Couldn't send the file."));
		}
	};
	const attach = async (kind: 'photo' | 'camera' | 'document') => {
		if (kind === 'document') {
			const r = await DocumentPicker.getDocumentAsync({ type: ['application/pdf', 'application/msword', 'application/vnd.openxmlformats-officedocument.*', 'application/vnd.ms-excel', 'application/vnd.ms-powerpoint', 'text/plain', 'text/csv'] });
			if (!r.canceled) await upload({ uri: r.assets[0]!.uri, name: r.assets[0]!.name, type: r.assets[0]!.mimeType ?? 'application/octet-stream' });
			return;
		}
		const ph = kind === 'camera' ? await takePhoto() : await pickPhoto();
		if (ph === 'denied') return toastError('Camera access unavailable or denied. Please grant camera permission.');
		if (ph) await upload({ uri: ph.uri, name: ph.name, type: ph.type });
	};
	if (templating) return <TemplateSender phone={phone} windowOpen={windowOpen} onCancel={windowOpen ? () => setTemplating(false) : undefined} />;
	if (messenger && !windowOpen)
		return (
			<Text size={12} style={{ padding: 12, color: colors.warning, backgroundColor: colors.surface }}>
				More than 7 days since the customer wrote: Facebook only allows a reply once they write again.
			</Text>
		);
	const attachItems = [
		{ label: 'Photo', Icon: ImageIcon, color: '#8b5cf6', onPress: () => void attach('photo') },
		{ label: 'Camera', Icon: Camera, color: '#e11d48', onPress: () => void attach('camera') },
		{ label: 'Document', Icon: FileText, color: '#2563eb', onPress: () => void attach('document') },
		...(channel === 'whatsapp'
			? [
					{ label: 'Ask for location', Icon: MapPin, color: '#16a34a', onPress: () => void askLocation(phone).unwrap().then(() => toastSuccess('Location request sent')).catch((e: unknown) => toastError(orgErrorMessage(e, "Couldn't send it."))) },
					{ label: 'Template', Icon: LayoutTemplate, color: '#f59e0b', onPress: () => setTemplating(true) },
				]
			: []),
	];
	return (
		<View style={{ backgroundColor: colors.surface, borderTopWidth: 1, borderTopColor: colors.border }}>
			{panel === 'emoji' ? (
				<View style={{ flexDirection: 'row', flexWrap: 'wrap', padding: 8, gap: 4 }}>
					{EMOJIS.map((e) => (
						<Pressable key={e} onPress={() => typing(`${text}${e}`)} accessibilityRole="button" accessibilityLabel={e} style={{ padding: 6 }}>
							<Text size={22}>{e}</Text>
						</Pressable>
					))}
				</View>
			) : null}
			{panel === 'quick' ? (
				<ScrollView style={{ maxHeight: 220 }} contentContainerStyle={{ padding: 8, gap: 6 }}>
					{(quick.data?.data ?? []).map((r) => (
						<Pressable key={r.id} onPress={() => (typing(r.body), setPanel(null))} accessibilityRole="button" style={{ padding: 8, borderRadius: 8, borderWidth: 1, borderColor: colors.border }}>
							<Text weight="medium" size={13}>
								{r.title}
							</Text>
							<Text tone="secondary" size={12} numberOfLines={2}>
								{r.body}
							</Text>
						</Pressable>
					))}
					{!quick.data?.data.length ? (
						<Text tone="tertiary" size={12}>
							No quick replies yet.
						</Text>
					) : null}
				</ScrollView>
			) : null}
			{panel === 'attach' ? (
				<View style={{ flexDirection: 'row', flexWrap: 'wrap', padding: 10, gap: 14 }}>
					{attachItems.map((a) => (
						<Pressable key={a.label} onPress={a.onPress} accessibilityRole="button" style={{ alignItems: 'center', gap: 4, width: 64 }}>
							<View style={{ width: 44, height: 44, borderRadius: 22, backgroundColor: a.color, alignItems: 'center', justifyContent: 'center' }}>
								<a.Icon size={20} color="#fff" />
							</View>
							<Text size={11} tone="secondary" style={{ textAlign: 'center' }}>
								{a.label}
							</Text>
						</Pressable>
					))}
				</View>
			) : null}
			<View style={{ flexDirection: 'row', alignItems: 'flex-end', gap: 6, padding: 8 }}>
				<Pressable onPress={() => setPanel(panel === 'emoji' ? null : 'emoji')} accessibilityRole="button" accessibilityLabel="Emoji" style={{ padding: 8 }}>
					<Text size={20}>🙂</Text>
				</Pressable>
				{canQuick ? (
					<Pressable onPress={() => setPanel(panel === 'quick' ? null : 'quick')} accessibilityRole="button" accessibilityLabel="Quick replies" style={{ padding: 8 }}>
						<Zap size={20} color={colors.textSecondary} />
					</Pressable>
				) : null}
				{!web ? (
					<Pressable onPress={() => setPanel(panel === 'attach' ? null : 'attach')} accessibilityRole="button" accessibilityLabel="Attach" style={{ padding: 8 }}>
						<Paperclip size={20} color={colors.textSecondary} />
					</Pressable>
				) : null}
				<TextInput value={text} onChangeText={typing} placeholder="Type a message" placeholderTextColor={colors.textTertiary} multiline accessibilityLabel="Message" style={{ flex: 1, maxHeight: 132, minHeight: 40, paddingHorizontal: 12, paddingVertical: 9, borderRadius: 20, backgroundColor: colors.background, color: colors.textPrimary, fontSize: 15 }} />
				<Pressable onPress={() => void send()} disabled={!text.trim() || isLoading || uploading} accessibilityRole="button" accessibilityLabel="Send" style={{ width: 42, height: 42, borderRadius: 21, backgroundColor: text.trim() ? '#25D366' : colors.border, alignItems: 'center', justifyContent: 'center' }}>
					<SendHorizontal size={18} color="#fff" />
				</Pressable>
			</View>
			{uploading ? (
				<Text tone="tertiary" size={11} style={{ paddingHorizontal: 12, paddingBottom: 6 }}>
					Sending…
				</Text>
			) : null}
		</View>
	);
}

function TemplateSender({ phone, windowOpen, onCancel }: { phone: string; windowOpen: boolean; onCancel?: () => void }) {
	const { colors } = useTheme();
	const { canAccess } = usePrivilege();
	const canTemplates = canAccess('chatTemplates', 'view');
	const templates = useGetWaTemplatesQuery(undefined, { skip: !canTemplates });
	const [name, setName] = useState('');
	const [vars, setVars] = useState<string[]>([]);
	const [send, { isLoading }] = useSendTemplateToMutation();
	const approved = (templates.data?.data ?? []).filter((t) => t.status === 'APPROVED');
	const chosen = approved.find((t) => `${t.name}|${t.language}` === name);
	const count = variableCount(chosen);
	const body = part(chosen, 'BODY')?.text ?? '';
	const preview = body.replace(/\{\{(\d+)\}\}/g, (_, n: string) => vars[Number(n) - 1] || `{{${n}}}`);
	return (
		<View style={{ padding: 12, gap: 10, backgroundColor: colors.surface, borderTopWidth: 1, borderTopColor: colors.border }}>
			{!windowOpen ? (
				<Text size={12} style={{ color: colors.warning }}>
					More than 24 hours since the customer wrote: WhatsApp only allows an approved template until they reply.
				</Text>
			) : null}
			{canTemplates ? (
				<>
					<Select label="Template" placeholder={templates.isLoading ? 'Loading…' : 'Pick an approved template'} options={approved.map((t) => ({ value: `${t.name}|${t.language}`, label: `${words(t.name)} (${t.language})` }))} value={name} onChange={(v) => (setName(v), setVars([]))} />
					{Array.from({ length: count }, (_, i) => (
						<Input key={i} label={`Value {{${i + 1}}}`} value={vars[i] ?? ''} onChangeText={(v) => setVars((s) => Object.assign([...s], { [i]: v }))} />
					))}
					{chosen ? (
						<Text size={13} style={{ padding: 8, borderRadius: 8, backgroundColor: colors.background }}>
							{preview}
						</Text>
					) : null}
				</>
			) : (
				<Text tone="secondary" size={13}>
					Your role doesn’t include templates.
				</Text>
			)}
			<View style={{ flexDirection: 'row', gap: 8 }}>
				{onCancel ? <Button title="Back to typing" size="sm" variant="outline" onPress={onCancel} /> : null}
				<Button
					title="Send template"
					size="sm"
					disabled={!chosen}
					loading={isLoading}
					onPress={() =>
						void send({ phone, templateName: chosen!.name, language: chosen!.language, variables: vars.slice(0, count) })
							.unwrap()
							.then(() => (toastSuccess('Template sent'), setName('')))
							.catch((e: unknown) => toastError(orgErrorMessage(e, "Couldn't send the template.")))
					}
				/>
			</View>
		</View>
	);
}
