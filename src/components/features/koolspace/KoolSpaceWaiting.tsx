import React, { useMemo, useState } from 'react';
import { Linking, Pressable, View } from 'react-native';
import { router, type Href } from 'expo-router';
import { PackageOpen } from 'lucide-react-native';
import { useApiError } from '@/hooks/useApiError';
import { useGetKsWaitingQuery, type KsDept, type KsWaitingRow } from '@/store/services/koolspaceApi';
import { useTheme } from '@/theme/ThemeContext';
import { Chip, EmptyState, InfoRow } from '@/components/ui/kit';
import Button from '@/components/ui/Button';
import Sheet from '@/components/ui/Sheet';
import Skeleton from '@/components/ui/Skeleton';
import Text from '@/components/ui/Text';
import { SlaPill } from '@/components/features/home/HomeWidgets';
import { dayTime } from './Deals';

// A department's KoolSpace stages (web: components/features/koolspace/KoolSpaceWaiting): every deal
// waiting for them, its clock, who prompted them, and its task. They open the task, or raise it;
// closing the task completes the stage. The Tasks app opens on the web until it's on the phone.

const ABOUT: Record<KsDept, string> = {
	MANDATES: 'KoolSpace deals waiting for their sales order. Open the task, or raise it if nobody has: closing it completes the sales order.',
	CREDIT: 'KoolSpace deals waiting for Credit: the credit and KYC review, freezer and stock registration, and stocking. Registrations and stocking are done by closing their task.',
	INVENTORY: 'KoolSpace deals waiting for the PAYGO setup. Open the task, or raise it if nobody has: closing it completes the stage.',
	LOGISTICS: 'KoolSpace deals waiting for delivery. Raise the task to assign it to a rider: closing it completes the delivery.',
	AFTER_SALES: 'KoolSpace deals waiting for installation. Open the task, or raise it if nobody has: closing it completes the installation.',
};

type Show = 'all' | 'no_task' | 'late';
const late = (r: KsWaitingRow) => r.sla === 'breached' || r.sla === 'at_risk';
const noTask = (r: KsWaitingRow) => !r.task && r.byTask;

/** The Tasks app's Create Task for this deal's stage, filled in (web: StageHandOff raiseTaskHref). */
const raiseTaskHref = (r: KsWaitingRow) => {
	const customer = r.businessName || r.customerName;
	const prospect = r.angazaId && /^(PP)?\d{4,38}$/i.test(r.angazaId.trim()) ? r.angazaId.trim() : '';
	const prefill = {
		koolspaceDealId: r.id,
		koolspaceStage: r.stage,
		subject: `${r.stageLabel}: ${customer} (${r.code})`,
		taskType: r.taskType ?? '',
		who: customer,
		contactPhone: r.phone ?? '',
		territory: r.region ?? '',
		prospectId: prospect,
		description: `KoolSpace deal ${r.code}: ${r.stageLabel}. Closing this task completes the stage and moves the deal on.`,
	};
	return `/apps/tasks?raise=${encodeURIComponent(JSON.stringify(prefill))}`;
};
const openTask = (id: string) => router.push(`/apps/tasks/${encodeURIComponent(id)}` as Href);

/** A KoolSpace job, marked as one (After Sales shows them among its service requests). */
export function KoolSpaceBadge() {
	const { colors } = useTheme();
	return (
		<View style={{ alignSelf: 'flex-start', paddingHorizontal: 8, paddingVertical: 1, borderRadius: 999, backgroundColor: colors.brandOrangeSoft }}>
			<Text weight="semibold" size={11} style={{ color: colors.brandOrangeText }}>
				KoolSpace
			</Text>
		</View>
	);
}

/**
 * embedded: inside another page (After Sales' Service requests → KoolSpace), each row marked KoolSpace.
 * Tapping a deal opens its details. marked: the deal a notification pointed at (?deal=).
 */
