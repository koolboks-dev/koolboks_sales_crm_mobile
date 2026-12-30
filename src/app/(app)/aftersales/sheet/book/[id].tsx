import React, { useMemo, useState } from 'react';
import { Alert, View } from 'react-native';
import { Download } from 'lucide-react-native';
import { useLocalSearchParams } from 'expo-router';
import { usePrivilege } from '@/contexts/PrivilegeContext';
import { useApiError } from '@/hooks/useApiError';
import { useGetWorkbookQuery, useSaveWorkbookMutation } from '@/store/services/workbooksApi';
import { colWidth, extent, key, MIN_COLS, MIN_ROWS, type Book } from '@/utils/spreadsheet/model';
import { createEvaluator } from '@/utils/spreadsheet/formula';
import { displayValue } from '@/utils/spreadsheet/format';
import { apiErrorMessage, toastError } from '@/lib/toast';
import { shareFile, xlsxName } from '@/lib/spreadsheetFile';
import { writeCsv, writeXlsx } from '@/utils/spreadsheet/xlsx-io';
import { useTheme } from '@/theme/ThemeContext';
import Button from '@/components/ui/Button';
import Page, { PageHeading } from '@/components/shell/Page';
import { AccessRestricted } from '@/components/ui/StatePanel';
import { EmptyState } from '@/components/ui/kit';
import Skeleton from '@/components/ui/Skeleton';
import Text from '@/components/ui/Text';
import SpreadsheetGrid, { SheetTabs, colLetter, type GridCell } from '@/components/ui/SpreadsheetGrid';

/**
 * A spreadsheet from the Sheets home (web: the Excel editor at /aftersales/sheet/book/[id]): its sheets
 * as tabs, formulas worked out, and cells typed in (a value, or a formula starting with =). Each change
 * is saved. Download gives it as Excel or as a CSV of this sheet. Formatting cells stays on the web.
 */
export default function WorkbookScreen() {
	const { id } = useLocalSearchParams<{ id: string }>();
	const { canAccess } = usePrivilege();
	const canView = canAccess('jobSheet', 'view');
	const canEdit = canAccess('jobSheet', 'edit');
	const { data, isLoading, isError, error } = useGetWorkbookQuery(id ?? '', { skip: !id || !canView });
	useApiError(isError, error, "Couldn't open the spreadsheet.");
	const [save, { isLoading: saving }] = useSaveWorkbookMutation();
	// The book as edited here, and the version it was saved as (another save in between is a conflict).
	const [local, setLocal] = useState<{ book: Book; version: number } | null>(null);
	const [tab, setTab] = useState(0);
	const { colors } = useTheme();
	const [downloading, setDownloading] = useState(false);
	const wb = data?.data;
	const book = local?.book ?? wb?.book;
	const version = local?.version ?? wb?.version ?? 0;
	const evaluator = useMemo(() => (book ? createEvaluator(book) : null), [book]);
	if (!canView) return <AccessRestricted />;
	const sheet = book?.sheets[Math.min(tab, (book?.sheets.length ?? 1) - 1)];
	const ext = sheet ? extent(sheet) : { rows: -1, cols: -1 };
	// The used area plus room to type, as a spreadsheet opens (at least 100 rows, A to Z).
	const rows = Math.max(MIN_ROWS, ext.rows + 20);
	const cols = Math.max(MIN_COLS, ext.cols + 3);
	const sheetIndex = book && sheet ? book.sheets.indexOf(sheet) : 0;
	const columns = Array.from({ length: cols }, (_, c) => ({ id: String(c), label: colLetter(c), width: Math.max(80, Math.min(320, sheet ? colWidth(sheet, c) * 1.25 : 90)) }));
	const cell = (r: number, c: number): GridCell => {
		const x = sheet?.cells[key(r, c)];
		if (!x || !evaluator) return { text: '' };
		const st = x.style;
		return {
			text: displayValue(evaluator.value(sheetIndex, r, c), st),
			style: st ? { b: st.bold, i: st.italic, u: st.underline, s: st.strike, color: st.color, bg: st.fill, h: st.align } : undefined,
			link: Boolean(x.link),
		};
	};
	const download = () => {
		if (!book || !wb) return;
		const base = wb.name.replace(/\.(xlsx|xls|xlsm|csv)$/i, '');
		const go = async (kind: 'xlsx' | 'csv') => {
			setDownloading(true);
			try {
				if (kind === 'xlsx') await shareFile(xlsxName(wb.name), await writeXlsx(book));
				else await shareFile(`${base}${book.sheets.length > 1 ? ` - ${sheet?.name ?? ''}` : ''}.csv`, writeCsv(book, sheetIndex));
			} catch (e) {
				toastError(e instanceof Error ? e.message : "Couldn't make the file.");
			} finally {
				setDownloading(false);
			}
		};
		Alert.alert('Download', undefined, [
			{ text: 'Excel (.xlsx)', onPress: () => void go('xlsx') },
			{ text: 'CSV (this sheet)', onPress: () => void go('csv') },
			{ text: 'Cancel', style: 'cancel' },
		]);
	};
	const commit = async (r: number, c: number, raw: string) => {
		if (!book || !sheet || !wb) return;
		const k = key(r, c);
		const cells = { ...sheet.cells };
		const old = cells[k];
		if (raw === '' && !old?.style) delete cells[k];
		else cells[k] = { ...old, raw };
		const next: Book = { ...book, sheets: book.sheets.map((s) => (s === sheet ? { ...s, cells } : s)) };
		setLocal({ book: next, version });
		try {
			const r2 = await save({ id: wb.id, version, book: next }).unwrap();
			setLocal({ book: next, version: r2.data.version });
		} catch (e) {
			setLocal({ book, version });
			toastError(apiErrorMessage(e, "Couldn't save. Someone else may have changed it: open it again."));
		}
	};
	return (
		<Page scroll={false}>
			<PageHeading title={wb?.name ?? 'Spreadsheet'} subtitle={canEdit ? `Tap a cell, then tap it again to type a value or a formula (=SUM(A1:A5)).${saving ? ' Saving…' : ''}` : 'View only.'} right={book ? <Button title="Download" size="sm" variant="outline" icon={<Download size={14} color={colors.textPrimary} />} loading={downloading} onPress={download} /> : undefined} />
			{isError ? (
				<EmptyState title="The spreadsheet isn't available" message="It may have been deleted, or check your connection." />
			) : isLoading || !book || !sheet ? (
				<Skeleton style={{ flex: 1 }} />
			) : (
				<View style={{ flex: 1 }}>
					<SpreadsheetGrid
						columns={columns}
						rowCount={rows}
						rowKey={(r) => String(r)}
						cell={cell}
						editor={canEdit ? (r, c) => ({ kind: 'text', value: sheet.cells[key(r, c)]?.raw ?? '' }) : undefined}
						onCommit={commit}
						extraData={book}
					/>
					{book.sheets.length > 1 ? <SheetTabs tabs={book.sheets.map((s, i) => ({ value: String(i), label: s.name }))} value={String(sheetIndex)} onChange={(v) => setTab(Number(v))} /> : null}
				</View>
			)}
			{!canEdit && book ? (
				<Text tone="tertiary" size={12}>
					Your role can view spreadsheets, not change them.
				</Text>
			) : null}
		</Page>
	);
}
