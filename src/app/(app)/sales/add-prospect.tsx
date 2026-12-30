import React, { useEffect, useRef, useState } from 'react';
import { View } from 'react-native';
import { router, type Href } from 'expo-router';
import { useAuth } from '@/contexts/AuthContext';
import { orgErrorMessage } from '@/store/services/orgApi';
import { useCreateProspectMutation } from '@/store/services/prospectsApi';
import { lagosToday } from '@/store/services/visitPlansApi';
import { newClientRef } from '@/lib/sendQueue';
import { toastError, toastSuccess } from '@/lib/toast';
import Page, { PageHeading } from '@/components/shell/Page';
import Button from '@/components/ui/Button';
import { ProspectForms, checkProspectForms, clearDrafts, loadDrafts, prospectFromForms, setDraftOwner, type ProspectDrafts } from '@/components/features/activity/LogParts';

const DRAFT_KEY = 'add-prospect';

/**
 * Add prospect (web: app/sales/add-prospect): for a customer already spoken to
 * who has now sent their documents. The same two forms as on a visit, then Send
 * puts the prospect on the Sales Support table. Unfinished forms stay as drafts.
 */
export default function AddProspectScreen() {
	const { user } = useAuth();
	setDraftOwner(String(user?.id ?? ''));
	const [drafts, setDrafts] = useState<ProspectDrafts>({});
	const [error, setError] = useState<string>();
	const clientRef = useRef(newClientRef());
	const [createProspect, { isLoading }] = useCreateProspectMutation();
	useEffect(() => {
		void loadDrafts(DRAFT_KEY).then(setDrafts);
	}, []);
	const send = async () => {
		const e = checkProspectForms(drafts, 'Fill and submit at least one of the forms first');
		if (e.prospectForms) {
			setError(e.prospectForms);
			return toastError(e.prospectForms);
		}
		try {
			const res = await createProspect({ ...prospectFromForms(drafts, {}), clientRef: clientRef.current }).unwrap();
			clearDrafts(DRAFT_KEY);
			clientRef.current = newClientRef();
			setDrafts({});
			toastSuccess(`${res.data.customerName} is on the Sales Support table`);
			router.push(`/sales/my-prospects?prospectId=${res.data.id}` as Href);
		} catch (err) {
			toastError(orgErrorMessage(err, "Couldn't send the prospect. Check the forms and try again."));
		}
	};
	return (
		<Page>
			<PageHeading title="Add prospect" subtitle="For a customer you've already spoken to: no visit or call to log first. Fill one or both forms, submit each, then send to Sales Support." />
			<View style={{ gap: 20 }}>
				<ProspectForms
					draftKey={DRAFT_KEY}
					drafts={drafts}
					onChange={(d) => {
						setDrafts(d);
						setError(undefined);
					}}
					today={lagosToday()}
					error={error}
					sendsWhen="when you press Send to Sales Support"
				/>
				<Button size="lg" title={isLoading ? 'Sending…' : 'Send to Sales Support'} loading={isLoading} onPress={send} />
				<Button title="My prospects" variant="outline" onPress={() => router.push('/sales/my-prospects' as Href)} />
			</View>
		</Page>
	);
}
