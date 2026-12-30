// Forms (ported from ProPDF): the shapes the builder, the public page and the
// responses screen share, the starting templates, and small helpers. The API
// (src/modules/forms) checks the same rules.

import { moreProblem, noteKey, type QuestionExtras } from './surveyMore';

export type FormFieldType = 'text' | 'paragraph' | 'number' | 'date' | 'dropdown' | 'radio' | 'checkboxes' | 'image' | 'signature' | 'section' | 'cloze' | 'rating' | SurveyFieldType;
/** Only the Survey app makes these. */
export type SurveyFieldType = 'email' | 'multiselect' | 'slider' | 'sum' | 'ranking' | 'multitext' | 'matrix' | 'imagechoice' | 'file';
/** What a matrix question's cells are. */
export type MatrixCell = 'one' | 'many' | 'rating' | 'star' | 'dropdown' | 'text' | 'grid';

export interface ClozeVariable {
	key: string;
	label: string;
	type?: 'text' | 'number' | 'date';
	placeholder?: string;
}

export interface FormField {
	id: string;
	type: FormFieldType;
	label: string;
	required?: boolean;
	helpText?: string;
	placeholder?: string;
	/** dropdown, radio, checkboxes */
	options?: string[];
	/** dropdown, radio, checkboxes: an "Other" choice with a box to type their own answer (saved as the typed text). */
	allowOther?: boolean;
	/** section */
	sectionSubtitle?: string;
	/** section: what follows is on a new page (the Survey app). */
	newPage?: boolean;
	/** rating: 1 to 5, or 0 to 10; what the lowest and highest scores mean. */
	scale?: 5 | 10;
	low?: string;
	high?: string;
	look?: 'star';
	/** imagechoice: option → a picture of the survey's; many: pick any */
	images?: Record<string, string>;
	many?: boolean;
	/** slider */
	min?: number;
	max?: number;
	step?: number;
	/** sum: what the numbers add up to */
	total?: number;
	/** multitext, matrix */
	rows?: string[];
	/** matrix */
	columns?: string[];
	cell?: MatrixCell;
	/** cloze: a paragraph with {{key}} blanks */
	clozeTemplate?: string;
	clozeVariables?: ClozeVariable[];
	/** What a survey's question can also do. */
	more?: QuestionExtras;
}

export type FormAccent = 'orange' | 'emerald' | 'blue' | 'indigo' | 'purple' | 'amber' | 'rose' | 'slate';

export interface FormStyle {
	accentColor: FormAccent;
	backgroundGradient: 'none' | 'subtle-blue' | 'subtle-emerald' | 'subtle-purple' | 'subtle-amber' | 'mesh';
	density: 'compact' | 'normal' | 'spacious';
	bannerTitle?: string;
	/** A survey's theme of one's own. */
	fill?: string;
	page?: string;
	ink?: string;
	font?: string;
	corners?: number;
	shadow?: boolean;
	opacity?: number;
	large?: boolean;
	border?: { style: 'solid' | 'dashed' | 'dotted' | 'double'; color: string; width: number };
}

export interface FormSettings {
	/** "responder": the form asks for an email address and requires it. */
	collectEmails: 'none' | 'responder';
	showProgressBar: boolean;
	shuffleQuestions: boolean;
	/** Shown after submitting ("" = the default). */
	confirmationMessage: string;
	showSubmitAnother: boolean;
	/** Shown while it isn't accepting responses ("" = the default). */
	closedMessage: string;
	requiredByDefault: boolean;
	/** After Sales / Customer Success: each response also becomes a row on the Escalation sheet. */
	escalation: boolean;
}

export const DEFAULT_CONFIRMATION = 'Your response has been recorded.';
export const DEFAULT_CLOSED_MESSAGE = 'This form is no longer accepting responses.';
export const DEFAULT_STYLE: FormStyle = { accentColor: 'orange', backgroundGradient: 'none', density: 'normal', bannerTitle: '' };
export const DEFAULT_SETTINGS: FormSettings = {
	collectEmails: 'none',
	showProgressBar: false,
	shuffleQuestions: false,
	confirmationMessage: '',
	showSubmitAnother: true,
	closedMessage: '',
	requiredByDefault: false,
	escalation: false,
};

