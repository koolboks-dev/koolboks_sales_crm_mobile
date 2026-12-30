import React, { useState } from 'react';
import { View } from 'react-native';
import { Trophy, Users } from 'lucide-react-native';
import { usePrivilege } from '@/contexts/PrivilegeContext';
import { lagosToday } from '@/store/services/visitPlansApi';
import { useGetLeaderboardBadgesQuery, useGetLeaderboardQuery, useGetLeaderboardSeasonsQuery, type LeaderboardRow, type Medal } from '@/store/services/activitiesApi';
import { useApiError } from '@/hooks/useApiError';
import { addDays, formatNaira, progressWidth, shortDay } from '@/utils/fieldActivity';
import { useTheme } from '@/theme/ThemeContext';
import { RADIUS } from '@/theme/tokens';
import Page, { PageHeading } from '@/components/shell/Page';
import { Card, EmptyState, Segmented, Tag } from '@/components/ui/kit';
import Skeleton from '@/components/ui/Skeleton';
import Text from '@/components/ui/Text';
import Button from '@/components/ui/Button';
import RankBadge from '@/components/ui/RankBadge';

type Range = 'today' | 'week' | 'month';

const rangeOf = (r: Range, today: string) => {
	if (r === 'today') return { from: today, to: today };
	if (r === 'week') {
		const dow = new Date(`${today}T12:00:00Z`).getUTCDay() || 7;
		return { from: addDays(today, 1 - dow), to: today };
	}
	return { from: `${today.slice(0, 7)}-01`, to: today };
};

const MEDAL_LABEL: Record<Medal, string> = { gold: '1st', silver: '2nd', bronze: '3rd' };

/** Last season's winner: their medal and which month they won. */
function ChampionChip({ medal, label }: { medal: Medal; label: string }) {
	const { colors } = useTheme();
	const rank = medal === 'gold' ? 1 : medal === 'silver' ? 2 : 3;
	return (
		<View style={{ flexDirection: 'row', alignItems: 'center', gap: 4, borderRadius: 999, borderWidth: 1, borderColor: colors.border, paddingHorizontal: 8, paddingVertical: 1 }}>
			<RankBadge rank={rank} size={14} />
			<Text weight="semibold" size={11} tone="secondary">
				{label.split(' ')[0]} {MEDAL_LABEL[medal]}
			</Text>
		</View>
	);
}

function Podium({ r }: { r: LeaderboardRow }) {
	const { colors } = useTheme();
	return (
		<View style={{ flexDirection: 'row', alignItems: 'center', gap: 16, padding: 16, borderRadius: RADIUS, borderWidth: 1, borderColor: r.rank === 1 ? colors.brandOrange : colors.border, backgroundColor: colors.surface }}>
			<RankBadge rank={r.rank} size={38} />
			<View style={{ flex: 1, minWidth: 0 }}>
				<Text weight="semibold" size={15} numberOfLines={1}>
					{r.name}
				</Text>
				<Text tone="tertiary" size={12} numberOfLines={1}>
					{r.positionLabel}
				</Text>
				<Text tone="secondary" size={13} style={{ marginTop: 4 }}>
					{r.percent != null ? `${r.percent}% of target` : `${r.engagements + r.calls} engaged or called`}
				</Text>
			</View>
		</View>
	);
}

function Figure({ label, value }: { label: string; value: React.ReactNode }) {
	return (
		<View style={{ minWidth: 56 }}>
			<Text tone="tertiary" size={11}>
				{label}
			</Text>
			<Text weight="semibold" size={13}>
				{value}
			</Text>
		</View>
	);
}

/**
 * Leaderboard (web: app/sales/leaderboard): agents ranked by progress against
 * their target, then customers engaged and calls. Managers also see who needs
 * support (the bottom three). Monthly seasons: last month's top three wear a badge.
 */
