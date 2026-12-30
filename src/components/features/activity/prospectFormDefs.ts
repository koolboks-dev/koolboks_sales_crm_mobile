import type { ProspectDocument } from '@/store/services/prospectsApi';

/**
 * The two prospect forms a rep fills on a visit or call, laid out like the
 * Google Forms they replace: pages of questions with Back / Next. Sales
 * Support's review screen reads the same definitions, so it shows the answers
 * in the order and with the labels the rep saw.
 */

export type ProspectFormId = 'salesOrder' | 'kyc';

export type FieldType = 'text' | 'email' | 'tel' | 'number' | 'date' | 'radio' | 'select' | 'businessUnit' | 'upload';

export interface FormField {
	key: string;
	label: string;
	type: FieldType;
	required?: boolean;
	options?: string[];
	/** Radio: the option that opens a text box for the answer ("Other"). */
	otherOption?: string;
	placeholder?: string;
	hint?: string;
	/** Only asked when this returns true (e.g. Flex-only bank details). */
	showIf?: (answers: FormAnswers) => boolean;
	/** Exact number of digits (NIN, BVN, account number). */
	digits?: number;
	/** Uploads: how many files at least / at most, and the size of each. */
	minFiles?: number;
	maxFiles?: number;
	maxMb?: number;
	/** Uploads: photos only (camera or gallery), e.g. a signature. */
	imageOnly?: boolean;
	/** Dates: a date of birth (not in the future, at least MIN_AGE years ago). */
	birthDate?: boolean;
}

export interface FormStep {
	title: string;
	fields: FormField[];
}

export interface ProspectFormDef {
	id: ProspectFormId;
	title: string;
	button: string;
	blurb: string;
	steps: FormStep[];
}

export type FormAnswers = Record<string, string>;

/** One form's answers and files as the rep left them. */
export interface FormDraft {
	answers: FormAnswers;
	files: ProspectDocument[];
	/** Set by Submit when every page checks out; editing again clears it. */
	submitted?: boolean;
}

export const EMPTY_DRAFT: FormDraft = { answers: {}, files: [] };

const isFlex = (a: FormAnswers) => a.orderType === 'Flex';
const isOutright = (a: FormAnswers) => a.orderType === 'Outright';
// Koolboks products: the plan is asked here; other divisions' plans are on the calculator screenshot.

/** Koolboks plans: how long the subscription runs, and the payment plan (the API checks the same). */
export const SUBSCRIPTION_DURATIONS = ['2 months', '5 months', '11 months', '17 months', '23 months'];
export const PAYMENT_PLANS = ['20%', '25%', '35%'];

/** Asked on the KYC form, as on the registration (the API checks the same). */
export const MARITAL_STATUSES = ['Single', 'Married', 'Divorced', 'Widowed', 'Separated', 'Not Provided'];
export const EDUCATION_LEVELS = [
	'No formal education',
	'Primary School',
	'Secondary School',
	'Vocational/Technical Certificate',
	'Diploma Holder',
	"Bachelor's Degree",
	'Postgraduate Diploma',
	"Master's Degree",
	'Doctorate (PhD)',
	'Not Provided',
];
// Leads from uploads can carry a wrong address, so the rep checks it with the customer.
const CONFIRM_ADDRESS = 'Confirm it with the customer: an address from an upload may be wrong.';

/** Customers must be adults. */
export const MIN_AGE = 18;

/** The problem with a date of birth (YYYY-MM-DD), or null. `today` for tests. */
export const birthDateProblem = (v: string, today = new Date()): string | null => {
	const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(v);
	const d = m ? new Date(Date.UTC(+m[1], +m[2] - 1, +m[3])) : null;
	if (!m || !d || d.getUTCMonth() !== +m[2] - 1) return 'Enter a valid date';
	const now = Date.UTC(today.getFullYear(), today.getMonth(), today.getDate());
	if (d.getTime() > now) return "Date of birth can't be in the future";
	const adult = Date.UTC(+m[1] + MIN_AGE, +m[2] - 1, +m[3]);
	if (adult > now) return `The customer must be at least ${MIN_AGE}`;
	if (+m[1] < 1900) return 'Enter a valid date';
	return null;
};

