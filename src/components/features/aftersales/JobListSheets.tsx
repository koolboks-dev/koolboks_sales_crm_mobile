import React, { useState } from 'react';
import { Pressable, View } from 'react-native';
import { Star } from 'lucide-react-native';
import { useAppSelector } from '@/store/store';
import { PHOTO_KINDS, STATUS_TEXT, useRateEngineerMutation, useSetCallCommentMutation, useSetComponentsNeededMutation, type AfterSalesOptions, type Job, type JobStatus, type PhotoKind } from '@/store/services/aftersalesApi';
import { apiErrorMessage, toastError, toastSuccess } from '@/lib/toast';
import { shareDownload } from '@/lib/exportSheet';
import { apiBaseUrl } from '@/utils/apiBase';
import { useTheme } from '@/theme/ThemeContext';
import { Segmented, Select, TextArea } from '@/components/ui/kit';
import Button from '@/components/ui/Button';
import DatePicker from '@/components/ui/DatePicker';
import Input from '@/components/ui/Input';
import Sheet from '@/components/ui/Sheet';
import Text from '@/components/ui/Text';
import { Picks, Tick } from './AfterSalesUi';

// Service requests' sheets (web: JobReportModal, PhotoDownloadModal, RmcCommentModal (call), EngineerRating, ComponentsNeededCell).

const qs = (args: Record<string, unknown>) => {
	const p = new URLSearchParams();
	for (const [k, v] of Object.entries(args)) {
		if (v === undefined || v === null || v === '' || v === false) continue;
		if (Array.isArray(v)) v.forEach((x) => p.append(k, String(x)));
		else p.append(k, String(v));
	}
	const s = p.toString();
	return s ? `?${s}` : '';
};
const useToken = () => useAppSelector((s) => (s as { auth?: { token?: string | null } }).auth?.token);
const today = () => new Date().toISOString().slice(0, 10);
const STATUS_OPTIONS = (Object.keys(STATUS_TEXT) as JobStatus[]).filter((s) => s !== 'closed').map((s) => ({ value: s, label: STATUS_TEXT[s] }));

export interface JobReportFilters {
	region?: string;
	taskType?: string;
	engineerId?: string;
	rmcId?: string;
	components?: string[];
}

