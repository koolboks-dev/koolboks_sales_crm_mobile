import React, { useState } from 'react';
import { Alert, Pressable, View } from 'react-native';
import { router } from 'expo-router';
import { Image } from 'expo-image';
import { LogOut, Monitor, Moon, Sun, UserRound } from 'lucide-react-native';
import { useAuth } from '@/contexts/AuthContext';
import { resetActiveDepartment } from '@/hooks/useActiveDepartment';
import { useTheme, type ThemeMode } from '@/theme/ThemeContext';
import { RADIUS } from '@/theme/tokens';
import Text from '@/components/ui/Text';
import Sheet, { SheetRow } from '@/components/ui/Sheet';

const roleOf = (user: ReturnType<typeof useAuth>['user']) => {
	const r = user?.role;
	if (r && typeof r === 'object') return r.roleName;
	if (typeof r === 'string' && r.trim()) return r;
	return user?.isSupervisor ? 'Supervisor' : 'Member';
};

export function Avatar({ name, uri, size = 32 }: { name: string; uri?: string; size?: number }) {
	const { colors } = useTheme();
	if (uri) return <Image source={{ uri }} style={{ width: size, height: size, borderRadius: size / 2, borderWidth: 2, borderColor: colors.border }} />;
	return (
		<View style={{ width: size, height: size, borderRadius: size / 2, backgroundColor: colors.background, borderWidth: 1, borderColor: colors.border, alignItems: 'center', justifyContent: 'center' }}>
			<Text weight="semibold" size={size * 0.38}>
				{(name || 'U').charAt(0).toUpperCase()}
			</Text>
		</View>
	);
}

/**
 * The avatar at the right of the header and its menu (web: UserDropdown +
 * UserMenu): who's signed in, Profile Settings, the theme, Logout (asked first,
 * as the web's LogoutConfirmationModal).
 */
export default function UserMenu() {
	const { colors, mode, setMode } = useTheme();
	const { user, signOut } = useAuth();
	const [open, setOpen] = useState(false);
	const name = String(user?.name || `${user?.firstName ?? ''} ${user?.lastName ?? ''}`.trim() || 'User');

	const confirmLogout = () => {
		setOpen(false);
		Alert.alert('Log out', 'Are you sure you want to log out?', [
			{ text: 'Cancel', style: 'cancel' },
			{
				text: 'Log out',
				style: 'destructive',
				onPress: async () => {
					resetActiveDepartment();
					await signOut();
					router.replace('/');
				},
			},
		]);
	};

	const themes: { mode: ThemeMode; label: string; icon: typeof Sun }[] = [
		{ mode: 'light', label: 'Light', icon: Sun },
		{ mode: 'dark', label: 'Dark', icon: Moon },
		{ mode: 'system', label: 'System', icon: Monitor },
	];

	return (
		<>
			<Pressable onPress={() => setOpen(true)} accessibilityRole="button" accessibilityLabel={`Profile menu for ${name}`} style={{ padding: 4 }}>
				<Avatar name={name} uri={user?.avatar} />
				<View style={{ position: 'absolute', bottom: 3, right: 3, width: 12, height: 12, borderRadius: 6, backgroundColor: '#22C55E', borderWidth: 2, borderColor: colors.surface }} />
			</Pressable>
			<Sheet visible={open} onClose={() => setOpen(false)}>
				<View style={{ flexDirection: 'row', alignItems: 'center', gap: 12, paddingHorizontal: 16, paddingVertical: 12, borderBottomWidth: 1, borderBottomColor: colors.border }}>
					<Avatar name={name} uri={user?.avatar} size={44} />
					<View style={{ flex: 1 }}>
						<Text weight="bold" size={16} numberOfLines={1}>
							{name}
						</Text>
						<Text tone="tertiary" size={12} numberOfLines={1}>
							{user?.email}
						</Text>
						<Text tone="orange" weight="medium" size={11} numberOfLines={1}>
							{roleOf(user)}
						</Text>
					</View>
				</View>
				<SheetRow
					label="Profile Settings"
					icon={<UserRound size={20} color={colors.textTertiary} />}
					onPress={() => {
						setOpen(false);
						router.push('/usersettings');
					}}
				/>
				<View style={{ paddingHorizontal: 16, paddingTop: 12, paddingBottom: 8 }}>
					<Text tone="tertiary" size={12} style={{ marginBottom: 6 }}>
						Theme
					</Text>
					<View style={{ flexDirection: 'row', gap: 4, padding: 4, borderRadius: RADIUS, backgroundColor: colors.background, borderWidth: 1, borderColor: colors.border }}>
						{themes.map((t) => {
							const on = mode === t.mode;
							return (
								<Pressable
									key={t.mode}
									onPress={() => setMode(t.mode)}
									accessibilityRole="button"
									accessibilityState={{ selected: on }}
									style={{ flex: 1, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 6, paddingVertical: 8, borderRadius: RADIUS - 4, backgroundColor: on ? colors.surface : 'transparent' }}
								>
									<t.icon size={16} color={on ? colors.brandOrangeText : colors.textTertiary} />
									<Text size={13} weight={on ? 'semibold' : 'medium'} tone={on ? 'primary' : 'tertiary'}>
										{t.label}
									</Text>
								</Pressable>
							);
						})}
					</View>
				</View>
				<View style={{ height: 1, backgroundColor: colors.border, marginVertical: 6 }} />
				<SheetRow label="Logout" tone="error" icon={<LogOut size={20} color={colors.error} />} onPress={confirmLogout} />
			</Sheet>
		</>
	);
}
