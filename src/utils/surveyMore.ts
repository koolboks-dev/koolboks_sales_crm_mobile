// What a survey's question can also do (Builder → Editor), as it's answered. The
// API decides by the same rules (src/modules/surveyApp/surveyApp.more.js).
import type { AnswerValue, Answers, FormField } from './forms';

export type RuleOp = 'is' | 'isnot' | 'atleast' | 'atmost' | 'answered' | 'notanswered';
export interface ChoiceRule {
	id: string;
	option: string;
	then: 'show' | 'hide';
	fieldId: string;
	op: RuleOp;
	value: string;
}
export type CheckKind = 'any' | 'email' | 'url' | 'phone' | 'whole' | 'letters';
export interface AnswerCheck {
	minLength?: number;
	maxLength?: number;
	kind?: CheckKind;
	min?: number;
	max?: number;
	from?: string;
	to?: string;
	minPicks?: number;
	maxPicks?: number;
	message?: string;
}
export interface QuestionExtras {
	/** A box under it for anything else: its label. */
	comment?: string;
	/** Choices picked on their own ("None of these"). */
	exclusive?: string[];
	check?: AnswerCheck;
	/** Choices taken from what an earlier question's answer had (or hadn't). */
	carry?: { from: string; which: 'picked' | 'left' };
	choiceRules?: ChoiceRule[];
	/** A date with a time. */
	time?: boolean;
	/** A value in the link that answers it. */
	prefill?: string;
}

export const noteKey = (fieldId: string) => `${fieldId}#note`;
const picksOf = (v: unknown): string[] => (Array.isArray(v) ? v.map(String) : typeof v === 'string' && v ? [v] : []);

/** A question with the choices this person sees. */
export const resolveField = (f: FormField, fields: FormField[], answers: Answers, meets: (a: unknown, op: RuleOp, value: string) => boolean, depth = 0): FormField => {
	if (!f.more?.carry && !f.more?.choiceRules) return f;
	let options = f.options ?? [];
	if (f.more.carry && depth < 5) {
		const from = fields.find((x) => x.id === f.more!.carry!.from);
		// Only from a question that comes before it.
		if (from && fields.indexOf(from) < fields.indexOf(f)) {
			const all = resolveField(from, fields, answers, meets, depth + 1).options ?? [];
			const picked = new Set(picksOf(answers[from.id]));
			options = [...new Set([...all.filter((o) => picked.has(o) === (f.more!.carry!.which === 'picked')), ...options])];
		}
	}
	for (const r of f.more.choiceRules ?? []) {
		const holds = meets(answers[r.fieldId], r.op, r.value);
		if (r.then === 'show' ? !holds : holds) options = options.filter((o) => o !== r.option);
	}
	return { ...f, options };
};

/** Answers without choices that aren't offered any more (an earlier answer changed). */
export const pruned = (resolved: FormField[], answers: Answers): Answers => {
	let out = answers;
	for (const f of resolved) {
		if ((!f.more?.carry && !f.more?.choiceRules) || f.allowOther) continue;
		const v = answers[f.id];
		const keep = picksOf(v).filter((x) => f.options?.includes(x));
		if (keep.length === picksOf(v).length) continue;
		out = { ...out, [f.id]: Array.isArray(v) && keep.length && f.type !== 'ranking' ? keep : undefined };
	}
	return out;
};

/** A new answer with the choices that go alone kept alone. */
export const alone = (f: FormField, before: AnswerValue, next: AnswerValue): AnswerValue => {
	const list = f.more?.exclusive;
	if (!list || !Array.isArray(next) || next.length < 2) return next;
	const had = picksOf(before);
	const added = next.find((x) => !had.includes(x));
	if (added && list.includes(added)) return [added];
	const rest = next.filter((x) => !list.includes(x));
	return rest.length ? rest : next.slice(-1);
};