export const FIELD_TYPES: { type: FormFieldType; label: string; about: string }[] = [
	{ type: 'text', label: 'Short answer', about: 'A line of text' },
	{ type: 'paragraph', label: 'Paragraph', about: 'Longer text' },
	{ type: 'number', label: 'Number', about: 'A number' },
	{ type: 'date', label: 'Date', about: 'A day from a calendar' },
	{ type: 'radio', label: 'Multiple choice', about: 'Pick one' },
	{ type: 'checkboxes', label: 'Checkboxes', about: 'Pick any' },
	{ type: 'dropdown', label: 'Dropdown', about: 'Pick one from a list' },
	{ type: 'image', label: 'Photo', about: 'Take or upload a photo' },
	{ type: 'signature', label: 'Signature', about: 'Sign with a finger or mouse' },
	{ type: 'cloze', label: 'Fill in the blanks', about: 'A paragraph with blanks' },
	{ type: 'section', label: 'Section', about: 'A heading between questions' },
];
/** The Survey app's questions: the same, and a score. */
export const SURVEY_FIELD_TYPES: typeof FIELD_TYPES = [
	{ type: 'rating', label: 'Score', about: '1 to 5, or 0 to 10' },
	...FIELD_TYPES,
	{ type: 'email', label: 'Email', about: 'An email address' },
	{ type: 'multiselect', label: 'Dropdown (many)', about: 'Pick any from a list' },
	{ type: 'slider', label: 'Slider', about: 'A number on a line' },
	{ type: 'sum', label: 'Continuous sum', about: 'Numbers that add up to a total' },
	{ type: 'ranking', label: 'Ranking', about: 'Put the options in order' },
	{ type: 'imagechoice', label: 'Image selection', about: 'Pick a picture' },
	{ type: 'file', label: 'File upload', about: 'A document or photo' },
	{ type: 'multitext', label: 'Multiple textboxes', about: 'Several short answers' },
	{ type: 'matrix', label: 'Matrix', about: 'Rows answered against columns' },
];
export const FIELD_LABEL = Object.fromEntries(SURVEY_FIELD_TYPES.map((t) => [t.type, t.label])) as Record<FormFieldType, string>;
export const hasOptions = (t: FormFieldType) => t === 'dropdown' || t === 'radio' || t === 'checkboxes' || t === 'multiselect' || t === 'sum' || t === 'ranking' || t === 'imagechoice';
/** Whose options can end with "Other". */
export const mayHaveOther = (t: FormFieldType) => hasOptions(t) && t !== 'sum' && t !== 'ranking' && t !== 'imagechoice';
/** The cells whose columns are always 1 to 5. */
export const scoredCells = (c?: MatrixCell) => c === 'rating' || c === 'star';

/** The "Other" choice: its label, and the value the controls use for it (never saved). */
export const OTHER_LABEL = 'Other';
export const OTHER_VALUE = '__other__';

/** The accent colours: [fill, soft background, text on soft]. */
export const ACCENTS: Record<FormAccent, { label: string; fill: string; soft: string; text: string }> = {
	orange: { label: 'Koolboks orange', fill: '#F57E16', soft: '#FEF1E6', text: '#B85A0A' },
	emerald: { label: 'Green', fill: '#0E9F6E', soft: '#E6F6EF', text: '#047857' },
	blue: { label: 'Blue', fill: '#2563EB', soft: '#EAF1FE', text: '#1D4ED8' },
	indigo: { label: 'Indigo', fill: '#4F46E5', soft: '#EEF0FE', text: '#4338CA' },
	purple: { label: 'Purple', fill: '#7C3AED', soft: '#F1EAFE', text: '#6D28D9' },
	amber: { label: 'Amber', fill: '#D97706', soft: '#FEF5E6', text: '#B45309' },
	rose: { label: 'Rose', fill: '#E11D48', soft: '#FDECEF', text: '#BE123C' },
	slate: { label: 'Charcoal', fill: '#050711', soft: '#F1F3F5', text: '#050711' },
};

