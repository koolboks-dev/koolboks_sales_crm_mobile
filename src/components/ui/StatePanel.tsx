import React from 'react';
import { View } from 'react-native';
import { Building, DoorClosed, type LucideIcon } from 'lucide-react-native';
import { useTheme } from '@/theme/ThemeContext';
import { RADIUS } from '@/theme/tokens';
import Text from './Text';

/** A bordered card with an icon, a title and why (web: AccessRestricted, NoDepartment, EmptyState). */
export function StatePanel({ icon: Icon, title, message, children }: { icon: LucideIcon; title: string; message: string; children?: React.ReactNode }) {
	const { colors } = useTheme();
	return (
		<View
			accessibilityRole="summary"
			style={{ alignItems: 'center', gap: 8, borderWidth: 1, borderColor: colors.border, backgroundColor: colors.surface, borderRadius: RADIUS, paddingHorizontal: 24, paddingVertical: 36 }}
		>
			<View style={{ width: 72, height: 72, borderRadius: 36, backgroundColor: colors.brandOrangeSoft, alignItems: 'center', justifyContent: 'center', marginBottom: 8 }}>
				<Icon size={34} color={colors.brandOrangeText} strokeWidth={1.6} />
			</View>
			<Text weight="semibold" size={16} style={{ textAlign: 'center' }}>
				{title}
			</Text>
			<Text tone="tertiary" size={13} style={{ textAlign: 'center', maxWidth: 420 }}>
				{message}
			</Text>
			{children ? <View style={{ marginTop: 12, alignSelf: 'stretch' }}>{children}</View> : null}
		</View>
	);
}

/** A page or panel the role (or department) doesn't open. */
export function AccessRestricted({ title = 'Access Restricted', message = 'You do not have access permission to view this content.' }: { title?: string; message?: string }) {
	return <StatePanel icon={DoorClosed} title={title} message={message} />;
}

/** Until an admin puts them in a department: nothing else opens (sign out stays in the profile menu). */
export function NoDepartment() {
	return <StatePanel icon={Building} title="You're not in a department yet" message="Please contact your admin to put you in a department before you can see this." />;
}