/** Service requests → Download report: one row a job with its comments and ratings, as Excel or CSV. */
export function JobReportSheet({ onClose, opts, initial, canMoreFilters }: { onClose: () => void; opts: AfterSalesOptions | undefined; initial: JobReportFilters; canMoreFilters: boolean }) {
	const token = useToken();
	const [from, setFrom] = useState('');
	const [to, setTo] = useState('');
	const [statuses, setStatuses] = useState<string[]>([]);
	const [taskType, setTaskType] = useState(initial.taskType ?? '');
	const [region, setRegion] = useState(initial.region ?? '');
	const [rmcId, setRmcId] = useState(initial.rmcId ?? '');
	const [engineerId, setEngineerId] = useState(initial.engineerId ?? '');
	const [components, setComponents] = useState<string[]>(initial.components ?? []);
	const [reasons, setReasons] = useState<string[]>([]);
	const [rated, setRated] = useState<'' | 'yes' | 'no'>('');
	const [format, setFormat] = useState<'xlsx' | 'csv'>('xlsx');
	const [busy, setBusy] = useState(false);
	const staff = (opts?.staff ?? []).map((s) => ({ value: s.id, label: s.name }));
	const download = async () => {
		if (from && to && from > to) return toastError("The 'from' date is after the 'to' date.");
		setBusy(true);
		try {
			const q = qs({ format, from, to, status: statuses, taskType, region, rmcId, engineerId, component: components, pendingReason: canMoreFilters ? reasons : undefined, rated });
			await shareDownload(`${apiBaseUrl()}/api/v1/aftersales/jobs/report${q}`, token, `service-requests-${today()}.${format}`);
			onClose();
		} catch (e) {
			toastError(e instanceof Error ? e.message : "Couldn't download the report.");
		} finally {
			setBusy(false);
		}
	};
	return (
		<Sheet visible onClose={busy ? () => undefined : onClose} title="Download report" maxHeight="94%">
			<View style={{ padding: 16, gap: 12 }}>
				<Text tone="secondary" size={13}>
					One row a job: job number, customer, issue, who raised it, RMC, engineer, region, status, components needed, the RMC and call comments, and its ratings. Leave a filter empty for every job.
				</Text>
				<View style={{ flexDirection: 'row', gap: 10 }}>
					<View style={{ flex: 1 }}>
						<DatePicker label="Logged from" value={from} max={to || undefined} onChange={(v) => setFrom(v ?? '')} />
					</View>
					<View style={{ flex: 1 }}>
						<DatePicker label="Logged to" value={to} min={from || undefined} onChange={(v) => setTo(v ?? '')} />
					</View>
				</View>
				<Picks label="Status" values={statuses} options={STATUS_OPTIONS} onChange={setStatuses} hint="Any status when none is picked" />
				<Select label="Task type" value={taskType} onChange={setTaskType} options={[{ value: '', label: 'All task types' }, ...(opts?.taskTypes ?? []).map((t) => ({ value: t, label: t }))]} />
				<Select label="Region" value={region} onChange={setRegion} options={[{ value: '', label: 'All regions' }, ...(opts?.regions ?? []).map((r) => ({ value: r, label: r }))]} />
				<Select label="RMC" value={rmcId} onChange={setRmcId} options={[{ value: '', label: 'All RMCs' }, ...staff]} />
				<Select label="Engineer" value={engineerId} onChange={setEngineerId} options={[{ value: '', label: 'All engineers' }, ...staff]} />
				{opts?.componentsNeeded?.length ? <Picks label="Components needed" values={components} options={opts.componentsNeeded.map((c) => ({ value: c, label: c }))} onChange={setComponents} /> : null}
				{canMoreFilters && opts?.pendingReasons.length ? <Picks label="Pending reason" values={reasons} options={opts.pendingReasons.map((r) => ({ value: r, label: r }))} onChange={setReasons} /> : null}
				<Select
					label="Rating"
					value={rated}
					onChange={setRated}
					options={[
						{ value: '', label: 'Rated or not' },
						{ value: 'yes', label: 'Rated jobs only' },
						{ value: 'no', label: 'Not rated yet' },
					]}
				/>
				<Segmented label="Format" size="sm" value={format} onChange={setFormat} options={[{ value: 'xlsx', label: 'Excel (.xlsx)' }, { value: 'csv', label: 'CSV' }]} />
				<Button title={busy ? 'Preparing the file…' : 'Download'} loading={busy} onPress={() => void download()} />
			</View>
		</Sheet>
	);
}