/** The scores a rating question offers. */
export const ratingScores = (f: FormField) => (f.scale === 10 ? [0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10] : [1, 2, 3, 4, 5]);

/** The questions page by page: a section marked newPage starts one (none: a single page). */
export const pagesOf = (fields: FormField[]): FormField[][] => {
	const pages: FormField[][] = [[]];
	for (const f of fields) {
		if (f.type === 'section' && f.newPage && pages[pages.length - 1].length) pages.push([]);
		pages[pages.length - 1].push(f);
	}
	return pages;
};

/**
 * "Would you recommend us?" answers (0 to 10) as one score, −100 to 100: the
 * share who gave 9 or 10, less the share who gave 6 or under.
 */
export const recommendScore = (scores: number[]) =>
	scores.length ? Math.round(((scores.filter((s) => s >= 9).length - scores.filter((s) => s <= 6).length) / scores.length) * 100) : null;

let seq = 0;
/** A new question's id: short, unique in the form. */
export const newFieldId = (type: FormFieldType) => `${type}-${Date.now().toString(36)}${(seq++).toString(36)}`;

/** A new question of a type, with sensible starting text. */
export const newField = (type: FormFieldType, required = false): FormField => {
	const id = newFieldId(type);
	if (type === 'rating') return { id, type, label: 'Untitled question', required, scale: 5 };
	if (type === 'slider') return { id, type, label: 'Untitled question', required, min: 0, max: 100, step: 1 };
	if (type === 'sum') return { id, type, label: 'Untitled question', required, options: ['Option 1', 'Option 2'], total: 100 };
	if (type === 'multitext') return { id, type, label: 'Untitled question', required, rows: ['Box 1', 'Box 2'] };
	if (type === 'matrix') return { id, type, label: 'Untitled question', required, cell: 'one', rows: ['Row 1', 'Row 2'], columns: ['Column 1', 'Column 2', 'Column 3'] };
	if (type === 'section') return { id, type, label: 'New section', sectionSubtitle: '' };
	if (type === 'cloze') return { id, type, label: 'Fill in the blanks', required, clozeTemplate: 'I, {{name}}, agree to the terms.', clozeVariables: [{ key: 'name', label: 'Name', type: 'text' }] };
	if (hasOptions(type)) return { id, type, label: 'Untitled question', required, options: ['Option 1', 'Option 2'] };
	return { id, type, label: 'Untitled question', required };
};

/** The blanks in a fill-in-the-blanks paragraph, in order ("{{name}}" → name). */
export const clozeKeys = (template: string) => [...new Set([...template.matchAll(/\{\{\s*([a-zA-Z0-9_]+)\s*\}\}/g)].map((m) => m[1]))];

/** The paragraph as text and blank parts, for showing it with inputs in place. */
export const clozeParts = (template: string): ({ text: string } | { key: string })[] => {
	const out: ({ text: string } | { key: string })[] = [];
	let last = 0;
	for (const m of template.matchAll(/\{\{\s*([a-zA-Z0-9_]+)\s*\}\}/g)) {
		if (m.index! > last) out.push({ text: template.slice(last, m.index) });
		out.push({ key: m[1] });
		last = m.index! + m[0].length;
	}
	if (last < template.length) out.push({ text: template.slice(last) });
	return out;
};

/** Keeps a cloze question's blanks in step with its paragraph (new ones added, removed ones dropped). */
export const syncCloze = (f: FormField): FormField => {
	const keys = clozeKeys(f.clozeTemplate ?? '');
	const known = new Map((f.clozeVariables ?? []).map((v) => [v.key, v]));
	return { ...f, clozeVariables: keys.map((key) => known.get(key) ?? { key, label: key.replace(/_/g, ' '), type: 'text' }) };
};

