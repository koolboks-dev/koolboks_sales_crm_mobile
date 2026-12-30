import { useEffect } from 'react';
import { toastError } from '@/lib/toast';

/** The message an API error carries, in the forms the API sends it (web: hooks/useApiError.ts). */
export const messageOf = (error: unknown): string | undefined => {
	if (typeof error === 'string') return error;
	if (!error || typeof error !== 'object') return undefined;
	const err = error as { data?: unknown; error?: unknown };
	const data = err.data;
	if (typeof data === 'string') return data;
	if (Array.isArray(data) && typeof (data[0] as { message?: unknown })?.message === 'string') return (data[0] as { message: string }).message;
	if (data && typeof data === 'object') {
		const d = data as { message?: unknown; Message?: unknown; error?: unknown; Error?: unknown; errors?: { field?: unknown; message?: unknown; Message?: unknown }[] };
		if (typeof d.message === 'string') {
			const first = d.errors?.[0];
			if (d.message === 'Invalid request' && first && typeof first.message === 'string') {
				return `${d.message}: ${typeof first.field === 'string' ? `${first.field.replace(/^(body|query|params)\./, '')} ` : ''}${first.message}`;
			}
			return d.message;
		}
		if (typeof d.Message === 'string') return d.Message;
		if (typeof d.error === 'string') return d.error;
		if (typeof d.Error === 'string') return d.Error;
		const first = d.errors?.[0];
		if (typeof first?.message === 'string') return first.message;
		if (typeof first?.Message === 'string') return first.Message;
	}
	return typeof err.error === 'string' ? err.error : undefined;
};

/** A failed load shows its message in a toast (web: hooks/useApiError.ts). */
export const useApiError = (isError: boolean, error: unknown, fallbackMessage = 'An error occurred', _toastId?: string) => {
	useEffect(() => {
		if (!isError || !error) return;
		toastError(messageOf(error) || fallbackMessage);
	}, [isError, error, fallbackMessage]);
};
