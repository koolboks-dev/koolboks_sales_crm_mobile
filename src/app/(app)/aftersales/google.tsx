import { Redirect, useLocalSearchParams, type Href } from 'expo-router';

/** Moved, as on the web: Google is in the menu's Google dropdown (/google). */
export default function OldGoogle() {
	const { open } = useLocalSearchParams<{ open?: string }>();
	return <Redirect href={(open ? `/google?open=${encodeURIComponent(open)}` : '/google') as Href} />;
}
