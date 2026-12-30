import React from 'react';
import { View } from 'react-native';
import { STATUS_TEXT, type Job, type JobStage, type JobStatus } from '@/store/services/aftersalesApi';
import { useTheme } from '@/theme/ThemeContext';
import Text from '@/components/ui/Text';

// The web's components/features/aftersales/AfterSalesUi.tsx: small pieces shared by the After Sales screens.

/** A status's colours (the web's STATUS_TONE, as colours rather than CSS variables). */
const TONE: Record<JobStatus, { bg: string; fg: string }> = {
	new: { bg: 'rgba(245,126,22,0.14)', fg: '#B85A0A' },
	assigned: { bg: 'rgba(79,70,229,0.12)', fg: '#4338ca' },
	accepted: { bg: 'rgba(2,132,199,0.12)', fg: '#0369a1' },
	in_progress: { bg: 'rgba(2,132,199,0.12)', fg: '#0369a1' },
	awaiting_customer: { bg: 'rgba(253,126,20,0.14)', fg: '#b45309' },
	awaiting_payment: { bg: 'rgba(253,126,20,0.14)', fg: '#b45309' },
	pending: { bg: 'rgba(253,126,20,0.14)', fg: '#b45309' },
	pending_review: { bg: 'rgba(126,34,206,0.12)', fg: '#7e22ce' },
	rework: { bg: 'rgba(220,53,69,0.12)', fg: '#b91c1c' },
	completed: { bg: 'rgba(22,163,74,0.12)', fg: '#15803d' },
	closed: { bg: 'rgba(107,114,128,0.14)', fg: '#4b5563' },
	cancelled: { bg: 'rgba(107,114,128,0.14)', fg: '#4b5563' },
};

/** A job's status as a pill. */
export function JobStatusBadge({ status }: { status: JobStatus }) {
	const tone = TONE[status] ?? TONE.new;
	return (
		<View style={{ alignSelf: 'flex-start', paddingHorizontal: 8, paddingVertical: 2, borderRadius: 999, backgroundColor: tone.bg }}>
			<Text weight="semibold" size={11} style={{ color: tone.fg }}>
				{STATUS_TEXT[status] ?? status}
			</Text>
		</View>
	);
}

/** A small coloured pill (PAR, Sent for deletion, Live…). */
export function Pill({ text, color }: { text: string; color: string }) {
	return (
		<View style={{ alignSelf: 'flex-start', paddingHorizontal: 8, paddingVertical: 2, borderRadius: 999, borderWidth: 1, borderColor: color }}>
			<Text weight="semibold" size={11} style={{ color }}>
				{text}
			</Text>
		</View>
	);
}

