import React, { useEffect, useState } from 'react';
import { Animated, Dimensions, Pressable, ScrollView, View } from 'react-native';
import { router, useGlobalSearchParams, usePathname, type Href } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { ChevronDown, ChevronRight } from 'lucide-react-native';
import { useTheme } from '@/theme/ThemeContext';
import { RADIUS } from '@/theme/tokens';
import { useActiveDepartment } from '@/hooks/useActiveDepartment';
import { useCrmAccess } from '@/hooks/useCrmAccess';
import { usePrivilege } from '@/contexts/PrivilegeContext';
import { useGetDeletionCountQuery } from '@/store/services/aftersalesApi';
import { useGetCsDeletionCountQuery } from '@/store/services/customerSuccessApi';
import { useSideMenu, type MenuEntry } from '@/navigation/useSideMenu';
import { activeItemFor } from '@/navigation/routing';
import { SECTION_ICONS, type NavItem, type SubNavItem } from '@/navigation/navItems';
import { AUTOMATION_SCREENS, crmScreensFor, type AreaScreen } from '@/navigation/areaMenus';
import NavIcon from '@/components/ui/NavIcon';
import Skeleton from '@/components/ui/Skeleton';
import Text from '@/components/ui/Text';
import Wordmark from '@/components/ui/Wordmark';

const WIDTH = Math.min(280, Math.round(Dimensions.get('window').width * 0.85));

/** One line of the menu: the open page's on --primary (white text; black in dark mode), the rest quiet. */
function Row({ label, icon, active, nested, chevron, onPress, isNew, count = 0 }: { label: string; icon: string; active: boolean; nested?: boolean; chevron?: 'open' | 'closed'; onPress: () => void; isNew?: boolean; count?: number }) {
	const { colors } = useTheme();
	const fg = active ? colors.onPrimary : nested ? colors.textTertiary : colors.textSecondary;
	return (
		<Pressable
			onPress={onPress}
			accessibilityRole={chevron ? 'button' : 'link'}
			accessibilityState={{ selected: active, expanded: chevron ? chevron === 'open' : undefined }}
			style={({ pressed }) => ({
				flexDirection: 'row',
				alignItems: 'center',
				gap: 12,
				paddingHorizontal: 14,
				minHeight: 40,
				borderRadius: RADIUS,
				backgroundColor: active ? colors.primary : pressed ? colors.brandOrangeSoft : 'transparent',
			})}
		>
			<NavIcon name={icon} color={active ? colors.onPrimary : colors.textTertiary} />
			<Text weight="medium" size={nested ? 13 : 14} numberOfLines={1} style={{ flex: 1, color: fg, letterSpacing: -0.2 }}>
				{label}
			</Text>
			{/* Waiting for approval (Deletion approvals): the count, as on the web's menu. */}
			{count > 0 ? (
				<View accessibilityLabel={`${count} waiting`} style={{ minWidth: 20, paddingHorizontal: 6, paddingVertical: 1, borderRadius: 10, alignItems: 'center', backgroundColor: colors.error }}>
					<Text weight="bold" size={11} style={{ color: '#FFFFFF' }}>
						{count > 99 ? '99+' : count}
					</Text>
				</View>
			) : null}
			{isNew ? (
				<View style={{ paddingHorizontal: 6, paddingVertical: 1, borderRadius: 6, backgroundColor: colors.brandOrange }}>
					<Text weight="bold" size={9} style={{ color: '#FFFFFF' }}>
						NEW
					</Text>
				</View>
			) : null}
			{chevron ? chevron === 'open' ? <ChevronDown size={16} color={active ? colors.onPrimary : colors.textTertiary} /> : <ChevronRight size={16} color={colors.textTertiary} /> : null}
		</Pressable>
	);
}

/** Items indented under a dropdown, with a line down their left (web: .side-nav-subitems-list). */
function Nested({ children }: { children: React.ReactNode }) {
	const { colors } = useTheme();
	return <View style={{ marginLeft: 16, marginTop: 4, gap: 4, borderLeftWidth: 2, borderLeftColor: colors.border, paddingLeft: 8 }}>{children}</View>;
}

function LoadingRow() {
	return (
		<View style={{ flexDirection: 'row', alignItems: 'center', gap: 12, paddingHorizontal: 14, height: 40 }} accessibilityElementsHidden>
			<Skeleton style={{ width: 20, height: 20, borderRadius: 4 }} />
			<Skeleton style={{ height: 14, flex: 1, maxWidth: 140, borderRadius: 4 }} />
		</View>
	);
}

