import React, { useEffect, useState } from 'react';
import { Alert, Linking, Pressable, ScrollView, View } from 'react-native';
import { router, type Href } from 'expo-router';
import { ChevronRight, FileSpreadsheet, FolderOpen, Plus, Radio } from 'lucide-react-native';
import { usePrivilege } from '@/contexts/PrivilegeContext';
import { WEB_URL } from '@/config';
import { useGetSheetStatusQuery } from '@/store/services/aftersalesApi';
import { useCreateWorkbookMutation, useDeleteWorkbookMutation, useGetWorkbooksQuery, useLazyGetWorkbookQuery, useSaveWorkbookMutation, type WorkbookSummary } from '@/store/services/workbooksApi';
import { readBook, writeXlsx } from '@/utils/spreadsheet/xlsx-io';
import { createGoogleFile, downloadDriveFile, editUrl, listGoogleSheets, type DriveFile } from '@/utils/google';
import { pickSpreadsheet, shareFile, xlsxName } from '@/lib/spreadsheetFile';
import { useGoogle } from '@/components/features/google/useGoogle';
import Button from '@/components/ui/Button';
import Input from '@/components/ui/Input';
import Sheet from '@/components/ui/Sheet';
import { emptyBook, type Book } from '@/utils/spreadsheet/model';
import { SHEET_TEMPLATES } from '@/utils/spreadsheet/templates';
import { apiErrorMessage, toastError, toastSuccess } from '@/lib/toast';
import { useTheme } from '@/theme/ThemeContext';
import Page, { PageHeading } from '@/components/shell/Page';
import { AccessRestricted } from '@/components/ui/StatePanel';
import { Card, EmptyState, ListRow, SearchBox, Segmented } from '@/components/ui/kit';
import Skeleton from '@/components/ui/Skeleton';
import Text from '@/components/ui/Text';
import { SHEET } from '@/components/ui/SpreadsheetGrid';
import { when } from '@/components/features/aftersales/AfterSalesUi';

/**
 * Live sheet (web: app/aftersales/sheet, the Sheets home): the live jobs sheet first, a new
 * spreadsheet (blank, from a template, or from an Excel / CSV file), the team's spreadsheets
 * (open, rename, download, delete), and the person's Google Sheets when Google is connected.
 */
