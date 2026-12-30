import React, { useEffect, useState } from 'react';
import { Linking, Pressable, ScrollView, View } from 'react-native';
import { router, type Href } from 'expo-router';
import { ExternalLink, FileUp, Link2, RefreshCw, Unlink } from 'lucide-react-native';
import { useCreateWorkbookMutation } from '@/store/services/workbooksApi';
import { useGetSheetTabsMutation, useImportJobsLinkMutation, useImportJobsMutation, useLinkSheetMutation, useUnlinkSheetMutation, type JobImportResult, type SheetStatus } from '@/store/services/aftersalesApi';
import { apiErrorMessage, toastError, toastSuccess } from '@/lib/toast';
import { pickSpreadsheet } from '@/lib/spreadsheetFile';
import { readBook } from '@/utils/spreadsheet/xlsx-io';
import { listGoogleSheets, type DriveFile } from '@/utils/google';
import { useGoogle } from '@/components/features/google/useGoogle';
import { useTheme } from '@/theme/ThemeContext';
import { Chip, SearchBox } from '@/components/ui/kit';
import Button from '@/components/ui/Button';
import Input from '@/components/ui/Input';
import Sheet from '@/components/ui/Sheet';
import Skeleton from '@/components/ui/Skeleton';
import Text from '@/components/ui/Text';
import { when } from './AfterSalesUi';

// The live jobs sheet's tools from the web (aftersales/ImportJobsModal and SheetSyncCard):
// add or update jobs from an Excel / CSV file or a Google Sheet link, and the Google Sheet the
// live sheet syncs with.

type Picked = { name: string; uri: string; mimeType: string; bytes: Uint8Array };

/**
 * Add jobs from a spreadsheet: rows with a CRM ID update that job, rows without one become new
 * jobs. Check first, then save; nothing is saved while a row has an error.
 */