/** A matrix's, a sum's or several boxes' answer: by row. */
export type AnswerRecord = { [row: string]: string | number | string[] | { [column: string]: string } };
export type AnswerValue = string | string[] | AnswerRecord | undefined;
export type Answers = Record<string, AnswerValue>;

const filled = (v: unknown): boolean => (Array.isArray(v) ? v.length > 0 : typeof v === 'string' ? v.trim().length > 0 : v !== null && typeof v === 'object' ? Object.values(v).some(filled) : v != null);
export const isAnswered = filled;
const isRecord = (v: unknown): v is Record<string, unknown> => Boolean(v) && typeof v === 'object' && !Array.isArray(v);

/** What's wrong with the answers: question id → message (the API checks the same). */
export const answerProblems = (fields: FormField[], answers: Answers): Record<string, string> => {
	const out: Record<string, string> = {};
	for (const f of fields) {
		if (f.type === 'section') continue;
		if (f.type === 'cloze') {
			if (f.required && (f.clozeVariables ?? []).some((v) => !filled(answers[v.key]))) out[f.id] = 'Fill in every blank';
			continue;
		}
		const v = answers[f.id];
		if (!filled(v)) {
			if (f.required) out[f.id] = f.type === 'signature' ? 'Sign here' : f.type === 'image' ? 'Add a photo' : f.type === 'file' ? 'Add a file' : f.type === 'checkboxes' ? 'Pick at least one' : 'This question is required';
			continue;
		}
		if (f.type === 'number' && !Number.isFinite(Number(v))) out[f.id] = 'Enter a number';
		else if (f.type === 'email' && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(String(v).trim())) out[f.id] = 'Enter a valid email address';
		else if (f.type === 'sum' && Math.abs(Object.values(v as object).reduce((s: number, n) => s + (Number(n) || 0), 0) - (f.total ?? 100)) > 0.001) out[f.id] = `The numbers must add up to ${f.total ?? 100}`;
		else if (f.type === 'multitext' && f.required && isRecord(v) && (f.rows ?? []).some((r) => !filled(v[r]))) out[f.id] = 'Fill in every box';
		else if (f.type === 'matrix' && f.required && isRecord(v) && (f.rows ?? []).some((r) => !filled(v[r]))) out[f.id] = 'Answer each row';
		else if (f.type === 'date' && f.more?.time && !/T\d{2}:\d{2}$/.test(String(v))) out[f.id] = 'Pick the time';
		else {
			const own = moreProblem(f, v);
			if (own) out[f.id] = own;
		}
	}
	return out;
};

/** Problems in the builder before saving: question id → message. */
export const builderProblems = (fields: FormField[]): Record<string, string> => {
	const out: Record<string, string> = {};
	for (const f of fields) {
		if (f.type !== 'section' && !f.label.trim()) out[f.id] = 'Write the question';
		else if (hasOptions(f.type) && !f.more?.carry && !(f.options ?? []).some((o) => o.trim())) out[f.id] = 'Add at least one option';
		else if (f.allowOther && (f.options ?? []).some((o) => o.trim().toLowerCase() === OTHER_LABEL.toLowerCase())) out[f.id] = 'Remove the "Other" option you typed: the Other choice is already at the end';
		else if ((f.type === 'multitext' || f.type === 'matrix') && !(f.rows ?? []).some((r) => r.trim())) out[f.id] = 'Add at least one row';
		else if (f.type === 'matrix' && !scoredCells(f.cell) && !(f.columns ?? []).some((c) => c.trim())) out[f.id] = 'Add at least one column';
		else if (f.type === 'slider' && !(Number(f.max) > Number(f.min))) out[f.id] = 'The highest must be more than the lowest';
		else if (f.type === 'cloze' && !clozeKeys(f.clozeTemplate ?? '').length) out[f.id] = 'Put at least one {{blank}} in the paragraph';
	}
	return out;
};

