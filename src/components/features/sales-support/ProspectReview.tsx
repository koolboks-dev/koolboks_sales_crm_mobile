import React, { useState } from 'react';
import { Linking, Pressable, View } from 'react-native';
import { usePathname } from 'expo-router';
import { Image } from 'expo-image';
import { Check, FileText } from 'lucide-react-native';
import { useAuth } from '@/contexts/AuthContext';
import { useAssignProspectMutation, useGetProspectByIdQuery, useGetSupportOfficersQuery, type Prospect, type ProspectDocument } from '@/store/services/prospectsApi';
import { PROSPECT_FORMS, PROSPECT_FORM_IDS, docType } from '@/components/features/activity/prospectFormDefs';
import { formatNaira } from '@/utils/fieldActivity';
import { toastError, toastSuccess } from '@/lib/toast';
import { useTheme } from '@/theme/ThemeContext';
import { RADIUS } from '@/theme/tokens';
import Text from '@/components/ui/Text';
import Sheet from '@/components/ui/Sheet';
import Skeleton from '@/components/ui/Skeleton';
import { Select, Tag, TextArea } from '@/components/ui/kit';
import { AngazaDecisionBadge, ProspectStatusBadge, VerificationActions, VerificationHistory, VerificationSteps } from './SalesSupportUi';

// The web's components/features/sales-support: AssignProspect, ProspectFormAnswers, ProspectReviewModal.

const NOBODY = '__none__';
const CLOSED = ['approved', 'converted', 'rejected'];

/** The team, whether the caller is the Team Lead, and who may work a prospect. */
export function useAssignment() {
	const { data } = useGetSupportOfficersQuery();
	const inCredit = (usePathname() ?? '').startsWith('/credit');
	const { user } = useAuth();
	const me = String(user?.id ?? '');
	const canAssign = Boolean(data?.canAssign);
	return { officers: data?.data ?? [], canAssign, me, mayWork: (p: Prospect) => canAssign || inCredit || (Boolean(me) && p.assignedTo?.id === me) };
}

/** The Team Lead's picker: give the prospect to an officer, or take it back. */
export function AssignPicker({ p, label = 'Assigned to' }: { p: Prospect; label?: string }) {
	const { officers } = useAssignment();
	const [assign, { isLoading }] = useAssignProspectMutation();
	const change = async (value: string) => {
		const assigneeId = !value || value === NOBODY ? null : value;
		if (assigneeId === (p.assignedTo?.id ?? null)) return;
		try {
			const res = await assign({ id: p.id, assigneeId }).unwrap();
			toastSuccess(res.data.assignedTo ? `${p.customerName} assigned to ${res.data.assignedTo.name}` : `${p.customerName} is back in the queue`);
		} catch (e) {
			toastError((e as { data?: { message?: string } })?.data?.message || "Couldn't assign the prospect.");
		}
	};
	if (CLOSED.includes(p.status) || isLoading) return <AssignedTo p={p} />;
	return <Select label={label} options={[{ value: NOBODY, label: 'Not assigned' }, ...officers.map((o) => ({ value: o.id, label: `${o.name}${o.isLead ? ' (Team Lead)' : ''} · ${o.open} open` }))]} value={p.assignedTo?.id ?? NOBODY} onChange={(v) => void change(v)} />;
}

/** Who has it, in one quiet line. */
export function AssignedTo({ p }: { p: Prospect }) {
	if (p.assignedTo) return <Text size={13}>{p.assignedTo.name}</Text>;
	if (CLOSED.includes(p.status)) return <Text tone="tertiary" size={13}>—</Text>;
	return (
		<Text tone="orange" weight="medium" size={13}>
			Not assigned
		</Text>
	);
}

