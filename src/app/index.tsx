import React, { useState } from 'react';
import { KeyboardAvoidingView, Platform, Pressable, ScrollView, View } from 'react-native';
import { Redirect, router, type Href } from 'expo-router';
import { Image } from 'expo-image';
import { LinearGradient } from 'expo-linear-gradient';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Check, CircleQuestionMark } from 'lucide-react-native';
import * as WebBrowser from 'expo-web-browser';
import { useAuth } from '@/contexts/AuthContext';
import { usePrivilege } from '@/contexts/PrivilegeContext';
import { useLoginMutation, useTeamMemberLoginMutation, type LoginResponse } from '@/store/services/authApi';
import type { User } from '@/store/slices/authSlice';
import type { RoleModulePermission, UserPrivileges } from '@/store/slices/privilegeSlice';
import { homeAfterLogin } from '@/navigation/routing';
import { useTheme } from '@/theme/ThemeContext';
import { BRAND, FONT, RADIUS } from '@/theme/tokens';
import { WEB_URL } from '@/config';
import Text from '@/components/ui/Text';
import Input from '@/components/ui/Input';
import Button from '@/components/ui/Button';
import Sheet from '@/components/ui/Sheet';
import Wordmark from '@/components/ui/Wordmark';

type ApiError = { data?: { message?: string }; status?: number | string };
type RawUser = Partial<User> & { _id: string; token?: string; firstName?: string; lastName?: string };

/** What went wrong, in words: the server's own message, else by kind (as the web's login page). */
const loginErrorMessage = (err: unknown) => {
	const e = err as ApiError;
	if (e?.data?.message) return e.data.message;
	if (e?.status === 401 || e?.status === 400) return 'Invalid email or password';
	if (e?.status === 'FETCH_ERROR' || e?.status === 'TIMEOUT_ERROR' || e?.status === 'PARSING_ERROR') return 'Unable to reach the server. Please check your connection and try again.';
	if (typeof e?.status === 'number' && e.status >= 500) return 'Something went wrong on our end. Please try again shortly.';
	return 'Unable to sign in right now. Please try again.';
};

/**
 * Sign in (web: app/page.tsx at phone width): the Koolboks photo on top, then
 * "Welcome Aboard" and the form. An email tries the staff (admin) login first,
 * then the team-member one; a User ID goes straight to the team-member login.
 */