export function ImportJobsSheet({ onClose }: { onClose: () => void }) {
	const { colors } = useTheme();
	const [file, setFile] = useState<Picked | null>(null);
	const [link, setLink] = useState('');
	const [source, setSource] = useState<'file' | 'link' | null>(null);
	const [result, setResult] = useState<JobImportResult | null>(null);
	const [notJobs, setNotJobs] = useState(false);
	const [run, { isLoading: fileBusy }] = useImportJobsMutation();
	const [runLink, { isLoading: linkBusy }] = useImportJobsLinkMutation();
	const [create, { isLoading: opening }] = useCreateWorkbookMutation();
	const isLoading = fileBusy || linkBusy;
	const isNotJobs = (e: unknown) => ((e as { data?: { errors?: { field?: string }[] } })?.data?.errors ?? []).some((x) => x.field === 'notJobs');
	const asFile = (f: Picked) => ({ uri: f.uri, name: f.name, type: f.mimeType }) as unknown as File;

	const pick = async () => {
		let f: Picked | null;
		try {
			f = await pickSpreadsheet();
		} catch (e) {
			return toastError(e instanceof Error ? e.message : "That file couldn't be opened.");
		}
		if (!f) return;
		setFile(f);
		setSource('file');
		setResult(null);
		setNotJobs(false);
		try {
			setResult(await run({ file: asFile(f), mode: 'preview' }).unwrap());
		} catch (e) {
			if (isNotJobs(e)) setNotJobs(true);
			else toastError(apiErrorMessage(e, "Couldn't read that file."));
		}
	};
	const previewLink = async () => {
		if (!/\/spreadsheets\/d\//.test(link)) return toastError('Paste a Google Sheets link (it contains /spreadsheets/d/…)');
		setSource('link');
		setFile(null);
		setResult(null);
		setNotJobs(false);
		try {
			setResult(await runLink({ url: link.trim(), mode: 'preview' }).unwrap());
		} catch (e) {
			if (isNotJobs(e)) setNotJobs(true);
			else toastError(apiErrorMessage(e, "Couldn't read that sheet."));
		}
	};
	const apply = async () => {
		if (!source) return;
		try {
			const r = source === 'file' && file ? await run({ file: asFile(file), mode: 'apply' }).unwrap() : await runLink({ url: link.trim(), mode: 'apply' }).unwrap();
			toastSuccess(`${r.summary.create} jobs added, ${r.summary.update} updated`);
			onClose();
		} catch (e) {
			const body = (e as { data?: JobImportResult })?.data;
			if (body?.rows) setResult(body);
			toastError(apiErrorMessage(e));
		}
	};
	/** Not a jobs list: keep it as a spreadsheet for the team instead. */
	const openAsWorkbook = async () => {
		if (!file) return;
		try {
			const r = await create({ name: file.name, book: await readBook(file.bytes) }).unwrap();
			onClose();
			router.push(`/aftersales/sheet/book/${r.data.id}` as Href);
		} catch (e) {
			toastError(e instanceof Error && !(e as { data?: unknown }).data ? `${file.name} couldn't be read as a spreadsheet.` : apiErrorMessage(e));
		}
	};
	const s = result?.summary;
	const changes = (s?.create ?? 0) + (s?.update ?? 0);
	const rows = (result?.rows ?? []).filter((r) => r.action !== 'unchanged');
	return (
		<Sheet visible onClose={onClose} title="Add jobs from a spreadsheet" maxHeight="92%">
			<ScrollView contentContainerStyle={{ padding: 16, gap: 12 }} keyboardShouldPersistTaps="handled">
				<Text tone="secondary" size={13}>
					Use the Maintenance Sheet’s headings (Status, Request ID, Contact, Phone…). A row with a CRM ID updates that job; a row without one is added as a new job. Download the jobs first to edit them in Excel and upload them back.
				</Text>
				<Button title={file ? `Change file (${file.name})` : 'Pick an Excel or CSV file'} variant="outline" icon={<FileUp size={16} color={colors.textPrimary} />} loading={fileBusy && !result} onPress={() => void pick()} />
				<Input label="Or paste a Google Sheets link" value={link} onChangeText={setLink} placeholder="https://docs.google.com/spreadsheets/d/…" autoCapitalize="none" autoCorrect={false} />
				<Text tone="tertiary" size={12}>
					Read with your connected Google account (Connect Google on the Sheets page).
				</Text>
				<Button title="Read the sheet" variant="outline" loading={linkBusy && !result} disabled={!link.trim()} onPress={() => void previewLink()} />
				{notJobs ? (
					<View style={{ gap: 8, padding: 12, borderRadius: 10, borderWidth: 1, borderColor: colors.brandOrange, backgroundColor: colors.brandOrangeSoft }}>
						<Text size={13}>
							<Text weight="semibold" size={13}>
								This spreadsheet isn’t a list of jobs
							</Text>{' '}
							(it has no Contact or CRM ID column), so it can’t be added as jobs.
							{source === 'file' ? ' You can open it as a spreadsheet instead: every sheet, formula and format, saved for the team.' : ' Open it in Google from the Sheets page instead.'}
						</Text>
						{source === 'file' && file ? <Button title="Open as a spreadsheet" size="sm" loading={opening} onPress={() => void openAsWorkbook()} /> : null}
					</View>
				) : null}
				{s ? (
					<View style={{ gap: 8 }}>
						<Text size={14}>
							{s.rows} rows: <Text weight="semibold">{s.create}</Text> new, <Text weight="semibold">{s.update}</Text> changed, {s.unchanged} unchanged
							{s.invalid ? <Text style={{ color: colors.error }} weight="semibold">{`, ${s.invalid} with errors`}</Text> : null}.
						</Text>
						<View style={{ borderWidth: 1, borderColor: colors.border, borderRadius: 10 }}>
							{rows.slice(0, 200).map((r, i) => (
								<View key={r.rowNumber} style={{ flexDirection: 'row', gap: 10, padding: 10, borderTopWidth: i ? 1 : 0, borderTopColor: colors.border }}>
									<Text tone="tertiary" size={12} style={{ width: 44 }}>
										Row {r.rowNumber}
									</Text>
									<Text size={13} style={{ flex: 1, color: r.action === 'error' ? colors.error : colors.textSecondary }}>
										{r.action === 'create' ? 'New job' : r.action === 'update' ? `${r.job}: ${r.changes?.join(', ')}` : r.message}
									</Text>
								</View>
							))}
							{rows.length > 200 ? (
								<Text tone="tertiary" size={12} style={{ padding: 10 }}>
									And {rows.length - 200} more rows.
								</Text>
							) : null}
						</View>
					</View>
				) : null}
				<Button title={changes ? `Save ${changes} ${changes === 1 ? 'job' : 'jobs'}` : 'Save'} onPress={() => void apply()} loading={isLoading && Boolean(result)} disabled={!result || Boolean(s?.invalid) || changes === 0} />
			</ScrollView>
		</Sheet>
	);
}

/** Pick the Google Sheet (from your Drive, or by link) and its tab; the live sheet then syncs with it. */
function LinkSheet({ token, onClose }: { token: () => Promise<string>; onClose: () => void }) {
	const [search, setSearch] = useState('');
	const [files, setFiles] = useState<DriveFile[] | null>(null);
	const [link, setLink] = useState('');
	const [picked, setPicked] = useState<{ spreadsheetId: string; name: string; tabs: { title: string; rows: number | null }[] } | null>(null);
	const [tab, setTab] = useState('');
	const [getTabs, { isLoading: reading }] = useGetSheetTabsMutation();
	const [save, { isLoading: saving }] = useLinkSheetMutation();
	useEffect(() => {
		let cancelled = false;
		const t = setTimeout(async () => {
			try {
				const r = await listGoogleSheets(await token(), search.trim() || undefined);
				if (!cancelled) setFiles(r);
			} catch (e) {
				if (!cancelled) {
					setFiles([]);
					toastError(e instanceof Error ? e.message : "Your Drive couldn't be read");
				}
			}
		}, 300);
		return () => {
			cancelled = true;
			clearTimeout(t);
		};
	}, [search, token]);
	const choose = async (idOrUrl: string) => {
		try {
			const r = (await getTabs(idOrUrl).unwrap()).data;
			setPicked(r);
			setTab(r.tabs.find((t) => /spooling/i.test(t.title))?.title ?? r.tabs[0]?.title ?? '');
		} catch (e) {
			toastError(apiErrorMessage(e, "That sheet couldn't be opened with your Google account."));
		}
	};
	const confirm = async () => {
		if (!picked || !tab) return;
		try {
			await save({ spreadsheetId: picked.spreadsheetId, tab }).unwrap();
			toastSuccess(`Linked to ${picked.name} › ${tab}. Tap Sync now to bring the jobs in.`);
			onClose();
		} catch (e) {
			toastError(apiErrorMessage(e, "The sheet couldn't be linked."));
		}
	};
	return (
		<Sheet visible onClose={onClose} title={picked ? `Which tab of “${picked.name}”?` : 'Choose the Google Sheet'} maxHeight="92%">
			<ScrollView contentContainerStyle={{ padding: 16, gap: 12 }} keyboardShouldPersistTaps="handled">
				{picked ? (
					<>
						<Text tone="tertiary" size={13}>
							Jobs are read from and written to this tab. The CRM adds its own columns (CRM ID and the visit records) to the right if they aren’t there.
						</Text>
						<View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
							{picked.tabs.map((t) => (
								<Chip key={t.title} on={tab === t.title} onPress={() => setTab(t.title)} label={t.rows != null ? `${t.title} · ${t.rows.toLocaleString('en-NG')} rows` : t.title} />
							))}
						</View>
						<View style={{ flexDirection: 'row', gap: 8 }}>
							<Button title="Back" variant="outline" onPress={() => setPicked(null)} style={{ flex: 1 }} />
							<Button title="Sync with this tab" onPress={() => void confirm()} loading={saving} disabled={!tab} style={{ flex: 1 }} />
						</View>
					</>
				) : (
					<>
						<Input label="The Google Sheet's link" value={link} onChangeText={setLink} placeholder="https://docs.google.com/spreadsheets/d/…" autoCapitalize="none" autoCorrect={false} />
						<Button title="Open" variant="outline" onPress={() => link.trim() && void choose(link.trim())} loading={reading} disabled={!link.trim()} />
						<Text weight="medium" size={13} tone="secondary">
							Or pick from your Google Drive
						</Text>
						<SearchBox value={search} onChangeText={setSearch} placeholder="Search your sheets" />
						{files === null ? (
							<Skeleton style={{ height: 120 }} />
						) : files.length === 0 ? (
							<Text tone="tertiary" size={13} style={{ textAlign: 'center', paddingVertical: 16 }}>
								No Google Sheets found.
							</Text>
						) : (
							files.map((f) => (
								<Pressable key={f.id} onPress={() => void choose(f.id)} disabled={reading} accessibilityRole="button" style={{ flexDirection: 'row', alignItems: 'center', gap: 10, paddingVertical: 8 }}>
									<View style={{ width: 24, height: 24, borderRadius: 4, backgroundColor: '#0f9d58', alignItems: 'center', justifyContent: 'center' }}>
										<Text size={11} weight="bold" style={{ color: '#fff' }}>
											S
										</Text>
									</View>
									<View style={{ flex: 1 }}>
										<Text size={14} numberOfLines={1}>
											{f.name}
										</Text>
										<Text tone="tertiary" size={12}>
											{f.owner ? `${f.owner} · ` : ''}changed {when(f.modifiedTime)}
										</Text>
									</View>
								</Pressable>
							))
						)}
					</>
				)}
			</ScrollView>
		</Sheet>
	);
}

/**
 * The live sheet's Google connection (web: SheetSyncCard): which Google Sheet it syncs with and
 * through whose Google account, when it last synced, Sync now; or the steps to connect.
 */
export function SheetSyncSheet({ status, canEdit, syncing, onSync, onClose }: { status: SheetStatus; canEdit: boolean; syncing: boolean; onSync: () => void; onClose: () => void }) {
	const { colors } = useTheme();
	const g = useGoogle();
	const [linking, setLinking] = useState(false);
	const [unlink, { isLoading: unlinking }] = useUnlinkSheetMutation();
	const linked = status.mode === 'account';
	const serviceOk = status.mode === 'service' && status.configured && !status.keyProblem;
	const ok = (linked || serviceOk) && !status.lastError;
	const stop = async () => {
		try {
			await unlink().unwrap();
			toastSuccess('The live sheet no longer syncs with that Google Sheet');
		} catch (e) {
			toastError(apiErrorMessage(e));
		}
	};
	if (linking) return <LinkSheet token={g.token} onClose={() => setLinking(false)} />;
	return (
		<Sheet visible onClose={onClose} title="Google Sheets sync">
			<View style={{ padding: 16, gap: 12 }}>
				<View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
					<View style={{ width: 8, height: 8, borderRadius: 4, backgroundColor: ok ? colors.success : linked || serviceOk ? colors.warning : colors.textTertiary }} />
					<Text weight="semibold" size={14} style={{ flex: 1 }}>
						{linked ? `Synced with “${status.spreadsheetName ?? 'Google Sheet'}” › ${status.tab}` : serviceOk ? `Synced with the Google Sheet › ${status.tab}` : 'The live sheet isn’t linked to a Google Sheet yet'}
					</Text>
				</View>
				<Text tone="secondary" size={13}>
					{linked || serviceOk
						? `${linked ? `Through ${status.linkedBy?.name ?? 'a team member'}'s Google account · ` : ''}every ${Math.round(status.intervalSeconds / 60) || 1} min · last sync ${when(status.lastPushAt)}${status.rowsInSheet != null ? ` · ${status.rowsInSheet.toLocaleString('en-NG')} rows` : ''}${status.waitingToPush ? ` · ${status.waitingToPush} change${status.waitingToPush === 1 ? '' : 's'} waiting` : ''}`
						: 'Connect your Google account, then choose the Maintenance Sheet. Jobs then go both ways every minute.'}
				</Text>
				{status.lastError ? (
					<Text size={13} style={{ color: colors.error }}>
						Last try failed ({when(status.lastErrorAt)}): {status.lastError}
					</Text>
				) : null}
				<View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
					{status.spreadsheetUrl && (linked || serviceOk) ? <Button title="Open in Google" size="sm" variant="outline" icon={<ExternalLink size={14} color={colors.textPrimary} />} onPress={() => void Linking.openURL(status.spreadsheetUrl!)} /> : null}
					{canEdit && (linked || serviceOk) ? <Button title="Sync now" size="sm" icon={<RefreshCw size={14} color="#fff" />} loading={syncing} onPress={onSync} /> : null}
				</View>
				{canEdit ? (
					!g.connected ? (
						<View style={{ gap: 8, paddingTop: 4 }}>
							<Text tone="secondary" size={13}>
								{linked ? 'Connect your Google account to change which sheet the live sheet syncs with.' : 'Step 1: connect your Google account (the one that can edit the Maintenance Sheet). It opens in the browser; come back here when it’s done.'}
							</Text>
							{g.configured ? <Button title="Connect Google" variant="outline" onPress={() => void g.connect()} /> : <Text tone="tertiary" size={12}>Google isn’t set up on the server yet. Ask an admin to add the Google settings.</Text>}
						</View>
					) : (
						<View style={{ gap: 8, paddingTop: 4 }}>
							<View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
								<Button title={linked || serviceOk ? 'Change Google Sheet' : 'Step 2: choose the Google Sheet'} size="sm" variant={linked || serviceOk ? 'outline' : 'primary'} icon={<Link2 size={14} color={linked || serviceOk ? colors.textPrimary : '#fff'} />} onPress={() => setLinking(true)} />
								{linked ? <Button title="Stop syncing" size="sm" variant="ghost" icon={<Unlink size={14} color={colors.textPrimary} />} loading={unlinking} onPress={() => void stop()} /> : null}
							</View>
							<Text tone="tertiary" size={12}>
								You’re connected as {g.account?.email ?? 'your Google account'}
							</Text>
						</View>
					)
				) : null}
			</View>
		</Sheet>
	);
}
