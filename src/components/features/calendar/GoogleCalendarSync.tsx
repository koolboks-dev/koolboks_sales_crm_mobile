import React, { useState } from 'react';
import { Switch, View } from 'react-native';
import { CalendarSync, RefreshCw } from 'lucide-react-native';
import { orgErrorMessage } from '@/store/services/orgApi';
import { useGetGoogleCalendarSyncQuery, useSetGoogleCalendarSyncMutation, useSyncGoogleCalendarMutation } from '@/store/services/calendarApi';
import { toastError, toastSuccess } from '@/lib/toast';
import { useTheme } from '@/theme/ThemeContext';
import Button from '@/components/ui/Button';
import Sheet from '@/components/ui/Sheet';
import Text from '@/components/ui/Text';
import { connectGoogle } from '@/components/features/google/connectGoogle';

const ago = (iso: string) => {
	const m = Math.round((Date.now() - new Date(iso).getTime()) / 60000);
	if (m < 1) return 'just now';
	if (m < 60) return `${m} min ago`;
	const h = Math.round(m / 60);
	return h < 24 ? `${h} h ago` : new Date(iso).toLocaleString('en-GB', { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit', timeZone: 'Africa/Lagos' });
};

/**
 * Google Calendar (web: calendar/GoogleCalendarSync): everything on your CRM calendars copied to a
 * "Koolboks OS" calendar in your Google account and kept up to date.
 */
export default function GoogleCalendarSync() {
	const { colors } = useTheme();
	const [open, setOpen] = useState(false);
	const s = useGetGoogleCalendarSyncQuery().data?.data;
	const on = Boolean(s?.connected && s.calendarAllowed && s.enabled);
	const tint = on ? (s?.lastError ? '#B45309' : '#166534') : colors.textPrimary;
	return (
		<>
			<Button title="Google Calendar" size="sm" variant="outline" icon={<CalendarSync size={14} color={tint} />} onPress={() => setOpen(true)} />
			{open ? <SyncSheet onClose={() => setOpen(false)} /> : null}
		</>
	);
}

function SyncSheet({ onClose }: { onClose: () => void }) {
	const { colors } = useTheme();
	const { data, isLoading, refetch } = useGetGoogleCalendarSyncQuery();
	const [setEnabled, setting] = useSetGoogleCalendarSyncMutation();
	const [syncNow, syncing] = useSyncGoogleCalendarMutation();
	const [connecting, setConnecting] = useState(false);
	const s = data?.data;
	const connect = async () => {
		setConnecting(true);
		try {
			if (!(await connectGoogle())) return;
			const now = (await refetch()).data?.data;
			if (!now?.connected || !now.calendarAllowed) return toastError('Google isn’t connected with Calendar yet. Connect it, allow Calendar, then come back.');
			await setEnabled({ enabled: true }).unwrap();
			const r = await syncNow().unwrap();
			toastSuccess(`Google Calendar synced: ${r.data.upserted} added or updated`);
		} catch (e) {
			toastError(orgErrorMessage(e, "Connected, but the first sync didn't finish. It tries again on its own."));
		} finally {
			setConnecting(false);
			void refetch();
		}
	};
	const sync = async () => {
		try {
			const r = await syncNow().unwrap();
			const changed = r.data.upserted + r.data.deleted;
			toastSuccess(changed ? `Synced: ${r.data.upserted} added or updated, ${r.data.deleted} removed` : 'Google Calendar is up to date');
		} catch (e) {
			toastError(orgErrorMessage(e, "Couldn't sync"));
		}
	};
	const toggle = async (v: boolean) => {
		try {
			await setEnabled({ enabled: v }).unwrap();
			toastSuccess(v ? 'Google Calendar sync on' : 'Google Calendar sync off');
		} catch (e) {
			toastError(orgErrorMessage(e));
		}
	};
	const needsConnect = s && (!s.connected || !s.calendarAllowed);
	return (
		<Sheet visible onClose={onClose} title="Google Calendar">
			<View style={{ padding: 16, gap: 12 }}>
				<Text tone="secondary" size={13}>
					Everything on your calendar here goes to a calendar called <Text weight="semibold" size={13}>{s?.calendarName ?? 'Koolboks OS'}</Text> in your Google account: appointments and meetings with their reminders, follow-ups, visit and call lists, team meetings, your leave and your team’s. Changes here update it within a few minutes. Your own Google events aren’t touched.
				</Text>
				{isLoading || !s ? null : !s.configured ? (
					<Text tone="secondary" size={13}>
						Google isn’t set up on the server yet. Ask an admin to add the Google settings.
					</Text>
				) : needsConnect ? (
					<>
						<Text tone="secondary" size={13}>
							{s.connected ? `Your Google account${s.account?.email ? ` (${s.account.email})` : ''} is connected without Calendar access. Connect again and allow Calendar on Google's screen.` : 'Connect your Google account and allow Calendar on Google’s screen. It opens in the browser; come back here when it’s done.'}
						</Text>
						<Button title={s.connected ? 'Connect again' : 'Connect Google'} onPress={connect} loading={connecting || setting.isLoading || syncing.isLoading} />
					</>
				) : (
					<>
						<Text tone="secondary" size={13}>
							Connected as <Text weight="semibold" size={13}>{s.account?.email ?? 'your Google account'}</Text>.
						</Text>
						<View style={{ flexDirection: 'row', alignItems: 'center', gap: 10 }}>
							<Text weight="medium" size={14} style={{ flex: 1 }}>
								Sync my calendar to Google Calendar
							</Text>
							<Switch value={s.enabled} disabled={setting.isLoading} onValueChange={(v) => void toggle(v)} accessibilityLabel="Sync my calendar to Google Calendar" trackColor={{ true: colors.primary, false: colors.border }} />
						</View>
						{s.enabled ? (
							<>
								<Text tone="secondary" size={13}>
									{s.lastSyncedAt ? `Last synced ${ago(s.lastSyncedAt)}.` : 'Not synced yet.'}
								</Text>
								{s.lastError ? (
									<Text size={13} style={{ padding: 10, borderRadius: 8, backgroundColor: 'rgba(180,83,9,0.1)', color: '#92400E' }}>
										{s.lastError}
									</Text>
								) : null}
								<Button title="Sync now" variant="outline" icon={<RefreshCw size={14} color={colors.textPrimary} />} onPress={sync} loading={syncing.isLoading} />
							</>
						) : (
							<Text tone="secondary" size={13}>
								Turning it off stops updates; what’s already in Google stays until you delete that calendar there.
							</Text>
						)}
					</>
				)}
			</View>
		</Sheet>
	);
}