const dtf = new Intl.DateTimeFormat('en-GB', { timeZone: 'Africa/Lagos', day: '2-digit', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit' });
const df = new Intl.DateTimeFormat('en-GB', { timeZone: 'Africa/Lagos', day: '2-digit', month: 'short', year: 'numeric' });

/** "19 Oct 2026, 08:01" in Lagos time, or "—". */
export const when = (iso?: string | null) => (iso ? dtf.format(new Date(iso)) : '—');
/** "19 Oct 2026", or "—". */
export const day = (iso?: string | null) => (iso ? df.format(new Date(iso.length === 10 ? `${iso}T12:00:00Z` : iso)) : '—');

/** "3.5 h" / "2 days 4 h" for a turnaround in hours. */
export const turnaround = (hours?: number | null) => {
	if (hours == null) return '—';
	if (hours < 24) return `${hours} h`;
	const d = Math.floor(hours / 24);
	const h = Math.round(hours - d * 24);
	return `${d} day${d === 1 ? '' : 's'}${h ? ` ${h} h` : ''}`;
};

/** "1.2 km" / "350 m". */
export const distanceText = (m: number) => (m >= 1000 ? `${(m / 1000).toFixed(1)} km` : `${Math.round(m)} m`);

/** "just now" / "4 min ago" / "2 h ago". */
export const ago = (iso?: string | null) => {
	if (!iso) return 'not yet';
	const s = Math.max(0, (Date.now() - new Date(iso).getTime()) / 1000);
	if (s < 60) return 'just now';
	if (s < 3600) return `${Math.round(s / 60)} min ago`;
	if (s < 86400) return `${Math.round(s / 3600)} h ago`;
	return when(iso);
};

export const naira = (n?: number | null) => (n == null ? '—' : `₦${Math.round(n).toLocaleString('en-NG')}`);

/** The customer line under a job: product issue, task type, region. */
export const jobLine = (j: Pick<Job, 'productIssue' | 'taskType' | 'region' | 'issueType'>) => [j.productIssue, j.issueType, j.taskType, j.region].filter(Boolean).join(' · ');

/** A labelled value in a job's details ("—" when empty). */
export function Field({ label, children, wide = false }: { label: string; children: React.ReactNode; wide?: boolean }) {
	const empty = children === null || children === undefined || children === '';
	return (
		<View style={{ width: wide ? '100%' : '48%', gap: 2 }}>
			<Text tone="tertiary" size={12}>
				{label}
			</Text>
			{typeof children === 'string' || typeof children === 'number' || empty ? <Text size={14}>{empty ? '—' : children}</Text> : children}
		</View>
	);
}

/** Fields two to a row. */
export function Fields({ children }: { children: React.ReactNode }) {
	return <View style={{ flexDirection: 'row', flexWrap: 'wrap', rowGap: 12, columnGap: '4%', padding: 16 }}>{children}</View>;
}

/** A coloured note (the review to act on, a completed job, a warning). */
export function Note({ tone = 'info', title, children }: { tone?: 'info' | 'warn' | 'error' | 'brand'; title?: string; children?: React.ReactNode }) {
	const { colors } = useTheme();
	const border = tone === 'warn' ? colors.warning : tone === 'error' ? colors.error : tone === 'brand' ? colors.brandOrange : colors.border;
	const bg = tone === 'brand' ? colors.brandOrangeSoft : tone === 'info' ? colors.surface : 'transparent';
	return (
		<View style={{ borderWidth: 1, borderColor: border, backgroundColor: bg, borderRadius: 10, padding: 14, gap: 6 }}>
			{title ? <Text weight="semibold">{title}</Text> : null}
			{typeof children === 'string' ? (
				<Text tone="secondary" size={13}>
					{children}
				</Text>
			) : (
				children
			)}
		</View>
	);
}

/** What the engineer does next on a job (the visit's steps, in order). */
export const nextStep = (j: Job) => {
	if (j.status === 'closed') return 'Completed';
	if (j.status === 'completed') return 'Done: Customer Success follows up and closes it';
	if (j.status === 'cancelled') return 'Cancelled';
	if (j.status === 'pending_review') return "Waiting for the RMC's review";
	if (j.status === 'awaiting_customer') return 'Waiting for the customer';
	if (j.status === 'awaiting_payment') return 'Waiting for payment / approval';
	if (j.status === 'rework') return `Rework: ${j.review?.note ?? 'see the RMC note'}`;
	if (j.status === 'assigned') return 'Accept the job';
	if (j.status === 'new') return 'Waiting for an engineer';
	const stage = (step: JobStage['step']) => j.stages?.find((s) => s.step === step);
	const used = (step: JobStage['step']) => stage(step)?.enabled !== false;
	const say = (step: JobStage['step'], standard: string, title: string) => (stage(step) && stage(step)!.title !== title ? stage(step)!.title : standard);
	const ownAfter = (step: JobStage['step']) => j.stages?.find((s) => s.custom && s.enabled && s.after === step && !j.customSteps?.[s.step])?.title;
	if (used('check-in') && !j.checkedInAt) return say('check-in', 'Check in at the customer', 'Check in');
	if (ownAfter('check-in')) return ownAfter('check-in')!;
	if (used('diagnosis') && !j.diagnosedAt) return say('diagnosis', 'Diagnose the problem', 'Diagnosis');
	if (ownAfter('diagnosis')) return ownAfter('diagnosis')!;
	if (used('repair') && !j.repairedAt) return say('repair', 'Record the repair and parts', 'Repair and parts');
	if (ownAfter('repair')) return ownAfter('repair')!;
	if (used('test') && !j.testedAt) return say('test', 'Test the unit', 'Test');
	if (ownAfter('test')) return ownAfter('test')!;
	if (used('confirm') && !j.confirmedAt) return say('confirm', 'Get the customer to confirm', 'Customer confirmation');
	if (ownAfter('confirm')) return ownAfter('confirm')!;
	return say('close', 'Close the job', 'Submit the report');
};

/** Pick one of a few answers (the web's RadioSelect), as chips. */
export function Choice<T extends string>({ label, value, options, onChange, error, required = false }: { label: string; value: T | ''; options: { value: T; label: string }[]; onChange: (v: T) => void; error?: string; required?: boolean }) {
	const { colors } = useTheme();
	return (
		<View style={{ gap: 8 }} accessibilityRole="radiogroup" accessibilityLabel={label}>
			<Text weight="medium">
				{label}
				{required ? <Text tone="error"> *</Text> : null}
			</Text>
			<View style={{ gap: 8 }}>
				{options.map((o) => {
					const on = value === o.value;
					return (
						<Text
							key={o.value}
							onPress={() => onChange(o.value)}
							accessibilityRole="radio"
							accessibilityState={{ checked: on }}
							size={14}
							style={{ borderWidth: 1, borderRadius: 10, paddingHorizontal: 14, paddingVertical: 11, overflow: 'hidden', borderColor: on ? colors.brandOrange : colors.border, backgroundColor: on ? colors.brandOrangeSoft : colors.surface }}
						>
							{on ? '● ' : '○ '}
							{o.label}
						</Text>
					);
				})}
			</View>
			{error ? (
				<Text tone="error" size={12}>
					{error}
				</Text>
			) : null}
		</View>
	);
}

/** A yes / no switch line (the web's Checkbox). */
export function Tick({ label, value, onChange }: { label: string; value: boolean; onChange: (v: boolean) => void }) {
	const { colors } = useTheme();
	return (
		<Text
			onPress={() => onChange(!value)}
			accessibilityRole="checkbox"
			accessibilityState={{ checked: value }}
			size={14}
			style={{ borderWidth: 1, borderRadius: 10, paddingHorizontal: 14, paddingVertical: 11, overflow: 'hidden', borderColor: value ? colors.brandOrange : colors.border, backgroundColor: value ? colors.brandOrangeSoft : colors.surface }}
		>
			{value ? '☑ ' : '☐ '}
			{label}
		</Text>
	);
}

/** Pick several (the web's multiple Dropdown), as wrapping chips; a tap turns one on or off. */
export function Picks({ label, values, options, onChange, disabled = false, hint }: { label: string; values: string[]; options: { value: string; label: string }[]; onChange: (v: string[]) => void; disabled?: boolean; hint?: string }) {
	const { colors } = useTheme();
	return (
		<View style={{ gap: 8 }} accessibilityLabel={label}>
			<Text weight="medium">{label}</Text>
			{options.length ? (
				<View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
					{options.map((o) => {
						const on = values.includes(o.value);
						return (
							<Text
								key={o.value}
								onPress={disabled ? undefined : () => onChange(on ? values.filter((v) => v !== o.value) : [...values, o.value])}
								accessibilityRole="checkbox"
								accessibilityState={{ checked: on, disabled }}
								size={13}
								style={{ borderWidth: 1, borderRadius: 999, paddingHorizontal: 12, paddingVertical: 8, overflow: 'hidden', opacity: disabled ? 0.6 : 1, borderColor: on ? colors.brandOrange : colors.border, backgroundColor: on ? colors.brandOrangeSoft : colors.surface }}
							>
								{on ? '✓ ' : ''}
								{o.label}
							</Text>
						);
					})}
				</View>
			) : null}
			{hint ? (
				<Text tone="tertiary" size={12}>
					{hint}
				</Text>
			) : null}
		</View>
	);
}