export default function LoginScreen() {
	const { colors, isDarkMode } = useTheme();
	const insets = useSafeAreaInsets();
	const { isAuthenticated, signIn } = useAuth();
	const { userPrivileges, isAdmin, isSuperAdmin } = usePrivilege();
	const [login] = useLoginMutation();
	const [teamMemberLogin] = useTeamMemberLoginMutation();
	const [form, setForm] = useState({ emailOrUserId: '', password: '', rememberMe: false });
	const [errors, setErrors] = useState<Record<string, string>>({});
	const [failure, setFailure] = useState('');
	const [loading, setLoading] = useState(false);
	const [helpOpen, setHelpOpen] = useState(false);

	// Already signed in: agents to My day, everyone else to the dashboard (as the web).
	if (isAuthenticated) return <Redirect href={(userPrivileges && !isAdmin && !isSuperAdmin ? '/sales/home' : '/sales/dashboard') as Href} />;

	const set = (field: 'emailOrUserId' | 'password') => (value: string) => {
		setForm((f) => ({ ...f, [field]: value }));
		if (errors[field]) setErrors((e) => ({ ...e, [field]: '' }));
		setFailure('');
	};

	const submit = async () => {
		const next: Record<string, string> = {};
		if (!form.emailOrUserId.trim()) next.emailOrUserId = 'Email or User ID is required';
		if (!form.password.trim()) next.password = 'Password is required';
		setErrors(next);
		if (Object.keys(next).length) return;
		setLoading(true);
		setFailure('');
		try {
			const id = form.emailOrUserId.trim();
			const isEmail = /\S+@\S+\.\S+/.test(id);
			let response: LoginResponse;
			if (isEmail) {
				try {
					response = await login({ email: id, password: form.password }).unwrap();
				} catch (userErr) {
					// A deactivated account (403): the server's message, no second try.
					if ((userErr as ApiError)?.status === 403) throw userErr;
					response = await teamMemberLogin({ email: id, password: form.password }).unwrap();
				}
			} else {
				response = await teamMemberLogin({ userId: id, password: form.password }).unwrap();
			}
			const raw = (response.user || response.teamMember || response) as RawUser;
			const token = raw?.token || response.token;
			if (!raw || !token) throw { status: 'PARSING_ERROR' };
			const user: User = {
				...raw,
				_id: raw._id,
				id: raw._id || raw.id || '',
				email: raw.email || '',
				name: raw.name || (raw.firstName && raw.lastName ? `${raw.firstName} ${raw.lastName}` : ''),
				isTeamMember: Boolean(response.teamMember),
			};
			let privileges: UserPrivileges | null = null;
			if (user.role && typeof user.role === 'object') {
				const role = user.role as { _id?: string; id?: string; roleName: string; permissions: RoleModulePermission[]; allBucketAccess?: boolean };
				privileges = {
					userId: user.id,
					roleId: role._id || role.id || role.roleName,
					role: { ...role, roleName: role.roleName, permissions: role.permissions || [], allBucketAccess: role.allBucketAccess || false },
				};
			}
			await signIn(user, token, privileges);
			const roleName = typeof user.role === 'object' ? (user.role.roleName ?? '') : '';
			router.replace(homeAfterLogin(Boolean(user.isTeamMember), roleName) as Href);
		} catch (err) {
			setFailure(loginErrorMessage(err));
			setLoading(false);
		}
	};

	return (
		<KeyboardAvoidingView style={{ flex: 1, backgroundColor: isDarkMode ? '#0F172A' : '#FFFFFF' }} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
			<ScrollView keyboardShouldPersistTaps="handled" contentContainerStyle={{ flexGrow: 1 }}>
				{/* The Koolboks sales & delivery handover photo, with KOOLBOKS | OS on a card over it. */}
				<View style={{ height: 280 + insets.top, backgroundColor: BRAND.charcoal }}>
					<Image source={require('@/assets/images/brand/koolboks_sales_handover.jpg')} style={{ position: 'absolute', top: 0, left: 0, right: 0, bottom: 0 }} contentFit="cover" accessibilityLabel="Koolboks Sales and Delivery" />
					<LinearGradient colors={['transparent', 'transparent', 'rgba(0,0,0,0.4)']} style={{ position: 'absolute', top: 0, left: 0, right: 0, bottom: 0 }} />
					<View
						style={{
							position: 'absolute',
							top: insets.top + 20,
							right: 20,
							flexDirection: 'row',
							alignItems: 'center',
							gap: 8,
							backgroundColor: isDarkMode ? '#1E293B' : '#FFFFFF',
							borderRadius: RADIUS,
							paddingVertical: 12,
							paddingHorizontal: 16,
							shadowColor: '#000',
							shadowOpacity: 0.1,
							shadowRadius: 8,
							elevation: 3,
						}}
					>
						<Text style={{ fontFamily: FONT.brand, fontSize: 17, lineHeight: 18, color: BRAND.orange }}>KOOLBOKS</Text>
						<View style={{ width: 1, height: 16, backgroundColor: colors.borderStrong }} />
						<Wordmark size={13} afterLogo />
					</View>
				</View>

				<View style={{ flex: 1, paddingHorizontal: 24, paddingTop: 32, paddingBottom: insets.bottom + 32, width: '100%', maxWidth: 448, alignSelf: 'center' }}>
					<View style={{ marginBottom: 32 }}>
						<Text weight="bold" size={30} style={{ lineHeight: 36, color: isDarkMode ? '#F3F4F6' : BRAND.charcoal, marginBottom: 8 }} accessibilityRole="header">
							Welcome Aboard
						</Text>
						<Text size={16} style={{ color: isDarkMode ? '#9CA3AF' : '#6D7280' }}>
							Please log in to continue.
						</Text>
					</View>

					<View style={{ gap: 24 }}>
						<Input
							label="Email or User ID"
							placeholder="Enter your email or user ID"
							value={form.emailOrUserId}
							onChangeText={set('emailOrUserId')}
							autoCapitalize="none"
							autoCorrect={false}
							keyboardType="email-address"
							textContentType="username"
							autoComplete="username"
							returnKeyType="next"
							required
							error={errors.emailOrUserId}
						/>
						<Input
							label="Password"
							placeholder="Enter your password"
							value={form.password}
							onChangeText={set('password')}
							password
							textContentType="password"
							autoComplete="current-password"
							returnKeyType="go"
							onSubmitEditing={submit}
							required
							error={errors.password}
							right={
								<Pressable onPress={() => setHelpOpen(true)} hitSlop={10} accessibilityRole="button" accessibilityLabel="Password requirements">
									<CircleQuestionMark size={16} color={colors.textTertiary} />
								</Pressable>
							}
						/>

						<View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }}>
							<Pressable
								onPress={() => setForm((f) => ({ ...f, rememberMe: !f.rememberMe }))}
								accessibilityRole="checkbox"
								accessibilityState={{ checked: form.rememberMe }}
								style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}
							>
								<View style={{ width: 18, height: 18, borderRadius: 4, borderWidth: 1.5, borderColor: form.rememberMe ? colors.primary : colors.borderStrong, backgroundColor: form.rememberMe ? colors.primary : 'transparent', alignItems: 'center', justifyContent: 'center' }}>
									{form.rememberMe ? <Check size={12} color={colors.onPrimary} strokeWidth={3} /> : null}
								</View>
								<Text size={13} tone="secondary">
									Remember me
								</Text>
							</Pressable>
							{/* As on the web, where it has no page yet (href="#"). */}
							<Text size={13} weight="medium" tone="orange">
								Forgot password?
							</Text>
						</View>

						{failure ? (
							<View accessibilityLiveRegion="polite" style={{ borderRadius: RADIUS, borderWidth: 1, borderColor: colors.error, backgroundColor: isDarkMode ? 'rgba(220,53,69,0.15)' : '#FDECEE', padding: 12 }}>
								<Text tone="error" size={13}>
									{failure}
								</Text>
							</View>
						) : null}

						<Button title="Login" size="lg" loading={loading} onPress={submit} />

						<View style={{ flexDirection: 'row', justifyContent: 'center', flexWrap: 'wrap' }}>
							<Text size={13} tone="secondary">
								KoolSpace customer?{' '}
							</Text>
							<Pressable onPress={() => WEB_URL && WebBrowser.openBrowserAsync(`${WEB_URL}/customer-login`)} accessibilityRole="link" disabled={!WEB_URL}>
								<Text size={13} weight="semibold" tone="orange">
									Sign in here
								</Text>
							</Pressable>
						</View>
					</View>
				</View>
			</ScrollView>

			{/* The password field's help (web: PasswordHelpModal). */}
			<Sheet visible={helpOpen} onClose={() => setHelpOpen(false)} title="Password Requirements">
				<View style={{ padding: 16, gap: 10 }}>
					{['At least 8 characters', 'Mix of letters and numbers', 'Special characters recommended'].map((rule) => (
						<View key={rule} style={{ flexDirection: 'row', gap: 8 }}>
							<Text style={{ color: colors.primary }}>•</Text>
							<Text tone="secondary">{rule}</Text>
						</View>
					))}
					<Button title="OK" onPress={() => setHelpOpen(false)} style={{ marginTop: 8 }} />
				</View>
			</Sheet>
		</KeyboardAvoidingView>
	);
}
