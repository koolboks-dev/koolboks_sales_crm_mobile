import React, { useMemo, useState } from 'react';
import { Pressable, View } from 'react-native';
import { router, type Href } from 'expo-router';
import { Bell } from 'lucide-react-native';
import { useAuth } from '@/contexts/AuthContext';
import { useActiveDepartment } from '@/hooks/useActiveDepartment';
import { useGetNotificationsByUserIdQuery, useMarkAllNotificationsAsReadMutation, useMarkNotificationAsReadMutation, type AppNotification } from '@/store/services/shellApi';
import { showsInDepartment } from '@/utils/notificationDepartment';
import { useTheme } from '@/theme/ThemeContext';
import Text from '@/components/ui/Text';
import Sheet from '@/components/ui/Sheet';

const ago = (iso?: string) => {
	if (!iso) return '';
	const mins = Math.round((Date.now() - new Date(iso).getTime()) / 60000);
	if (mins < 1) return 'just now';
	if (mins < 60) return `${mins}m ago`;
	const h = Math.round(mins / 60);
	if (h < 24) return `${h}h ago`;
	const d = Math.round(h / 24);
	return d < 7 ? `${d}d ago` : new Date(iso).toLocaleDateString();
};

/**
 * The header's bell (web: NotificationBell + NotificationDropdown): each
 * department's bell shows its own notifications and the ones about the
 * person; checked every minute; a tap opens what it's about.
 */
export default function NotificationBell() {
	const { colors } = useTheme();
	const { user } = useAuth();
	const ownId = String(user?.id || user?._id || '');
	const { active } = useActiveDepartment();
	const { data } = useGetNotificationsByUserIdQuery(ownId, { skip: !ownId, pollingInterval: 60000 });
	const [markAsRead] = useMarkNotificationAsReadMutation();
	const [markAll] = useMarkAllNotificationsAsReadMutation();
	const [open, setOpen] = useState(false);
	const notifications = useMemo(() => (data?.notifications ?? []).filter((n) => showsInDepartment(n, active)), [data, active]);
	const unread = notifications.filter((n) => !n.isRead).length;

	const openOne = (n: AppNotification) => {
		if (!n.isRead) void markAsRead(n.id);
		const link = (n.data as { link?: unknown } | undefined)?.link;
		setOpen(false);
		if (typeof link === 'string' && link.startsWith('/')) router.push(link as Href);
	};

	return (
		<>
			<Pressable onPress={() => setOpen(true)} hitSlop={6} accessibilityRole="button" accessibilityLabel={unread ? `Notifications, ${unread} unread` : 'Notifications'} style={{ padding: 6 }}>
				<Bell size={22} color={colors.textSecondary} strokeWidth={1.8} />
				{unread > 0 ? (
					<View style={{ position: 'absolute', top: 1, right: 0, minWidth: 17, height: 17, borderRadius: 9, paddingHorizontal: 4, backgroundColor: colors.error, alignItems: 'center', justifyContent: 'center', borderWidth: 2, borderColor: colors.surface }}>
						<Text weight="bold" size={9} style={{ color: '#FFFFFF', lineHeight: 11 }}>
							{unread > 99 ? '99+' : unread}
						</Text>
					</View>
				) : null}
			</Pressable>
			<Sheet visible={open} onClose={() => setOpen(false)} title="Notifications">
				{unread > 0 ? (
					<Pressable onPress={() => markAll({ userId: ownId })} style={{ alignSelf: 'flex-end', paddingHorizontal: 16, paddingVertical: 6 }} accessibilityRole="button">
						<Text tone="orange" weight="semibold" size={13}>
							Mark all as read
						</Text>
					</Pressable>
				) : null}
				{notifications.length === 0 ? (
					<View style={{ padding: 32, alignItems: 'center', gap: 6 }}>
						<Bell size={32} color={colors.textTertiary} strokeWidth={1.5} />
						<Text tone="tertiary">{"You're all caught up"}</Text>
					</View>
				) : (
					notifications.map((n) => (
						<Pressable
							key={n.id}
							onPress={() => openOne(n)}
							style={({ pressed }) => ({ flexDirection: 'row', gap: 12, paddingHorizontal: 16, paddingVertical: 12, backgroundColor: pressed ? colors.background : n.isRead ? 'transparent' : colors.brandOrangeSoft, borderBottomWidth: 1, borderBottomColor: colors.border })}
						>
							<View style={{ width: 8, paddingTop: 7 }}>{!n.isRead ? <View style={{ width: 8, height: 8, borderRadius: 4, backgroundColor: colors.brandOrange }} /> : null}</View>
							<View style={{ flex: 1, gap: 2 }}>
								{n.user?.name ? (
									<Text weight="semibold" size={13}>
										{n.user.name}
									</Text>
								) : null}
								<Text tone="secondary" size={13}>
									{n.message}
								</Text>
								<Text tone="tertiary" size={11}>
									{ago(n.createdAt ?? n.timestamp)}
								</Text>
							</View>
						</Pressable>
					))
				)}
			</Sheet>
		</>
	);
}