const KIND: Record<Exclude<CheckKind, 'any'>, [RegExp, string]> = {
	email: [/^[^\s@]+@[^\s@]+\.[^\s@]+$/, 'Enter a valid email address'],
	url: [/^(https?:\/\/)?[^\s/.]+\.[^\s]{2,}$/i, 'Enter a web address'],
	phone: [/^\+?[\d\s()-]{7,20}$/, 'Enter a phone number'],
	whole: [/^-?\d+$/, 'Enter a whole number'],
	letters: [/^[\p{L}\p{M}\s'’.-]+$/u, 'Use letters only'],
};
const dayName = (d: string) => new Date(`${d}T12:00:00Z`).toLocaleDateString('en-GB', { day: 'numeric', month: 'long', year: 'numeric' });
/** What's wrong with an answer by the question's own rules (null: nothing). */
export const moreProblem = (f: FormField, v: AnswerValue): string | null => {
	const m = f.more;
	if (!m) return null;
	const picks = picksOf(v);
	if (m.exclusive && picks.length > 1 && picks.some((p) => m.exclusive!.includes(p))) return `“${m.exclusive.find((p) => picks.includes(p))}” is picked on its own`;
	const c = m.check;
	if (!c) return null;
	const say = (usual: string) => c.message || usual;
	const t = typeof v === 'string' ? v.trim() : '';
	if (c.minLength && t.length < c.minLength) return say(`Write at least ${c.minLength} characters`);
	if (c.maxLength && t.length > c.maxLength) return say(`Write at most ${c.maxLength} characters`);
	if (c.kind && c.kind !== 'any' && !KIND[c.kind][0].test(t)) return say(KIND[c.kind][1]);
	if (c.min !== undefined && Number(v) < c.min) return say(`At least ${c.min}`);
	if (c.max !== undefined && Number(v) > c.max) return say(`At most ${c.max}`);
	if (c.from && t.slice(0, 10) < c.from) return say(`On or after ${dayName(c.from)}`);
	if (c.to && t.slice(0, 10) > c.to) return say(`On or before ${dayName(c.to)}`);
	if (c.minPicks && picks.length < c.minPicks) return say(`Pick at least ${c.minPicks}`);
	if (c.maxPicks && picks.length > c.maxPicks) return say(`Pick at most ${c.maxPicks}`);
	return null;
};

/** {{Question}} and {{variable}} in a question's words, as they've been answered. */
export const piped = (text: string | undefined, values: Map<string, string>) => (text ?? '').replace(/\{\{\s*([^{}]{1,200}?)\s*\}\}/g, (_, k: string) => values.get(k.trim().toLowerCase()) ?? '');
export const pipeValues = (fields: FormField[], answers: Answers, vars: Record<string, string>) => {
	const out = new Map<string, string>();
	const words = (v: unknown): string => (Array.isArray(v) ? v.join(', ') : v && typeof v === 'object' ? Object.values(v).map(words).filter(Boolean).join(' ') : v === undefined || v === null ? '' : String(v));
	for (const f of fields) {
		if (f.type === 'section' || ['image', 'signature', 'file'].includes(f.type)) continue;
		out.set(f.label.trim().toLowerCase(), words(answers[f.id]));
		// "First name" of a name question is a blank of its own.
		if (f.type === 'multitext') for (const r of f.rows ?? []) if (!out.get(r.trim().toLowerCase())) out.set(r.trim().toLowerCase(), words((answers[f.id] as Record<string, unknown> | undefined)?.[r]));
	}
	for (const [k, v] of Object.entries(vars)) out.set(k.trim().toLowerCase(), v);
	return out;
};

/** The answers the link brings (?city=Lagos), for questions that take one. */
export const prefilled = (fields: FormField[], query: URLSearchParams): Answers => {
	const out: Answers = {};
	for (const f of fields) {
		const v = f.more?.prefill ? query.get(f.more.prefill)?.trim().slice(0, 1000) : '';
		if (!v) continue;
		const match = (x: string) => f.options?.find((o) => o.toLowerCase() === x.trim().toLowerCase());
		if (f.type === 'checkboxes' || f.type === 'multiselect') {
			const list = v.split(',').map(match).filter((x): x is string => Boolean(x));
			if (list.length) out[f.id] = list;
		} else if (f.options) {
			const o = match(v) ?? (f.allowOther ? v : undefined);
			if (o) out[f.id] = f.type === 'imagechoice' && f.many ? [o] : o;
		} else if (f.type === 'rating' || f.type === 'number' || f.type === 'slider') {
			if (Number.isFinite(Number(v))) out[f.id] = v;
		} else if (f.type === 'date') {
			if (/^\d{4}-\d{2}-\d{2}(T\d{2}:\d{2})?$/.test(v)) out[f.id] = v;
		} else out[f.id] = v;
	}
	return out;
};

// ------------------------------------------------------- ready-made choices

export const PREDEFINED: { name: string; options: string[] }[] = [
	{ name: 'Yes / No / Maybe', options: ['Yes', 'No', 'Maybe'] },
	{ name: 'Agreement', options: ['Strongly agree', 'Agree', 'Neither agree nor disagree', 'Disagree', 'Strongly disagree'] },
	{ name: 'Satisfaction', options: ['Very satisfied', 'Satisfied', 'Neither satisfied nor dissatisfied', 'Dissatisfied', 'Very dissatisfied'] },
	{ name: 'Quality', options: ['Excellent', 'Good', 'Fair', 'Poor', 'Very poor'] },
	{ name: 'How often', options: ['Always', 'Often', 'Sometimes', 'Rarely', 'Never'] },
	{ name: 'How likely', options: ['Very likely', 'Likely', 'Not sure', 'Unlikely', 'Very unlikely'] },
	{ name: 'Importance', options: ['Very important', 'Important', 'Somewhat important', 'Not important'] },
	{ name: 'Age', options: ['Under 18', '18 to 24', '25 to 34', '35 to 44', '45 to 54', '55 to 64', '65 or older'] },
	{ name: 'Gender', options: ['Woman', 'Man', 'Prefer not to say'] },
	{ name: 'Days', options: ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday', 'Sunday'] },
	{ name: 'Months', options: ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'] },
	{ name: 'Nigerian states', options: ['Abia', 'Adamawa', 'Akwa Ibom', 'Anambra', 'Bauchi', 'Bayelsa', 'Benue', 'Borno', 'Cross River', 'Delta', 'Ebonyi', 'Edo', 'Ekiti', 'Enugu', 'FCT Abuja', 'Gombe', 'Imo', 'Jigawa', 'Kaduna', 'Kano', 'Katsina', 'Kebbi', 'Kogi', 'Kwara', 'Lagos', 'Nasarawa', 'Niger', 'Ogun', 'Ondo', 'Osun', 'Oyo', 'Plateau', 'Rivers', 'Sokoto', 'Taraba', 'Yobe', 'Zamfara'] },
	{ name: 'African countries', options: ['Algeria', 'Angola', 'Benin', 'Botswana', 'Burkina Faso', 'Burundi', 'Cameroon', 'Cape Verde', 'Central African Republic', 'Chad', 'Comoros', 'Congo', 'DR Congo', 'Djibouti', 'Egypt', 'Equatorial Guinea', 'Eritrea', 'Eswatini', 'Ethiopia', 'Gabon', 'Gambia', 'Ghana', 'Guinea', 'Guinea-Bissau', 'Ivory Coast', 'Kenya', 'Lesotho', 'Liberia', 'Libya', 'Madagascar', 'Malawi', 'Mali', 'Mauritania', 'Mauritius', 'Morocco', 'Mozambique', 'Namibia', 'Niger', 'Nigeria', 'Rwanda', 'São Tomé and Príncipe', 'Senegal', 'Seychelles', 'Sierra Leone', 'Somalia', 'South Africa', 'South Sudan', 'Sudan', 'Tanzania', 'Togo', 'Tunisia', 'Uganda', 'Zambia', 'Zimbabwe'] },
];
