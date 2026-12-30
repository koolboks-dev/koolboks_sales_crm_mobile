// The web's utils/offline.ts timeouts, for the copied API services (aftersalesApi). The phone's own
// offline sending is lib/sendQueue.ts.

/** How long a photo upload may take before it counts as "no signal" (a weak signal can stall it for minutes). */
export const UPLOAD_TIMEOUT_MS = 60_000;
/** The same for sending a saved step or photo's details. */
export const SEND_TIMEOUT_MS = 30_000;
