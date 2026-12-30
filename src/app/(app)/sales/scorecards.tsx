import React, { useEffect, useMemo, useState } from 'react';
import { Pressable, View } from 'react-native';
import { ChevronLeft, ChevronRight, Award, CalendarCheck } from 'lucide-react-native';
import { usePrivilege } from '@/contexts/PrivilegeContext';
import { useApiError } from '@/hooks/useApiError';
import { formatNaira, shortDay } from '@/utils/fieldActivity';
import { lagosToday } from '@/store/services/visitPlansApi';
import { useGetBusinessUnitsQuery, useGetRegionsQuery } from '@/store/services/orgApi';
import { monthLabel, shiftMonth, useGetScoreAttendanceQuery, useGetScoreSettingsQuery, useGetScoreTrendQuery, useGetScorecardsQuery, useGetStaffScorecardQuery, type AttendanceView, type GroupTotals, type Scorecard, type ScorecardFilters } from '@/store/services/scorecardsApi';
import { AttendanceHistory, ScoreBadge, ScoreBreakdown, StatusTag, TotalTile, formatValue, hhmm, pct } from '@/components/features/scorecards/ScoreUi';
import Collections, { ScoreSettingsSheet } from '@/components/features/scorecards/Collections';
import { SmartChart } from '@/components/features/dashboard/Charts';
import { useTheme } from '@/theme/ThemeContext';
import Page, { PageHeading } from '@/components/shell/Page';
import { Card, EmptyState, SearchBox, Segmented, Select, Tag } from '@/components/ui/kit';
import Skeleton from '@/components/ui/Skeleton';
import Text from '@/components/ui/Text';
import Button from '@/components/ui/Button';
import Sheet from '@/components/ui/Sheet';

// The web's app/sales/scorecards: monthly performance by person (score out of
// 100, rank), who is behind, trends, comparisons, attendance and collections.

type Tab = 'overview' | 'people' | 'attendance' | 'collections';

