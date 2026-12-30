import React, { useEffect, useState } from 'react';
import { Pressable, Share, View } from 'react-native';
import { router, useLocalSearchParams, type Href } from 'expo-router';
import { ChevronRight, ClipboardList, Copy, Link2, Trash } from 'lucide-react-native';
import { useCan } from '@/contexts/PrivilegeContext';
import { useApiError } from '@/hooks/useApiError';
import { toastError, toastSuccess } from '@/lib/toast';
import { WEB_URL } from '@/config';
import { orgErrorMessage } from '@/store/services/orgApi';
import { DEPARTMENT_LABEL } from '@/utils/permissionModules';
import { useCreateFormMutation, useDeleteFormMutation, useDuplicateFormMutation, useGetFormsQuery, type CrmForm, type FormDepartment } from '@/store/services/formsApi';
import { ACCENTS, DEFAULT_SETTINGS, DEFAULT_STYLE, FIELD_LABEL, FORM_TEMPLATES, newField, type FormTemplate } from '@/utils/forms';
import { useTheme } from '@/theme/ThemeContext';
import Page, { PageHeading } from '@/components/shell/Page';
import { AccessRestricted } from '@/components/ui/StatePanel';
import { Card, EmptyState, SearchBox, Segmented } from '@/components/ui/kit';
import Skeleton from '@/components/ui/Skeleton';
import Text from '@/components/ui/Text';
import Input from '@/components/ui/Input';
import Button from '@/components/ui/Button';
import Sheet from '@/components/ui/Sheet';
import FormEditor, { type FormTab } from './FormEditor';

// The web's forms/FormsPage: a department's forms, each with a public link
// anyone can fill in, and their responses. ?form=<id>&tab= opens one in the
// editor (FormEditor: questions, settings, responses), as on the web.

const updated = (iso: string) => new Date(iso).toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric' });
const publicLink = (id: string) => `${WEB_URL}/f/${id}`;
const shareLink = (f: CrmForm) => void Share.share({ message: `${f.title}: ${publicLink(f.id)}`, url: publicLink(f.id) }).catch(() => toastError("The link couldn't be shared."));