const upload = (key: string, label: string, opts: Partial<FormField> = {}): FormField => ({
	key,
	label,
	type: 'upload',
	maxFiles: 1,
	maxMb: 10,
	...opts,
});

export const SALES_ORDER_FORM: ProspectFormDef = {
	id: 'salesOrder',
	title: 'Outright and Flex Sales Request Form',
	button: 'Outright & Flex Sales',
	blurb: 'Customer details, the order, and bank details for Flex.',
	steps: [
		{
			title: 'Customer details',
			fields: [
				// Asked first so the Flex-only questions below can show or hide.
				{ key: 'orderType', label: 'Order Type', type: 'radio', required: true, options: ['Outright', 'Flex'] },
				{ key: 'prospectDate', label: 'Prospect Date', type: 'date', required: true },
				{ key: 'prospectName', label: 'Prospect Name', type: 'text', required: true },
				{ key: 'email', label: 'Email Address', type: 'email', required: true },
				{ key: 'phone', label: 'Phone Number', type: 'tel', required: true },
				{ key: 'altPhone', label: 'Alternative Phone Number', type: 'tel' },
				// Asked for Outright and Flex alike.
				{ key: 'dateOfBirth', label: 'Date of Birth', type: 'date', required: true, birthDate: true },
				{ key: 'address', label: 'Location / Address', type: 'text', required: true, hint: CONFIRM_ADDRESS },
				{ key: 'bvn', label: 'Bank Verification Number (Flex Sales)', type: 'text', required: true, digits: 11, showIf: isFlex },
				{ key: 'accountName', label: 'Account Name (Flex Sales)', type: 'text', required: true, showIf: isFlex },
				{ key: 'accountNumber', label: 'Account Number (Flex Sales)', type: 'text', required: true, digits: 10, showIf: isFlex },
				{ key: 'bankName', label: 'Bank Name (Flex Sales)', type: 'text', required: true, showIf: isFlex },
				{ key: 'responsibleUser', label: 'Responsible User', type: 'text', required: true },
				{ key: 'businessUnitId', label: 'Business Unit', type: 'businessUnit', required: true },
			],
		},
		{
			title: 'Order Information',
			fields: [
				{ key: 'category', label: 'Category', type: 'radio', required: true, options: ['Lapo', 'Non-Lapo'] },
				{ key: 'productType', label: 'Product Type (750L, 600L, 538L, etc.)', type: 'text', required: true },
				{ key: 'freezerModel', label: 'Freezer Model & Configuration (Maxi, Midi, Standalone)', type: 'text', required: true },
				{ key: 'koolDivision', label: 'Kool Division', type: 'radio', required: true, options: ['Koolboks', 'Koolbuy', 'KoolEnergies', 'KoolAssembly'] },
				// Moved to the installment form (Customer Product Registration & KYC). Never asked here
				// now; kept so prospects sent before still show what was picked.
				{ key: 'subscriptionDuration', label: 'Subscription Duration (Koolboks)', type: 'select', options: SUBSCRIPTION_DURATIONS, showIf: () => false },
				{ key: 'paymentPlan', label: 'Payment Plan (Koolboks)', type: 'select', options: PAYMENT_PLANS, showIf: () => false },
				{ key: 'quantity', label: 'Quantity / Number of Units', type: 'number', required: true },
				{ key: 'amount', label: 'Amount (₦)', type: 'number', required: true },
				{
					key: 'leadSource',
					label: 'Lead Source',
					type: 'radio',
					required: true,
					options: ['Word of Mouth', 'Referral', 'Facebook', 'Koolbuy Store', 'DSA', 'Other'],
					otherOption: 'Other',
				},
				upload('customerSignature', 'Customer Signature (Picture)', { required: true, imageOnly: true, hint: "A clear photo of the customer's signature." }),
				// Staff sales go through Outright without the full KYC, so their supporting papers come here.
				upload('additionalDocuments', 'Additional Documents (optional)', {
					maxFiles: 10,
					showIf: isOutright,
					hint: 'Supporting documents, e.g. for a staff sale. Up to 10 files.',
				}),
			],
		},
	],
};