export default function ScorecardsScreen() {
	const { colors } = useTheme();
	const [today] = useState(lagosToday);
	const { canAccess } = usePrivilege();
	const canEditRules = canAccess('scorecards', 'edit');
	const canSeeCollections = canAccess('collections', 'view');
	const [tab, setTab] = useState<Tab>('overview');
	const [month, setMonth] = useState(today.slice(0, 7));
	const [position, setPosition] = useState('');
	const [regionId, setRegionId] = useState('');
	const [businessUnitId, setBusinessUnitId] = useState('');
	const [search, setSearch] = useState('');
	const [query, setQuery] = useState('');
	const [status, setStatus] = useState('');
	const [openId, setOpenId] = useState<string | null>(null);
	const [editing, setEditing] = useState(false);
	useEffect(() => {
		const h = setTimeout(() => setQuery(search.trim()), 300);
		return () => clearTimeout(h);
	}, [search]);
	const filters: ScorecardFilters = { month, position: position || undefined, regionId: regionId || undefined, businessUnitId: businessUnitId || undefined, search: query || undefined };
	const list = useGetScorecardsQuery({ ...filters, status: (status || undefined) as ScorecardFilters['status'] });
	const trend = useGetScoreTrendQuery({ ...filters, months: 6 }, { skip: tab !== 'overview' });
	const attendance = useGetScoreAttendanceQuery(filters, { skip: tab !== 'attendance' });
	const settings = useGetScoreSettingsQuery(undefined, { skip: !canEditRules });
	useApiError(list.isError, list.error, "Couldn't load the scorecards.");
	useApiError(attendance.isError, attendance.error, "Couldn't load attendance.");
	const regions = useGetRegionsQuery().data?.data ?? [];
	const busData = useGetBusinessUnitsQuery(undefined).data?.data;
	const bus = useMemo(() => (busData ?? []).filter((b) => !regionId || b.regionId === regionId), [busData, regionId]);
	const d = list.data;
	const t = d?.totals;
	const positions = useMemo(() => (d?.byPosition ?? []).map((g) => ({ value: g.key, label: g.label })), [d?.byPosition]);
	const scoring = d?.settings.scoringEnabled ?? true;
	const filtered = Boolean(position || regionId || businessUnitId || query || status);
	const behind = d?.data.filter((c) => c.status === 'behind') ?? [];

	return (
		<Page>
			<PageHeading title="Scorecards" subtitle="Monthly target vs actual for sales, visits, new productive accounts, collections and attendance, with each person's score out of 100." />
			<View style={{ gap: 14 }}>
				<View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
					<Pressable onPress={() => setMonth(shiftMonth(month, -1))} accessibilityRole="button" accessibilityLabel="Previous month" style={{ padding: 10, borderWidth: 1, borderColor: colors.border, borderRadius: 8 }}>
						<ChevronLeft size={18} color={colors.textPrimary} />
					</Pressable>
					<Text weight="medium" size={14} style={{ flex: 1, textAlign: 'center' }}>
						{monthLabel(month)}
					</Text>
					<Pressable onPress={() => setMonth(shiftMonth(month, 1))} disabled={month >= today.slice(0, 7)} accessibilityRole="button" accessibilityLabel="Next month" style={{ padding: 10, borderWidth: 1, borderColor: colors.border, borderRadius: 8, opacity: month >= today.slice(0, 7) ? 0.4 : 1 }}>
						<ChevronRight size={18} color={colors.textPrimary} />
					</Pressable>
				</View>
				{canEditRules ? <Button title="Scoring rules" variant="outline" size="sm" disabled={!settings.data} onPress={() => setEditing(true)} /> : null}
				<View style={{ flexDirection: 'row', gap: 12 }}>
					<Select style={{ flex: 1 }} label="Role" options={[{ value: '', label: 'Every scored role' }, ...positions]} value={position} onChange={setPosition} />
					<Select style={{ flex: 1 }} label="Progress" options={[{ value: '', label: 'Everyone' }, { value: 'behind', label: 'Behind on a target' }, { value: 'on_track', label: 'On track' }, { value: 'no_targets', label: 'No targets set' }]} value={status} onChange={setStatus} />
				</View>
				<View style={{ flexDirection: 'row', gap: 12 }}>
					<Select style={{ flex: 1 }} label="Region" options={[{ value: '', label: 'All regions' }, ...regions.map((r) => ({ value: r.id, label: r.name }))]} value={regionId} onChange={(v) => (setRegionId(v), setBusinessUnitId(''))} />
					<Select style={{ flex: 1 }} label="Team (business unit)" options={[{ value: '', label: 'All teams' }, ...bus.map((b) => ({ value: b.id, label: b.name }))]} value={businessUnitId} onChange={setBusinessUnitId} />
				</View>
				<SearchBox value={search} onChangeText={setSearch} placeholder="Search an agent by name or employee code" />
				<Segmented
					label="Scorecards"
					value={tab}
					onChange={setTab}
					options={[{ value: 'overview', label: 'Overview' }, { value: 'people', label: 'Agents and rankings' }, { value: 'attendance', label: 'Attendance' }, ...(canSeeCollections ? [{ value: 'collections' as const, label: 'Collections' }] : [])]}
				/>
				{tab === 'collections' && d ? (
					<Collections period={d.period} />
				) : list.isError ? (
					<EmptyState icon={Award} title="Scorecards aren't available" message="Check your connection and try again." action={<Button title="Try again" variant="outline" onPress={() => list.refetch()} />} />
				) : list.isLoading || !d || !t ? (
					[0, 1, 2].map((i) => <Skeleton key={i} style={{ height: 120 }} />)
				) : t.people === 0 && !filtered ? (
					<EmptyState icon={Award} title="Nobody to score yet" message="Scorecards list agents placed in a scored role. Place your team on Team Members and set their targets on Targets." />
				) : tab === 'overview' ? (
					<View style={{ gap: 14, opacity: list.isFetching ? 0.7 : 1 }}>
						<Text tone="secondary" size={13}>
							{shortDay(d.period.from)} – {shortDay(d.period.to)} · {t.people} people
							{scoring && t.averageScore != null ? ` · average score ${t.averageScore}` : ''} · {t.onTrack} on track, {t.behind} behind
							{!scoring ? ' · overall scoring is off' : ''}
						</Text>
						<TotalTile label={`Sales (${d.settings.weights.sales}%)`} unit="currency" total={t.sales} />
						<TotalTile label={`Visits (${d.settings.weights.visits}%)`} unit="count" total={t.visits} extra={<Text tone="tertiary" size={12}>Strike rate {pct(t.visits.strikeRate)}</Text>} />
						<TotalTile label={`New productive accounts (${d.settings.weights.newAccounts}%)`} unit="count" total={t.newAccounts} />
						<TotalTile label={`Collections (${d.settings.weights.collections}%)`} unit="currency" total={t.collections} />
						<Card padded>
							<Text tone="tertiary" weight="medium" size={12}>
								Attendance ({d.settings.weights.attendance}%)
							</Text>
							<Text weight="semibold" size={20}>
								{pct(t.attendance.onTimePercent)} on time
							</Text>
							<Text tone="secondary" size={12}>
								{pct(t.attendance.presentPercent)} clocked in · {t.attendance.late} late · {t.attendance.missed} missed · deadline {d.settings.attendanceDeadline}
							</Text>
						</Card>
						<Card title="Monthly trend" padded>
							{trend.isLoading || !trend.data ? (
								<Skeleton style={{ height: 180 }} />
							) : (
								<SmartChart
									kind="bar"
									labels={trend.data.data.map((m) => new Date(`${m.month}-15T12:00:00Z`).toLocaleDateString('en-GB', { month: 'short', timeZone: 'UTC' }))}
									series={[
										...(scoring ? [{ label: 'Average score', values: trend.data.data.map((m) => m.averageScore ?? 0) }] : []),
										{ label: 'Sales % of target', values: trend.data.data.map((m) => m.sales.percent ?? 0) },
										{ label: 'Collections % of target', values: trend.data.data.map((m) => m.collections.percent ?? 0) },
										{ label: 'On time %', values: trend.data.data.map((m) => m.attendance.onTimePercent ?? 0) },
									]}
								/>
							)}
						</Card>
						<Compare title="By role" groups={d.byPosition} scoring={scoring} />
						<Compare title="By region" groups={d.byRegion} scoring={scoring} />
						<Compare title="By team (business unit)" groups={d.byBusinessUnit} scoring={scoring} />
						<Card title="Falling behind" aside={<Text tone="tertiary" size={12}>{behind.length} people</Text>}>
							<PeopleList cards={behind.slice(0, 10)} scoring={scoring} onOpen={setOpenId} empty="Nobody is behind their targets." />
						</Card>
					</View>
				) : tab === 'people' ? (
					<Card title={`Everyone (${d.data.length})`}>
						<PeopleList cards={d.data} scoring={scoring} onOpen={setOpenId} empty="Nobody matches these filters." full />
					</Card>
				) : (
					<AttendanceTab data={attendance.data} loading={attendance.isLoading} onOpen={setOpenId} />
				)}
			</View>
			{openId ? <PersonSheet id={openId} month={month} onClose={() => setOpenId(null)} /> : null}
			{editing && settings.data ? <ScoreSettingsSheet settings={settings.data.data} onClose={() => setEditing(false)} /> : null}
		</Page>
	);
}

