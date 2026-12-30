import React from 'react';
import { Pressable, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Menu, X } from 'lucide-react-native';
import { useTheme } from '@/theme/ThemeContext';
import { usePrivilege } from '@/contexts/PrivilegeContext';
import DepartmentSwitch from './DepartmentSwitch';
import NotificationBell from './Notifications';
import UserMenu from './UserMenu';

/**
 * The header on a phone (web: components/ui/DashboardHeader.tsx under 768px):
 * the menu button, the department switch (shrinks to fit), then the bell and
 * the profile menu. Signed in but in no department: only the profile menu.
 */
export default function Header({ menuOpen, onMenu }: { menuOpen: boolean; onMenu: () => void }) {
	const { colors } = useTheme();
	const insets = useSafeAreaInsets();
	const { hasNoDepartment } = usePrivilege();
	return (
		<View style={{ paddingTop: insets.top, backgroundColor: colors.surface, borderBottomWidth: 1, borderBottomColor: colors.border }}>
			<View style={{ height: 56, flexDirection: 'row', alignItems: 'center', gap: 8, paddingHorizontal: 12 }}>
				{!hasNoDepartment ? (
					<Pressable onPress={onMenu} hitSlop={8} accessibilityRole="button" accessibilityLabel={menuOpen ? 'Close menu' : 'Menu'} style={{ padding: 6 }}>
						{menuOpen ? <X size={24} color={colors.textPrimary} /> : <Menu size={24} color={colors.textPrimary} />}
					</Pressable>
				) : null}
				<View style={{ flex: 1, minWidth: 0, flexDirection: 'row', alignItems: 'center' }}>{!hasNoDepartment ? <DepartmentSwitch /> : null}</View>
				<View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
					{!hasNoDepartment ? <NotificationBell /> : null}
					<UserMenu />
				</View>
			</View>
		</View>
	);
}