export const KYC_FORM: ProspectFormDef = {
	id: 'kyc',
	title: 'Customer Product Registration & KYC Form',
	button: 'Customer Products Registration & KYC',
	blurb: 'ID, bank and supporting documents, then the guarantor.',
	steps: [
		{
			title: 'Identification & KYC Details',
			fields: [
				{ key: 'customerName', label: 'Customer Name', type: 'text', required: true },
				{ key: 'phone', label: 'Customer Phone Number', type: 'tel', required: true },
				// The direct debit mandate team emails the customer.
				{ key: 'email', label: 'Email Address', type: 'email', required: true },
				{ key: 'address', label: 'Customer Address', type: 'text', required: true, hint: CONFIRM_ADDRESS },
				{ key: 'dateOfBirth', label: 'Date of Birth', type: 'date', required: true, birthDate: true },
				{ key: 'maritalStatus', label: 'Marital Status', type: 'select', required: true, options: MARITAL_STATUSES },
				{ key: 'educationLevel', label: 'Educational Level', type: 'select', required: true, options: EDUCATION_LEVELS },
				{ key: 'productType', label: 'Product Type / Product Name (e.g. 538L Midi freezer)', type: 'text', required: true, placeholder: 'The product the customer is registering' },
				// The installment: how many months, and how much the customer pays down.
				{ key: 'subscriptionDuration', label: 'Subscription Duration', type: 'select', required: true, options: SUBSCRIPTION_DURATIONS, placeholder: 'How many months the customer is going for' },
				{ key: 'paymentPlan', label: 'Payment Plan (Down Payment)', type: 'select', required: true, options: PAYMENT_PLANS, placeholder: 'How much the customer pays down' },
				{ key: 'nin', label: 'National Identification Number (NIN)', type: 'text', required: true, digits: 11 },
				upload('ninUpload', 'NIN Upload', { required: true }),
				{ key: 'bvn', label: 'Bank Verification Number (BVN)', type: 'text', required: true, digits: 11 },
				{ key: 'bankName', label: 'Bank Name', type: 'text', required: true },
				{ key: 'accountNumber', label: 'Account Number', type: 'text', required: true, digits: 10 },
				{ key: 'accountName', label: 'Account Name', type: 'text', required: true },
				upload('paf', 'PAF (Upload)', { required: true, maxFiles: 5 }),
				upload('cac', 'CAC (If Business Client)'),
				upload('bankStatement', 'Recent 6 Months Bank Statement (Upload)', { required: true }),
				upload('storeInvoice', 'Store Invoice'),
				upload('pricingCalculator', 'Pricing Calculator'),
				upload('koolboksPricing', 'Koolboks Pricing'),
				upload('clientKyc', 'Client KYC (Checklist Confirmation)', { required: true, minFiles: 3, maxFiles: 5, hint: 'At least 3 photos.' }),
				// Anything else the check needs: screenshots of BVN, loan or credit check results, and the like.
				upload('additionalDocuments', 'Additional Documents (optional)', {
					maxFiles: 10,
					hint: 'Screenshots of BVN, loan or credit checks, or any other document for this customer. Up to 10 files.',
				}),
			],
		},
		{
			title: 'Guarantor Information',
			fields: [
				{ key: 'guarantorName', label: 'Guarantor Name', type: 'text', required: true },
				{ key: 'guarantorPhone', label: 'Guarantor Phone Number', type: 'tel', required: true },
				upload('guarantorId', 'Guarantor ID/Form (Upload)', { required: true, maxFiles: 5, maxMb: 25 }),
			],
		},
	],
};

