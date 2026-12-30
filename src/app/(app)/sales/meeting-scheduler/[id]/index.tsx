import { Redirect, useLocalSearchParams, type Href } from 'expo-router';

/** A meeting form, now in the Forms area. */
export default function OldMeetingForm() {
	const { id } = useLocalSearchParams<{ id: string }>();
	return <Redirect href={`/forms/meeting-scheduler/${encodeURIComponent(id)}` as Href} />;
}
