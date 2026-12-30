import React from 'react';
import { View } from 'react-native';
import { router } from 'expo-router';
import { useAuth } from '@/contexts/AuthContext';
import { usePrivilege } from '@/contexts/PrivilegeContext';
import { useGetAfterSalesOptionsQuery, useSaveEngineerProfileMutation, type Availability } from '@/store/services/aftersalesApi';
import { useGetMyPaymentsQuery } from '@/store/services/aftersalesPaymentsApi';
import { apiErrorMessage, toastError, toastSuccess } from '@/lib/toast';
import { Card, Segmented, Stat, StatGrid } from '@/components/ui/kit';
import Button from '@/components/ui/Button';
import { naira } from './AfterSalesUi';

// My jobs' side pieces (web: MyAvailability, MyPayments): whether the engineer can take jobs, and
// what the RMCs have put on their jobs.

/** The engineer tells the RMC whether they can take jobs (Assign jobs ranks on it). */
export function MyAvailability() {
	const { user } = useAuth();
	const { canAccess } = usePrivilege();
	const me = String(user?._id || user?.id || '');
	const person = useGetAfterSalesOptionsQuery().data?.data.staff.find((s) => String(s.id) === me);
	const [save, { isLoading }] = useSaveEngineerProfileMutation();
	if (!person || !canAccess('myJobs', 'edit')) return null;
	return (
		<View style={{ opacity: isLoading ? 0.7 : 1 }}>
			<Segmented
				label="I'm"
				size="sm"
				stretch
				value={person.availability}
				onChange={async (v: Availability) => {
					try {
						await save({ memberId: person.id, availability: v }).unwrap();
						toastSuccess('The RMC can see your availability');
					} catch (e) {
						toastError(apiErrorMessage(e));
					}
				}}
				options={[
					{ value: 'available', label: 'Available' },
					{ value: 'busy', label: 'Busy' },
					{ value: 'on_leave', label: 'On leave' },
					{ value: 'off', label: 'Off' },
				]}
			/>
		</View>
	);
}

/** My payments in brief (hidden until there's one); the full list is Engineer payments → Mine. */
export function MyPaymentsSummary() {
	const totals = useGetMyPaymentsQuery({ limit: 1 }, { pollingInterval: 300_000 }).data?.totals;
	if (!totals?.count) return null;
	return (
		<Card padded title="My payments">
			<View style={{ gap: 10 }}>
				<StatGrid>
					<Stat label="Not paid yet" value={naira(totals.unpaid)} hint={`${totals.unpaidCount} job amount${totals.unpaidCount === 1 ? '' : 's'}`} tone={totals.unpaid ? 'warn' : undefined} />
					<Stat label="Paid" value={naira(totals.paid)} hint={`${totals.paidCount}`} />
				</StatGrid>
				<Button title="See my payments" variant="outline" size="sm" onPress={() => router.push('/aftersales/payments?tab=mine')} />
			</View>
		</Card>
	);
}
