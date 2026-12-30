import React, { useEffect, useState } from 'react';
import { RefreshControl, ScrollView, View } from 'react-native';
import { router, usePathname, type Href } from 'expo-router';
import { usePrivilege } from '@/contexts/PrivilegeContext';
import { useDepartmentSwitching } from '@/hooks/useActiveDepartment';
import { useBlockedModule, useLandingRedirect } from '@/navigation/routing';
import { useShowTabs } from '@/navigation/useTabs';
import { DEPARTMENT_LABEL } from '@/utils/permissionModules';
import { useAppDispatch } from '@/store/store';
import { API_TAGS, baseApi } from '@/store/services/baseApi';
import { useTheme } from '@/theme/ThemeContext';
import { AccessRestricted, NoDepartment } from '@/components/ui/StatePanel';
import { PageSkeleton } from '@/components/ui/Skeleton';
import Text from '@/components/ui/Text';
import { TAB_BAR_SPACE } from './TabBar';

/** A page's heading (web: components/ui/PageHeading.tsx): title, then what the page is for. */
export function PageHeading({ title, subtitle, right }: { title: string; subtitle?: string; right?: React.ReactNode }) {
	return (
		<View style={{ flexDirection: 'row', alignItems: 'flex-start', gap: 12, marginBottom: 16 }}>
			<View style={{ flex: 1, gap: 4 }}>
				<Text weight="bold" size={22} accessibilityRole="header" style={{ lineHeight: 28 }}>
					{title}
				</Text>
				{subtitle ? (
					<Text tone="tertiary" size={13}>
						{subtitle}
					</Text>
				) : null}
			</View>
			{right}
		</View>
	);
}

/**
 * Every signed-in screen sits in this (web: AppShell's <main>): the page
 * padding, room for the tab bar, pull down to refresh, and the same guards as
 * the web, so a page never shows to someone its role or department doesn't open:
 * not in a department yet, switching department (a skeleton), or "Access Restricted".
 */
export default function Page({ children, scroll = true, padded = true }: { children: React.ReactNode; scroll?: boolean; padded?: boolean }) {
	const { colors } = useTheme();
	const pathname = usePathname() ?? '';
	const dispatch = useAppDispatch();
	const { hasNoDepartment, departments } = usePrivilege();
	const switching = useDepartmentSwitching();
	const blocked = useBlockedModule(pathname);
	const landing = useLandingRedirect(pathname);
	const showTabs = useShowTabs();
	const [refreshing, setRefreshing] = useState(false);

	useEffect(() => {
		if (landing && landing !== pathname) router.replace(landing as Href);
	}, [landing, pathname]);

	const borrowed = Boolean(blocked && 'alsoIn' in blocked && blocked.alsoIn?.some((c) => departments.some((d) => d.code === c)));
	const outsideDepartment = blocked && blocked.department !== 'SHARED' && !borrowed && !departments.some((d) => d.code === blocked.department);

	const body = hasNoDepartment ? (
		<NoDepartment />
	) : switching ? (
		<PageSkeleton />
	) : blocked ? (
		<AccessRestricted
			message={
				outsideDepartment
					? blocked.name === DEPARTMENT_LABEL[blocked.department]
						? `These screens are for the ${blocked.name} department, and you're not in it. Ask your admin to add you.`
						: `${blocked.name} is part of ${DEPARTMENT_LABEL[blocked.department]}, and you're not in that department. Ask your admin to add you.`
					: `Your role doesn't include ${blocked.name}. Ask your admin to turn it on in Settings → Permission.`
			}
		/>
	) : (
		children
	);

	const padding = padded ? 16 : 0;
	const bottom = (showTabs && !hasNoDepartment ? TAB_BAR_SPACE + 12 : 0) + padding + 8;
	if (!scroll) return <View style={{ flex: 1, backgroundColor: colors.background, padding, paddingBottom: bottom }}>{body}</View>;

	// Pull down to load the page's data again (web: PullToRefresh).
	const onRefresh = () => {
		setRefreshing(true);
		// Every tag: the queries on screen load again; nothing else is thrown away.
		dispatch(baseApi.util.invalidateTags([...API_TAGS]));
		setTimeout(() => setRefreshing(false), 700);
	};
	return (
		<ScrollView
			style={{ flex: 1, backgroundColor: colors.background }}
			contentContainerStyle={{ padding, paddingBottom: bottom }}
			refreshControl={<RefreshControl refreshing={refreshing} onRefresh={onRefresh} tintColor={colors.brandOrange} colors={[colors.brandOrange]} />}
		>
			{body}
		</ScrollView>
	);
}
