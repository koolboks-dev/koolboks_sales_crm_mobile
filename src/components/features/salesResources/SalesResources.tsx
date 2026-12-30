import React, { useEffect, useMemo, useState } from 'react';
import { Image, Pressable, View } from 'react-native';
import * as DocumentPicker from 'expo-document-picker';
import * as WebBrowser from 'expo-web-browser';
import * as Sharing from 'expo-sharing';
import { File as FsFile, Paths } from 'expo-file-system';
import { BookOpen, File as FileIcon, FileImage, FileSpreadsheet, FileText, Presentation, X } from 'lucide-react-native';
import { usePrivilege } from '@/contexts/PrivilegeContext';
import { useApiError } from '@/hooks/useApiError';
import { toastError, toastSuccess } from '@/lib/toast';
import { orgErrorMessage } from '@/store/services/orgApi';
import {
	DOCUMENT_LIMITS,
	MAX_UPLOAD_FILES,
	fileSize,
	limitLabel,
	resolveLink,
	titleFromFile,
	useCreateResourceCategoryMutation,
	useCreateResourceMutation,
	useDeleteResourceMutation,
	useGetResourceCategoriesQuery,
	useGetResourceLinkMutation,
	useGetResourceQuery,
	useGetResourcesQuery,
	useReplaceResourceFileMutation,
	useUpdateResourceCategoryMutation,
	useUpdateResourceMutation,
	type ResourceCategory,
	type ResourceStatus,
	type SalesResource,
	type SalesResourceDetails,
} from '@/store/services/salesResourcesApi';
import { useTheme } from '@/theme/ThemeContext';
import Page, { PageHeading } from '@/components/shell/Page';
import { AccessRestricted } from '@/components/ui/StatePanel';
import { Card, Chip, EmptyState, Pager, SearchBox, Segmented, Select, Tag, TextArea } from '@/components/ui/kit';
import Skeleton from '@/components/ui/Skeleton';
import Text from '@/components/ui/Text';
import Input from '@/components/ui/Input';
import Button from '@/components/ui/Button';
import Sheet from '@/components/ui/Sheet';

// The web's app/sales/sales-resources and features/salesResources (ResourceUi,
// ResourceModals). Open shows the file in the in-app browser; Download saves
// it and opens the share sheet.

