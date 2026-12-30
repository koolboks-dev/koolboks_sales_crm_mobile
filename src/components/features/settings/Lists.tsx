import React, { useMemo, useState } from 'react';
import { Pressable, View } from 'react-native';
import { ArrowDown, ArrowUp, ListChecks, Pencil } from 'lucide-react-native';
import { useCan, usePrivilege } from '@/contexts/PrivilegeContext';
import { useApiError } from '@/hooks/useApiError';
import { toastError, toastSuccess } from '@/lib/toast';
import { orgErrorMessage, orgFieldErrors } from '@/store/services/orgApi';
import { LEAD_STAGE_LABELS, useCreateListItemMutation, useDeleteListItemMutation, useGetListItemsQuery, useGetListsIndexQuery, useReorderListMutation, useSetListItemActiveMutation, useUpdateListItemMutation, type AssessedPosition, type LeadStage, type ListItem, type ListKey } from '@/store/services/listsApi';
import { moveWithinVisible } from '@/utils/listOrder';
import { useTheme } from '@/theme/ThemeContext';
import Page, { PageHeading } from '@/components/shell/Page';
import { AccessRestricted } from '@/components/ui/StatePanel';
import { Card, Chip, EmptyState, Pager, SearchBox, Segmented, Select, TextArea } from '@/components/ui/kit';
import Skeleton from '@/components/ui/Skeleton';
import Text from '@/components/ui/Text';
import Input from '@/components/ui/Input';
import Button from '@/components/ui/Button';
import Sheet from '@/components/ui/Sheet';

// The web's settings/Lists + ListItemModal: the editable lists the forms and
// reports use (/sales/lists), or one of them on its own page (/sales/categories).

const LISTS: { key: ListKey; label: string; help: string; noun: string }[] = [
	{ key: 'customer-categories', label: 'Customer categories', noun: 'category', help: 'The kinds of customer agents visit. Engagement targets and reports split by these.' },
	{ key: 'lead-statuses', label: 'Lead statuses', noun: 'status', help: 'The steps a lead moves through, in order. "Converted" and "Lost" statuses close a lead and drive conversion figures.' },
	{ key: 'product-lines', label: 'Product lines', noun: 'product line', help: 'What a customer can be interested in or buy.' },
	{ key: 'assessment-criteria', label: 'Assessment criteria', noun: 'criterion', help: 'The coaching checklist for each position, each scored 1–5. BUHs assess agents; RSMs assess BUHs.' },
];
const PAGE_SIZE = 10;
const CODE_PATTERN = /^[A-Za-z0-9_-]{1,32}$/;
const STAGE_OPTIONS: { value: LeadStage; label: string }[] = [
	{ value: 'open', label: `${LEAD_STAGE_LABELS.open}: the lead is still in play` },
	{ value: 'won', label: `${LEAD_STAGE_LABELS.won}: counts as a sale` },
	{ value: 'lost', label: `${LEAD_STAGE_LABELS.lost}: closed without a sale` },
];
type ModalState = { list: ListKey; noun: string; item?: ListItem; position?: AssessedPosition };

