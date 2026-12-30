import React, { useState } from 'react';
import { Pressable, View } from 'react-native';
import { router, usePathname, type Href } from 'expo-router';
import { Check, ChevronDown } from 'lucide-react-native';
import { startDepartmentSwitch, useActiveDepartment, workspaceHome, workspaceOfPath, type Workspace } from '@/hooks/useActiveDepartment';
import { DEPARTMENT_LABEL } from '@/utils/permissionModules';
import { useTheme } from '@/theme/ThemeContext';
import { RADIUS } from '@/theme/tokens';
import Text from '@/components/ui/Text';
import Sheet, { SheetRow } from '@/components/ui/Sheet';
import NavIcon from '@/components/ui/NavIcon';

const labelOf = (c: Workspace) => (c === 'FORMS' ? 'Forms' : c === 'AUTOMATIONS' ? 'Automations' : c === 'CRM_TEAMSPACE' ? 'CRM Teamspace' : DEPARTMENT_LABEL[c]);

/** The options the header's switch offers: their departments, plus the Forms, Automations and CRM Teamspace areas they can open. */
export function useSwitchOptions() {
	const { available, formsAccess, automationsAccess, crmTeamspaceAccess, workspace } = useActiveDepartment();
	const options: Workspace[] = Array.from(
		new Set<Workspace>([
			...available,
			...(formsAccess ? (['FORMS'] as const) : []),
			...(automationsAccess ? (['AUTOMATIONS'] as const) : []),
			...(crmTeamspaceAccess ? (['CRM_TEAMSPACE'] as const) : []),
		]),
	);
	return { options, workspace };
}

/**
 * Top left of the header (web: components/ui/DepartmentSwitch.tsx): which
 * department's screens the menu shows, and the Forms / Automations / CRM
 * Teamspace areas. Shown when there are two or more to pick from.
 */
export default function DepartmentSwitch() {
	const { colors } = useTheme();
	const pathname = usePathname() ?? '';
	const { setActive } = useActiveDepartment();
	const { options, workspace } = useSwitchOptions();
	const [open, setOpen] = useState(false);
	if (!workspace || options.length < 2) return null;

	const pick = (code: Workspace) => {
		setOpen(false);
		if (code === workspace) return;
		const navigates = workspaceOfPath(pathname) !== code;
		startDepartmentSwitch(code, navigates);
		if (code !== 'FORMS' && code !== 'AUTOMATIONS') setActive(code);
		if (navigates) router.push(workspaceHome(code) as Href);
	};

	return (
		<>
			<Pressable
				onPress={() => setOpen(true)}
				accessibilityRole="button"
				accessibilityLabel={`Department: ${labelOf(workspace)}. Change department`}
				style={{
					flexShrink: 1,
					maxWidth: 170,
					flexDirection: 'row',
					alignItems: 'center',
					gap: 6,
					borderWidth: 1,
					borderColor: colors.border,
					borderRadius: RADIUS,
					paddingVertical: 8,
					paddingLeft: 10,
					paddingRight: 8,
					backgroundColor: colors.surface,
				}}
			>
				<Text weight="medium" size={13} numberOfLines={1} style={{ flexShrink: 1 }}>
					{labelOf(workspace)}
				</Text>
				<ChevronDown size={16} color={colors.textTertiary} />
			</Pressable>
			<Sheet visible={open} onClose={() => setOpen(false)} title="Switch department">
				{options.map((c) => (
					<SheetRow
						key={c}
						label={labelOf(c)}
						selected={c === workspace}
						onPress={() => pick(c)}
						icon={
							<View style={{ width: 24, alignItems: 'center' }}>
								<NavIcon name={c === 'FORMS' ? 'form' : c === 'AUTOMATIONS' ? 'zap' : c === 'CRM_TEAMSPACE' ? 'target' : `dept-${c}`} color={c === workspace ? colors.brandOrangeText : colors.textTertiary} />
							</View>
						}
						right={c === workspace ? <Check size={18} color={colors.brandOrangeText} /> : null}
					/>
				))}
			</Sheet>
		</>
	);
}