const PAGE_SIZE = 24;
type Shown = 'published' | 'draft' | 'archived';
type PickedFile = { key: string; uri: string; name: string; type: string; size: number; title: string };
const limitOptions = [{ value: '', label: 'Any number' }, ...DOCUMENT_LIMITS.map((n) => ({ value: String(n), label: limitLabel(n) }))];
const shortDate = (iso?: string | null) => (iso ? new Date(iso).toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric', timeZone: 'Africa/Lagos' }) : '');

function TypeIcon({ type, size = 'md' }: { type?: string; size?: 'md' | 'lg' }) {
	const { colors } = useTheme();
	const Icon = type === 'Image' ? FileImage : type === 'PowerPoint' ? Presentation : type === 'Excel' || type === 'CSV' ? FileSpreadsheet : type === 'PDF' || type === 'Word' || type === 'Text' ? FileText : FileIcon;
	const dim = size === 'lg' ? 56 : 44;
	return (
		<View style={{ width: dim, height: dim, borderRadius: 12, alignItems: 'center', justifyContent: 'center', backgroundColor: colors.brandOrangeSoft }}>
			<Icon size={size === 'lg' ? 28 : 20} color={colors.brandOrange} strokeWidth={1.6} />
		</View>
	);
}

function StatusTag({ status }: { status: ResourceStatus }) {
	if (status === 'published') return null;
	return <Tag text={status === 'draft' ? 'Draft: not visible to the team' : 'Archived'} />;
}

/** Open a file in the in-app browser, or save and share it, through a short-lived link from the API. */
function useOpenFile() {
	const [getLink, { isLoading }] = useGetResourceLinkMutation();
	const open = async (id: string, opts: { download?: boolean; versionId?: string } = {}) => {
		try {
			const { data } = await getLink({ id, ...opts }).unwrap();
			const url = resolveLink(data);
			if (!opts.download) {
				await WebBrowser.openBrowserAsync(url);
				return;
			}
			const file = new FsFile(Paths.cache, data.fileName.replace(/[^\w.\- ]+/g, '') || 'resource');
			const saved = await FsFile.downloadFileAsync(url, file, { idempotent: true });
			if (!(await Sharing.isAvailableAsync())) return toastError("This phone can't share files.");
			await Sharing.shareAsync(saved.uri, { mimeType: data.mimeType, dialogTitle: data.fileName });
		} catch (e) {
			toastError(orgErrorMessage(e, "Couldn't open the file. Check your connection and try again."));
		}
	};
	return { open, busy: isLoading };
}

async function pickFiles(multiple: boolean): Promise<Omit<PickedFile, 'title'>[]> {
	const r = await DocumentPicker.getDocumentAsync({ multiple, type: ['application/pdf', 'image/*', 'application/vnd.ms-powerpoint', 'application/vnd.openxmlformats-officedocument.*', 'application/vnd.ms-excel', 'application/msword', 'text/csv', 'text/plain'] });
	if (r.canceled) return [];
	return r.assets.map((a) => ({ key: `${a.name}:${a.size ?? 0}`, uri: a.uri, name: a.name, type: a.mimeType ?? 'application/octet-stream', size: a.size ?? 0 }));
}
const asUpload = (p: Pick<PickedFile, 'uri' | 'name' | 'type'>) => ({ uri: p.uri, name: p.name, type: p.type }) as unknown as File;

/** Sales Resources: the approved materials people use while selling. */
export default function SalesResources() {
	const { colors } = useTheme();
	const { canAccess } = usePrivilege();
	const canView = canAccess('salesResources', 'view');
	const canCreate = canAccess('salesResources', 'create');
	const canDelete = canAccess('salesResources', 'delete');
	const [search, setSearch] = useState('');
	const [query, setQuery] = useState('');
	const [categoryId, setCategoryId] = useState('');
	const [shown, setShown] = useState<Shown>('published');
	const [page, setPage] = useState(1);
	const [openId, setOpenId] = useState<string | null>(null);
	const [uploading, setUploading] = useState(false);
	const [managingCategories, setManagingCategories] = useState(false);
	useEffect(() => {
		const t = setTimeout(() => (setQuery(search.trim()), setPage(1)), 300);
		return () => clearTimeout(t);
	}, [search]);
	const list = useGetResourcesQuery({ search: query || undefined, categoryId: categoryId || undefined, status: shown, page, limit: PAGE_SIZE }, { skip: !canView });
	const canManage = Boolean(list.data?.canManage);
	const cats = useGetResourceCategoriesQuery(canManage ? { includeInactive: true } : undefined, { skip: !canView });
	useApiError(list.isError, list.error, "Couldn't load Sales Resources.");
	const categories = useMemo(() => cats.data?.data ?? [], [cats.data]);
	const visibleCategories = categories.filter((c) => c.isActive && (c.resources > 0 || canManage));
	const rows = list.data?.data ?? [];
	const total = list.data?.pagination.total ?? 0;
	const category = categories.find((c) => c.id === categoryId);
	if (!canView)
		return (
			<Page>
				<AccessRestricted />
			</Page>
		);
	const emptyTitle = query ? 'Nothing matches' : category ? (shown === 'published' ? `No ${category.name} yet` : shown === 'draft' ? `No ${category.name} drafts` : `Nothing archived in ${category.name}`) : shown === 'published' ? 'No resources yet' : shown === 'draft' ? 'No drafts' : 'Nothing archived';
	const emptyText = query
		? 'Try another word or category.'
		: category && shown === 'published'
			? canCreate
				? `Upload ${category.name} files and they appear under this tab.`
				: `${category.name} will appear here once they're uploaded.`
			: shown === 'published'
				? canCreate
					? 'Upload the pricing sheets, brochures and presentations the team uses.'
					: 'Approved pricing, brochures and presentations will appear here.'
				: shown === 'draft'
					? 'Uploads saved as drafts show here until they are published.'
					: 'Archived resources show here; restore one to put it back.';
	return (
		<Page>
			<PageHeading title="Sales Resources" subtitle="Browse, preview and download approved business materials." />
			<View style={{ gap: 12 }}>
				{canCreate || canManage ? (
					<View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
						{canManage ? <Button title="Categories" size="sm" variant="outline" onPress={() => setManagingCategories(true)} /> : null}
						{canCreate ? <Button title={!category ? 'Upload resources' : category.maxDocuments === 1 && category.document ? `Replace ${category.name}` : `Add to ${category.name}`} size="sm" onPress={() => setUploading(true)} /> : null}
					</View>
				) : null}
				{canManage ? (
					<Segmented<Shown>
						label="Show"
						size="sm"
						value={shown}
						onChange={(v) => (setShown(v), setPage(1))}
						options={[
							{ value: 'published', label: 'Published' },
							{ value: 'draft', label: 'Drafts' },
							{ value: 'archived', label: 'Archived' },
						]}
					/>
				) : null}
				<SearchBox value={search} onChangeText={setSearch} placeholder="Search by name, category or keyword" />
				<Segmented label="Categories" size="sm" value={categoryId || 'all'} onChange={(v) => (setCategoryId(v === 'all' ? '' : v), setPage(1))} options={[{ value: 'all', label: 'All resources' }, ...visibleCategories.map((c) => ({ value: c.id, label: c.name }))]} />
				{list.isLoading ? (
					[0, 1, 2, 3].map((i) => <Skeleton key={i} style={{ height: 96 }} />)
				) : list.isError ? (
					<EmptyState icon={BookOpen} title="Sales Resources aren't available" message="Check your connection and try again." action={<Button title="Try again" variant="outline" onPress={() => list.refetch()} />} />
				) : rows.length === 0 ? (
					<EmptyState icon={BookOpen} title={emptyTitle} message={emptyText} action={!query && shown === 'published' && canCreate ? <Button title="Upload resource" onPress={() => setUploading(true)} /> : undefined} />
				) : (
					<>
						<Text tone="tertiary" size={13} accessibilityLiveRegion="polite">
							{total} resource{total === 1 ? '' : 's'}
							{list.isFetching ? ' · updating…' : ''}
						</Text>
						{rows.map((r) => (
							<ResourceCard key={r.id} r={r} onOpen={() => setOpenId(r.id)} colors={colors} />
						))}
						<Pager page={page} pages={list.data?.pagination.totalPages ?? 1} onChange={setPage} />
					</>
				)}
			</View>
			{openId ? <ResourceViewer id={openId} canManage={canManage} canDelete={canDelete} categories={categories} onClose={() => setOpenId(null)} /> : null}
			{uploading ? <ResourceFormSheet categories={categories} defaultCategoryId={categoryId || undefined} canManage={canManage} onClose={() => setUploading(false)} /> : null}
			{managingCategories ? <CategoriesSheet categories={categories} onClose={() => setManagingCategories(false)} /> : null}
		</Page>
	);
}

function ResourceCard({ r, onOpen, colors }: { r: SalesResource; onOpen: () => void; colors: ReturnType<typeof useTheme>['colors'] }) {
	return (
		<Pressable onPress={onOpen} accessibilityRole="button" style={{ flexDirection: 'row', gap: 12, padding: 14, borderRadius: 12, borderWidth: 1, borderColor: colors.border, backgroundColor: colors.surface }}>
			<TypeIcon type={r.file?.type} />
			<View style={{ flex: 1, gap: 2 }}>
				<Text weight="semibold" size={15} numberOfLines={2}>
					{r.title}
				</Text>
				<Text tone="secondary" size={13} numberOfLines={1}>
					{[r.category?.name ?? 'Uncategorised', r.file?.type].filter(Boolean).join(' · ')}
				</Text>
				<View style={{ flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', gap: 8, marginTop: 4 }}>
					<Text tone="tertiary" size={12}>
						{[r.file && fileSize(r.file.sizeBytes), `Updated ${shortDate(r.updatedAt)}`, r.versions > 1 ? `v${r.file?.version}` : null].filter(Boolean).join(' · ')}
					</Text>
					<StatusTag status={r.status} />
				</View>
			</View>
		</Pressable>
	);
}

/** The resource: preview (images), open, download, and for managers edit, replace, archive and history. */
function ResourceViewer({ id, canManage, canDelete, categories, onClose }: { id: string; canManage: boolean; canDelete: boolean; categories: ResourceCategory[]; onClose: () => void }) {
	const { colors } = useTheme();
	const { data, isLoading, isError } = useGetResourceQuery(id);
	const r = data?.data;
	const { open, busy } = useOpenFile();
	const [getLink] = useGetResourceLinkMutation();
	const [preview, setPreview] = useState<{ id: string; url: string } | null>(null);
	const [mode, setMode] = useState<'view' | 'edit' | 'replace' | 'delete'>('view');
	const [update, { isLoading: saving }] = useUpdateResourceMutation();
	const isImage = r?.file?.preview === 'image';
	const versionId = r?.file?.versionId;
	useEffect(() => {
		if (!isImage || !versionId) return;
		let live = true;
		getLink({ id })
			.unwrap()
			.then(({ data: l }) => live && setPreview({ id: versionId, url: resolveLink(l) }))
			.catch(() => undefined);
		return () => {
			live = false;
		};
	}, [getLink, id, isImage, versionId]);
	const setStatus = async (status: ResourceStatus, done: string) => {
		try {
			await update({ id, status }).unwrap();
			toastSuccess(done);
		} catch (e) {
			toastError(orgErrorMessage(e, "Couldn't change it."));
		}
	};
	if (mode === 'edit' && r) return <ResourceFormSheet categories={categories} resource={r} canManage onClose={() => setMode('view')} />;
	if (mode === 'replace' && r) return <ReplaceFileSheet resource={r} onClose={() => setMode('view')} />;
	if (mode === 'delete' && r) return <DeleteSheet resource={r} onCancel={() => setMode('view')} onDeleted={onClose} />;
	return (
		<Sheet visible onClose={onClose} title={r?.title ?? 'Resource'} maxHeight="95%">
			<View style={{ padding: 16, gap: 14 }}>
				{isLoading ? (
					<Skeleton style={{ height: 240 }} />
				) : isError || !r ? (
					<Text tone="secondary">This resource isn’t available any more.</Text>
				) : (
					<>
						<View style={{ flexDirection: 'row', gap: 12 }}>
							<TypeIcon type={r.file?.type} size="lg" />
							<View style={{ flex: 1, gap: 3 }}>
								<Text tone="secondary" size={13}>
									{[r.category?.name ?? 'Uncategorised', r.file?.type, r.file && fileSize(r.file.sizeBytes)].filter(Boolean).join(' · ')}
								</Text>
								<Text tone="tertiary" size={12}>
									{r.file?.fileName} · version {r.file?.version} · updated {shortDate(r.updatedAt)}
									{r.updatedBy ? ` by ${r.updatedBy.name}` : ''}
								</Text>
								<View style={{ flexDirection: 'row' }}>
									<StatusTag status={r.status} />
								</View>
							</View>
						</View>
						{r.description ? <Text size={14}>{r.description}</Text> : null}
						{isImage ? (
							preview && preview.id === versionId ? (
								<Image source={{ uri: preview.url }} accessibilityLabel={r.title} resizeMode="contain" style={{ width: '100%', height: 320, borderRadius: 8, backgroundColor: colors.background }} />
							) : (
								<Skeleton style={{ height: 320 }} />
							)
						) : r.file ? (
							<Text tone="secondary" size={13} style={{ padding: 10, borderRadius: 8, backgroundColor: colors.background }}>
								{r.file.preview === 'pdf' ? 'Tap Open to read the PDF.' : `${r.file.type} files open in their own app: use Download.`} Nothing is kept on your phone unless you save it.
							</Text>
						) : null}
						{r.file ? (
							<View style={{ flexDirection: 'row', gap: 8 }}>
								<Button title="Open" variant="outline" style={{ flex: 1 }} disabled={busy} onPress={() => void open(id)} />
								<Button title="Download" style={{ flex: 1 }} loading={busy} onPress={() => void open(id, { download: true })} />
							</View>
						) : null}
						{canManage ? (
							<View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
								<Button title="Edit details" size="sm" variant="outline" onPress={() => setMode('edit')} />
								<Button title="Replace file" size="sm" variant="outline" onPress={() => setMode('replace')} />
								{r.status === 'draft' ? <Button title="Publish" size="sm" variant="outline" loading={saving} onPress={() => void setStatus('published', `"${r.title}" is now visible to the team`)} /> : null}
								{r.status === 'published' ? <Button title="Unpublish" size="sm" variant="outline" loading={saving} onPress={() => void setStatus('draft', `"${r.title}" is hidden from the team`)} /> : null}
								{r.status === 'archived' ? (
									<Button title="Restore" size="sm" variant="outline" loading={saving} onPress={() => void setStatus('published', `"${r.title}" is back in the library`)} />
								) : (
									<Button title="Archive" size="sm" variant="outline" loading={saving} onPress={() => void setStatus('archived', `"${r.title}" archived`)} />
								)}
								{canDelete ? <Button title="Delete" size="sm" variant="ghost" onPress={() => setMode('delete')} /> : null}
							</View>
						) : null}
						{canManage && r.history?.length ? (
							<Card title="Versions">
								{r.history.map((v, i) => (
									<View key={v.id} style={{ flexDirection: 'row', alignItems: 'center', gap: 10, padding: 12, borderTopWidth: i ? 1 : 0, borderTopColor: colors.border }}>
										<Text weight="semibold" size={13} style={{ width: 30 }}>
											v{v.version}
										</Text>
										<View style={{ flex: 1 }}>
											<Text size={13} numberOfLines={1}>
												{v.fileName} <Text tone="tertiary" size={13}>· {fileSize(v.sizeBytes)}</Text>
											</Text>
											<Text tone="tertiary" size={12}>
												{[shortDate(v.uploadedAt), v.uploadedBy?.name, v.note].filter(Boolean).join(' · ')}
											</Text>
										</View>
										{v.current ? <Tag text="Current" tone="ok" /> : <Button title="Download" size="sm" variant="ghost" onPress={() => void open(id, { download: true, versionId: v.id })} />}
									</View>
								))}
							</Card>
						) : null}
					</>
				)}
			</View>
		</Sheet>
	);
}

/** Upload resources (one file or several, each its own resource), or change one's details. */
function ResourceFormSheet({ categories, resource, defaultCategoryId, canManage, onClose }: { categories: ResourceCategory[]; resource?: SalesResourceDetails; defaultCategoryId?: string; canManage: boolean; onClose: () => void }) {
	const { colors } = useTheme();
	const editing = Boolean(resource);
	const [picked, setPicked] = useState<PickedFile[]>([]);
	const [title, setTitle] = useState(resource?.title ?? '');
	const [description, setDescription] = useState(resource?.description ?? '');
	const [categoryId, setCategoryId] = useState(resource?.category?.id ?? defaultCategoryId ?? '');
	const [publish, setPublish] = useState(true);
	const [note, setNote] = useState('');
	const [errors, setErrors] = useState<Record<string, string>>({});
	const [create, { isLoading: creating }] = useCreateResourceMutation();
	const [update, { isLoading: updating }] = useUpdateResourceMutation();
	const [replace, { isLoading: replacing }] = useReplaceResourceFileMutation();
	const category = categories.find((c) => c.id === categoryId);
	const max = category?.maxDocuments ?? null;
	const room = max ? Math.max(0, max - (category?.documents ?? 0)) : MAX_UPLOAD_FILES;
	const replacing_ = !editing && max === 1 && category?.document ? category.document : null;
	const full = !editing && !replacing_ && Boolean(max) && room === 0;
	const cap = replacing_ ? 1 : Math.min(room, MAX_UPLOAD_FILES);
	const many = picked.length > 1;
	const add = async () => {
		const fs = await pickFiles(cap > 1);
		if (!fs.length) return;
		setErrors((e) => ({ ...e, file: '' }));
		const seen = new Set(picked.map((p) => p.key));
		const fresh = fs.filter((f) => !seen.has(f.key)).map((f) => ({ ...f, title: titleFromFile(f.name) }));
		const next = cap <= 1 ? fresh.slice(-1) : [...picked, ...fresh];
		if (next.length > cap) toastError(cap < MAX_UPLOAD_FILES ? `${category?.name} has room for ${cap} more; the rest were left out` : `Up to ${cap} files at a time; the rest were left out`);
		setPicked(next.slice(0, Math.max(1, cap)));
		if (fs.length === 1 && !title.trim()) setTitle(titleFromFile(fs[0]!.name));
	};
	const submit = async () => {
		const next: Record<string, string> = {};
		if (!editing && !picked.length) next.file = 'Choose a file';
		if (full) next.file = `${category?.name} is full`;
		if ((editing || (!many && !replacing_)) && title.trim().length < 2) next.title = 'Give it a title';
		if (many) for (const p of picked) if (p.title.trim().length < 2) next[p.key] = 'Give it a title';
		setErrors(next);
		if (Object.values(next).some(Boolean)) return toastError(Object.values(next).find(Boolean)!);
		try {
			if (editing && resource) {
				await update({ id: resource.id, title: title.trim(), description: description.trim() || null, categoryId: categoryId || null }).unwrap();
				toastSuccess('Details saved');
			} else if (replacing_) {
				const { data } = await replace({ id: replacing_.id, file: asUpload(picked[0]!), note: note.trim() || undefined }).unwrap();
				toastSuccess(`"${replacing_.title}" updated to version ${data.file?.version}`);
			} else {
				const fields = { description: description.trim() || undefined, categoryId: categoryId || undefined, status: publish ? ('published' as const) : ('draft' as const) };
				const { items } = await create(many ? { files: picked.map(asUpload), titles: picked.map((p) => p.title.trim()), ...fields } : { files: [asUpload(picked[0]!)], title: title.trim(), ...fields }).unwrap();
				const where = category ? ` to ${category.name}` : '';
				toastSuccess(items.length > 1 ? (publish ? `${items.length} documents added${where}` : `${items.length} documents saved as drafts`) : publish ? `"${items[0]!.title}" is in the library` : `"${items[0]!.title}" saved as a draft`);
			}
			onClose();
		} catch (e) {
			toastError(orgErrorMessage(e, "Couldn't save the resource."));
		}
	};
	const busy = creating || updating || replacing;
	return (
		<Sheet visible onClose={onClose} title={editing ? 'Edit details' : replacing_ ? `Replace the ${category?.name} document` : 'Upload resources'} maxHeight="95%">
			<View style={{ padding: 16, gap: 14 }}>
				<Select label="Category" options={[{ value: '', label: 'Uncategorised' }, ...categories.filter((c) => c.isActive || c.id === categoryId).map((c) => ({ value: c.id, label: c.maxDocuments ? `${c.name} (${c.documents} of ${c.maxDocuments})` : c.name }))]} value={categoryId} onChange={setCategoryId} />
				{replacing_ ? (
					<Text tone="secondary" size={13}>
						{category?.name} holds one document. The new file replaces “{replacing_.title}”; the old one stays in its history.
					</Text>
				) : null}
				{full ? (
					<Text size={13} style={{ color: colors.error }}>
						{category?.name} is full ({max} of {max}). Archive one to make room.
					</Text>
				) : null}
				{!editing ? (
					<>
						<Button title={picked.length ? (cap > 1 ? 'Add more files' : 'Change file') : cap > 1 ? 'Choose files' : 'Choose a file'} variant="outline" disabled={full} onPress={() => void add()} />
						{errors.file ? <Text tone="error" size={12}>{errors.file}</Text> : null}
						{picked.map((p) => (
							<View key={p.key} style={{ flexDirection: 'row', alignItems: 'flex-end', gap: 8 }}>
								<View style={{ flex: 1 }}>{many ? <Input label={`${p.name} · ${fileSize(p.size)}`} value={p.title} onChangeText={(v) => setPicked((now) => now.map((x) => (x.key === p.key ? { ...x, title: v } : x)))} error={errors[p.key]} /> : <Text size={13}>{`${p.name} · ${fileSize(p.size)}`}</Text>}</View>
								<Pressable onPress={() => setPicked((now) => now.filter((x) => x.key !== p.key))} accessibilityRole="button" accessibilityLabel={`Remove ${p.name}`} hitSlop={8} style={{ padding: 8 }}>
									<X size={18} color={colors.error} />
								</Pressable>
							</View>
						))}
					</>
				) : null}
				{editing || (!many && !replacing_) ? <Input label="Title" required value={title} onChangeText={setTitle} error={errors.title} placeholder="e.g. Koolboks Pricing, October 2026" /> : null}
				{replacing_ ? <Input label="What changed (optional)" value={note} onChangeText={setNote} placeholder="e.g. Updated terms from 1 November" /> : <TextArea label="Description" value={description} onChangeText={setDescription} placeholder="What it's for, when to use it" />}
				{!editing && !replacing_ && canManage ? (
					<View style={{ flexDirection: 'row' }}>
						<Chip on={publish} onPress={() => setPublish(!publish)} label="Publish now" />
					</View>
				) : null}
				<Button title={editing ? 'Save' : replacing_ ? 'Replace file' : many ? `Upload ${picked.length} files` : 'Upload'} loading={busy} disabled={Boolean(replacing_ && !canManage) || full} onPress={submit} />
			</View>
		</Sheet>
	);
}

function ReplaceFileSheet({ resource, onClose }: { resource: SalesResourceDetails; onClose: () => void }) {
	const [file, setFile] = useState<Omit<PickedFile, 'title'> | null>(null);
	const [note, setNote] = useState('');
	const [replace, { isLoading }] = useReplaceResourceFileMutation();
	const submit = async () => {
		if (!file) return toastError('Choose the new file');
		try {
			const { data } = await replace({ id: resource.id, file: asUpload(file), note: note.trim() || undefined }).unwrap();
			toastSuccess(`"${resource.title}" updated to version ${data.file?.version}`);
			onClose();
		} catch (e) {
			toastError(orgErrorMessage(e, "Couldn't replace the file."));
		}
	};
	return (
		<Sheet visible onClose={onClose} title={`Replace the file: ${resource.title}`}>
			<View style={{ padding: 16, gap: 14 }}>
				<Text tone="secondary" size={13}>
					The team gets the new file straight away. The old one stays in the version history.
				</Text>
				<Button title={file ? `${file.name} · ${fileSize(file.size)}` : 'Choose the new file'} variant="outline" onPress={() => void pickFiles(false).then((fs) => fs[0] && setFile(fs[0]))} />
				<Input label="What changed (optional)" value={note} onChangeText={setNote} placeholder="e.g. New prices from 1 November" />
				<Button title="Replace file" loading={isLoading} disabled={!file} onPress={submit} />
			</View>
		</Sheet>
	);
}

function DeleteSheet({ resource, onCancel, onDeleted }: { resource: SalesResourceDetails; onCancel: () => void; onDeleted: () => void }) {
	const [remove, { isLoading }] = useDeleteResourceMutation();
	const submit = async () => {
		try {
			await remove(resource.id).unwrap();
			toastSuccess(`"${resource.title}" deleted`);
			onDeleted();
		} catch (e) {
			toastError(orgErrorMessage(e, "Couldn't delete it."));
		}
	};
	return (
		<Sheet visible onClose={onCancel} title="Delete this resource?">
			<View style={{ padding: 16, gap: 14 }}>
				<Text size={14}>“{resource.title}” disappears from the library for everyone. Its files are kept for the audit trail. To hide it but keep it at hand, archive it instead.</Text>
				<View style={{ flexDirection: 'row', gap: 8 }}>
					<Button title="Keep it" variant="outline" style={{ flex: 1 }} onPress={onCancel} />
					<Button title="Delete" variant="danger" style={{ flex: 1 }} loading={isLoading} onPress={submit} />
				</View>
			</View>
		</Sheet>
	);
}

/** Add, rename and hide categories, and set how many documents each holds. */
function CategoriesSheet({ categories, onClose }: { categories: ResourceCategory[]; onClose: () => void }) {
	const { colors } = useTheme();
	const [name, setName] = useState('');
	const [limit, setLimit] = useState('');
	const [editing, setEditing] = useState<{ id: string; name: string } | null>(null);
	const [create, { isLoading: adding }] = useCreateResourceCategoryMutation();
	const [update] = useUpdateResourceCategoryMutation();
	const add = async () => {
		if (name.trim().length < 2) return toastError('Give the category a name');
		try {
			await create({ name: name.trim(), maxDocuments: limit ? Number(limit) : null }).unwrap();
			toastSuccess(`"${name.trim()}" added`);
			setName('');
			setLimit('');
		} catch (e) {
			toastError(orgErrorMessage(e, "Couldn't add the category."));
		}
	};
	const save = async (id: string, body: { name?: string; isActive?: boolean; maxDocuments?: number | null }, done: string) => {
		try {
			await update({ id, ...body }).unwrap();
			toastSuccess(done);
			setEditing(null);
		} catch (e) {
			toastError(orgErrorMessage(e, "Couldn't change the category."));
		}
	};
	return (
		<Sheet visible onClose={onClose} title="Categories" maxHeight="95%">
			<View style={{ padding: 16, gap: 14 }}>
				<Input label="New category" value={name} onChangeText={setName} placeholder="e.g. Training videos" />
				<Select label="Documents it holds" options={limitOptions} value={limit} onChange={setLimit} />
				<Button title="Add" loading={adding} onPress={add} />
				<Card>
					{categories.map((c, i) => (
						<View key={c.id} style={{ padding: 12, gap: 8, borderTopWidth: i ? 1 : 0, borderTopColor: colors.border, opacity: c.isActive ? 1 : 0.6 }}>
							{editing?.id === c.id ? (
								<>
									<Input label="Name" value={editing.name} onChangeText={(v) => setEditing({ id: c.id, name: v })} />
									<View style={{ flexDirection: 'row', gap: 8 }}>
										<Button title="Save" size="sm" onPress={() => void save(c.id, { name: editing.name.trim() }, 'Renamed')} />
										<Button title="Cancel" size="sm" variant="ghost" onPress={() => setEditing(null)} />
									</View>
								</>
							) : (
								<>
									<Text size={14}>{c.name}</Text>
									<Text tone="tertiary" size={12}>
										{c.maxDocuments ? `${c.documents} of ${c.maxDocuments} document${c.maxDocuments === 1 ? '' : 's'}` : `${c.resources} resource${c.resources === 1 ? '' : 's'}`}
										{c.isActive ? '' : ' · hidden'}
									</Text>
									<Select
										label="Documents it holds"
										options={limitOptions}
										value={c.maxDocuments ? String(c.maxDocuments) : ''}
										onChange={(v) => {
											const n = v ? Number(v) : null;
											if (n === c.maxDocuments) return;
											void save(c.id, { maxDocuments: n }, n ? `"${c.name}" holds ${limitLabel(n).toLowerCase()} now` : `"${c.name}" takes any number of documents`);
										}}
									/>
									<View style={{ flexDirection: 'row', gap: 8 }}>
										<Button title="Rename" size="sm" variant="ghost" onPress={() => setEditing({ id: c.id, name: c.name })} />
										<Button title={c.isActive ? 'Hide' : 'Show'} size="sm" variant="ghost" onPress={() => void save(c.id, { isActive: !c.isActive }, c.isActive ? `"${c.name}" hidden` : `"${c.name}" shown`)} />
									</View>
								</>
							)}
						</View>
					))}
				</Card>
				<Text tone="tertiary" size={12}>
					Hidden categories disappear from the filters; their resources stay in the library. Each category takes any number of documents unless you give it a limit. At one document (e.g. Order Safe), uploading replaces the current file and keeps the old one in its history.
				</Text>
			</View>
		</Sheet>
	);
}
