import React, { useEffect, useState, useSyncExternalStore } from 'react';
import { AppState, Pressable, View } from 'react-native';
import { CloudUpload, TriangleAlert } from 'lucide-react-native';
import { useAppDispatch, useAppSelector } from '@/store/store';
import { baseApi } from '@/store/services/baseApi';
import { getQueue, loadQueue, removeQueued, retryQueued, subscribeQueue, syncQueue } from '@/lib/sendQueue';
import { toastError, toastSuccess } from '@/lib/toast';
import { useTheme } from '@/theme/ThemeContext';
import { RADIUS } from '@/theme/tokens';
import Text from '@/components/ui/Text';
import Sheet from '@/components/ui/Sheet';
import Button from '@/components/ui/Button';

/** Say it went and refresh what it changed. */
const afterSent = (dispatch: ReturnType<typeof useAppDispatch>, n: number) => {
	toastSuccess(n === 1 ? '1 item sent from this phone' : `${n} items sent from this phone`);
	dispatch(baseApi.util.invalidateTags(['Activities', 'Prospects', 'AfterSales', 'Repossession']));
};

/**
 * What's waiting on this phone to be sent (web: components/features/offline/SendQueueBar):
 * tries every 30 s and when the app comes back to the front; a bar shows what's
 * waiting and anything the server refused, with Send now / Remove.
 */
export default function SendQueueBar() {
	const { colors } = useTheme();
	const dispatch = useAppDispatch();
	const { user, token } = useAppSelector((s) => s.auth);
	const userId = String(user?.id ?? user?._id ?? '');
	const queue = useSyncExternalStore(subscribeQueue, getQueue);
	const [open, setOpen] = useState(false);
	const [sending, setSending] = useState(false);

	useEffect(() => {
		if (!userId) return;
		const run = async (force = false) => {
			const r = await syncQueue({ token, userId, force });
			if (r.sent) afterSent(dispatch, r.sent);
		};
		void loadQueue().then(() => run());
		const t = setInterval(() => void run(), 30000);
		const sub = AppState.addEventListener('change', (s) => s === 'active' && void run(true));
		return () => {
			clearInterval(t);
			sub.remove();
		};
	}, [userId, token, dispatch]);

	// Send now: every item, the ones the server refused included (tried again), and say what happened.
	const sendNow = async () => {
		if (sending) return;
		setSending(true);
		try {
			for (const i of getQueue()) if (i.userId === userId && i.state === 'attention') retryQueued(i.id);
			// Another send may be running (a photo going up in the background); wait for it, then send.
			let r = await syncQueue({ token, userId, force: true });
			for (let n = 0; r.left === -1 && n < 120; n += 1) {
				await new Promise((ok) => setTimeout(ok, 1000));
				r = await syncQueue({ token, userId, force: true });
			}
			if (r.sent) afterSent(dispatch, r.sent);
			if (r.stoppedForAuth) toastError('Sign in again to send what is saved on this phone.');
			else if (r.left > 0) {
				const why = getQueue().find((i) => i.userId === userId && (i.error || i.lastError));
				toastError(why?.error || why?.lastError || "It didn't go. It tries again by itself.");
			}
		} finally {
			setSending(false);
		}
	};

	const mine = queue.filter((i) => i.userId === userId);
	if (!mine.length) return null;
	const attention = mine.filter((i) => i.state === 'attention');
	return (
		<>
			<Pressable
				onPress={() => setOpen(true)}
				accessibilityRole="button"
				style={{ flexDirection: 'row', alignItems: 'center', gap: 10, marginHorizontal: 12, marginTop: 8, padding: 10, borderRadius: RADIUS, borderWidth: 1, borderColor: attention.length ? colors.error : colors.brandOrange, backgroundColor: attention.length ? 'rgba(220,53,69,0.08)' : colors.brandOrangeSoft }}
			>
				{attention.length ? <TriangleAlert size={18} color={colors.error} /> : <CloudUpload size={18} color={colors.brandOrangeText} />}
				<Text size={13} weight="medium" style={{ flex: 1 }}>
					{attention.length ? `${attention.length} item${attention.length === 1 ? '' : 's'} need${attention.length === 1 ? 's' : ''} you` : `${mine.length} item${mine.length === 1 ? '' : 's'} waiting to send`}
				</Text>
				<Text tone="orange" weight="semibold" size={13}>
					View
				</Text>
			</Pressable>
			<Sheet visible={open} onClose={() => setOpen(false)} title="Saved on this phone">
				<View style={{ padding: 16, gap: 12 }}>
					<Text tone="secondary" size={13}>
						These go by themselves when you&apos;re back online, with the time you saved them.
					</Text>
					{mine.map((i) => (
						<View key={i.id} style={{ padding: 12, gap: 6, borderRadius: RADIUS, borderWidth: 1, borderColor: i.state === 'attention' ? colors.error : colors.border }}>
							<Text weight="medium" size={14}>
								{i.label}
							</Text>
							<Text tone="tertiary" size={12}>
								Saved {new Date(i.createdAt).toLocaleString('en-GB', { dateStyle: 'medium', timeStyle: 'short' })}
								{i.attempts ? ` · tried ${i.attempts} time${i.attempts === 1 ? '' : 's'}` : ''}
							</Text>
							{i.error ? (
								<Text tone="error" size={13}>
									{i.error}
								</Text>
							) : i.lastError ? (
								<Text size={12} style={{ color: colors.warning }}>
									{`Last try: ${i.lastError}`}
								</Text>
							) : null}
							{i.upload ? (
								<Text tone="tertiary" size={12}>
									With a photo (it goes up first)
								</Text>
							) : null}
							<View style={{ flexDirection: 'row', gap: 8 }}>
								{i.state === 'attention' ? <Button title="Try again" size="sm" variant="outline" onPress={() => retryQueued(i.id)} /> : null}
								<Button title="Remove" size="sm" variant="ghost" onPress={() => removeQueued(i.id)} />
							</View>
						</View>
					))}
					<Button title={sending ? 'Sending…' : 'Send now'} loading={sending} disabled={sending} onPress={() => void sendNow()} />
				</View>
			</Sheet>
		</>
	);
}
