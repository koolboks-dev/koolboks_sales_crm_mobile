import React from 'react';
import { useGlobalSearchParams, usePathname } from 'expo-router';
import * as WebBrowser from 'expo-web-browser';
import { MonitorSmartphone } from 'lucide-react-native';
import { WEB_URL } from '@/config';
import { titleForPath } from '@/navigation/titles';
import Page, { PageHeading } from '@/components/shell/Page';
import { StatePanel } from '@/components/ui/StatePanel';
import Button from '@/components/ui/Button';

/**
 * Every web URL opens here until its screen is built for the phone (the menu,
 * tabs, privileges and guards already work for it). Building a screen: add a
 * file at the same path under src/app/(app)/ (e.g. sales/home.tsx), wrap it in
 * <Page>; it takes over from this one.
 */
export default function NotOnMobileYet() {
	const pathname = usePathname() ?? '';
	const params = useGlobalSearchParams<{ tab?: string }>();
	const title = titleForPath(pathname, params.tab);
	const query = Object.entries(params)
		.filter(([k, v]) => k !== 'path' && typeof v === 'string')
		.map(([k, v]) => `${encodeURIComponent(k)}=${encodeURIComponent(String(v))}`)
		.join('&');
	const webUrl = WEB_URL ? `${WEB_URL}${pathname}${query ? `?${query}` : ''}` : '';
	return (
		<Page>
			<PageHeading title={title} />
			<StatePanel icon={MonitorSmartphone} title="Coming to the mobile app" message={`${title} isn't on the mobile app yet. It works the same on the web, with your account and permissions.`}>
				{webUrl ? <Button title="Open on the web" variant="outline" onPress={() => WebBrowser.openBrowserAsync(webUrl)} /> : null}
			</StatePanel>
		</Page>
	);
}