export default function SheetsHome() {
	const { colors } = useTheme();
	const { canAccess } = usePrivilege();
	const canView = canAccess('jobSheet', 'view');
	const canEdit = canAccess('jobSheet', 'edit');
	const canDelete = canAccess('jobSheet', 'delete') || canEdit;
	const [query, setQuery] = useState('');
	const [sort, setSort] = useState<'recent' | 'name'>('recent');
	const books = useGetWorkbooksQuery({ sort }, { skip: !canView });
	const status = useGetSheetStatusQuery(undefined, { skip: !canView, pollingInterval: 60_000 }).data?.data;
	const [create, { isLoading: creating, originalArgs: creatingArgs }] = useCreateWorkbookMutation();
	const [remove] = useDeleteWorkbookMutation();
	const [getBook] = useLazyGetWorkbookQuery();
	const [rename, { isLoading: renamingBusy }] = useSaveWorkbookMutation();
	const [renaming, setRenaming] = useState<{ book: WorkbookSummary; name: string } | null>(null);
	const [busy, setBusy] = useState<string | null>(null);
	const g = useGoogle();
	const [drive, setDrive] = useState<DriveFile[] | null>(null);
	const { token, connected } = g;
	// The person's Google Sheets, when they've connected Google.
	useEffect(() => {
		if (!connected || !canView) return;
		let cancelled = false;
		const t = setTimeout(async () => {
			try {
				const files = await listGoogleSheets(await token(), query.trim() || undefined);
				if (!cancelled) setDrive(files);
			} catch {
				if (!cancelled) setDrive([]);
			}
		}, 300);
		return () => {
			cancelled = true;
			clearTimeout(t);
		};
	}, [connected, token, query, canView]);
	if (!canView) return <AccessRestricted />;
	const live = status && (status.mode === 'account' || (status.configured && !status.keyProblem));
	const needle = query.trim().toLowerCase();
	const list = (books.data?.data ?? []).filter((b) => !needle || b.name.toLowerCase().includes(needle));
	const start = async (name: string, book: Book) => {
		try {
			const r = await create({ name, book }).unwrap();
			router.push(`/aftersales/sheet/book/${r.data.id}` as Href);
		} catch (e) {
			toastError(apiErrorMessage(e));
		}
	};
	/** Any spreadsheet, whatever its columns: read here and kept for the team. */
	const openBytes = async (name: string, bytes: Uint8Array) => {
		try {
			const book = await readBook(bytes);
			await start(name, book);
		} catch {
			toastError(`${name} couldn't be read as a spreadsheet.`);
		}
	};
	const openFile = async () => {
		try {
			const f = await pickSpreadsheet();
			if (!f) return;
			setBusy('file');
			await openBytes(f.name, f.bytes);
		} catch (e) {
			toastError(e instanceof Error ? e.message : "That file couldn't be opened.");
		} finally {
			setBusy(null);
		}
	};
	const download = async (b: WorkbookSummary) => {
		setBusy(b.id);
		try {
			const full = (await getBook(b.id).unwrap()).data;
			await shareFile(xlsxName(b.name), await writeXlsx(full.book));
		} catch (e) {
			toastError(e instanceof Error && e.message ? e.message : apiErrorMessage(e));
		} finally {
			setBusy(null);
		}
	};
	const saveName = async () => {
		if (!renaming || !renaming.name.trim()) return;
		try {
			await rename({ id: renaming.book.id, version: renaming.book.version, name: renaming.name.trim() }).unwrap();
			toastSuccess('Renamed');
			setRenaming(null);
		} catch (e) {
			toastError(apiErrorMessage(e));
		}
	};
	/** A Google Sheet copied into the CRM's own spreadsheet editor. */
	const copyFromDrive = async (f: DriveFile) => {
		setBusy(f.id);
		try {
			await openBytes(/\.(xlsx|xls|csv)$/i.test(f.name) ? f.name : `${f.name}.xlsx`, await downloadDriveFile(await token(), f));
		} catch (e) {
			toastError(e instanceof Error ? e.message : "That sheet couldn't be copied");
		} finally {
			setBusy(null);
		}
	};
	const newGoogleSheet = async () => {
		setBusy('google');
		try {
			const f = await createGoogleFile(await token(), 'sheet', 'Untitled spreadsheet');
			void Linking.openURL(editUrl(f));
		} catch (e) {
			toastError(e instanceof Error ? e.message : "The Google Sheet couldn't be created");
		} finally {
			setBusy(null);
		}
	};
	const driveMenu = (f: DriveFile) =>
		Alert.alert(f.name, 'Google Sheet', [
			{ text: 'Open in Google Sheets', onPress: () => void Linking.openURL(editUrl(f)) },
			...(canEdit ? [{ text: 'Copy into the CRM', onPress: () => void copyFromDrive(f) }] : []),
			{ text: 'Cancel', style: 'cancel' as const },
		]);
	const menu = (b: WorkbookSummary) =>
		Alert.alert(b.name, undefined, [
			{ text: 'Open', onPress: () => router.push(`/aftersales/sheet/book/${b.id}` as Href) },
			...(canEdit ? [{ text: 'Rename', onPress: () => setRenaming({ book: b, name: b.name }) }] : []),
			{ text: 'Download (.xlsx)', onPress: () => void download(b) },
			...(WEB_URL ? [{ text: 'Open on the web', onPress: () => void Linking.openURL(`${WEB_URL}/aftersales/sheet/book/${b.id}`) }] : []),
			...(canDelete
				? [
						{
							text: 'Delete',
							style: 'destructive' as const,
							onPress: () =>
								Alert.alert('Delete spreadsheet', `Delete "${b.name}"? It goes for everyone.`, [
									{ text: 'Keep', style: 'cancel' },
									{
										text: 'Delete',
										style: 'destructive',
										onPress: () =>
											void remove(b.id)
												.unwrap()
												.then(() => toastSuccess(`"${b.name}" deleted`))
												.catch((e: unknown) => toastError(apiErrorMessage(e))),
									},
								]),
						},
					]
				: []),
			{ text: 'Cancel', style: 'cancel' as const },
		]);
	return (
		<Page>
			<PageHeading title="Sheets" subtitle="The live jobs sheet and the team's spreadsheets." />
			<View style={{ gap: 14 }}>
				<SearchBox value={query} onChangeText={setQuery} placeholder="Search spreadsheets" />
				{/* The live jobs sheet, always first */}
				<Pressable onPress={() => router.push('/aftersales/sheet/jobs' as Href)} accessibilityRole="button" style={{ flexDirection: 'row', alignItems: 'center', gap: 12, padding: 14, borderRadius: 12, borderWidth: 1, borderColor: colors.border, backgroundColor: colors.surface }}>
					<View style={{ width: 42, height: 42, borderRadius: 10, backgroundColor: '#0f9d58', alignItems: 'center', justifyContent: 'center' }}>
						<FileSpreadsheet size={22} color="#fff" />
					</View>
					<View style={{ flex: 1, gap: 2 }}>
						<Text weight="semibold">Maintenance jobs (live)</Text>
						<View style={{ flexDirection: 'row', alignItems: 'center', gap: 5 }}>
							{live ? <Radio size={12} color={colors.success} /> : null}
							<Text tone="tertiary" size={12} numberOfLines={1} style={{ flex: 1 }}>
								{live ? `Live with Google Sheets${status?.lastPullAt ? ` · synced ${when(status.lastPullAt)}` : ''}` : 'Every job, edited like a spreadsheet'}
							</Text>
						</View>
					</View>
					<ChevronRight size={18} color={colors.textTertiary} />
				</Pressable>
				{canEdit ? (
					<View style={{ gap: 8 }}>
						<Text weight="semibold">Start a new spreadsheet</Text>
						<ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 10 }}>
							{[{ id: 'blank', name: 'Blank spreadsheet', fileName: 'Untitled spreadsheet.xlsx', accent: SHEET.headText, build: emptyBook }, ...SHEET_TEMPLATES].map((t) => {
								const busy = creating && creatingArgs?.name === t.fileName;
								return (
									<Pressable key={t.id} onPress={() => void start(t.fileName, t.build())} disabled={creating} accessibilityRole="button" accessibilityLabel={t.name} style={{ width: 118, gap: 6, opacity: creating && !busy ? 0.5 : 1 }}>
										<View style={{ height: 88, borderRadius: 10, borderWidth: 1, borderColor: SHEET.line, backgroundColor: SHEET.bg, alignItems: 'center', justifyContent: 'center', borderTopWidth: 4, borderTopColor: t.accent }}>
											{t.id === 'blank' ? <Plus size={30} color={t.accent} /> : <FileSpreadsheet size={28} color={t.accent} />}
										</View>
										<Text size={12} weight="medium" numberOfLines={1}>
											{busy ? 'Creating…' : t.name}
										</Text>
									</Pressable>
								);
							})}
						</ScrollView>
						<View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
							<Button title="Open a file" size="sm" variant="outline" icon={<FolderOpen size={14} color={colors.textPrimary} />} loading={busy === 'file'} onPress={() => void openFile()} />
							{connected ? <Button title="New Google Sheet" size="sm" variant="outline" icon={<Plus size={14} color={colors.textPrimary} />} loading={busy === 'google'} onPress={() => void newGoogleSheet()} /> : null}
						</View>
					</View>
				) : null}
				<Card title="Spreadsheets" aside={<Segmented label="Sort" size="sm" value={sort} onChange={setSort} options={[{ value: 'recent', label: 'Recent' }, { value: 'name', label: 'A–Z' }]} />}>
					{books.isLoading ? (
						[0, 1, 2].map((i) => <Skeleton key={i} style={{ height: 52, marginBottom: 8 }} />)
					) : list.length === 0 ? (
						<EmptyState icon={FileSpreadsheet} title={needle ? 'No spreadsheets match' : 'No spreadsheets yet'} message={needle ? 'Try another name.' : canEdit ? 'Start one above.' : 'Spreadsheets the team makes show here.'} />
					) : (
						list.map((b, i) => <ListRow key={b.id} last={i === list.length - 1} title={b.name} subtitle={busy === b.id ? 'Working…' : `${b.updatedBy?.name ?? b.createdBy?.name ?? '—'} · ${when(b.updatedAt)}`} onPress={() => menu(b)} />)
					)}
				</Card>
				{connected ? (
					<Card title="Google Sheets">
						{drive === null ? (
							<Skeleton style={{ height: 52 }} />
						) : drive.length === 0 ? (
							<EmptyState icon={FileSpreadsheet} title={needle ? 'No Google Sheets match' : 'No Google Sheets'} message={`In ${g.account?.email ?? 'your Google account'}.`} />
						) : (
							drive.map((f, i) => <ListRow key={f.id} last={i === drive.length - 1} title={f.name} subtitle={busy === f.id ? 'Copying…' : `${f.owner ?? 'Google Drive'} · ${when(f.modifiedTime)}`} onPress={() => driveMenu(f)} />)
						)}
					</Card>
				) : g.configured ? (
					<Pressable onPress={() => void g.connect()} accessibilityRole="button" style={{ padding: 14, borderRadius: 12, borderWidth: 1, borderStyle: 'dashed', borderColor: colors.borderStrong, gap: 2 }}>
						<Text weight="semibold">Connect Google</Text>
						<Text tone="tertiary" size={12}>
							See your Google Sheets here, open them, or copy one into the CRM.
						</Text>
					</Pressable>
				) : null}
			</View>
			<Sheet visible={Boolean(renaming)} onClose={() => setRenaming(null)} title="Rename">
				<View style={{ padding: 16, gap: 12 }}>
					<Input label="Name" value={renaming?.name ?? ''} onChangeText={(name) => setRenaming((r) => r && { ...r, name })} autoFocus onSubmitEditing={() => void saveName()} />
					<Button title="Save" onPress={() => void saveName()} loading={renamingBusy} disabled={!renaming?.name.trim()} />
				</View>
			</Sheet>
		</Page>
	);
}
