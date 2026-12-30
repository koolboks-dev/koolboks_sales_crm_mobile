import React from 'react';
import { router } from 'expo-router';
import { UserCheck } from 'lucide-react-native';
import { usePrivilege } from '@/contexts/PrivilegeContext';
import { useTheme } from '@/theme/ThemeContext';
import Button from '@/components/ui/Button';
import SheetCards from '@/components/features/escalations/SheetCards';

/** After Sales' Maintenance sheet (web: app/aftersales/maintenance): its own spreadsheet, with Assign jobs a button away. */
export default function AfterSalesMaintenance() {
	const { canAccess } = usePrivilege();
	const { colors } = useTheme();
	return (
		<SheetCards
			initialSheet="maintenance"
			webPath="/aftersales/maintenance"
			title="Maintenance sheet"
			subtitle="The maintenance requests sheet. Tap a cell to select it, tap again to edit; tap a row number to open the row."
			actions={canAccess('assignmentCentre', 'view') ? <Button title="Assign jobs" size="sm" variant="outline" icon={<UserCheck size={14} color={colors.textPrimary} />} onPress={() => router.push('/aftersales/assign')} /> : undefined}
		/>
	);
}