export default function LeaderboardScreen() {
	const { colors } = useTheme();
	const today = lagosToday();
	const [range, setRange] = useState<Range>('today');
	const { from, to } = rangeOf(range, today);
	const { data, isLoading, isFetching, isError, error, refetch } = useGetLeaderboardQuery({ from, to });
	useApiError(isError, error, "Couldn't load the leaderboard.");
	const rows = data?.data ?? [];
	const top = rows.slice(0, 3);
	const seasons = useGetLeaderboardSeasonsQuery().data?.data ?? [];
	const badges = useGetLeaderboardBadgesQuery().data?.data;
	const champion = (id: string) => badges?.badges[id];
	const monthName = new Date(`${today}T12:00:00Z`).toLocaleDateString('en-GB', { month: 'long', year: 'numeric', timeZone: 'UTC' });
	const daysLeft = Math.round((Date.parse(`${addDays(`${today.slice(0, 7)}-01`, 32).slice(0, 7)}-01T12:00:00Z`) - Date.parse(`${today}T12:00:00Z`)) / 86_400_000);
	const { isAdmin, isSuperAdmin } = usePrivilege();
	const bottom = isAdmin || isSuperAdmin ? rows.slice(3).slice(-3).reverse() : [];

	return (
		<Page>
			<PageHeading title="Leaderboard" subtitle={`Who's ahead ${range === 'today' ? 'today' : range === 'week' ? 'this week' : 'this month'}${from !== to ? ` (${shortDay(from)} – ${shortDay(to)})` : ''}.`} />
			<View style={{ gap: 6, marginBottom: 16 }}>
				<Text weight="medium" size={13} tone="secondary">
					Show numbers for
				</Text>
				<Segmented
					label="Show numbers for"
					value={range}
					onChange={setRange}
					stretch
					options={[
						{ value: 'today', label: 'Today' },
						{ value: 'week', label: 'This week' },
						{ value: 'month', label: 'This month' },
					]}
				/>
			</View>

			<View style={{ borderRadius: RADIUS, borderWidth: 1, borderColor: colors.brandOrange, backgroundColor: colors.brandOrangeSoft, paddingHorizontal: 16, paddingVertical: 12, gap: 2, marginBottom: 20 }}>
				<Text weight="semibold" size={14}>
					🏆 {monthName} season
				</Text>
				<Text tone="secondary" size={13}>
					{daysLeft <= 1 ? 'Ends tonight' : `Ends in ${daysLeft} days`}: the top three this month win a gold, silver or bronze badge for next month.
				</Text>
				{badges?.label ? (
					<Text tone="secondary" size={13}>
						{badges.label} champions wear their badge now.
					</Text>
				) : null}
			</View>

			{isError ? (
				<EmptyState icon={Trophy} title="The leaderboard isn't available" message="Check your connection and try again." action={<Button title="Try again" variant="outline" onPress={() => refetch()} />} />
			) : isLoading ? (
				<View style={{ gap: 12 }}>
					{[0, 1, 2].map((i) => (
						<Skeleton key={i} style={{ height: 88 }} />
					))}
					<Skeleton style={{ height: 256 }} />
				</View>
			) : rows.length === 0 ? (
				<EmptyState icon={Users} title="Nobody to rank yet" message="Agents appear here once they're placed in a business unit." />
			) : (
				<View style={{ gap: 20, opacity: isFetching ? 0.7 : 1 }}>
					<View style={{ gap: 12 }}>
						{top.map((r) => (
							<Podium key={r.id} r={r} />
						))}
					</View>

					{bottom.length > 0 ? (
						<Card title="Needs support">
							<Text tone="tertiary" size={12} style={{ paddingHorizontal: 16, paddingTop: 12 }}>
								Furthest behind for these dates. Worth a coaching session or a call.
							</Text>
							<View style={{ padding: 16, gap: 12 }}>
								{bottom.map((r) => (
									<View key={r.id} style={{ padding: 12, gap: 4, borderRadius: RADIUS, borderWidth: 1, borderColor: colors.border }}>
										<View style={{ flexDirection: 'row', justifyContent: 'space-between', gap: 8 }}>
											<Text weight="medium" size={14} numberOfLines={1} style={{ flex: 1 }}>
												{r.name}
											</Text>
											<Text tone="tertiary" size={12}>
												#{r.rank}
											</Text>
										</View>
										<Text tone="tertiary" size={12} numberOfLines={1}>
											{[r.positionLabel, r.businessUnit].filter(Boolean).join(' · ')}
										</Text>
										<Text tone="secondary" size={13}>
											{r.percent != null ? `${r.percent}% of target` : 'No target set'} · {r.engagements} engaged · {r.calls} calls
										</Text>
									</View>
								))}
							</View>
						</Card>
					) : null}

					<Card title="Everyone">
						{rows.map((r, i) => (
							<View key={r.id} style={{ flexDirection: 'row', gap: 12, paddingHorizontal: 16, paddingVertical: 12, backgroundColor: r.isMe ? colors.brandOrangeSoft : undefined, borderTopWidth: i ? 1 : 0, borderTopColor: colors.border }}>
								<View style={{ width: 32, alignItems: 'center', paddingTop: 2 }}>
									{r.rank <= 3 ? (
										<RankBadge rank={r.rank} size={22} />
									) : (
										<Text weight="semibold" size={15} tone="tertiary">
											{r.rank}
										</Text>
									)}
								</View>
								<View style={{ flex: 1, minWidth: 0, gap: 6 }}>
									<View style={{ flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', gap: 6 }}>
										<Text weight="medium" size={14}>
											{r.name}
										</Text>
										{r.isMe ? <Tag text="You" tone="ok" /> : null}
										{champion(r.id) ? <ChampionChip medal={champion(r.id)!} label={badges?.label ?? ''} /> : null}
									</View>
									<Text tone="tertiary" size={12}>
										{[r.positionLabel, r.businessUnit].filter(Boolean).join(' · ')}
									</Text>
									{r.percent != null ? (
										<View style={{ height: 6, borderRadius: 999, overflow: 'hidden', backgroundColor: colors.background }}>
											<View style={{ width: `${progressWidth(r.percent, 100)}%`, height: '100%', borderRadius: 999, backgroundColor: r.percent >= 100 ? colors.success : colors.brandOrange }} />
										</View>
									) : null}
									<View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 12, marginTop: 2 }}>
										<Figure label="Target" value={r.percent != null ? `${r.percent}%` : '—'} />
										<Figure label="Engaged" value={r.engagements} />
										<Figure label="Calls" value={r.calls} />
										<Figure label="Leads" value={r.leads} />
										<Figure label="Sales" value={r.sales ? formatNaira(r.sales) : '—'} />
									</View>
								</View>
							</View>
						))}
					</Card>
				</View>
			)}

			{seasons.length > 0 ? (
				<View style={{ marginTop: 20 }}>
					<Card title="Past seasons">
						{seasons.map((s, i) => (
							<View key={s.season} style={{ paddingHorizontal: 16, paddingVertical: 12, gap: 8, borderTopWidth: i ? 1 : 0, borderTopColor: colors.border }}>
								<Text weight="semibold" size={14}>
									{s.label}
								</Text>
								<View style={{ flexDirection: 'row', flexWrap: 'wrap', columnGap: 20, rowGap: 8 }}>
									{s.winners.map((w) => (
										<View key={w.rank} style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
											<RankBadge rank={w.rank} size={20} />
											<Text weight="medium" size={13}>
												{w.name}
											</Text>
											{w.percent != null ? (
												<Text tone="secondary" size={13}>
													{w.percent}%
												</Text>
											) : null}
										</View>
									))}
								</View>
							</View>
						))}
					</Card>
				</View>
			) : null}
		</Page>
	);
}