/** Service requests → Download photos: tasks of one type with their photos in an Excel file. */
export function PhotoDownloadSheet({ onClose, taskTypes, regions, initial }: { onClose: () => void; taskTypes: string[]; regions: string[]; initial: { taskType?: string; region?: string } }) {
	const token = useToken();
	const [taskType, setTaskType] = useState(initial.taskType ?? '');
	const [region, setRegion] = useState(initial.region ?? '');
	const [from, setFrom] = useState('');
	const [to, setTo] = useState('');
	const [status, setStatus] = useState('');
	const [allPhotos, setAllPhotos] = useState(true);
	const [kinds, setKinds] = useState<PhotoKind[]>([]);
	const [withPhotos, setWithPhotos] = useState(true);
	const [busy, setBusy] = useState(false);
	const download = async () => {
		if (!taskType) return toastError('Pick the task type.');
		if (!allPhotos && !kinds.length) return toastError('Pick the photos to include, or tick All photos.');
		if (from && to && from > to) return toastError("The 'from' date is after the 'to' date.");
		setBusy(true);
		try {
			const q = qs({ taskType, region, from, to, status, kinds: allPhotos ? undefined : kinds, withPhotos: withPhotos ? undefined : 'false' });
			await shareDownload(`${apiBaseUrl()}/api/v1/aftersales/jobs/photos-export${q}`, token, `aftersales-photos-${today()}.xlsx`);
			onClose();
		} catch (e) {
			toastError(e instanceof Error ? e.message : "Couldn't download the photos.");
		} finally {
			setBusy(false);
		}
	};
	return (
		<Sheet visible onClose={busy ? () => undefined : onClose} title="Download photos" maxHeight="94%">
			<View style={{ padding: 16, gap: 12 }}>
				<Text tone="secondary" size={13}>
					An Excel file: one row per task with the customer and the task’s details, and its photos in the cells. Up to 300 tasks at a time.
				</Text>
				<Select label="Task type *" value={taskType} onChange={setTaskType} placeholder="Pick the task type" options={taskTypes.map((t) => ({ value: t, label: t }))} />
				<View style={{ flexDirection: 'row', gap: 10 }}>
					<View style={{ flex: 1 }}>
						<DatePicker label="Logged from" value={from} max={to || undefined} onChange={(v) => setFrom(v ?? '')} />
					</View>
					<View style={{ flex: 1 }}>
						<DatePicker label="Logged to" value={to} min={from || undefined} onChange={(v) => setTo(v ?? '')} />
					</View>
				</View>
				<Select label="Status" value={status} onChange={setStatus} options={[{ value: '', label: 'Any status' }, ...STATUS_OPTIONS]} />
				<Select label="Region" value={region} onChange={setRegion} options={[{ value: '', label: 'All regions' }, ...regions.map((r) => ({ value: r, label: r }))]} />
				<Tick label="All photos" value={allPhotos} onChange={setAllPhotos} />
				{!allPhotos ? <Picks label="Photos to include" values={kinds} options={PHOTO_KINDS.map((k) => ({ value: k.value, label: k.label }))} onChange={(v) => setKinds(v as PhotoKind[])} /> : null}
				<Tick label="Only tasks that have photos" value={withPhotos} onChange={setWithPhotos} />
				{busy ? (
					<Text tone="tertiary" size={13}>
						Getting the photos ready; this can take up to a minute for many tasks.
					</Text>
				) : null}
				<Button title={busy ? 'Preparing the file…' : 'Download'} loading={busy} onPress={() => void download()} />
			</View>
		</Sheet>
	);
}

/** Call comments: add or edit the job's call comment (web: RmcCommentModal kind="call"). */
export function CallCommentSheet({ job, onClose }: { job: Job; onClose: () => void }) {
	const [text, setText] = useState(job.callComment?.text ?? '');
	const [save, { isLoading }] = useSetCallCommentMutation();
	const submit = async () => {
		try {
			await save({ id: job.id, comment: text.trim() }).unwrap();
			toastSuccess(text.trim() ? 'Comment saved' : 'Comment removed');
			onClose();
		} catch (e) {
			toastError(apiErrorMessage(e));
		}
	};
	return (
		<Sheet visible onClose={onClose} title={`Call comment · ${job.jobNumber}`}>
			<View style={{ padding: 16, gap: 12 }}>
				<TextArea label="Comment" value={text} onChangeText={setText} rows={4} max={1000} placeholder="e.g. Called the customer: they'll be home after 2pm" />
				<Button title="Save" loading={isLoading} onPress={() => void submit()} />
			</View>
		</Sheet>
	);
}

/** Read-only stars (1–5). */
export function Stars({ value, size = 14 }: { value: number; size?: number }) {
	const { colors } = useTheme();
	return (
		<View style={{ flexDirection: 'row', gap: 1 }} accessibilityLabel={`${value} out of 5 stars`}>
			{[1, 2, 3, 4, 5].map((n) => (
				<Star key={n} size={size} color={n <= value ? colors.brandOrange : colors.border} fill={n <= value ? colors.brandOrange : 'transparent'} />
			))}
		</View>
	);
}

const RATING_LABELS = ['', 'Poor', 'Fair', 'Good', 'Very good', 'Excellent'];