export default function FormsPage({ department, basePath }: { department?: FormDepartment; basePath: string }) {
	const { colors } = useTheme();
	const can = useCan('forms');
	const params = useLocalSearchParams<{ form?: string; tab?: string }>();
	const openId = typeof params.form === 'string' ? params.form : null;
	const tab: FormTab = params.tab === 'settings' || params.tab === 'responses' ? params.tab : 'questions';
	const go = (id: string | null, t?: FormTab) => router.setParams({ form: id ?? undefined, tab: id && t && t !== 'questions' ? t : undefined } as never);
	const [search, setSearch] = useState('');
	const [query, setQuery] = useState('');
	const [status, setStatus] = useState<'all' | 'open' | 'closed'>('all');
	const [creating, setCreating] = useState(false);
	const [deleting, setDeleting] = useState<CrmForm | null>(null);
	const { data, isLoading, isError, error, isFetching } = useGetFormsQuery({ department, search: query || undefined, status: status === 'all' ? undefined : status });
	useApiError(isError, error, "Couldn't load the forms.");
	const [duplicate] = useDuplicateFormMutation();
	const forms = data?.data ?? [];
	useEffect(() => {
		const t = setTimeout(() => setQuery(search.trim()), 300);
		return () => clearTimeout(t);
	}, [search]);
	if (!can.view)
		return (
			<Page>
				<AccessRestricted />
			</Page>
		);
	if (openId) return <FormEditor id={openId} tab={tab} onTab={(t) => go(openId, t)} onBack={() => go(null)} />;
	const open = (id: string, t?: FormTab) => router.push(`${basePath}?form=${id}${t ? `&tab=${t}` : ''}` as Href);
	const copy = async (f: CrmForm) => {
		try {
			const r = await duplicate(f.id).unwrap();
			toastSuccess(`"${r.data.title}" made. It's closed until you open it.`);
		} catch (e) {
			toastError(orgErrorMessage(e));
		}
	};
	const filtered = Boolean(query || status !== 'all');
	return (
		<Page>
			<PageHeading
				title={department ? `${DEPARTMENT_LABEL[department]} forms` : 'Forms'}
				subtitle={department ? `The forms shown in ${DEPARTMENT_LABEL[department]}, and their answers. Make one here, or in Forms (the header switch) and tick ${DEPARTMENT_LABEL[department]} under Show in.` : "Make a form for your own use, send its link to anyone (they don't need to sign in), and see the answers come in. Show it in a department to share it and its answers there."}
				right={can.create ? <Button title="New form" size="sm" onPress={() => setCreating(true)} /> : undefined}
			/>
			<View style={{ gap: 12 }}>
				<SearchBox value={search} onChangeText={setSearch} placeholder="Search forms" />
				<Segmented label="Status" size="sm" value={status} onChange={setStatus} options={[{ value: 'all', label: 'All' }, { value: 'open', label: 'Open' }, { value: 'closed', label: 'Closed' }]} />
				{isLoading ? (
					[0, 1, 2].map((i) => <Skeleton key={i} style={{ height: 80 }} />)
				) : forms.length === 0 ? (
					<EmptyState icon={ClipboardList} title={filtered ? 'No forms match' : 'No forms yet'} message={filtered ? 'Try another search or status.' : 'Start from a blank form or a template: customer feedback, installation checks, delivery sign-offs and more.'} action={!filtered && can.create ? <Button title="New form" onPress={() => setCreating(true)} /> : undefined} />
				) : (
					<Card style={{ opacity: isFetching ? 0.7 : 1 }}>
						{forms.map((f, i) => (
							<View key={f.id} style={{ padding: 12, gap: 8, borderTopWidth: i ? 1 : 0, borderTopColor: colors.border }}>
								<Pressable onPress={() => open(f.id)} accessibilityRole="button" style={{ flexDirection: 'row', alignItems: 'center', gap: 10 }}>
									<View style={{ width: 6, alignSelf: 'stretch', borderRadius: 3, backgroundColor: ACCENTS[f.style.accentColor]?.fill ?? colors.brandOrange }} />
									<View style={{ flex: 1, gap: 3 }}>
										<View style={{ flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', gap: 6 }}>
											<Text weight="semibold" size={14}>
												{f.title}
											</Text>
											<Text size={11} weight="semibold" style={{ paddingHorizontal: 7, paddingVertical: 2, borderRadius: 999, overflow: 'hidden', backgroundColor: f.open ? 'rgba(14, 159, 110, 0.12)' : colors.border, color: f.open ? '#047857' : colors.textSecondary }}>
												{f.open ? 'Open' : 'Closed'}
											</Text>
										</View>
										<Text tone="tertiary" size={12}>
											{f.fields.filter((x) => x.type !== 'section').length} questions · Updated {updated(f.updatedAt)}
											{f.createdBy?.name ? ` · ${f.createdBy.name}` : ''}
											{!department ? (f.showIn.length ? ` · In ${f.showIn.map((c) => DEPARTMENT_LABEL[c]).join(', ')}` : ' · Only in Forms') : ''}
										</Text>
									</View>
									<ChevronRight size={18} color={colors.textTertiary} />
								</Pressable>
								<View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
									<Button title={`${f.responseCount ?? 0} response${f.responseCount === 1 ? '' : 's'}`} size="sm" variant="outline" onPress={() => open(f.id, 'responses')} />
									<View style={{ flex: 1 }} />
									<Pressable onPress={() => shareLink(f)} accessibilityRole="button" accessibilityLabel={`Share the link to ${f.title}`} hitSlop={6} style={{ padding: 6 }}>
										<Link2 size={17} color={colors.textSecondary} />
									</Pressable>
									{can.create ? (
										<Pressable onPress={() => void copy(f)} accessibilityRole="button" accessibilityLabel={`Make a copy of ${f.title}`} hitSlop={6} style={{ padding: 6 }}>
											<Copy size={17} color={colors.textSecondary} />
										</Pressable>
									) : null}
									{can.delete ? (
										<Pressable onPress={() => setDeleting(f)} accessibilityRole="button" accessibilityLabel={`Delete ${f.title}`} hitSlop={6} style={{ padding: 6 }}>
											<Trash size={17} color={colors.error} />
										</Pressable>
									) : null}
								</View>
							</View>
						))}
					</Card>
				)}
			</View>
			{creating ? <NewFormSheet department={department} onClose={() => setCreating(false)} onMade={(id) => open(id)} /> : null}
			{deleting ? <DeleteFormSheet form={deleting} onClose={() => setDeleting(null)} /> : null}
		</Page>
	);
}

function NewFormSheet({ department, onClose, onMade }: { department?: FormDepartment; onClose: () => void; onMade: (id: string) => void }) {
	const { colors } = useTheme();
	const [title, setTitle] = useState('');
	const [template, setTemplate] = useState<FormTemplate | null>(null);
	const [error, setError] = useState<string | undefined>();
	const [create, { isLoading }] = useCreateFormMutation();
	const make = async () => {
		const name = title.trim() || template?.title || '';
		if (!name) return setError('Give the form a title');
		try {
			const r = await create({ department, title: name, description: template?.description ?? '', fields: template?.fields ?? [newField('text', true)], style: template?.style ?? DEFAULT_STYLE, settings: DEFAULT_SETTINGS, templateId: template?.id }).unwrap();
			toastSuccess(`"${r.data.title}" made. Add or change questions, then copy its link.`);
			onClose();
			onMade(r.data.id);
		} catch (e) {
			toastError(orgErrorMessage(e));
		}
	};
	const tile = (t: FormTemplate | null) => {
		const on = template?.id === t?.id;
		const accent = ACCENTS[t?.style.accentColor ?? 'orange'];
		return (
			<Pressable key={t?.id ?? 'blank'} onPress={() => setTemplate(t)} accessibilityRole="radio" accessibilityState={{ selected: on }} style={{ flexDirection: 'row', gap: 10, padding: 12, borderRadius: 10, borderWidth: on ? 2 : 1, borderColor: on ? colors.brandOrange : colors.border, backgroundColor: on ? colors.brandOrangeSoft : colors.surface }}>
				<View style={{ width: 6, borderRadius: 3, backgroundColor: accent?.fill ?? colors.brandOrange }} />
				<View style={{ flex: 1, gap: 2 }}>
					<Text weight="semibold" size={13}>
						{t ? t.title : 'Blank form'}
					</Text>
					<Text tone="tertiary" size={12}>
						{t ? `${t.fields.filter((f) => f.type !== 'section').length} questions: ${[...new Set(t.fields.filter((f) => f.type !== 'section').map((f) => FIELD_LABEL[f.type]))].slice(0, 3).join(', ')}` : 'Start with one question'}
					</Text>
				</View>
			</Pressable>
		);
	};
	return (
		<Sheet visible onClose={onClose} title="New form" maxHeight="95%">
			<View style={{ padding: 16, gap: 12 }}>
				<Input label="Title" value={title} onChangeText={(v) => (setTitle(v), setError(undefined))} placeholder={template?.title ?? 'e.g. Customer feedback, March'} error={error} />
				<Text weight="medium" size={13}>
					Start from
				</Text>
				{[null, ...FORM_TEMPLATES].map(tile)}
				<Button title="Make form" loading={isLoading} onPress={make} />
			</View>
		</Sheet>
	);
}

function DeleteFormSheet({ form, onClose }: { form: CrmForm; onClose: () => void }) {
	const [remove, { isLoading }] = useDeleteFormMutation();
	const go = async () => {
		try {
			await remove(form.id).unwrap();
			toastSuccess(`"${form.title}" deleted`);
			onClose();
		} catch (e) {
			toastError(orgErrorMessage(e));
		}
	};
	return (
		<Sheet visible onClose={onClose} title={`Delete "${form.title}"?`}>
			<View style={{ padding: 16, gap: 12 }}>
				<Text size={14}>{form.responseCount ? `Its ${form.responseCount} response${form.responseCount === 1 ? '' : 's'}, photos and signatures are deleted too, and its link stops working. Export the responses first if you need them.` : 'Its link stops working. This can’t be undone.'}</Text>
				<View style={{ flexDirection: 'row', gap: 8 }}>
					<Button title="Cancel" variant="outline" style={{ flex: 1 }} onPress={onClose} />
					<Button title="Delete" variant="danger" style={{ flex: 1 }} loading={isLoading} onPress={go} />
				</View>
			</View>
		</Sheet>
	);
}