/** Counts per option for a choice question (checkboxes count each pick). */
export const optionCounts = (field: FormField, answers: Answers[]) => {
	const options = field.options ?? [];
	const counts = new Map(options.map((o) => [o, 0]));
	if (field.allowOther) counts.set(OTHER_LABEL, 0);
	for (const a of answers) {
		const v = a[field.id];
		for (const x of Array.isArray(v) ? v : typeof v === 'string' && v ? [v] : []) {
			// Typed-in answers count together under "Other".
			const key = field.allowOther && !options.includes(x) ? OTHER_LABEL : x;
			counts.set(key, (counts.get(key) ?? 0) + 1);
		}
	}
	return { labels: [...counts.keys()], values: [...counts.values()] };
};

/** An answer as text, for lists ("Price; Service", "Signed", …), with what was said under it. */
export const answerText = (field: FormField, answers: Answers) => {
	const own = plainAnswer(field, answers);
	const note = field.more?.comment ? answers[noteKey(field.id)] : '';
	return typeof note === 'string' && note.trim() ? `${own ? `${own} ` : ''}(${field.more!.comment}: ${note.trim()})` : own;
};
const plainAnswer = (field: FormField, answers: Answers) => {
	if (field.type === 'cloze') return (field.clozeVariables ?? []).map((v) => `${v.label || v.key}: ${answers[v.key] ?? ''}`).join('; ');
	const v = answers[field.id];
	if (!filled(v)) return '';
	if (field.type === 'signature') return 'Signed';
	if (field.type === 'file') return 'File';
	if (field.type === 'image') return Array.isArray(v) ? `${v.length} photo${v.length === 1 ? '' : 's'}` : '1 photo';
	if (Array.isArray(v)) return field.type === 'ranking' ? v.map((x, i) => `${i + 1}. ${x}`).join('; ') : v.join('; ');
	if (isRecord(v))
		return (field.rows ?? field.options ?? Object.keys(v))
			.filter((k) => filled(v[k]))
			.map((k) => {
				const x = v[k];
				return `${k}: ${Array.isArray(x) ? x.join(', ') : isRecord(x) ? Object.entries(x).filter(([, t]) => filled(t)).map(([c, t]) => `${c} ${t}`).join(', ') : x}`;
			})
			.join('; ');
	return field.more?.time ? String(v).replace('T', ' ') : String(v);
};

// ------------------------------------------------------------------ templates

export interface FormTemplate {
	id: string;
	title: string;
	description: string;
	style: FormStyle;
	fields: FormField[];
}

const t = (id: string, title: string, description: string, accentColor: FormAccent, fields: FormField[]): FormTemplate => ({
	id,
	title,
	description,
	style: { ...DEFAULT_STYLE, accentColor },
	fields,
});

