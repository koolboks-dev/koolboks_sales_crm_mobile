import React, { useState } from 'react';
import { Pressable, View } from 'react-native';
import Constants from 'expo-constants';
import { Lock, Monitor, Moon, Sun, UserRound, type LucideIcon } from 'lucide-react-native';
import { useAuth } from '@/contexts/AuthContext';
import { useChangePasswordMutation, useGetUserByIdQuery, useUpdateUserMutation } from '@/store/services/authApi';
import { useAppDispatch } from '@/store/store';
import { updateUser as updateAuthUser } from '@/store/slices/authSlice';
import { useTheme, type ThemeMode } from '@/theme/ThemeContext';
import { RADIUS } from '@/theme/tokens';
import Page, { PageHeading } from '@/components/shell/Page';
import Text from '@/components/ui/Text';
import Input from '@/components/ui/Input';
import Button from '@/components/ui/Button';
import Skeleton from '@/components/ui/Skeleton';
import { Avatar } from '@/components/shell/UserMenu';

type ApiError = { data?: { message?: string } };
type Profile = { fullName: string; username: string; userId: string; phone: string; email: string };
const errorText = (e: unknown, fallback: string) => (e as ApiError)?.data?.message || fallback;

function Card({ title, icon: Icon, children }: { title: string; icon: LucideIcon; children: React.ReactNode }) {
	const { colors } = useTheme();
	return (
		<View style={{ backgroundColor: colors.surface, borderWidth: 1, borderColor: colors.border, borderRadius: RADIUS, padding: 16, gap: 16, marginBottom: 16 }}>
			<View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
				<Icon size={18} color={colors.textTertiary} />
				<Text weight="semibold" size={16} accessibilityRole="header">
					{title}
				</Text>
			</View>
			{children}
		</View>
	);
}

function Notice({ text, error }: { text: string; error?: boolean }) {
	const { colors } = useTheme();
	if (!text) return null;
	return (
		<View accessibilityLiveRegion="polite" style={{ borderRadius: RADIUS, padding: 10, backgroundColor: error ? 'rgba(220,53,69,0.12)' : colors.statusOnSoft }}>
			<Text size={13} style={{ color: error ? colors.error : colors.statusOnText }}>
				{text}
			</Text>
		</View>
	);
}