/** Rate the job's engineer from 1 to 5 stars (Service requests → Rate engineers). */
export function EngineerRatingSheet({ job, onClose }: { job: Job; onClose: () => void }) {
	const { colors } = useTheme();
	const [value, setValue] = useState(job.engineerRating?.value ?? 0);
	const [rate, { isLoading }] = useRateEngineerMutation();
	const save = async (v: number | null) => {
		try {
			await rate({ id: job.id, rating: v }).unwrap();
			toastSuccess(v ? `${job.engineerName ?? 'The engineer'} rated ${v}/5` : 'Rating removed');
			onClose();
		} catch (e) {
			toastError(apiErrorMessage(e));
		}
	};
	return (
		<Sheet visible onClose={onClose} title={`Rate ${job.engineerName ?? 'the engineer'} on ${job.jobNumber}`}>
			<View style={{ padding: 16, gap: 14, alignItems: 'center' }}>
				<View style={{ flexDirection: 'row', gap: 6 }} accessibilityRole="radiogroup">
					{[1, 2, 3, 4, 5].map((n) => (
						<Pressable key={n} onPress={() => setValue(n)} accessibilityRole="radio" accessibilityState={{ checked: value === n }} accessibilityLabel={`${n} star${n === 1 ? '' : 's'}`} hitSlop={4}>
							<Star size={36} color={n <= value ? colors.brandOrange : colors.border} fill={n <= value ? colors.brandOrange : 'transparent'} />
						</Pressable>
					))}
				</View>
				<Text tone="secondary">{value ? RATING_LABELS[value] : 'Tap the stars'}</Text>
				<View style={{ alignSelf: 'stretch', gap: 8 }}>
					<Button title="Save rating" loading={isLoading} disabled={!value} onPress={() => void save(value)} />
					{job.engineerRating ? <Button title="Remove rating" variant="ghost" disabled={isLoading} onPress={() => void save(null)} /> : null}
				</View>
			</View>
		</Sheet>
	);
}

/** Components needed: pick from the list, or add one (Service requests → Edit components needed). */
export function ComponentsSheet({ job, options, onClose }: { job: Job; options: string[]; onClose: () => void }) {
	const [picked, setPicked] = useState<string[]>(job.componentsNeeded ?? []);
	const [typed, setTyped] = useState('');
	const [save, { isLoading }] = useSetComponentsNeededMutation();
	const all = [...options, ...picked.filter((p) => !options.includes(p))];
	const add = () => {
		const t = typed.trim().replace(/\s+/g, ' ').toUpperCase();
		if (t && !picked.includes(t)) setPicked([...picked, t]);
		setTyped('');
	};
	const submit = async () => {
		try {
			await save({ id: job.id, components: picked }).unwrap();
			toastSuccess('Components needed saved');
			onClose();
		} catch (e) {
			toastError(apiErrorMessage(e, "Components needed couldn't be saved."));
		}
	};
	return (
		<Sheet visible onClose={onClose} title={`Components needed · ${job.jobNumber}`} maxHeight="90%">
			<View style={{ padding: 16, gap: 12 }}>
				<Picks label="Components" values={picked} options={all.map((c) => ({ value: c, label: c }))} onChange={setPicked} />
				<View style={{ flexDirection: 'row', gap: 8, alignItems: 'flex-end' }}>
					<View style={{ flex: 1 }}>
						<Input label="Not on the list? Add it" value={typed} onChangeText={setTyped} autoCapitalize="characters" onSubmitEditing={add} placeholder="e.g. COMPRESSOR RELAY" />
					</View>
					<Button title="Add" size="sm" variant="outline" disabled={!typed.trim()} onPress={add} />
				</View>
				{job.componentsText ? (
					<Text tone="tertiary" size={12}>
						Engineer: {job.componentsText}
					</Text>
				) : null}
				<Button title="Save" loading={isLoading} onPress={() => void submit()} />
			</View>
		</Sheet>
	);
}