export const FORM_TEMPLATES: FormTemplate[] = [
	t('customer-feedback', 'Customer feedback', 'Tell us how we did. It takes two minutes.', 'orange', [
		{ id: 'cf-name', type: 'text', label: 'Your name', required: true },
		{ id: 'cf-phone', type: 'text', label: 'Phone number' },
		{ id: 'cf-product', type: 'dropdown', label: 'Which product do you have?', options: ['Koolboks freezer', 'Koolboks fridge', 'Solar kit'], allowOther: true, required: true },
		{ id: 'cf-rating', type: 'radio', label: 'How happy are you with it?', options: ['Very happy', 'Happy', 'Not sure', 'Unhappy'], required: true },
		{ id: 'cf-good', type: 'checkboxes', label: 'What do you like?', options: ['Keeps things cold', 'Saves money', 'Easy to pay', 'Good service'] },
		{ id: 'cf-comments', type: 'paragraph', label: 'Anything else?' },
	]),
	t('installation-check', 'Installation check', 'Filled in on site when a product is installed or checked.', 'blue', [
		{ id: 'ic-section', type: 'section', label: 'Customer', sectionSubtitle: 'Who and where' },
		{ id: 'ic-customer', type: 'text', label: 'Customer name', required: true },
		{ id: 'ic-address', type: 'paragraph', label: 'Address', required: true },
		{ id: 'ic-date', type: 'date', label: 'Date of visit', required: true },
		{ id: 'ic-section2', type: 'section', label: 'The product', sectionSubtitle: 'What you found' },
		{ id: 'ic-serial', type: 'text', label: 'Serial number', required: true },
		{ id: 'ic-state', type: 'radio', label: 'Condition', options: ['Working well', 'Needs attention', 'Not working'], required: true },
		{ id: 'ic-photo', type: 'image', label: 'Photo of the product', required: true },
		{ id: 'ic-notes', type: 'paragraph', label: 'Notes' },
		{ id: 'ic-sign', type: 'signature', label: "Customer's signature", required: true },
	]),
	t('delivery-acknowledgement', 'Delivery acknowledgement', 'The customer confirms they received their product in good condition.', 'emerald', [
		{
			id: 'da-statement',
			type: 'cloze',
			label: 'Statement',
			clozeTemplate: 'I, {{customer_name}}, confirm I received {{product}} on {{delivery_date}} in good condition.',
			clozeVariables: [
				{ key: 'customer_name', label: 'Customer name', type: 'text' },
				{ key: 'product', label: 'Product', type: 'text' },
				{ key: 'delivery_date', label: 'Delivery date', type: 'date' },
			],
			required: true,
		},
		{ id: 'da-photo', type: 'image', label: 'Photo of the delivered product' },
		{ id: 'da-sign', type: 'signature', label: 'Signature', required: true },
	]),
	t('refund-request', 'Refund request', 'Official customer refund application. Give accurate purchase details and the reason for the request.', 'indigo', [
		{ id: 'rr-section', type: 'section', label: 'Customer and purchase', sectionSubtitle: 'The customer and purchase details' },
		{ id: 'rr-name', type: 'text', label: "Customer's name", required: true },
		{ id: 'rr-address', type: 'paragraph', label: "Customer's address", required: true },
		{ id: 'rr-amount', type: 'number', label: 'Amount to refund (₦)', required: true },
		{ id: 'rr-paid', type: 'date', label: 'Date of payment', required: true },
		{ id: 'rr-product', type: 'text', label: 'Product', required: true },
		{ id: 'rr-reason', type: 'checkboxes', label: 'Reason for the refund', options: ['Faulty product', 'Wrong product', 'Late delivery', 'Changed my mind'], allowOther: true, required: true },
		{ id: 'rr-receipt', type: 'image', label: 'Photo of the receipt' },
		{ id: 'rr-sign', type: 'signature', label: "Applicant's signature", required: true },
	]),
	t('contact-information', 'Contact information', 'Please fill in your contact details.', 'emerald', [
		{ id: 'ci-name', type: 'text', label: 'Name', required: true },
		{ id: 'ci-email', type: 'text', label: 'Email', required: true },
		{ id: 'ci-phone', type: 'text', label: 'Phone number' },
		{ id: 'ci-address', type: 'paragraph', label: 'Address' },
		{ id: 'ci-comments', type: 'paragraph', label: 'Comments' },
	]),
	t('event-registration', 'Event registration', 'Register for the event and let us know who is coming.', 'purple', [
		{ id: 'er-name', type: 'text', label: 'Name', required: true },
		{ id: 'er-phone', type: 'text', label: 'Phone number', required: true },
		{ id: 'er-attend', type: 'radio', label: 'Can you attend?', options: ['Yes, I’ll be there', 'Sorry, can’t make it'], required: true },
		{ id: 'er-guests', type: 'number', label: 'How many people are you bringing?' },
		{ id: 'er-sessions', type: 'checkboxes', label: 'Which sessions?', options: ['Morning', 'Afternoon', 'Evening'] },
		{ id: 'er-notes', type: 'paragraph', label: 'Anything we should know?' },
	]),
];
