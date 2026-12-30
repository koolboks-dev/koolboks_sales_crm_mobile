import { AUTOMATION_SCREENS, CRM_SCREENS } from './areaMenus';
import { googleSubItems, navItems, settingsSubItems } from './navItems';

/** A page's name for a URL: its menu item's ("Service requests"), else its last word, tidied ("Sales orders"). */
export const titleForPath = (pathname: string, tab?: string): string => {
	if (pathname === '/settings') {
		const sub = settingsSubItems.find((s) => s.path === `/settings?tab=${tab || 'settings'}`);
		return sub ? `${sub.label} Settings` : 'Settings';
	}
	const exact =
		navItems.find((i) => i.path === pathname) ??
		googleSubItems.find((i) => i.path === pathname) ??
		settingsSubItems.find((i) => i.path === pathname) ??
		CRM_SCREENS.find((i) => i.href === pathname) ??
		AUTOMATION_SCREENS.find((i) => i.href === pathname);
	if (exact) return exact.label;
	// A record of a list (/aftersales/job/123): the list's name.
	const parent = [...navItems].sort((a, b) => b.path.length - a.path.length).find((i) => i.path !== '/' && pathname.startsWith(`${i.path}/`));
	if (parent) return parent.label;
	const words = pathname.split('/').filter((s) => s && !/^[0-9a-f-]{8,}$/i.test(s) && !/^\d+$/.test(s));
	const last = words[words.length - 1] ?? 'Home';
	return last.replace(/-/g, ' ').replace(/^./, (c) => c.toUpperCase());
};
