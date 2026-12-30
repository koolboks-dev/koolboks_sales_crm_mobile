// A survey's setup (Survey → Builder → Settings); the API keeps and checks the
// same (src/modules/surveyApp/surveyApp.setup.js). Rich text is HTML.

import type { PublicLink, SurveyLinks } from './surveyPublish';

export type RuleOp = 'is' | 'isnot' | 'atleast' | 'atmost' | 'answered' | 'notanswered';
export const RULE_OPS: { value: RuleOp; label: string }[] = [
	{ value: 'is', label: 'is' },
	{ value: 'isnot', label: 'is not' },
	{ value: 'atleast', label: 'is at least' },
	{ value: 'atmost', label: 'is at most' },
	{ value: 'answered', label: 'is answered' },
	{ value: 'notanswered', label: 'is not answered' },
];
export interface Condition {
	id: string;
	fieldId: string;
	op: RuleOp;
	value: string;
}
export interface LogicRule extends Condition {
	then: 'show' | 'page' | 'end' | 'disqualify';
	/** The question shown, or the section that starts the page. */
	target: string;
}
export interface QuotaRule extends Condition {
	limit: number;
}
export type EndKind = 'message' | 'answers' | 'summary' | 'document' | 'redirect';
export interface Ending {
	kind: EndKind;
	body: string;
	url: string;
	documentId: string;
}
export interface ScoreItem {
	fieldId: string;
	points: number;
	correct: string[];
	weights: Record<string, number>;
}
export interface Translation {
	title: string;
	description: string;
	buttons: Record<string, string>;
	fields: Record<string, { label: string; helpText: string; low: string; high: string; choices: Record<string, string> }>;
}
export interface SurveyDocument {
	id: string;
	name: string;
	look: 'letter' | 'certificate' | 'plain';
	body: string;
}

export interface ReportFilter {
	from: string;
	to: string;
	/** A link's id, or "none": the main one. */
	collector: string;
	rules: Condition[];
}
export interface SurveyReport extends ReportFilter {
	id: string;
	name: string;
	/** Empty: every question. */
	fieldIds: string[];
	cross: { row: string; column: string } | null;
}

/** An email or a text that sends itself with each response. */
interface Trigger {
	id: string;
	name: string;
	on: boolean;
	/** Only when all of these hold. */
	rules: Condition[];
	to: string[];
	/** A question ("who::Phone": one of its boxes) whose answer it goes to, or "respondent". */
	answer: string;
}
export interface TriggerEmail extends Trigger {
	cc: string[];
	senderName: string;
	/** Whose address it comes from ('': the CRM's). */
	from: string;
	replyTo: string;
	subject: string;
	body: string;
	/** In the email itself. */
	answers: boolean;
	/** The answers, as a PDF attached. */
	pdf: boolean;
	/** Documents, as PDFs attached. */
	documents: string[];
}
export interface TriggerSms extends Trigger {
	message: string;
}
/** How a question is called, explained and drawn in the reports. */
export interface QuestionLook {
	label: string;
	description: string;
	chart: 'auto' | 'bar' | 'column' | 'pie' | 'donut' | 'line' | 'area';
	colour: string;
}
/** A report shared by a link. */
export interface SurveyShare {
	id: string;
	/** The link's secret, made by the API. */
	token: string;
	name: string;
	on: boolean;
	summary: boolean;
	individual: boolean;
	/** What people typed, too. */
	text: boolean;
	reportId: string;
	permission: 'org' | 'private' | 'public';
	emails: string[];
}
export interface SurveySchedule {
	id: string;
	name: string;
	on: boolean;
	every: 'day' | 'week' | 'month';
	weekday: number;
	date: number;
	hour: number;
	reportId: string;
	people: string[];
	emails: string[];
}
/** Which responses the table shows. */
export interface TableFilter extends ReportFilter {
	status: 'all' | 'completed' | 'partial' | 'over';
	tag: string;
	q: string;
}
export interface SurveyView {
	id: string;
	name: string;
	/** Columns not shown. */
	hidden: string[];
	filter: Omit<TableFilter, 'q'>;
}