export default function KoolSpaceWaiting({ dept, embedded = false, marked }: { dept: KsDept; embedded?: boolean; marked?: string | null }) {
	const { colors } = useTheme();
	const { data, isLoading, isFetching, isError, error, refetch } = useGetKsWaitingQuery(dept);
	useApiError(isError, error, "Couldn't load the KoolSpace deals waiting for you.");
	const rows = useMemo(() => data?.data ?? [], [data]);
	const [show, setShow] = useState<Show>('all');
	const [opened, setOpened] = useState<KsWaitingRow | null>(null);
	const shown = rows.filter((r) => (show === 'no_task' ? noTask(r) : show === 'late' ? late(r) : true));

	return (
		<View style={{ gap: 10 }}>
			<Text tone="secondary" size={13}>
				{ABOUT[dept]}
			</Text>
			<View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 6 }}>
				<Chip label={`Waiting (${rows.length})`} on={show === 'all'} onPress={() => setShow('all')} />
				<Chip label={`No task yet (${rows.filter(noTask).length})`} on={show === 'no_task'} onPress={() => setShow('no_task')} />
				<Chip label={`Late or at risk (${rows.filter(late).length})`} on={show === 'late'} onPress={() => setShow('late')} />
			</View>
			{isFetching && !isLoading ? (
				<Text tone="tertiary" size={12}>
					Updating…
				</Text>
			) : null}
			{isError ? (
				<EmptyState icon={PackageOpen} title="KoolSpace deals aren’t available" message="Check your connection and try again." action={<Button title="Try again" variant="outline" onPress={() => refetch()} />} />
			) : isLoading ? (
				[0, 1, 2].map((i) => <Skeleton key={i} style={{ height: 96 }} />)
			) : shown.length === 0 ? (
				<EmptyState icon={PackageOpen} title="Nothing waiting" message="When a KoolSpace deal reaches your department, it shows here and you're notified." />
			) : (
				shown.map((r) => (
					<Pressable
						key={r.id}
						onPress={() => setOpened(r)}
						accessibilityRole="button"
						accessibilityHint="See the details"
						style={{ padding: 12, gap: 8, borderRadius: 12, borderWidth: 1, borderColor: marked === r.id ? colors.brandOrange : colors.border, backgroundColor: colors.surface, opacity: marked && marked !== r.id ? 0.55 : 1 }}
					>
						<View style={{ flexDirection: 'row', alignItems: 'flex-start', gap: 8 }}>
							<View style={{ flex: 1, gap: 2 }}>
								<Text weight="semibold" size={15}>
									{r.businessName || r.customerName}
								</Text>
								<Text tone="tertiary" size={12}>
									{[r.code, r.orderTypeLabel, r.phone].filter(Boolean).join(' · ')}
								</Text>
							</View>
							{embedded ? <KoolSpaceBadge /> : null}
						</View>
						<View style={{ flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', gap: 8 }}>
							<Text size={13}>{r.stageLabel}</Text>
							<SlaPill sla={r.sla} />
						</View>
						<Text tone="tertiary" size={12}>
							{[r.startedAt ? `Waiting since ${dayTime(r.startedAt)}` : null, r.dueAt ? `due ${dayTime(r.dueAt)}` : null, r.region].filter(Boolean).join(' · ') || '—'}
						</Text>
						{r.promptedAt ? (
							<Text tone="tertiary" size={12}>
								Prompted: {r.promptedBy ?? 'Someone'}, {dayTime(r.promptedAt)}
							</Text>
						) : null}
						<TaskAction r={r} />
					</Pressable>
				))
			)}
			{opened ? <WaitingDetails r={opened} onClose={() => setOpened(null)} /> : null}
		</View>
	);
}

/** Open the deal's task, raise it, or (Credit and KYC) review the deal. */
function TaskAction({ r }: { r: KsWaitingRow }) {
	const { colors } = useTheme();
	if (r.task) {
		return (
			<View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
				<Button title="Open the task" size="sm" variant="outline" onPress={() => openTask(r.task!.id)} />
				<Text tone="tertiary" size={12} style={{ flex: 1 }}>
					{r.task.status}
					{r.task.owner ? ` · ${r.task.owner}` : ''}
				</Text>
			</View>
		);
	}
	if (r.byTask) return <Button title="Raise the task" size="sm" onPress={() => router.push(raiseTaskHref(r) as Href)} />;
	// Credit and KYC is a decision made on the deal, in Credit's KoolSpace review.
	return (
		<Text size={13} weight="medium" style={{ color: colors.brandOrangeText }} onPress={() => router.push(`/credit/koolspace/${r.id}` as Href)} accessibilityRole="link">
			Review
		</Text>
	);
}

/** A KoolSpace deal waiting here: the customer, the order, the step and its clock, and its task. */
function WaitingDetails({ r, onClose }: { r: KsWaitingRow; onClose: () => void }) {
	const { colors } = useTheme();
	const link = (text: string, url: string) => (
		<Text size={14} style={{ color: colors.brandOrangeText }} onPress={() => void Linking.openURL(url)} accessibilityRole="link">
			{text}
		</Text>
	);
	return (
		<Sheet visible onClose={onClose} title={`${r.businessName || r.customerName} · ${r.code}`} maxHeight="92%">
			<View style={{ padding: 16, gap: 10 }}>
				<View style={{ flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', gap: 8 }}>
					<KoolSpaceBadge />
					<Text tone="secondary" size={13}>
						{r.stageLabel} · {r.orderTypeLabel}
					</Text>
					<SlaPill sla={r.sla} />
				</View>
				<InfoRow label="Customer" value={r.customerName} />
				{r.businessName ? <InfoRow label="Business" value={r.businessName} /> : null}
				<InfoRow label="Phone" value={r.phone ? link(r.phone, `tel:${r.phone}`) : '—'} />
				<InfoRow label="Address" value={r.address ? link(r.address, `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(r.address)}`) : '—'} />
				<InfoRow label="Region" value={r.region || '—'} />
				<InfoRow label="Freezer" value={r.freezerModel || '—'} />
				<InfoRow label="Angaza ID" value={r.angazaId || '—'} />
				<InfoRow label="Sales agent" value={r.agentName || '—'} />
				<InfoRow label="Step" value={r.stageLabel} />
				<InfoRow label="Waiting since" value={r.startedAt ? dayTime(r.startedAt) : '—'} />
				<InfoRow label="Due" value={r.dueAt ? dayTime(r.dueAt) : '—'} />
				{r.delayReason ? <InfoRow label="Why it is late" value={r.delayReason} /> : null}
				<InfoRow label="Prompted" value={r.promptedAt ? `${r.promptedBy ?? 'Someone'}, ${dayTime(r.promptedAt)}` : '—'} />
				<InfoRow label="Task" value={r.task ? `${r.task.subject || 'Task'} (${r.task.status}${r.task.owner ? ` · ${r.task.owner}` : ''})` : 'No task yet: raise it below'} />
				<TaskAction r={r} />
			</View>
		</Sheet>
	);
}
