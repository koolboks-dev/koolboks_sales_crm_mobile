import React, { useState } from 'react';
import { View } from 'react-native';
import { usePrivilege } from '@/contexts/PrivilegeContext';
import { STATUS_TEXT, useCreateJobMutation, useGetAfterSalesOptionsQuery, useGetRmcsQuery, useUpdateJobMutation, type Job, type JobInput, type JobStatus } from '@/store/services/aftersalesApi';
import { apiErrorMessage, toastError, toastSuccess } from '@/lib/toast';
import { Select, TextArea } from '@/components/ui/kit';
import Input from '@/components/ui/Input';
import Button from '@/components/ui/Button';
import DatePicker from '@/components/ui/DatePicker';
import Sheet from '@/components/ui/Sheet';

const low = (s: string | null | undefined) => (s ?? '').trim().toLowerCase();

/**
 * Log a service request (desk / RMC) or change one (the web's JobFormModal): the customer and their
 * Angaza ID, the unit, the request, and who handles it (the RMC, then their region's engineer).
 * A team of engineers is picked with Assign.
 */
export default function JobFormSheet({ job, onClose, onSaved }: { job?: Job | null; onClose: () => void; onSaved?: (j: Job) => void }) {
	const editing = Boolean(job);
	const { canAction } = usePrivilege();
	const opts = useGetAfterSalesOptionsQuery().data?.data;
	const rmcs = (useGetRmcsQuery().data?.data.rmcs ?? []).filter((r) => r.memberId);
	const [create, creating] = useCreateJobMutation();
	const [update, updating] = useUpdateJobMutation();
	const [v, setV] = useState({
		contactName: job?.contactName ?? '',
		customerPhone: job?.customerPhone ?? '',
		customerAddress: job?.customerAddress ?? '',
		clientType: job?.clientType ?? '',
		angazaId: job?.angazaId ?? '',
		productCategory: job?.productCategory ?? '',
		issueType: job?.issueType ?? '',
		productSerial: job?.productSerial ?? '',
		regDate: job?.regDate ?? '',
		warrantyStatus: job?.warrantyStatus ?? '',
		taskType: job?.taskType ?? '',
		productIssue: job?.productIssue ?? '',
		requestCode: job?.requestCode ?? '',
		deskRequestOwner: job?.deskRequestOwner ?? '',
		summary: job?.summary ?? '',
		customerSuccessComment: job?.customerSuccessComment ?? '',
		rmcId: job?.rmcId ?? '',
		region: job?.region ?? '',
		engineerId: job?.engineerId ?? '',
		status: (job?.status ?? 'new') as JobStatus,
	});
	const [errors, setErrors] = useState<Record<string, string>>({});
	const set = (k: keyof typeof v) => (val: string) => setV((s) => ({ ...s, [k]: val }));
	const rmcLocked = editing && Boolean(job?.rmcId) && !canAction('jobs', 'reassign_rmc');
	const choice = (list: string[] | undefined, current: string) => [...new Set([current, ...(list ?? [])].filter(Boolean))].map((x) => ({ value: x, label: x }));
	const rmc = rmcs.find((r) => r.memberId === v.rmcId);
	const regions = v.region ? [v.region] : (rmc?.regions ?? []);
	const covers = (s: { regions: string[] }) => regions.some((g) => s.regions.some((x) => low(x) === low(g)));
	const engineers = [...(opts?.staff ?? [])].filter((s) => s.id !== v.rmcId).sort((a, b) => Number(covers(b)) - Number(covers(a)) || a.name.localeCompare(b.name));
	const engineerOptions = [
		{ value: '', label: 'Nobody yet (the RMC assigns)' },
		...(v.engineerId && !engineers.some((s) => s.id === v.engineerId) ? [{ value: v.engineerId, label: job?.engineerName ?? 'Current engineer' }] : []),
		...engineers.map((s) => ({ value: s.id, label: [s.name, covers(s) ? `covers ${regions.join(', ')}` : null, `${s.openJobs} open`].filter(Boolean).join(' · ') })),
	];
	const pickRmc = (id: string) => {
		const r = rmcs.find((x) => x.memberId === id);
		setV((s) => ({ ...s, rmcId: id, region: r && r.regions.length && !r.regions.some((g) => low(g) === low(s.region)) ? r.regions[0] : s.region }));
	};

	const save = async () => {
		const e: Record<string, string> = {};
		if (!v.contactName.trim()) e.contactName = "Enter the customer's name";
		const digits = v.customerPhone.replace(/\D/g, '');
		if (v.customerPhone.trim() && digits.length < 10) e.customerPhone = 'Enter at least 10 digits';
		if (!editing) {
			if (!digits) e.customerPhone = "Enter the customer's phone number";
			if (!v.angazaId.trim()) e.angazaId = "Enter the customer's Angaza ID";
			if (!v.taskType) e.taskType = 'Pick the task type';
			if (!v.productIssue.trim()) e.productIssue = 'Say what the problem is';
			if (!v.summary.trim()) e.summary = 'Describe the issue';
		}
		setErrors(e);
		if (Object.keys(e).length) return toastError(Object.values(e)[0]);
		const keepTeam = editing && v.engineerId === job?.engineerId;
		const body: JobInput = {
			contactName: v.contactName.trim(),
			customerPhone: v.customerPhone.trim() || null,
			customerAddress: v.customerAddress.trim() || null,
			clientType: v.clientType || null,
			angazaId: v.angazaId.trim() || null,
			requestCode: v.requestCode.trim() || null,
			deskRequestOwner: v.deskRequestOwner.trim() || null,
			productCategory: v.productCategory.trim() || null,
			issueType: v.issueType.trim() || null,
			productSerial: v.productSerial.trim() || null,
			regDate: v.regDate || null,
			warrantyStatus: v.warrantyStatus || null,
			taskType: v.taskType || null,
			productIssue: v.productIssue.trim() || null,
			summary: v.summary.trim() || null,
			customerSuccessComment: v.customerSuccessComment.trim() || null,
			rmcId: v.rmcId || null,
			region: v.region || null,
			engineerId: v.engineerId || null,
			// A new lead goes alone (Assign adds a team); the same lead keeps their team.
			...(keepTeam ? {} : { coEngineerIds: [] }),
			...(editing ? { status: v.status } : {}),
		};
		try {
			const r = editing ? await update({ id: job!.id, ...body }).unwrap() : await create(body).unwrap();
			toastSuccess(editing ? `${r.data.jobNumber} saved` : `${r.data.jobNumber} logged${r.data.engineerName ? ` for ${r.data.engineerName}` : r.data.rmcName ? ` for ${r.data.rmcName}` : ''}`);
			onSaved?.(r.data);
			onClose();
		} catch (err) {
			toastError(apiErrorMessage(err));
		}
	};

	return (
		<Sheet visible onClose={onClose} title={editing ? `Edit ${job!.jobNumber}` : 'Log a service request'} maxHeight="95%">
			<View style={{ padding: 16, gap: 12 }}>
				<Input label="Customer name" required value={v.contactName} onChangeText={set('contactName')} error={errors.contactName} />
				<Input label="Phone" required={!editing} keyboardType="phone-pad" value={v.customerPhone} onChangeText={set('customerPhone')} error={errors.customerPhone} />
				<Input label="Address (site location)" value={v.customerAddress} onChangeText={set('customerAddress')} />
				<Input label="Angaza ID" required={!editing} value={v.angazaId} onChangeText={set('angazaId')} error={errors.angazaId} autoCapitalize="characters" />
				<Select label="Client type" value={v.clientType} onChange={set('clientType')} placeholder="Not set" options={choice(opts?.clientTypes, v.clientType)} />
				<Input label="Product" value={v.productCategory} onChangeText={set('productCategory')} />
				<Input label="Model / size" value={v.issueType} onChangeText={set('issueType')} />
				<Input label="Model serial number" value={v.productSerial} onChangeText={set('productSerial')} />
				<DatePicker label="Installation date" value={v.regDate} onChange={(d) => set('regDate')(d ?? '')} />
				<Select label="Warranty status" value={v.warrantyStatus} onChange={set('warrantyStatus')} placeholder="Not set" options={choice(opts?.warranty, v.warrantyStatus)} />
				<Select label={`Task type${editing ? '' : ' *'}`} value={v.taskType} onChange={set('taskType')} placeholder="Pick one" options={choice(opts?.taskTypes, v.taskType)} />
				<Input label="Product issue" required={!editing} value={v.productIssue} onChangeText={set('productIssue')} error={errors.productIssue} />
				<Input label="Request ID" value={v.requestCode} onChangeText={set('requestCode')} />
				<Input label="Desk request owner" value={v.deskRequestOwner} onChangeText={set('deskRequestOwner')} />
				<TextArea label={`Issue description${editing ? '' : ' *'}`} value={v.summary} onChangeText={set('summary')} rows={3} error={errors.summary} />
				<TextArea label="Notes for the RMC and engineer" value={v.customerSuccessComment} onChangeText={set('customerSuccessComment')} rows={2} />
				{rmcLocked ? null : <Select label="RMC" value={v.rmcId} onChange={pickRmc} placeholder="Nobody yet" options={[{ value: '', label: 'Nobody yet' }, ...rmcs.map((r) => ({ value: r.memberId!, label: r.regions.length ? `${r.name} · ${r.regions.join(', ')}` : r.name }))]} />}
				<Select label="Region" value={v.region} onChange={set('region')} placeholder="Not set" options={choice(opts?.regions, v.region)} />
				<Select label="Engineer (lead)" value={v.engineerId} onChange={set('engineerId')} placeholder="Nobody yet" options={engineerOptions} />
				{editing ? <Select label="Status" value={v.status} onChange={(s) => setV((x) => ({ ...x, status: s }))} options={(Object.keys(STATUS_TEXT) as JobStatus[]).map((s) => ({ value: s, label: STATUS_TEXT[s] }))} /> : null}
				<View style={{ flexDirection: 'row', gap: 10 }}>
					<Button title="Cancel" variant="outline" onPress={onClose} style={{ flex: 1 }} />
					<Button title={editing ? 'Save' : 'Log job'} onPress={save} loading={creating.isLoading || updating.isLoading} style={{ flex: 1 }} />
				</View>
			</View>
		</Sheet>
	);
}
