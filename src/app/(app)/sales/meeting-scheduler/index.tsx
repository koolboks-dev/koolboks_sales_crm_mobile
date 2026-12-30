import { Redirect, type Href } from 'expo-router';

/** The Meeting scheduler moved to the Forms area; old links land there (web: MovedTo). */
export default function OldMeetingScheduler() {
	return <Redirect href={'/forms/meeting-scheduler' as Href} />;
}
