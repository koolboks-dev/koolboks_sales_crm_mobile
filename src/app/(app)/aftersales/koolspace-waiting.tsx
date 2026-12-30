import { Redirect, useLocalSearchParams, type Href } from 'expo-router';

/** KoolSpace jobs waiting for installation are on Service requests (KoolSpace), as on the web: an old link lands there. */
export default function KoolSpaceWaiting() {
	const { deal } = useLocalSearchParams<{ deal?: string }>();
	return <Redirect href={`/aftersales/jobs?view=koolspace${deal ? `&deal=${encodeURIComponent(deal)}` : ''}` as Href} />;
}
