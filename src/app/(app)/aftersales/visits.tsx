import React, { useEffect, useState } from 'react';
import { Linking, View } from 'react-native';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { PhoneCall } from 'lucide-react-native';
import { usePrivilege } from '@/contexts/PrivilegeContext';
import { useApiError } from '@/hooks/useApiError';
import { useGetAfterSalesOptionsQuery, useGetVisitsQuery, type Job, type VisitCheckFilter } from '@/store/services/aftersalesApi';
import { useTheme } from '@/theme/ThemeContext';
import Page, { PageHeading } from '@/components/shell/Page';
import { AccessRestricted } from '@/components/ui/StatePanel';
import { Card, EmptyState, Pager, SearchBox, Segmented, Select } from '@/components/ui/kit';
import Button from '@/components/ui/Button';
import Skeleton from '@/components/ui/Skeleton';
import Text from '@/components/ui/Text';
import PhotoGallery from '@/components/features/activity/PhotoGallery';
import { JobStatusBadge, when } from '@/components/features/aftersales/AfterSalesUi';
import VisitCheckSheet, { FOLLOW_UP_TEXT } from '@/components/features/aftersales/VisitCheckSheet';

const PAGE_SIZE = 20;
const PHOTO_LABEL = { ppe: 'Engineer with the freezer', unit: 'The unit', completion: 'Finished job' } as const;