/** The field forms the rep submitted, read-only, with files under their question. */
function FormAnswers({ prospect }: { prospect: Prospect }) {
	const { colors } = useTheme();
	const q = prospect.questions || {};
	const docs = prospect.documents || [];
	const display = (key: string, v: string) => {
		if (key === 'businessUnitId') return prospect.businessUnitName || v;
		if (key === 'amount' && Number(v)) return formatNaira(Number(v));
		if ((key === 'prospectDate' || key === 'dateOfBirth') && /^\d{4}-\d{2}-\d{2}$/.test(v)) return new Date(`${v}T00:00:00`).toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric' });
		return v;
	};
	return (
		<>
			{PROSPECT_FORM_IDS.filter((id) => q[id]).map((id) => {
				const form = PROSPECT_FORMS[id];
				const answers = (q[id] ?? {}) as Record<string, string>;
				return (
					<View key={id} style={{ gap: 10, padding: 12, borderRadius: RADIUS, borderWidth: 1, borderColor: colors.border }}>
						<Text weight="semibold" size={15}>
							{form.title}
						</Text>
						{form.steps.map((step) => {
							const shown = step.fields.filter((f) => (f.type === 'upload' ? docs.some((d) => d.type === docType(id, f.key)) || f.required : answers[f.key]));
							if (!shown.length) return null;
							return (
								<View key={step.title} style={{ gap: 6 }}>
									<Text weight="semibold" tone="tertiary" size={12}>
										{step.title}
									</Text>
									{shown.map((f) => {
										const files = docs.filter((d) => d.type === docType(id, f.key));
										return (
											<View key={f.key}>
												<Text tone="tertiary" size={12}>
													{f.label}
												</Text>
												{f.type === 'upload' ? (
													files.length ? (
														<View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 6 }}>
															{files.map((d, i) =>
																f.imageOnly ? (
																	<Pressable key={d.id || i} onPress={() => void Linking.openURL(d.url)}>
																		<Image source={{ uri: d.url }} style={{ width: 64, height: 64, borderRadius: 6 }} contentFit="cover" />
																	</Pressable>
																) : (
																	<Text key={d.id || i} tone="orange" size={13} onPress={() => void Linking.openURL(d.url)}>
																		{d.name || d.title || 'File'}
																	</Text>
																),
															)}
														</View>
													) : (
														<Text tone="error" size={13}>
															Not uploaded
														</Text>
													)
												) : (
													<Text size={13}>{display(f.key, String(answers[f.key] ?? ''))}{answers[`${f.key}Other`] ? `: ${answers[`${f.key}Other`]}` : ''}</Text>
												)}
											</View>
										);
									})}
								</View>
							);
						})}
					</View>
				);
			})}
			{(q as { notes?: string }).notes ? (
				<View style={{ gap: 4 }}>
					<Text weight="semibold" size={14}>
						Agent&apos;s notes
					</Text>
					<Text tone="secondary" size={13}>
						{(q as { notes?: string }).notes}
					</Text>
				</View>
			) : null}
		</>
	);
}