function Compare({ title, groups, scoring }: { title: string; groups: GroupTotals[]; scoring: boolean }) {
	const { colors } = useTheme();
	return (
		<Card title={title}>
			{groups.length === 0 ? (
				<Text tone="tertiary" size={13} style={{ padding: 16 }}>
					Nothing to compare yet.
				</Text>
			) : (
				groups.map((g, i) => (
					<View key={g.key} style={{ paddingHorizontal: 16, paddingVertical: 10, gap: 4, borderTopWidth: i ? 1 : 0, borderTopColor: colors.border }}>
						<Text size={13} weight="medium">
							{g.label} <Text tone="tertiary" size={13}>({g.people})</Text>
						</Text>
						<Text tone="secondary" size={12}>
							{[scoring ? `Avg score ${g.averageScore ?? '—'}` : null, `Sales ${pct(g.sales.percent)}`, `Visits ${pct(g.visits.percent)}`, `Collections ${pct(g.collections.percent)}`, `On time ${pct(g.attendance.onTimePercent)}`].filter(Boolean).join(' · ')}
						</Text>
					</View>
				))
			)}
		</Card>
	);
}

function PeopleList({ cards, scoring, onOpen, empty, full }: { cards: Scorecard[]; scoring: boolean; onOpen: (id: string) => void; empty: string; full?: boolean }) {
	const { colors } = useTheme();
	if (!cards.length)
		return (
			<Text tone="tertiary" size={13} style={{ padding: 16 }}>
				{empty}
			</Text>
		);
	const line = (c: Scorecard, key: string) => c.metrics.find((m) => m.key === key)!;
	return cards.map((c, i) => (
		<Pressable key={c.staffId} onPress={() => onOpen(c.staffId)} accessibilityRole="button" style={{ flexDirection: 'row', alignItems: 'center', gap: 10, padding: 14, borderTopWidth: i ? 1 : 0, borderTopColor: colors.border }}>
			{scoring ? (
				<Text weight="semibold" size={15} tone="tertiary" style={{ width: 26, textAlign: 'center' }}>
					{c.rank ?? '—'}
				</Text>
			) : null}
			<View style={{ flex: 1, gap: 2 }}>
				<Text weight="medium" size={14}>
					{c.name}
				</Text>
				<Text tone="tertiary" size={12}>
					{[c.positionLabel, c.businessUnit?.name ?? c.region?.name].filter(Boolean).join(' · ')}
				</Text>
				{full ? (
					<Text tone="secondary" size={12}>
						Sales {formatValue('currency', line(c, 'sales').actual)} ({pct(line(c, 'sales').percent)}) · Visits {line(c, 'visits').actual} ({pct(line(c, 'visits').percent)}) · Strike {pct(c.strikeRate)} · Collected {formatNaira(line(c, 'collections').actual)}
					</Text>
				) : null}
				<View style={{ flexDirection: 'row', marginTop: 2 }}>
					<StatusTag status={c.status} />
				</View>
			</View>
			{scoring ? <ScoreBadge score={c.score} /> : null}
			<ChevronRight size={18} color={colors.textTertiary} />
		</Pressable>
	));
}