export default function Lists({ only, title = 'Lists', subtitle = 'The choices agents and managers pick from. Changes apply straight away; nothing is hard-coded.' }: { only?: ListKey; title?: string; subtitle?: string }) {
	const { colors } = useTheme();
	const { canAccess } = usePrivilege();
	const can = useCan('lists');
	const [listKey, setListKey] = useState<ListKey>(only ?? 'customer-categories');
	const [position, setPosition] = useState<AssessedPosition>('FIELD_REP');
	const [showInactive, setShowInactive] = useState(false);
	const [modal, setModal] = useState<ModalState | null>(null);
	const [search, setSearch] = useState('');
	const [page, setPage] = useState(1);
	const meta = LISTS.find((l) => l.key === listKey)!;
	const isCriteria = listKey === 'assessment-criteria';
	const positions = useGetListsIndexQuery().data?.assessedPositions ?? [];
	const positionLabel = positions.find((p) => p.code === position)?.label ?? position;
	const { data, isLoading, isError, error, isFetching } = useGetListItemsQuery({ list: listKey, includeInactive: true, position: isCriteria ? position : undefined });
	useApiError(isError, error, "Couldn't load this list.");
	const all = useMemo(() => data?.data ?? [], [data]);
	const visible = showInactive ? all : all.filter((i) => i.isActive);
	const hiddenCount = all.length - all.filter((i) => i.isActive).length;
	const q = search.trim().toLowerCase();
	const filtered = q ? visible.filter((i) => i.name.toLowerCase().includes(q) || i.code?.toLowerCase().includes(q) || i.description?.toLowerCase().includes(q)) : visible;
	const totalPages = Math.max(1, Math.ceil(filtered.length / PAGE_SIZE));
	const paginated = filtered.slice((page - 1) * PAGE_SIZE, page * PAGE_SIZE);
	const [reorder, reorderState] = useReorderListMutation();
	const [setActive] = useSetListItemActiveMutation();
	if (!canAccess('lists', 'view'))
		return (
			<Page>
				<AccessRestricted message={`You do not have permission to view ${title}.`} />
			</Page>
		);
	const move = async (item: ListItem, direction: -1 | 1) => {
		const ids = moveWithinVisible(all, item.id, direction, (i) => showInactive || i.isActive);
		if (!ids) return;
		try {
			await reorder({ list: listKey, ids, position: isCriteria ? position : undefined }).unwrap();
		} catch (e) {
			toastError(orgErrorMessage(e));
		}
	};
	const toggle = async (item: ListItem) => {
		try {
			await setActive({ list: listKey, id: item.id, active: !item.isActive }).unwrap();
			toastSuccess(`${item.name} ${item.isActive ? 'deactivated' : 'activated'}`);
		} catch (e) {
			toastError(orgErrorMessage(e));
		}
	};
	const add = () => setModal({ list: listKey, noun: meta.noun, position: isCriteria ? position : undefined });
	const noun = only ? 'categories' : `${meta.noun}s`;
	return (
		<Page>
			<PageHeading title={title} subtitle={subtitle} />
			<View style={{ gap: 12 }}>
				{!only ? <Segmented label="Lists" value={listKey} onChange={(k) => (setListKey(k), setSearch(''), setPage(1))} options={LISTS.map((l) => ({ value: l.key, label: l.label }))} /> : null}
				{!only ? (
					<Text tone="secondary" size={13}>
						{meta.help}
					</Text>
				) : null}
				{isCriteria && positions.length ? <Segmented label="Position assessed" size="sm" value={position} onChange={(p) => (setPosition(p), setSearch(''), setPage(1))} options={positions.map((p) => ({ value: p.code, label: p.label }))} /> : null}
				<Card
					title={
						<Text weight="semibold" size={15}>
							{isCriteria ? `${positionLabel} checklist` : meta.label}{' '}
							<Text tone="tertiary" size={13}>
								{filtered.length}
								{q ? ` of ${all.filter((i) => i.isActive).length}` : ''}
							</Text>
						</Text>
					}
					aside={can.create ? <Button title={`Add ${meta.noun}`} size="sm" variant="outline" onPress={add} /> : undefined}
				>
					<View style={{ padding: 12, gap: 10, borderBottomWidth: 1, borderBottomColor: colors.border }}>
						<SearchBox value={search} onChangeText={(v) => (setSearch(v), setPage(1))} placeholder={`Search ${noun} by name, code or description...`} />
						{hiddenCount > 0 ? (
							<View style={{ flexDirection: 'row' }}>
								<Chip on={showInactive} onPress={() => (setShowInactive(!showInactive), setPage(1))} label={`Show deactivated (${hiddenCount})`} />
							</View>
						) : null}
					</View>
					{isLoading || (isFetching && !data) ? (
						<View style={{ padding: 12, gap: 8 }}>
							{[0, 1, 2].map((i) => (
								<Skeleton key={i} style={{ height: 48 }} />
							))}
						</View>
					) : isError ? (
						<EmptyState icon={ListChecks} title="List unavailable" message="It couldn't be loaded just now. Try again in a moment." />
					) : visible.length === 0 ? (
						<EmptyState
							icon={ListChecks}
							title={isCriteria ? `No criteria for ${positionLabel} yet` : 'Nothing here yet'}
							message={can.create ? (isCriteria ? `Add what a ${positionLabel} is assessed on. Each item is scored 1–5 in a coaching session.` : `Add the first ${meta.noun}.`) : 'The Super Admin hasn’t filled this list in yet.'}
							action={can.create ? <Button title={`Add ${meta.noun}`} onPress={add} /> : undefined}
						/>
					) : filtered.length === 0 ? (
						<EmptyState icon={ListChecks} title="No matching results" message={`No ${noun} found matching "${search}".`} />
					) : (
						paginated.map((item, i) => {
							const at = (page - 1) * PAGE_SIZE + i;
							const blocked = reorderState.isLoading || Boolean(q);
							return (
								<View key={item.id} style={{ flexDirection: 'row', alignItems: 'center', gap: 8, padding: 12, borderTopWidth: i ? 1 : 0, borderTopColor: colors.border, opacity: item.isActive ? 1 : 0.65 }}>
									{can.edit ? (
										<View style={{ gap: 2 }}>
											<Pressable onPress={() => void move(item, -1)} disabled={at === 0 || blocked} accessibilityRole="button" accessibilityLabel={`Move ${item.name} up`} hitSlop={4} style={{ padding: 4, opacity: at === 0 || blocked ? 0.3 : 1 }}>
												<ArrowUp size={16} color={colors.textSecondary} />
											</Pressable>
											<Pressable onPress={() => void move(item, 1)} disabled={at === visible.length - 1 || blocked} accessibilityRole="button" accessibilityLabel={`Move ${item.name} down`} hitSlop={4} style={{ padding: 4, opacity: at === visible.length - 1 || blocked ? 0.3 : 1 }}>
												<ArrowDown size={16} color={colors.textSecondary} />
											</Pressable>
										</View>
									) : null}
									<View style={{ flex: 1, gap: 3 }}>
										<View style={{ flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', gap: 6 }}>
											<Text weight="medium" size={14}>
												{item.name}
											</Text>
											{item.stage && item.stage !== 'open' ? (
												<Text size={11} weight="semibold" style={{ paddingHorizontal: 6, paddingVertical: 2, borderRadius: 999, overflow: 'hidden', backgroundColor: item.stage === 'won' ? colors.brandOrangeSoft : colors.background, color: item.stage === 'won' ? colors.brandOrangeText : colors.textSecondary }}>
													{LEAD_STAGE_LABELS[item.stage]}
												</Text>
											) : null}
											{!item.isActive ? (
												<Text size={11} tone="secondary" style={{ paddingHorizontal: 6, paddingVertical: 2, borderRadius: 999, overflow: 'hidden', backgroundColor: colors.border }}>
													Deactivated
												</Text>
											) : null}
										</View>
										{item.code || item.description ? (
											<Text tone="tertiary" size={12}>
												{[item.code, item.description].filter(Boolean).join(' · ')}
											</Text>
										) : null}
									</View>
									{can.edit ? (
										<View style={{ alignItems: 'flex-end', gap: 4 }}>
											<Pressable onPress={() => setModal({ list: listKey, noun: meta.noun, item })} accessibilityRole="button" accessibilityLabel={`Edit ${item.name}`} hitSlop={6} style={{ padding: 4 }}>
												<Pencil size={16} color={colors.textSecondary} />
											</Pressable>
											<Pressable onPress={() => void toggle(item)} accessibilityRole="button" hitSlop={6}>
												<Text size={12} weight="medium" style={{ color: item.isActive ? colors.textSecondary : colors.brandOrangeText }}>
													{item.isActive ? 'Deactivate' : 'Activate'}
												</Text>
											</Pressable>
										</View>
									) : null}
								</View>
							);
						})
					)}
				</Card>
				<Pager page={page} pages={totalPages} onChange={setPage} />
			</View>
			{modal ? <ListItemSheet state={modal} onClose={() => setModal(null)} /> : null}
		</Page>
	);
}

/** Add or edit an item in one of the lists; delete for existing ones (Lists → Delete). */
function ListItemSheet({ state, onClose }: { state: ModalState; onClose: () => void }) {
	const canDelete = useCan('lists').delete;
	const { list, noun, item: existing } = state;
	const isStatus = list === 'lead-statuses';
	const isCriteria = list === 'assessment-criteria';
	const isProduct = list === 'product-lines';
	const [name, setName] = useState(existing?.name ?? '');
	const [code, setCode] = useState(existing?.code ?? '');
	const [stage, setStage] = useState<LeadStage>(existing?.stage ?? 'open');
	const [description, setDescription] = useState(existing?.description ?? '');
	const [documentUrl, setDocumentUrl] = useState(existing?.documentUrl ?? '');
	const [priceListUrl, setPriceListUrl] = useState(existing?.priceListUrl ?? '');
	const [websiteUrl, setWebsiteUrl] = useState(existing?.websiteUrl ?? '');
	const [errors, setErrors] = useState<Record<string, string>>({});
	const [confirmDelete, setConfirmDelete] = useState(false);
	const [create, createState] = useCreateListItemMutation();
	const [update, updateState] = useUpdateListItemMutation();
	const [remove, removeState] = useDeleteListItemMutation();
	const save = async () => {
		const e: Record<string, string> = {};
		if (!name.trim()) e.name = 'Name is required';
		if ((existing || code.trim()) && !CODE_PATTERN.test(code.trim())) e.code = 'Use 1–32 letters, numbers, - or _';
		if (description.length > 500) e.description = 'Keep it under 500 characters';
		for (const [field, v] of [['documentUrl', documentUrl], ['priceListUrl', priceListUrl], ['websiteUrl', websiteUrl]] as const) if (v.trim() && !/^https?:\/\/\S+$/i.test(v.trim())) e[field] = 'Enter a full link starting with https://';
		setErrors(e);
		if (Object.keys(e).length) return;
		const values = {
			name: name.trim(),
			...(code.trim() ? { code: code.trim() } : {}),
			...(isStatus ? { stage } : {}),
			...(isCriteria ? { description: description.trim() || null } : {}),
			...(isProduct ? { documentUrl: documentUrl.trim() || null, priceListUrl: priceListUrl.trim() || null, websiteUrl: websiteUrl.trim() || null } : {}),
		};
		try {
			if (existing) await update({ list, id: existing.id, ...values }).unwrap();
			else await create({ list, ...values, ...(isCriteria ? { position: state.position } : {}) }).unwrap();
			toastSuccess(`${values.name} ${existing ? 'updated' : 'added'}`);
			onClose();
		} catch (error) {
			const fe = orgFieldErrors(error);
			if (Object.keys(fe).length) setErrors(fe);
			toastError(orgErrorMessage(error));
		}
	};
	const doDelete = async () => {
		if (!existing) return;
		try {
			await remove({ list, id: existing.id }).unwrap();
			toastSuccess(`${existing.name} deleted`);
			onClose();
		} catch (error) {
			toastError(orgErrorMessage(error));
			setConfirmDelete(false);
		}
	};
	return (
		<Sheet visible onClose={onClose} title={`${existing ? 'Edit' : 'Add'} ${noun}`} maxHeight="95%">
			<View style={{ padding: 16, gap: 14 }}>
				<Input label="Name" required value={name} onChangeText={setName} error={errors.name} />
				<Input label="Code" required={!!existing} value={code} onChangeText={(v) => setCode(v.toUpperCase())} placeholder={existing ? undefined : 'Made from the name if left blank'} error={errors.code} />
				<Text tone="tertiary" size={12} style={{ marginTop: -8 }}>
					Short ID used in reports and exports.
				</Text>
				{isStatus ? <Select label="Meaning *" options={STAGE_OPTIONS} value={stage} onChange={setStage} /> : null}
				{isProduct ? (
					<>
						<Input label="Website (optional)" value={websiteUrl} onChangeText={setWebsiteUrl} placeholder="https://" autoCapitalize="none" keyboardType="url" error={errors.websiteUrl} />
						<Text tone="tertiary" size={12} style={{ marginTop: -8 }}>
							Opens when an agent ticks this product under “Interested in”.
						</Text>
						<Input label="Brochure link (optional)" value={documentUrl} onChangeText={setDocumentUrl} placeholder="https://" autoCapitalize="none" keyboardType="url" error={errors.documentUrl} />
						<Text tone="tertiary" size={12} style={{ marginTop: -8 }}>
							Agents can share it with a customer from a visit or call.
						</Text>
						<Input label="Price list link (optional)" value={priceListUrl} onChangeText={setPriceListUrl} placeholder="https://" autoCapitalize="none" keyboardType="url" error={errors.priceListUrl} />
					</>
				) : null}
				{isCriteria ? <TextArea label="What good looks like (optional)" value={description} onChangeText={setDescription} placeholder="A short hint for the person scoring" error={errors.description} /> : null}
				<Button title={existing ? 'Save' : `Add ${noun}`} loading={createState.isLoading || updateState.isLoading} onPress={save} />
				{existing && canDelete ? (
					confirmDelete ? (
						<View accessibilityRole="alert" style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
							<Text tone="secondary" size={13} style={{ flex: 1 }}>
								Delete for good?
							</Text>
							<Button title="Delete" size="sm" variant="danger" loading={removeState.isLoading} onPress={doDelete} />
							<Button title="Keep" size="sm" variant="ghost" onPress={() => setConfirmDelete(false)} />
						</View>
					) : (
						<Button title="Delete" variant="ghost" onPress={() => setConfirmDelete(true)} />
					)
				) : null}
			</View>
		</Sheet>
	);
}
