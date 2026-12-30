import { useEffect, useSyncExternalStore } from 'react';
import { AppState } from 'react-native';
import { io, type Socket } from 'socket.io-client';
import { API_URL } from '@/config';
import { useAppSelector } from '@/store/store';

// The API's socket (the web's SocketContext), for screens that follow something live: Live tracking
// and a job's trip. It's opened only while such a screen is showing (the first one to need it opens
// it, the last one to leave closes it) and dropped while the app is in the background, so it costs
// nothing the rest of the time. The server takes who you are from the token in the handshake.

let socket: Socket | null = null;
let users = 0;
let token: string | null = null;
const subscribers = new Set<() => void>();
const notify = () => subscribers.forEach((s) => s());

const open = () => {
	socket = io(API_URL, {
		// Straight to a websocket: React Native has no long-polling fallback worth using.
		transports: ['websocket'],
		reconnection: true,
		// Read on every (re)connect, so a new sign-in is picked up.
		auth: (cb) => cb(token ? { token } : {}),
	});
	socket.on('disconnect', (reason) => {
		if (reason === 'io server disconnect') socket?.connect();
	});
	notify();
};

const close = () => {
	socket?.removeAllListeners();
	socket?.disconnect();
	socket = null;
	notify();
};

// Background: let it go (the screen polls when it comes back, then the socket catches up).
AppState.addEventListener('change', (state) => {
	if (!socket) return;
	if (state === 'active') {
		if (socket.disconnected) socket.connect();
	} else if (socket.connected) socket.disconnect();
});

const subscribe = (cb: () => void) => {
	subscribers.add(cb);
	return () => {
		subscribers.delete(cb);
	};
};
const current = () => socket;

/** The live socket while this screen is mounted and `enabled` (null until signed in, or when not enabled). */
export function useLiveSocket(enabled = true): Socket | null {
	const signedIn = useAppSelector((s) => s.auth.token);
	useEffect(() => {
		if (!signedIn || !enabled) return;
		const changed = token !== signedIn;
		token = signedIn;
		users += 1;
		if (!socket) open();
		// Signed in as someone else since it opened: reconnect with the new token.
		else if (changed) socket.disconnect().connect();
		else if (socket.disconnected && AppState.currentState === 'active') socket.connect();
		return () => {
			users -= 1;
			if (users <= 0) {
				users = 0;
				close();
			}
		};
	}, [signedIn, enabled]);
	const live = useSyncExternalStore(subscribe, current, current);
	return enabled && signedIn ? live : null;
}
