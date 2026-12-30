// What the Expense app is about: its records, and the lists its forms offer.

export type ReportStatus = 'draft' | 'submitted' | 'approved' | 'rejected' | 'reimbursed';
export type RequestStatus = 'draft' | 'submitted' | 'approved' | 'rejected';
export interface Note {
	at: string;
	who: string;
	text: string;
}
export interface Receipt {
	id: string;
	name: string;
	pdf: boolean;
}
/** What an expense is for, besides its amount (Koolboks's own fields). */
export interface ExpenseMore {
	division: string;
	type: string;
	justification: string;
	bank: string;
	accountNumber: string;
	accountName: string;
	unit: string;
	costOfSales: string;
	operating: string;
}
export interface Expense extends ExpenseMore {
	id: string;
	date: string;
	merchant: string;
	category: string;
	amount: string;
	currency: string;
	claim: boolean;
	reportId: string;
	purchaseId: string;
	receipts: Receipt[];
	/** Kilometres: the amount is the company's rate by the distance. */
	mileage: Mileage | null;
	mine: boolean;
}
export interface Mileage {
	from: string;
	to: string;
	km: string | number;
	vehicle: string;
	/** What a kilometre was worth when it was saved. */
	rate?: number;
}
export interface Vehicle {
	name: string;
	rate: number;
}
/** A receipt that isn't an expense yet, and what was read off it. */
export interface Scan {
	id: string;
	name: string;
	pdf: boolean;
	source: 'upload' | 'email' | 'chat';
	subject: string;
	status: 'reading' | 'read' | 'unread';
	found: { merchant?: string; date?: string; amount?: string; currency?: string; category?: string };
	createdAt: string;
}
/** An expense being typed. */
export type Draft = Omit<Expense, 'id' | 'mine'>;
/** Who sent it, who answers it, and whether that's me. */
export interface Sent {
	approver: string;
	owner: string;
	mine: boolean;
	mayDecide: boolean;
}
export interface Report extends Sent {
	id: string;
	number: string;
	name: string;
	purpose: string;
	from: string;
	to: string;
	tripId: string;
	status: ReportStatus;
	currency: string;
	/** Finance: approved, and not paid yet. */
	mayPay: boolean;
	submittedAt: string | null;
	createdAt: string;
	documents: { id: string; name: string }[];
	reimbursed: { on: string; reference: string; through: string; notes: string; amount: string } | null;
}
export type StopKind = 'flight' | 'hotel' | 'car' | 'bus' | 'train' | 'other';
export interface Stop {
	id: string;
	kind: StopKind;
	from: string;
	to: string;
	leave: string;
	back: string;
	notes: string;
}
export interface Trip extends Sent {
	id: string;
	number: string;
	name: string;
	international: boolean;
	purpose: string;
	stops: Stop[];
	status: RequestStatus;
	createdAt: string;
}
export interface Advance extends Sent {
	id: string;
	number: string;
	amount: string;
	currency: string;
	date: string;
	through: string;
	reference: string;
	notes: string;
	tripId: string;
	reportId: string;
	status: RequestStatus;
	createdAt: string;
}
export interface PurchaseItem {
	id: string;
	name: string;
	category: string;
	description: string;
	vendor: string;
	quantity: string;
	amount: string;
}
export interface Purchase extends Sent {
	id: string;
	number: string;
	date: string;
	address: string;
	reference: string;
	reason: string;
	notes: string;
	currency: string;
	items: PurchaseItem[];
	status: RequestStatus;
	createdAt: string;
}
export interface Card {
	id: string;
	name: string;
	bank: string;
	last4: string;
	corporate: boolean;
}
export interface CardLine {
	id: string;
	cardId: string;
	date: string;
	merchant: string;
	amount: string;
	expenseId: string;
	excluded: boolean;
}
export interface Profile {
	bank: { bank: string; number: string; name: string };
	delegate: { id: string; name: string; until: string };
	defaults: { division: string; unit: string; type: string; category: string; tripInternational: boolean };
	travel: { name: string; phone: string; address: string; nationality: string };
	loyalty: { id: string; programme: string; number: string }[];
	documents: { id: string; kind: string; number: string; expires: string }[];
	favourites: string[];
	forwarding: boolean;
}
export const NO_PROFILE: Profile = { bank: { bank: '', number: '', name: '' }, delegate: { id: '', name: '', until: '' }, defaults: { division: '', unit: '', type: '', category: '', tripInternational: false }, travel: { name: '', phone: '', address: '', nationality: '' }, loyalty: [], documents: [], favourites: [], forwarding: false };
/** What the forms offer (Expense admins change it). */
export type Lists = Record<'divisions' | 'types' | 'units' | 'costOfSales' | 'operating' | 'categories' | 'through', string[]>;