export const PROSPECT_FORMS: Record<ProspectFormId, ProspectFormDef> = { salesOrder: SALES_ORDER_FORM, kyc: KYC_FORM };
export const PROSPECT_FORM_IDS: ProspectFormId[] = ['kyc', 'salesOrder'];

/** The document type a file is stored under: the form and the question, e.g. "kyc.paf". */
export const docType = (form: ProspectFormId, field: string) => `${form}.${field}`;

export const filesFor = (draft: FormDraft, form: ProspectFormId, field: string) => draft.files.filter((f) => f.type === docType(form, field));

export const visibleFields = (step: FormStep, answers: FormAnswers) => step.fields.filter((f) => !f.showIf || f.showIf(answers));

/** The files to send: those of questions still shown (files left on a hidden question, e.g. after switching to Flex, are dropped). */
export const filesForApi = (form: ProspectFormDef, draft: FormDraft) => {
	const shown = new Set(form.steps.flatMap((s) => visibleFields(s, draft.answers).map((f) => docType(form.id, f.key))));
	return draft.files.filter((f) => shown.has(f.type ?? ''));
};

/** What's wrong with one page, by field key. */
export const checkStep = (form: ProspectFormDef, step: FormStep, draft: FormDraft): Record<string, string> => {
	const e: Record<string, string> = {};
	for (const f of visibleFields(step, draft.answers)) {
		const v = (draft.answers[f.key] ?? '').trim();
		if (f.type === 'upload') {
			const n = filesFor(draft, form.id, f.key).length;
			if (f.required && n === 0) e[f.key] = 'Upload this document';
			else if (n > 0 && f.minFiles && n < f.minFiles) e[f.key] = `Upload at least ${f.minFiles} files`;
			continue;
		}
		if (!v) {
			if (f.required) e[f.key] = 'This is a required question';
			continue;
		}
		if (f.otherOption && v === f.otherOption && !(draft.answers[`${f.key}Other`] ?? '').trim()) e[f.key] = `Type the ${f.label.toLowerCase()}`;
		else if (f.digits && !new RegExp(`^\\d{${f.digits}}$`).test(v)) e[f.key] = `Enter the ${f.digits}-digit number`;
		else if (f.type === 'email' && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(v)) e[f.key] = 'Enter a valid email address';
		else if (f.type === 'tel' && v.replace(/\D/g, '').length < 7) e[f.key] = 'Enter a valid phone number';
		else if (f.type === 'number' && !(Number(v.replace(/,/g, '')) > 0)) e[f.key] = 'Enter a number above 0';
		else if (f.birthDate && birthDateProblem(v)) e[f.key] = birthDateProblem(v)!;
	}
	return e;
};

/** The first page with a problem, or -1 when the whole form is ready. */
export const firstBadStep = (form: ProspectFormDef, draft: FormDraft) =>
	form.steps.findIndex((s) => Object.keys(checkStep(form, s, draft)).length > 0);

/** Answers filled in for the rep (not counted as starting the form). */
const PREFILLED = ['prospectDate', 'responsibleUser', 'businessUnitId', 'customerName', 'prospectName', 'phone', 'address'];

export const isStarted = (draft?: FormDraft) =>
	Boolean(draft && (draft.files.length || Object.entries(draft.answers).some(([k, v]) => v.trim() && !PREFILLED.includes(k))));

/**
 * The answers as Sales Support reads them: hidden questions dropped, "Other"
 * replaced by what was typed, files left to the documents list.
 */
export const answersForApi = (form: ProspectFormDef, draft: FormDraft): FormAnswers => {
	const out: FormAnswers = {};
	for (const step of form.steps) {
		for (const f of visibleFields(step, draft.answers)) {
			if (f.type === 'upload') continue;
			let v = (draft.answers[f.key] ?? '').trim();
			if (f.otherOption && v === f.otherOption) v = `Other: ${(draft.answers[`${f.key}Other`] ?? '').trim()}`;
			if (v) out[f.key] = v;
		}
	}
	return out;
};