export interface SurveySetup {
	header: { show: 'name' | 'text' | 'none'; text: string };
	footer: { text: string };
	preferences: { questionNumbers: boolean; previous: boolean; captcha: boolean; skipPrefilled: boolean; shareLinks: boolean; submitLabel: string; nextLabel: string; previousLabel: string };
	introduction: { on: boolean; title: string; body: string; button: string };
	terms: { on: boolean; body: string; label: string; behaviour: 'disable' | 'error' };
	timer: { on: boolean; type: 'survey' | 'page'; seconds: number };
	logic: { rules: LogicRule[] };
	variables: { list: { key: string; label: string; fallback: string }[] };
	quota: { limit: number; rules: QuotaRule[] };
	restrict: { once: boolean };
	pages: { closed: string; full: string; disqualified: string; once: string; editing: string; address: string };
	end: Ending & { showScore: boolean; rules: (Condition & Ending)[] };
	scoring: { on: boolean; method: 'correct' | 'weighted'; items: ScoreItem[]; grades: { label: string; from: number; to: number }[] };
	languages: { base: string; list: string[]; responses: string[]; translations: Record<string, Translation> };
	saveLater: { on: boolean; button: string; editAfter: boolean; byEmail: boolean; replyTo: string; from: string; senderName: string; subject: string; message: string; emailButton: string };
	documents: { list: SurveyDocument[] };
	social: { title: string; description: string; image: string };
	collectors: SurveyLinks;
	track: { ga: string; meta: string; gtm: string };
	hub: { lead: { on: boolean; department: string; map: Record<string, string> }; webhook: { on: boolean; url: string; secret: string }; feed: { on: boolean; key: string; renew?: boolean }; notify: { people: string[] }; ticket: { on: boolean; category: string; priority: 'high' | 'medium' | 'low'; rules: Condition[]; map: Record<string, string> }; teams: { on: boolean; url: string }; slack: { on: boolean; url: string }; emails: TriggerEmail[]; sms: TriggerSms[] };
	reports: { list: SurveyReport[] };
	views: { list: SurveyView[] };
	look: { fields: Record<string, QuestionLook> };
	dashboards: { list: { id: string; name: string; cards: string[] }[] };
	shares: { list: SurveyShare[] };
	schedules: { list: SurveySchedule[] };
}
export type SetupPart = keyof SurveySetup;

/** The setup as anyone with the link gets it: without what would give the survey away. */
export type PublicSetup = Omit<SurveySetup, 'scoring' | 'quota' | 'documents' | 'end' | 'hub' | 'reports' | 'views' | 'look' | 'dashboards' | 'shares' | 'schedules' | 'collectors' | 'saveLater'> & { saveLater: { on: boolean; button: string; byEmail: boolean } };
export type Blocked = 'full' | 'once' | 'closed' | 'disqualified' | 'editing' | 'address' | 'private' | 'signin' | 'password';
/** What a survey's page gets besides its questions. */
export interface PublicSurvey {
	setup: PublicSetup;
	logoUrl: string | null;
	blocked: Blocked | null;
	link: PublicLink;
	invited?: { name: string | null; vars: Record<string, string> };
}

export interface Score {
	score: number;
	max: number;
	percent: number;
	grade: string | null;
}
/** What follows sending. */
export interface SurveyEnd {
	kind: EndKind;
	html: string;
	url?: string;
	document?: { name: string; look: SurveyDocument['look']; html: string };
	results?: { label: string; answered: number; options?: { label: string; n: number }[]; average?: number | null; scale?: number }[];
	score?: Score;
}

export const LANGUAGES: { value: string; label: string; own: string; rtl?: boolean }[] = [
	{ value: 'en', label: 'English', own: 'English' },
	{ value: 'ha', label: 'Hausa', own: 'Hausa' },
	{ value: 'ig', label: 'Igbo', own: 'Igbo' },
	{ value: 'yo', label: 'Yoruba', own: 'Yorùbá' },
	{ value: 'pcm', label: 'Nigerian Pidgin', own: 'Naijá' },
	{ value: 'fr', label: 'French', own: 'Français' },
	{ value: 'ar', label: 'Arabic', own: 'العربية', rtl: true },
	{ value: 'es', label: 'Spanish', own: 'Español' },
	{ value: 'pt', label: 'Portuguese', own: 'Português' },
	{ value: 'sw', label: 'Swahili', own: 'Kiswahili' },
	{ value: 'zh', label: 'Chinese', own: '中文' },
	{ value: 'de', label: 'German', own: 'Deutsch' },
	{ value: 'hi', label: 'Hindi', own: 'हिन्दी' },
	{ value: 'ur', label: 'Urdu', own: 'اردو', rtl: true },
];
export const languageName = (code: string) => LANGUAGES.find((l) => l.value === code)?.label ?? code;