export const CURRENCIES = ['NGN', 'KES', 'UGX', 'GHS', 'XOF', 'USD', 'EUR', 'GBP', 'CNY'].map((c) => ({ value: c, label: c }));
export const STOPS: Record<StopKind, { label: string; from: string; to: string; leave: string; back: string }> = {
	flight: { label: 'Flight', from: 'From', to: 'To', leave: 'Leaving', back: 'Coming back' },
	hotel: { label: 'Hotel', from: 'City', to: 'Hotel', leave: 'Check in', back: 'Check out' },
	car: { label: 'Car', from: 'Pick up', to: 'Drop off', leave: 'From', back: 'Until' },
	bus: { label: 'Bus', from: 'From', to: 'To', leave: 'Leaving', back: 'Coming back' },
	train: { label: 'Train', from: 'From', to: 'To', leave: 'Leaving', back: 'Coming back' },
	other: { label: 'Other', from: 'Where', to: 'What', leave: 'From', back: 'Until' },
};

export const money = (amount: string | number, currency = 'NGN') => new Intl.NumberFormat('en-NG', { style: 'currency', currency, currencyDisplay: 'narrowSymbol' }).format(Number(amount) || 0);
export const day = (iso: string) => (iso ? new Date(`${iso.slice(0, 10)}T00:00:00`).toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric' }) : '');
export const moment = (iso: string) => new Date(iso).toLocaleString('en-GB', { day: 'numeric', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit', timeZone: 'Africa/Lagos' });
export const today = () => new Intl.DateTimeFormat('en-CA', { timeZone: 'Africa/Lagos' }).format(new Date());
export const isAmount = (v: string) => /^\d{1,12}(\.\d{1,2})?$/.test(v.trim()) && Number(v) > 0;
/** Added up in kobo, so cents never drift. */
export const sum = (amounts: string[]) => amounts.reduce((n, a) => n + Math.round(Number(a || 0) * 100), 0) / 100;
export const newId = () => (typeof crypto !== 'undefined' && 'randomUUID' in crypto ? crypto.randomUUID() : `${Date.now()}${Math.random()}`);

export const emptyExpense = (p: Profile, currency = 'NGN'): Draft => ({
	date: today(), merchant: '', category: p.defaults.category, amount: '', currency, claim: true, reportId: '', purchaseId: '', receipts: [], mileage: null,
	division: p.defaults.division, type: p.defaults.type, justification: '', unit: p.defaults.unit, costOfSales: '', operating: '',
	bank: p.bank.bank, accountNumber: p.bank.number, accountName: p.bank.name,
});
export const mileageAmount = (m: Mileage, vehicles: Vehicle[]) => {
	const rate = vehicles.find((v) => v.name === m.vehicle)?.rate ?? 0;
	const n = Math.round(Number(m.km) * rate * 100) / 100;
	return n > 0 ? n.toFixed(2) : '';
};
/** A new expense, with what was read off its receipt; what's typed already stays. */
export const withFound = (d: Draft, f: Scan['found']): Draft => ({
	...d,
	merchant: d.merchant || f.merchant || '',
	date: f.date && d.date === today() ? f.date : d.date,
	category: f.category ?? d.category,
	...(f.amount && !d.amount && { amount: f.amount, ...(CURRENCIES.some((c) => c.value === f.currency) && { currency: f.currency! }) }),
});
/** What's missing or wrong, by box. */
export const expenseProblems = (x: Draft) => {
	const e: Partial<Record<keyof Expense, string>> = {};
	if (!x.date) e.date = 'Pick the date';
	if (!x.category) e.category = 'Pick a category';
	if (x.mileage && !x.mileage.vehicle) e.mileage = 'Pick a vehicle';
	else if (x.mileage && (!x.mileage.from.trim() || !x.mileage.to.trim())) e.mileage = 'Say where from and where to';
	else if (x.mileage && !(Number(x.mileage.km) > 0)) e.mileage = 'Type the kilometres';
	else if (!isAmount(x.amount)) e.amount = 'Type an amount like 1800 or 1800.50';
	if (!x.division) e.division = 'Pick a division';
	if (!x.type) e.type = 'Pick the type';
	if (!x.justification.trim()) e.justification = 'Say why';
	if (!x.bank.trim()) e.bank = 'Type the bank';
	if (!/^\d{10}$/.test(x.accountNumber.trim())) e.accountNumber = 'Type the 10 digits';
	if (!x.accountName.trim()) e.accountName = 'Type the name';
	return e;
};
/** A report's totals. */
export const totals = (items: Expense[], advances: Advance[]) => {
	const total = sum(items.map((i) => i.amount));
	const own = sum(items.filter((i) => !i.claim).map((i) => i.amount));
	const applied = Math.min(sum(advances.filter((a) => a.status === 'approved').map((a) => a.amount)), total - own);
	return { total, own, applied, due: Math.round((total - own - applied) * 100) / 100 };
};