function AttendanceTab({ data, loading, onOpen }: { data?: AttendanceView; loading: boolean; onOpen: (id: string) => void }) {
	const { colors } = useTheme();
	if (loading || !data) return <Skeleton style={{ height: 260 }} />;
	const flagged = data.days.filter((d) => d.late.length || d.missed.length);
	return (
		<View style={{ gap: 14 }}>
			<Text tone="secondary" size={13}>
				Clock in by {data.deadline}
				{data.graceMinutes ? ` (${data.graceMinutes} minutes' grace)` : ''} on working days. {pct(data.totals.onTimePercent)} on time, {data.totals.late} late, {data.totals.missed} missed
				{data.lateDeductionPercent ? `. A late day loses ${data.lateDeductionPercent}% of its credit.` : '. No deduction for late days is set yet.'}
			</Text>
			{flagged.length === 0 ? (
				<EmptyState icon={CalendarCheck} title="No late or missed clock-ins" message="Everyone in view clocked in on time on every working day so far this month." />
			) : (
				<Card title="Late arrivals and missed clock-ins">
					{flagged.map((d, i) => (
						<View key={d.date} style={{ padding: 14, gap: 8, borderTopWidth: i ? 1 : 0, borderTopColor: colors.border }}>
							<Text weight="medium" size={13}>
								{shortDay(d.date)}{' '}
								<Text tone="tertiary" size={13}>
									{d.late.length} late · {d.missed.length} missed
								</Text>
							</Text>
							<View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 6 }}>
								{d.late.map((p) => (
									<Pressable key={`l${p.staffId}`} onPress={() => onOpen(p.staffId)} accessibilityRole="button">
										<Tag text={`${p.name} · ${hhmm(p.checkInTime)} (+${p.minutesLate} min)`} tone="warn" />
									</Pressable>
								))}
								{d.missed.map((p) => (
									<Pressable key={`m${p.staffId}`} onPress={() => onOpen(p.staffId)} accessibilityRole="button">
										<Tag text={`${p.name} · missed`} tone="error" />
									</Pressable>
								))}
							</View>
						</View>
					))}
				</Card>
			)}
			<Card title="By person">
				{data.people.map((p, i) => (
					<Pressable key={p.staffId} onPress={() => onOpen(p.staffId)} accessibilityRole="button" style={{ flexDirection: 'row', alignItems: 'center', gap: 8, padding: 14, borderTopWidth: i ? 1 : 0, borderTopColor: colors.border }}>
						<View style={{ flex: 1, gap: 2 }}>
							<Text size={13}>
								{p.name} <Text tone="tertiary" size={13}>{p.positionLabel}</Text>
							</Text>
							<Text tone="secondary" size={12}>
								{p.onTime} on time · {p.late} late · {p.missed} missed · {pct(p.percent)} credit
							</Text>
						</View>
						<ChevronRight size={18} color={colors.textTertiary} />
					</Pressable>
				))}
			</Card>
		</View>
	);
}

function PersonSheet({ id, month, onClose }: { id: string; month: string; onClose: () => void }) {
	const { data, isLoading, isError, error } = useGetStaffScorecardQuery({ id, month });
	useApiError(isError, error, "Couldn't load this scorecard.");
	const card = data?.data;
	return (
		<Sheet visible onClose={onClose} title={card ? `${card.name} · ${monthLabel(month)}` : 'Scorecard'} maxHeight="95%">
			<View style={{ padding: 16, gap: 14 }}>
				{isLoading || !card || !data ? (
					<Skeleton style={{ height: 260 }} />
				) : (
					<>
						<View style={{ flexDirection: 'row', alignItems: 'center', gap: 12 }}>
							<Text tone="secondary" size={13} style={{ flex: 1 }}>
								{[card.positionLabel, card.businessUnit?.name ?? card.region?.name].filter(Boolean).join(' · ')}
								{card.rank ? ` · rank ${card.rank}` : ''}
							</Text>
							{data.settings.scoringEnabled ? <ScoreBadge score={card.score} size="lg" /> : null}
						</View>
						<Card>
							<ScoreBreakdown card={card} scoringEnabled={data.settings.scoringEnabled} />
						</Card>
						<AttendanceHistory days={card.attendance.days ?? []} deadline={data.settings.attendanceDeadline} />
					</>
				)}
			</View>
		</Sheet>
	);
}