/** A department's menu (Sales, After Sales…), as the web's DashboardSideNav. */
function DepartmentMenu({ go }: { go: (path: string, close?: boolean) => void }) {
	const pathname = usePathname() ?? '';
	const params = useGlobalSearchParams<{ tab?: string; view?: string }>();
	const { entries, loading, redirectTo } = useSideMenu();
	const activeItem = activeItemFor(pathname);
	// Deletion approvals' item shows how many wait (web: DashboardSideNav).
	const { canAccess } = usePrivilege();
	const asDeletions = useGetDeletionCountQuery(undefined, { skip: !canAccess('deletionApprovals', 'view'), pollingInterval: 60_000, refetchOnFocus: true }).data?.data.pending ?? 0;
	const csDeletions = useGetCsDeletionCountQuery(undefined, { skip: !canAccess('csDeletionApprovals', 'view'), pollingInterval: 60_000, refetchOnFocus: true }).data?.data.pending ?? 0;
	const countOf = (id: string) => (id === 'aftersales-deletions' ? asDeletions : id === 'customer-success-deletions' ? csDeletions : 0);
	// Which dropdown is open: the one holding the open page, until one is opened or closed by hand
	// on this page (moving to another page shows that page's dropdown again).
	const [choice, setChoice] = useState<{ at: string; key: string | null } | null>(null);
	const touched = choice?.at === pathname;
	useEffect(() => {
		if (redirectTo) router.replace(redirectTo as Href);
	}, [redirectTo]);

	const holdsOpenPage = (e: MenuEntry): boolean => {
		if (e.kind === 'section') return e.items.some((i) => i.id === activeItem);
		if (e.kind !== 'dropdown') return false;
		const { item, subItems } = e;
		if (item.id === 'settings') return pathname.startsWith('/settings') || subItems.some((s) => !s.path.includes('?') && pathname === s.path);
		if (item.id === 'google') return pathname.startsWith('/google');
		if (item.id === 'leave') return pathname.startsWith('/sales/leave');
		if (item.id === 'comms') return subItems.some((s) => pathname.startsWith(s.path));
		return false;
	};
	const keyOf = (e: MenuEntry) => (e.kind === 'section' ? `section-${e.name}` : e.kind === 'loading' ? e.id : e.item.id);
	const autoOpen = entries.find(holdsOpenPage);
	const expanded = touched ? choice.key : autoOpen ? keyOf(autoOpen) : null;
	const toggle = (key: string) => setChoice({ at: pathname, key: expanded === key ? null : key });

	const subActive = (parent: NavItem, s: SubNavItem) => {
		if (parent.id === 'settings') {
			if (!s.path.includes('?')) return pathname === s.path;
			const tab = s.path.split('tab=')[1];
			return pathname === '/settings' && (params.tab === tab || (!params.tab && tab === 'settings'));
		}
		if (parent.id === 'leave') return pathname.startsWith('/sales/leave') && (params.tab || 'mine') === (s.path.split('tab=')[1] || 'mine');
		if (parent.id === 'comms') return pathname.startsWith(s.path);
		return pathname === s.path;
	};

	if (loading) return <>{Array.from({ length: 9 }, (_, i) => <LoadingRow key={i} />)}</>;

	return (
		<>
			{entries.map((e) => {
				if (e.kind === 'loading') return <LoadingRow key={e.id} />;
				if (e.kind === 'item') {
					const { item } = e;
					return (
						<Row
							key={item.id}
							label={item.label}
							icon={item.icon}
							active={activeItem === item.id}
							count={countOf(item.id)}
							onPress={() => (item.path !== '#' ? go(item.path) : undefined)}
						/>
					);
				}
				const key = keyOf(e);
				const isOpen = expanded === key;
				if (e.kind === 'section') {
					return (
						<View key={key}>
							<Row label={e.name} icon={SECTION_ICONS[e.name] ?? e.items[0]!.icon} active={isOpen} chevron={isOpen ? 'open' : 'closed'} onPress={() => toggle(key)} />
							{isOpen ? (
								<Nested>
									{e.items.map((i) => (
										<Row key={i.id} nested label={i.label} icon={i.icon} active={activeItem === i.id} onPress={() => go(i.path)} />
									))}
								</Nested>
							) : null}
						</View>
					);
				}
				const { item, subItems } = e;
				return (
					<View key={key}>
						<Row
							label={item.label}
							icon={item.icon}
							active={isOpen || activeItem === item.id}
							chevron={isOpen ? 'open' : 'closed'}
							onPress={() => {
								toggle(key);
								// Opening Settings, Google or Leave also opens its first page (as the web).
								if (!isOpen && !holdsOpenPage(e)) {
									if (item.id === 'settings') go('/settings?tab=settings', false);
									else if (item.id === 'google') go('/google', false);
									else if (item.id === 'leave' && subItems[0]) go(subItems[0].path, false);
								}
							}}
						/>
						{isOpen ? (
							<Nested>
								{subItems.map((s) => (
									<Row key={s.id} nested label={s.label} icon={s.icon} active={subActive(item, s)} onPress={() => go(s.path)} />
								))}
							</Nested>
						) : null}
					</View>
				);
			})}
		</>
	);
}

