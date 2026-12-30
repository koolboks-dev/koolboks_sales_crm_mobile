import { Redirect, useLocalSearchParams, type Href } from 'expo-router';

/** A meeting form's leads, now in the Forms area (links in older notifications and emails). */
export default function OldMeetingLeads() {
	const { id } = useLocalSearchParams<{ id: string }>();
	return <Redirect href={`/forms/meeting-scheduler/${encodeURIComponent(id)}/leads` as Href} />;
}