/** Profile settings (web: app/usersettings/page.tsx): personal information, change password, appearance. */
export default function UserSettings() {
	const { colors, mode, setMode } = useTheme();
	const dispatch = useAppDispatch();
	const { user } = useAuth();
	const { data, isLoading } = useGetUserByIdQuery(user?.id || '', { skip: !user?.id });
	const [updateUser, { isLoading: saving }] = useUpdateUserMutation();
	const [changePassword, { isLoading: changing }] = useChangePasswordMutation();
	// What the server has; while editing, a draft of it (Cancel drops the draft).
	const u = data?.user ?? user;
	const saved: Profile = {
		fullName: u?.firstName && u?.lastName ? `${u.firstName} ${u.lastName}` : u?.name || '',
		username: String(u?.username ?? ''),
		userId: String(u?.userId ?? ''),
		phone: String(u?.phone ?? ''),
		email: u?.email || '',
	};
	const [draft, setDraft] = useState<Profile | null>(null);
	const editing = draft !== null;
	const profile = draft ?? saved;
	const setProfile = (change: (p: Profile) => Profile) => setDraft((d) => change(d ?? saved));
	const setEditing = (on: boolean) => setDraft(on ? saved : null);
	const [profileMsg, setProfileMsg] = useState<{ text: string; error?: boolean }>({ text: '' });
	const [pw, setPw] = useState({ currentPassword: '', newPassword: '', confirmPassword: '' });
	const [pwMsg, setPwMsg] = useState<{ text: string; error?: boolean }>({ text: '' });

	const saveProfile = async () => {
		const [firstName = '', ...rest] = profile.fullName.trim().split(' ');
		try {
			await updateUser({ id: user?.id || '', data: { firstName, lastName: rest.join(' '), username: profile.username, phone: profile.phone, email: profile.email } }).unwrap();
			dispatch(updateAuthUser({ name: profile.fullName.trim(), firstName, lastName: rest.join(' '), phone: profile.phone, email: profile.email }));
			setProfileMsg({ text: 'Profile updated successfully!' });
			setEditing(false);
		} catch (e) {
			setProfileMsg({ text: errorText(e, 'Could not update your profile. Please try again.'), error: true });
		}
	};

	const savePassword = async () => {
		if (pw.newPassword !== pw.confirmPassword) return setPwMsg({ text: 'New passwords do not match', error: true });
		try {
			await changePassword({ userId: user?.id || '', oldPassword: pw.currentPassword, newPassword: pw.newPassword }).unwrap();
			setPwMsg({ text: 'Password updated successfully!' });
			setPw({ currentPassword: '', newPassword: '', confirmPassword: '' });
		} catch (e) {
			setPwMsg({ text: errorText(e, 'Could not change your password. Please try again.'), error: true });
		}
	};

	const themes: { mode: ThemeMode; label: string; icon: LucideIcon }[] = [
		{ mode: 'light', label: 'Light', icon: Sun },
		{ mode: 'dark', label: 'Dark', icon: Moon },
		{ mode: 'system', label: 'System', icon: Monitor },
	];

	return (
		<Page>
			<PageHeading title="Profile Details" subtitle="Your details, your password and how the app looks." />

			<Card title="Personal Information" icon={UserRound}>
				{isLoading ? (
					<View style={{ gap: 12 }}>
						<Skeleton style={{ height: 44, width: 44, borderRadius: 22 }} />
						<Skeleton style={{ height: 48 }} />
						<Skeleton style={{ height: 48 }} />
					</View>
				) : (
					<>
						<View style={{ flexDirection: 'row', alignItems: 'center', gap: 12 }}>
							<Avatar name={profile.fullName || 'U'} uri={user?.avatar} size={56} />
							<View style={{ flex: 1 }}>
								<Text weight="semibold" size={16}>
									{profile.fullName || '—'}
								</Text>
								<Text tone="tertiary" size={12}>
									{profile.email}
								</Text>
							</View>
						</View>
						<Input label="Full Name" value={profile.fullName} editable={editing} onChangeText={(v) => setProfile((p) => ({ ...p, fullName: v }))} />
						{profile.userId ? <Input label="User ID" value={profile.userId} editable={false} /> : null}
						<Input label="Email Address" value={profile.email} editable={editing} keyboardType="email-address" autoCapitalize="none" onChangeText={(v) => setProfile((p) => ({ ...p, email: v }))} />
						<Input label="Phone Number" value={profile.phone} editable={editing} keyboardType="phone-pad" onChangeText={(v) => setProfile((p) => ({ ...p, phone: v }))} />
						<Notice text={profileMsg.text} error={profileMsg.error} />
						{editing ? (
							<View style={{ flexDirection: 'row', gap: 12 }}>
								<Button
									title="Cancel"
									variant="outline"
									style={{ flex: 1 }}
									onPress={() => {
										setEditing(false);
										setProfileMsg({ text: '' });
									}}
								/>
								<Button title="Save changes" style={{ flex: 1 }} loading={saving} onPress={saveProfile} />
							</View>
						) : (
							<Button
								title="Edit profile"
								variant="outline"
								onPress={() => {
									setEditing(true);
									setProfileMsg({ text: '' });
								}}
							/>
						)}
					</>
				)}
			</Card>

			<Card title="Change Password" icon={Lock}>
				<Input label="Current Password" password value={pw.currentPassword} onChangeText={(v) => setPw((p) => ({ ...p, currentPassword: v }))} autoComplete="current-password" />
				<Input label="New Password" password value={pw.newPassword} onChangeText={(v) => setPw((p) => ({ ...p, newPassword: v }))} autoComplete="new-password" />
				<Input label="Confirm New Password" password value={pw.confirmPassword} onChangeText={(v) => setPw((p) => ({ ...p, confirmPassword: v }))} autoComplete="new-password" />
				<Notice text={pwMsg.text} error={pwMsg.error} />
				<Button title="Update password" loading={changing} disabled={!pw.currentPassword || !pw.newPassword || !pw.confirmPassword} onPress={savePassword} />
			</Card>

			<Card title="Appearance" icon={Sun}>
				<Text tone="secondary" size={13}>
					Theme
				</Text>
				<View style={{ flexDirection: 'row', gap: 8 }}>
					{themes.map((t) => {
						const on = mode === t.mode;
						return (
							<Pressable
								key={t.mode}
								onPress={() => setMode(t.mode)}
								accessibilityRole="button"
								accessibilityState={{ selected: on }}
								style={{ flex: 1, alignItems: 'center', gap: 6, paddingVertical: 14, borderRadius: RADIUS, borderWidth: 1, borderColor: on ? colors.brandOrange : colors.border, backgroundColor: on ? colors.brandOrangeSoft : colors.surface }}
							>
								<t.icon size={20} color={on ? colors.brandOrangeText : colors.textTertiary} />
								<Text size={13} weight={on ? 'semibold' : 'medium'}>
									{t.label}
								</Text>
							</Pressable>
						);
					})}
				</View>
			</Card>

			<Text tone="tertiary" size={12} style={{ textAlign: 'center' }}>
				Koolboks OS mobile · version {Constants.expoConfig?.version ?? '1.0.0'}
			</Text>
		</Page>
	);
}
