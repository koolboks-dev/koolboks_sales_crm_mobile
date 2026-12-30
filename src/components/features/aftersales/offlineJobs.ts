import { useCallback, useSyncExternalStore } from 'react';
import { useStore } from 'react-redux';
import { useAuth } from '@/contexts/AuthContext';
import { useAppDispatch } from '@/store/store';
import { aftersalesApi, isCustomStep, type Job, type JobStep } from '@/store/services/aftersalesApi';
import { enqueue, getQueue, newClientRef, subscribeQueue, type QueuedItem, type QueuedKind } from '@/lib/sendQueue';
import { patchJobSnapshots } from '@/lib/snapshots';
import { keepPhoto } from '@/lib/photoStore';
import type { PhonePhoto } from '@/lib/upload';

// The web's utils/offlineJobs.ts: After Sales in the field without a signal. What the engineer or RMC
// does on a job (a visit step with its photo, an extra photo, accepting it, the RMC's call) is kept in
// the send queue, and the job on the phone moves on straight away, on the open screens and in its
// saved copy, so the next step opens and the photo shows. When the signal is back the queue sends it
// (once: each carries a clientRef) and the server's copy replaces the phone's.

/** The upload endpoint every job photo goes to. */
export const JOB_PHOTO_UPLOAD = 'api/v1/aftersales/upload-photo';

/** The job as it is on the phone after this step (timestamps and status; the server's copy replaces it once sent). */
export const stepPatch = (job: Job, step: JobStep, body: Record<string, unknown>): Partial<Job> => {
	const now = new Date().toISOString();
	const working = ['new', 'assigned', 'accepted', 'pending', 'rework', 'awaiting_customer'].includes(job.status);
	switch (step) {
		case 'check-in':
			return { checkedInAt: now, ...(working ? { status: 'in_progress' } : {}), visitContactName: (body.contactName as string) ?? job.visitContactName, visitContactPhone: (body.contactPhone as string) ?? job.visitContactPhone };
		case 'diagnosis':
			return { diagnosedAt: now, diagnosis: (body.diagnosis as string) ?? job.diagnosis };
		case 'repair':
			return { repairedAt: now, repairNotes: (body.repairNotes as string) ?? (body.notes as string) ?? job.repairNotes };
		case 'test':
			return { testedAt: now, testResult: (body.result as Job['testResult']) ?? job.testResult };
		case 'confirm':
			return { confirmedAt: now };
		case 'close':
			return body.outcome === 'pending' ? { checkedOutAt: now, status: 'pending' } : { submittedAt: now, checkedOutAt: now, status: 'pending_review' };
		default:
			// The task type's own stage: done on the phone until it's sent.
			return isCustomStep(step) ? { customSteps: { ...(job.customSteps ?? {}), [step]: { at: now, by: null, byName: null, notes: (body.notes as string) ?? null } } } : {};
	}
};

type JobChange = Partial<Job> | ((job: Job) => Partial<Job>);
const applyTo = (job: Job, change: JobChange) => ({ ...job, ...(typeof change === 'function' ? change(job) : change) });

/** Change the job everywhere the phone holds it: the open screens (cache) and the saved copies. */
export const usePatchJob = () => {
	const dispatch = useAppDispatch();
	const store = useStore();
	const { user } = useAuth();
	const userId = String(user?.id ?? user?._id ?? '');
	return useCallback(
		(jobId: string, change: JobChange) => {
			dispatch(
				aftersalesApi.util.updateQueryData('getJob', jobId, (d) => {
					if (d?.data) Object.assign(d.data, applyTo(d.data, change));
				}),
			);
			const state = store.getState() as Parameters<typeof aftersalesApi.util.selectCachedArgsForQuery>[0];
			for (const args of aftersalesApi.util.selectCachedArgsForQuery(state, 'getJobs')) {
				dispatch(
					aftersalesApi.util.updateQueryData('getJobs', args, (d) => {
						d?.data?.forEach((j) => j.id === jobId && Object.assign(j, applyTo(j, change)));
					}),
				);
			}
			if (userId) void patchJobSnapshots<Job>(userId, jobId, (j) => applyTo(j, change));
		},
		[dispatch, store, userId],
	);
};

/**
 * Keep a job action on the phone to send later, and show it done now. With a photo, the photo is
 * kept on the phone too and shows on the job straight away (`showPhoto` puts its address where it
 * belongs). Returns false when the phone couldn't keep it.
 */
export function useQueueJobAction() {
	const patchJob = usePatchJob();
	const { user } = useAuth();
	const userId = String(user?.id ?? user?._id ?? '');
	return useCallback(
		({
			job,
			kind,
			path,
			body,
			label,
			patch,
			photo,
			photoInto = 'photo',
			showPhoto,
			clientRef,
		}: {
			job: Job;
			kind: QueuedKind;
			path: string;
			body: Record<string, unknown>;
			label: string;
			patch?: Partial<Job>;
			photo?: PhonePhoto;
			photoInto?: string;
			showPhoto?: (job: Job, localUri: string) => Partial<Job>;
			clientRef?: string;
		}) => {
			if (!userId) return false;
			const ref = clientRef ?? String(body.clientRef ?? newClientRef());
			let upload: QueuedItem['upload'];
			if (photo) {
				const uri = keepPhoto(ref, photo);
				if (!uri) return false;
				upload = { uri, name: photo.name, type: photo.type, path: JOB_PHOTO_UPLOAD, into: photoInto };
			}
			const ok = enqueue({ id: ref, userId, kind, path, body: { ...body, clientRef: ref }, label, upload });
			if (!ok) return false;
			const local = upload?.uri;
			patchJob(job.id, (j) => ({ ...(patch ?? {}), ...(local && showPhoto ? showPhoto(j, local) : {}) }));
			return true;
		},
		[patchJob, userId],
	);
}

/** What's waiting on the phone for this job (to show "waiting to send"). */
export function useQueuedForJob(jobId?: string | null) {
	const items = useSyncExternalStore(subscribeQueue, getQueue);
	return jobId ? items.filter((i) => i.path.includes(`/aftersales/jobs/${jobId}/`)) : [];
}