/** Review a prospect: the forms, the documents (tick each one checked), the steps, history and the next action. */
export function ProspectReviewSheet({ prospect: initial, onClose }: { prospect: Prospect; onClose: () => void }) {
	const { colors } = useTheme();
	const { canAssign, mayWork } = useAssignment();
	const fresh = useGetProspectByIdQuery(initial.id);
	const p = fresh.data?.data ?? initial;
	const documents = p.documents || [];
	const keyOf = (d: ProspectDocument, i: number) => d.id || `${d.type}-${i}`;
	const [checked, setChecked] = useState<Record<string, boolean> | null>(null);
	const verified = checked ?? Object.fromEntries(documents.map((d, i) => [keyOf(d, i), Boolean(d.verified)]));
	const [notes, setNotes] = useState(p.reviewNotes || '');
	const build = () => documents.map((d, i) => ({ ...d, verified: Boolean(verified[keyOf(d, i)]) }));
	const verifiedCount = Object.values(verified).filter(Boolean).length;
	return (
		<Sheet visible onClose={onClose} title={p.customerName} maxHeight="95%">
			<View style={{ padding: 16, gap: 16 }}>
				<View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 6 }}>
					<ProspectStatusBadge status={p.status} rejectionReason={p.rejectionReason} size="md" />
					<AngazaDecisionBadge status={p.status} rejectionReason={p.rejectionReason} decision={p.angaza?.prospectStatus} />
					{p.source === 'koolspace' ? <Tag text="KoolSpace" tone="ok" /> : null}
				</View>
				<Text tone="secondary" size={13}>
					<Text tone="orange" size={13} onPress={() => void Linking.openURL(`tel:${p.phone}`)}>
						{p.phone}
					</Text>
					{[p.contactPerson, p.address].filter(Boolean).map((x) => ` · ${x}`).join('')}
				</Text>
				<Text tone="tertiary" size={12}>
					Submitted by {p.submitter?.name ?? '—'}
					{[p.submitter?.position, p.submitter?.businessUnit].filter(Boolean).map((x) => ` · ${x}`).join('')}
				</Text>
				{canAssign ? <AssignPicker p={p} /> : (
					<View style={{ flexDirection: 'row', gap: 6 }}>
						<Text tone="tertiary" size={13}>
							Assigned to
						</Text>
						<AssignedTo p={p} />
					</View>
				)}
				{fresh.isLoading ? <Skeleton style={{ height: 120 }} /> : <FormAnswers prospect={p} />}
				{documents.length ? (
					<View style={{ gap: 8 }}>
						<Text weight="semibold" size={15}>
							Documents ({verifiedCount} of {documents.length} checked)
						</Text>
						{documents.map((d, i) => {
							const k = keyOf(d, i);
							const on = Boolean(verified[k]);
							return (
								<View key={k} style={{ flexDirection: 'row', alignItems: 'center', gap: 10, padding: 10, borderRadius: RADIUS, borderWidth: 1, borderColor: on ? colors.brandOrange : colors.border, backgroundColor: on ? colors.brandOrangeSoft : colors.surface }}>
									<FileText size={16} color={colors.textTertiary} />
									<Pressable onPress={() => void Linking.openURL(d.url)} style={{ flex: 1 }}>
										<Text size={13} numberOfLines={1}>
											{d.title || d.name || d.type}
										</Text>
										{d.supersededAt ? <Text tone="tertiary" size={11}>Replaced by a newer file</Text> : null}
									</Pressable>
									{mayWork(p) ? (
										<Pressable onPress={() => setChecked({ ...verified, [k]: !on })} accessibilityRole="checkbox" accessibilityState={{ checked: on }} accessibilityLabel={`Checked: ${d.title || d.name}`} style={{ width: 24, height: 24, borderRadius: 4, borderWidth: 1.5, borderColor: on ? colors.primary : colors.borderStrong, backgroundColor: on ? colors.primary : 'transparent', alignItems: 'center', justifyContent: 'center' }}>
											{on ? <Check size={14} color={colors.onPrimary} strokeWidth={3} /> : null}
										</Pressable>
									) : on ? (
										<Tag text="Checked" tone="ok" />
									) : null}
								</View>
							);
						})}
					</View>
				) : null}
				<VerificationSteps p={p} />
				<VerificationHistory id={p.id} />
				{mayWork(p) ? (
					<>
						<TextArea label="Notes for the team" value={notes} onChangeText={setNotes} rows={2} />
						<VerificationActions p={p} documents={build} note={notes} onDone={onClose} />
					</>
				) : (
					<Text tone="secondary" size={13}>
						{p.assignedTo ? `${p.assignedTo.name} is working on this prospect. Ask the Team Lead to reassign it if it should be yours.` : 'The Team Lead assigns this prospect to an officer before it is worked on.'}
					</Text>
				)}
			</View>
		</Sheet>
	);
}
