import React from 'react';
import { Linking, View } from 'react-native';
import type { AsLead, AsLeadStatus } from '@/store/services/aftersalesLeadsApi';
import { useTheme } from '@/theme/ThemeContext';
import { RADIUS } from '@/theme/tokens';
import Text from '@/components/ui/Text';
import { Tag } from '@/components/ui/kit';

// The web's components/features/aftersales/LeadsUi.tsx.

export const LEAD_STATUS_LABEL: Record<AsLeadStatus, string> = { new: 'Waiting for Sales', taken: 'Picked up by Sales', converted: 'Became a sale', lost: 'Closed' };
const when = (iso?: string | null) => (iso ? new Date(iso).toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric', timeZone: 'Africa/Lagos' }) : '');

/** One lead as a card: who, where, what they want, and what happened to it (web: aftersales/LeadsUi LeadCard). */
export function LeadCard({ lead, actions, showFinder = false, highlight = false }: { lead: AsLead; actions?: React.ReactNode; showFinder?: boolean; highlight?: boolean }) {
	const { colors } = useTheme();
	return (
		<View style={{ padding: 14, gap: 6, borderRadius: RADIUS, borderWidth: 1, borderColor: highlight ? colors.brandOrange : colors.border, backgroundColor: colors.surface }}>
			<View style={{ flexDirection: 'row', alignItems: 'flex-start', gap: 8 }}>
				<View style={{ flex: 1 }}>
					<Text weight="semibold" size={15}>
						{lead.customerName}
					</Text>
					<Text tone="secondary" size={13}>
						<Text tone="orange" size={13} onPress={() => void Linking.openURL(`tel:${lead.phone}`)}>
							{lead.phone}
						</Text>
						{lead.businessUnit ? ` · ${lead.businessUnit.name}` : ''}
						{lead.address ? ` · ${lead.address}` : ''}
					</Text>
				</View>
				<Tag text={LEAD_STATUS_LABEL[lead.status]} tone={lead.status === 'converted' ? 'ok' : lead.status === 'lost' ? 'error' : lead.status === 'new' ? 'warn' : undefined} />
			</View>
			{lead.interest ? (
				<Text size={13}>
					<Text tone="tertiary" size={13}>
						Interested in{' '}
					</Text>
					{lead.interest}
				</Text>
			) : null}
			{lead.notes ? (
				<Text tone="secondary" size={13}>
					{lead.notes}
				</Text>
			) : null}
			<Text tone="tertiary" size={12}>
				{showFinder ? `Found by ${lead.createdBy.name}, ` : 'Logged '}
				{when(lead.createdAt)}
				{lead.takenBy ? ` · Picked up by ${lead.takenBy.name}, ${when(lead.takenAt)}` : ''}
				{lead.customerStatus && lead.status !== 'lost' ? ` · In Sales: ${lead.customerStatus}` : ''}
				{lead.status === 'lost' && lead.lostReason ? ` · Closed: ${lead.lostReason}` : ''}
			</Text>
			{actions ? <View style={{ flexDirection: 'row', justifyContent: 'flex-end', gap: 8 }}>{actions}</View> : null}
		</View>
	);
}