/** CRM Teamspace's or Automations' own menu. */
function AreaMenu({ screens, go }: { screens: AreaScreen[]; go: (path: string, close?: boolean) => void }) {
	const pathname = usePathname() ?? '';
	const current = [...screens].sort((a, b) => b.href.length - a.href.length).find((s) => pathname === s.href || pathname.startsWith(`${s.href}/`));
	return (
		<>
			{screens.map((s) => (
				<Row key={s.href + s.label} label={s.label} icon={s.icon} active={current === s} onPress={() => go(s.href)} />
			))}
		</>
	);
}

/**
 * The menu drawer on a phone (web: #side-nav as a drawer under 768px): slides
 * in from the left over a dimmed page, min(280px, 85% of the screen) wide; a
 * tap on the page, or opening a page, closes it.
 */
export default function SideDrawer({ open, onClose }: { open: boolean; onClose: () => void }) {
	const { colors } = useTheme();
	const insets = useSafeAreaInsets();
	const { workspace } = useActiveDepartment();
	const crm = useCrmAccess();
	const [x] = useState(() => new Animated.Value(-WIDTH));
	const [fade] = useState(() => new Animated.Value(0));

	useEffect(() => {
		Animated.parallel([
			Animated.timing(x, { toValue: open ? 0 : -WIDTH, duration: 220, useNativeDriver: true }),
			Animated.timing(fade, { toValue: open ? 1 : 0, duration: 220, useNativeDriver: true }),
		]).start();
	}, [open, x, fade]);

	const go = (path: string, close = true) => {
		if (close) onClose();
		router.push(path as Href);
	};

	// Always there (its menu stays worked out); closed, it sits off screen and lets taps through.
	return (
		<View pointerEvents={open ? 'auto' : 'none'} style={{ position: 'absolute', top: 0, left: 0, right: 0, bottom: 0, zIndex: 60 }}>
			<Animated.View style={{ position: 'absolute', top: 0, left: 0, right: 0, bottom: 0, backgroundColor: colors.backdrop, opacity: fade }}>
				<Pressable style={{ flex: 1 }} onPress={onClose} accessibilityLabel="Close menu" />
			</Animated.View>
			<Animated.View
				accessibilityRole="menu"
				accessibilityElementsHidden={!open}
				importantForAccessibility={open ? 'auto' : 'no-hide-descendants'}
				style={{
					position: 'absolute',
					top: 0,
					bottom: 0,
					left: 0,
					width: WIDTH,
					backgroundColor: colors.surface,
					borderRightWidth: 1,
					borderRightColor: colors.border,
					transform: [{ translateX: x }],
					shadowColor: '#000',
					shadowOpacity: 0.25,
					shadowRadius: 20,
					elevation: 16,
				}}
			>
				<View style={{ paddingTop: insets.top, borderBottomWidth: 1, borderBottomColor: colors.border }}>
					<View style={{ height: 70, paddingHorizontal: 16, justifyContent: 'center' }}>
						<Wordmark size={19} />
					</View>
				</View>
				<ScrollView contentContainerStyle={{ paddingVertical: 16, paddingHorizontal: 8, paddingBottom: insets.bottom + 24, gap: 6 }}>
					{workspace === 'CRM_TEAMSPACE' ? (
						<AreaMenu screens={crm.loading ? [] : crmScreensFor(crm)} go={go} />
					) : workspace === 'AUTOMATIONS' ? (
						<AreaMenu screens={AUTOMATION_SCREENS} go={go} />
					) : (
						<DepartmentMenu go={go} />
					)}
				</ScrollView>
			</Animated.View>
		</View>
	);
}
