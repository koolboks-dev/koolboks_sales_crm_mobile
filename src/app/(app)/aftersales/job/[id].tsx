import React from 'react';
import { useLocalSearchParams } from 'expo-router';
import Page from '@/components/shell/Page';
import JobDetail from '@/components/features/aftersales/JobDetail';

/** One job (web: app/aftersales/job/[id]): from My jobs, Service requests, notifications and the tracker. */
export default function JobPage() {
	const { id } = useLocalSearchParams<{ id: string }>();
	return (
		<Page>
			<JobDetail id={String(id)} />
		</Page>
	);
}
