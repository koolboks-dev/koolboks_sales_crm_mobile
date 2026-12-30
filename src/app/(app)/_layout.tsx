import React, { useEffect, useState } from 'react';
import { BackHandler, View } from 'react-native';
import { Redirect, Stack, usePathname } from 'expo-router';
import { useAuth } from '@/contexts/AuthContext';
import { usePrivilege } from '@/contexts/PrivilegeContext';
import { useTheme } from '@/theme/ThemeContext';
import Header from '@/components/shell/Header';
import SideDrawer from '@/components/shell/SideDrawer';
import TabBar from '@/components/shell/TabBar';
import SendQueueBar from '@/components/shell/SendQueueBar';
import AnnouncementLayer from '@/components/features/announcements/AnnouncementLayer';
import TripTracker from '@/components/features/aftersales/TripTracker';
import { ClockInPrompt } from '@/components/features/attendance/AttendanceWidget';

/**
 * The signed-in frame (web: components/layout/AppShell.tsx at phone width):
 * the header, the page, the bottom tab bar, and the menu drawer over them.
 * Pages keep the web's URLs (/sales/dashboard, /aftersales/jobs…), so a link
 * from a notification opens the same screen as on the web.
 */
export default function AppLayout() {
	const { colors } = useTheme();
	const { isAuthenticated } = useAuth();
	const { hasNoDepartment } = usePrivilege();
	const pathname = usePathname();
	// The page the menu was opened on: opening another page closes it.
	const [openOn, setOpenOn] = useState<string | null>(null);
	const menuOpen = openOn === pathname;
	const setMenuOpen = (open: boolean) => setOpenOn(open ? pathname : null);

	// Android's back button closes the menu first.
	useEffect(() => {
		if (!menuOpen) return;
		const sub = BackHandler.addEventListener('hardwareBackPress', () => {
			setOpenOn(null);
			return true;
		});
		return () => sub.remove();
	}, [menuOpen]);

	if (!isAuthenticated) return <Redirect href="/" />;

	return (
		<View style={{ flex: 1, backgroundColor: colors.background }}>
			<Header menuOpen={menuOpen} onMenu={() => setMenuOpen(!menuOpen)} />
			{!hasNoDepartment ? <SendQueueBar /> : null}
			{!hasNoDepartment ? <AnnouncementLayer /> : null}
			<View style={{ flex: 1 }}>
				<Stack screenOptions={{ headerShown: false, animation: 'fade', contentStyle: { backgroundColor: colors.background } }} />
				{/* An engineer's live location on a trip (to a job, or home) and on duty (clock-in to clock-out): runs with the app closed. */}
				{!hasNoDepartment ? <TripTracker /> : null}
				{/* Engineers and RMCs are asked to clock in on whichever After Sales page they land, until they have today (web: aftersales/layout). */}
				{!hasNoDepartment && pathname?.startsWith('/aftersales') ? <ClockInPrompt /> : null}
				{!hasNoDepartment ? <TabBar /> : null}
			</View>
			{!hasNoDepartment ? <SideDrawer open={menuOpen} onClose={() => setMenuOpen(false)} /> : null}
		</View>
	);
}