/** Customer verification (web: app/aftersales/visits): every field visit with its photos and the customer's number; call to confirm the engineer came. */
export default function VisitChecks() {
	const router = useRouter();
	const { colors } = useTheme();
	const { canAccess } = usePrivilege();
	const canView = canAccess('visitChecks', 'view');
	const canCheck = canAccess('visitChecks', 'edit');
	const params = useLocalSearchParams<{ check?: VisitCheckFilter }>();
	const [check, setCheck] = useState<VisitCheckFilter>(params.check || 'to_check');
	const [search, setSearch] = useState('');
	const [query, setQuery] = useState('');
	const [engineerId, setEngineerId] = useState('');
	const [page, setPage] = useState(1);
	const [checking, setChecking] = useState<Job | null>(null);
	useEffect(() => {
		const t = setTimeout(() => (setQuery(search.trim()), setPage(1)), 300);
		return () => clearTimeout(t);
	}, [search]);
	const staff = useGetAfterSalesOptionsQuery(undefined, { skip: !canView }).data?.data.staff ?? [];
	const { data, isLoading, isFetching, isError, error } = useGetVisitsQuery({ check, search: query || undefined, engineerId: engineerId || undefined, page, limit: PAGE_SIZE }, { skip: !canView, pollingInterval: 60_000 });
	useApiError(isError, error, "Couldn't load the visits.");
	if (!canView) return <AccessRestricted />;
	const visits = data?.data ?? [];
	const c = data?.counts;
	return (
		<Page>
			<PageHeading title="Customer verification" subtitle="Every field visit with its photos and the customer's number. Call to confirm the engineer came." />
			<View style={{ gap: 12 }}>
				<Segmented
					label="Show"
					size="sm"
					value={check}
					onChange={(v) => (setCheck(v), setPage(1))}
					options={[
						{ value: 'to_check', label: `To check${c ? ` (${c.toCheck})` : ''}` },
						{ value: 'confirmed', label: `Confirmed${c ? ` (${c.confirmed})` : ''}` },
						{ value: 'not_confirmed', label: `Not confirmed${c ? ` (${c.notConfirmed})` : ''}` },
						{ value: 'unreachable', label: `Couldn't reach${c ? ` (${c.unreachable})` : ''}` },
						{ value: 'disputed', label: `Disputed${c ? ` (${c.disputed})` : ''}` },
					]}
				/>
				<SearchBox value={search} onChangeText={setSearch} placeholder="Search customer, engineer or phone" />
				<Select label="Engineer" value={engineerId} onChange={(v) => (setEngineerId(v), setPage(1))} options={[{ value: '', label: 'All engineers' }, ...staff.map((s) => ({ value: s.id, label: s.name }))]} />
				{isLoading ? (
					[0, 1, 2].map((i) => <Skeleton key={i} style={{ height: 160 }} />)
				) : visits.length === 0 ? (
					<EmptyState icon={PhoneCall} title={query || engineerId ? 'No visits match' : check === 'to_check' ? 'Nothing to check' : 'No visits here yet'} message={check === 'to_check' ? 'Visits show up here as soon as an engineer checks in at a customer.' : 'Visits you mark show up here.'} />
				) : (
					<View style={{ gap: 12, opacity: isFetching ? 0.7 : 1 }}>
						{visits.map((j) => {
							const phone = j.visitContactPhone ?? j.customerPhone;
							const tel = phone?.replace(/[^\d+]/g, '');
							const photos = (['ppe', 'unit', 'completion'] as const).filter((k) => j.photos?.[k]?.url).map((k) => ({ url: j.photos[k]!.url, label: PHOTO_LABEL[k] }));
							const v = j.verification;
							return (
								<Card padded key={j.id}>
									<View style={{ gap: 8 }}>
										<View style={{ flexDirection: 'row', justifyContent: 'space-between', gap: 8 }}>
											<Text weight="semibold" size={15} style={{ flex: 1 }} onPress={() => router.push(`/aftersales/job/${j.id}`)}>
												{j.contactName || 'No name'} · {j.jobNumber}
											</Text>
											<JobStatusBadge status={j.status} />
										</View>
										<Text tone="secondary" size={13}>
											{[j.engineerName ?? 'No engineer', j.rmcName && `RMC ${j.rmcName}`, j.taskType, j.region].filter(Boolean).join(' · ')}
										</Text>
										<Text tone="tertiary" size={12}>
											Checked in {when(j.checkedInAt)}
											{j.checkInLocation ? ` · GPS ${j.checkInLocation}` : ' · no GPS'}
										</Text>
										<Text tone="secondary" size={14}>
											Met <Text weight="semibold">{j.visitContactName ?? 'the customer'}</Text>
										</Text>
										<View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 14 }}>
											{tel ? (
												<Text tone="orange" weight="semibold" onPress={() => void Linking.openURL(`tel:${tel}`)}>
													Call {phone}
												</Text>
											) : (
												<Text style={{ color: colors.warning }}>No number given</Text>
											)}
											{j.checkIn ? (
												<Text tone="orange" onPress={() => void Linking.openURL(`https://www.google.com/maps/search/?api=1&query=${j.checkIn!.lat},${j.checkIn!.lng}`)}>
													See the location
												</Text>
											) : null}
										</View>
										{j.visitFormText ? (
											<Text tone="secondary" size={13}>
												{j.visitFormText}
											</Text>
										) : null}
										{photos.length ? <PhotoGallery photos={photos} size={72} /> : null}
										{j.visitCheck ? (
											<Text size={13} style={{ color: j.visitCheck === 'confirmed' ? colors.success : j.visitCheck === 'unreachable' ? colors.warning : colors.error }}>
												{j.visitCheck === 'unreachable'
													? `Couldn't reach the customer (${v.attempts} ${v.attempts === 1 ? 'try' : 'tries'})`
													: [
															v.visitConfirmed === false ? "Customer says the engineer didn't come" : 'Customer confirmed the visit',
															v.workDone === true ? 'work done' : v.workDone === false ? 'work not done' : null,
															v.rating ? `${v.rating}/5` : null,
															v.dispute ? `dispute: ${v.disputeNote ?? ''}` : null,
															v.followUp && v.followUp !== 'none' ? FOLLOW_UP_TEXT[v.followUp] : null,
														]
															.filter(Boolean)
															.join(' · ')}
												{j.visitCheckNote ? `. ${j.visitCheckNote}` : ''} · {when(j.visitCheckedAt)}
											</Text>
										) : null}
										{canCheck ? <Button size="sm" variant={j.visitCheck && j.visitCheck !== 'unreachable' ? 'outline' : 'primary'} title={j.visitCheck && j.visitCheck !== 'unreachable' ? 'Record another call' : 'Record the call'} onPress={() => setChecking(j)} /> : null}
									</View>
								</Card>
							);
						})}
					</View>
				)}
				{(data?.pagination.totalPages ?? 1) > 1 ? <Pager page={page} pages={data!.pagination.totalPages} onChange={setPage} /> : null}
			</View>
			{checking ? <VisitCheckSheet job={checking} onClose={() => setChecking(null)} /> : null}
		</Page>
	);
}
