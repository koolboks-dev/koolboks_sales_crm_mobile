import React, { useEffect, useMemo, useState } from 'react';
import { Pressable, Switch, View } from 'react-native';
import * as DocumentPicker from 'expo-document-picker';
import { Check, ChevronRight, Download, Upload, Users } from 'lucide-react-native';
import { useCan, usePrivilege } from '@/contexts/PrivilegeContext';
import { useAuth } from '@/contexts/AuthContext';
import { useGetRolesByCompanyIdQuery } from '@/store/services/roleApi';
import { useAssignDepartmentMutation, useGetDepartmentPeopleQuery, useGetDepartmentsQuery, useGetMyDepartmentsQuery, useSetDepartmentManagerMutation } from '@/store/services/departmentsApi';
import { useGetAttendanceRosterQuery, useSetAttendanceTrackedMutation } from '@/store/services/attendanceApi';
import { orgErrorMessage, orgFieldErrors, useGetBusinessUnitsQuery, useGetRegionsQuery } from '@/store/services/orgApi';
import { positionKey, useCreateStaffMutation, useGetPositionsQuery, useGetStaffImportTemplateMutation, useGetStaffListQuery, useGetStaffMemberQuery, useImportStaffMutation, useLazySuggestLoginIdQuery, useMoveStaffMutation, useUpdateStaffAccountMutation, type PositionCode, type StaffImportResult, type StaffMember } from '@/store/services/staffApi';
import { LINE_MANAGER_POSITIONS, functionalLeadPositionsFor } from '@/store/services/managerApi';
import { DEPARTMENT_LABEL, type DepartmentCode } from '@/utils/permissionModules';
import { useApiError } from '@/hooks/useApiError';
import { toastError, toastSuccess } from '@/lib/toast';
import { shareSheet } from '@/lib/exportSheet';
import { useTheme } from '@/theme/ThemeContext';
import Page, { PageHeading } from '@/components/shell/Page';
import { AccessRestricted } from '@/components/ui/StatePanel';
import { Card, Chip, EmptyState, Pager, SearchBox, Segmented, Select, Tag } from '@/components/ui/kit';
import Skeleton from '@/components/ui/Skeleton';
import Text from '@/components/ui/Text';
import Input from '@/components/ui/Input';
import Button from '@/components/ui/Button';
import Sheet from '@/components/ui/Sheet';

// The web's app/sales/team-members and components/features/staff (StaffDetailPanel,
// StaffFormModal, MoveStaffModal) + departments/AssignDepartmentModal. Every
// department's Team members page is this, scoped to that department.

const PAGE_SIZE = 25;
const NO_DEPARTMENT = '__none';
const DEFAULT_STAFF_PASSWORD = '12345678';

/** The company's roles (Settings → Roles), sorted by name (web: staff/useCompanyRoles). */
export function useCompanyRoles() {
	const { user } = useAuth();
	const companyId = user?.company?._id || user?.companyId || '';
	const { data } = useGetRolesByCompanyIdQuery(companyId, { skip: !companyId });
	return useMemo(() => {
		const d = data as unknown;
		const raw = (Array.isArray(d) ? d : ((d as { roles?: unknown[] })?.roles ?? (d as { data?: unknown[] })?.data ?? [])) as { _id?: string; id?: string; roleName?: string; departmentId?: string | null }[];
		return raw
			.map((r) => ({ id: String(r._id ?? r.id ?? ''), name: r.roleName ?? '', departmentId: r.departmentId ?? null }))
			.filter((r) => r.id && r.name)
			.sort((a, b) => a.name.localeCompare(b.name));
	}, [data]);
}

/** Put people in a department (with a role there), or take them out. */
function AssignDepartmentSheet({ people, onClose, onDone }: { people: StaffMember[]; onClose: () => void; onDone: () => void }) {
	const departments = useGetDepartmentsQuery().data?.data ?? [];
	const roles = useCompanyRoles();
	const [mode, setMode] = useState<'add' | 'remove'>('add');
	const [departmentId, setDepartmentId] = useState('');
	const [roleId, setRoleId] = useState('__own');
	const [assign, { isLoading }] = useAssignDepartmentMutation();
	const department = departments.find((d) => d.id === departmentId);
	const save = async () => {
		if (!departmentId) return toastError('Pick a department');
		try {
			const r = await assign({ ids: people.map((p) => p.id), departmentId, roleId: mode === 'add' && roleId !== '__own' ? roleId : undefined, remove: mode === 'remove' }).unwrap();
			const name = (id: string) => people.find((p) => p.id === id)?.name ?? 'someone';
			if (r.data.failed.length) toastError(`${r.data.failed.length} not changed: ${r.data.failed.map((f) => `${name(f.id)} (${f.message})`).join('; ')}`);
			if (r.data.changed) toastSuccess(mode === 'add' ? `${r.data.changed} put in ${r.data.department.name}` : `${r.data.changed} taken out of ${r.data.department.name}`);
			onDone();
		} catch (e) {
			toastError(orgErrorMessage(e));
		}
	};
	return (
		<Sheet visible onClose={onClose} title={people.length === 1 ? `Departments: ${people[0]!.name}` : `Assign ${people.length} people`}>
			<View style={{ padding: 16, gap: 14 }}>
				<Segmented label="What to do" value={mode} onChange={setMode} stretch options={[{ value: 'add', label: 'Put in a department' }, { value: 'remove', label: 'Take out' }]} />
				<Select label="Department" options={departments.map((d) => ({ value: d.id, label: d.name }))} value={departmentId} onChange={(v) => (setDepartmentId(v), setRoleId('__own'))} placeholder="Pick a department" />
				{mode === 'add' && departmentId ? <Select label={`Their role in ${department?.name ?? 'the department'}`} options={[{ value: '__own', label: 'Their own role' }, ...roles.filter((r) => r.departmentId === departmentId).map((r) => ({ value: r.id, label: r.name }))]} value={roleId} onChange={setRoleId} /> : null}
				<Button title={mode === 'add' ? 'Put in department' : 'Take out'} loading={isLoading} onPress={save} />
			</View>
		</Sheet>
	);
}

/** Move people to another business unit, region or manager. */
function MoveSheet({ people, onClose, onDone }: { people: StaffMember[]; onClose: () => void; onDone: () => void }) {
	const KEEP = '__keep';
	const NONE = '__none';
	const bus = useGetBusinessUnitsQuery().data?.data ?? [];
	const regions = useGetRegionsQuery().data?.data ?? [];
	const managers = (useGetStaffListQuery({ limit: 100 }).data?.data ?? []).filter((s) => s.profile && LINE_MANAGER_POSITIONS.includes(s.profile.position));
	const [businessUnitId, setBusinessUnitId] = useState(KEEP);
	const [regionId, setRegionId] = useState(KEEP);
	const [managerId, setManagerId] = useState(KEEP);
	const [move, { isLoading }] = useMoveStaffMutation();
	const save = async () => {
		try {
			const r = await move({ ids: people.filter((p) => p.profile).map((p) => p.id), businessUnitId: businessUnitId === KEEP ? undefined : businessUnitId, regionId: regionId === KEEP ? undefined : regionId, managerId: managerId === KEEP ? undefined : managerId === NONE ? null : managerId }).unwrap();
			if (r.data.failed.length) toastError(`${r.data.failed.length} not moved: ${r.data.failed.map((f) => `${f.name ?? 'someone'} (${f.message})`).join('; ')}`);
			if (r.data.moved) toastSuccess(`${r.data.moved} moved`);
			onDone();
		} catch (e) {
			toastError(orgErrorMessage(e));
		}
	};
	return (
		<Sheet visible onClose={onClose} title={`Move ${people.length} ${people.length === 1 ? 'person' : 'people'}`}>
			<View style={{ padding: 16, gap: 14 }}>
				<Select label="Business unit" options={[{ value: KEEP, label: 'Keep as is' }, ...bus.map((b) => ({ value: b.id, label: b.name }))]} value={businessUnitId} onChange={setBusinessUnitId} />
				<Select label="Region (regional managers)" options={[{ value: KEEP, label: 'Keep as is' }, ...regions.map((r) => ({ value: r.id, label: r.name }))]} value={regionId} onChange={setRegionId} />
				<Select label="Reports to" options={[{ value: KEEP, label: 'Keep as is' }, { value: NONE, label: 'Nobody' }, ...managers.map((m) => ({ value: m.id, label: `${m.name} · ${m.profile!.positionLabel}` }))]} value={managerId} onChange={setManagerId} />
				<Button title="Move" loading={isLoading} onPress={save} />
			</View>
		</Sheet>
	);
}

/** Add a staff member: login, department and role, and (Sales) their place in the structure. */
function StaffFormSheet({ onClose, defaultDepartment }: { onClose: () => void; defaultDepartment?: string }) {
	const [v, setV] = useState({ name: '', email: '', loginId: '', phone: '', password: DEFAULT_STAFF_PASSWORD, positionKey: '', regionId: '', businessUnitId: '', managerId: '', functionalLeadId: '', employeeCode: '', employmentType: '' as '' | 'payroll' | 'commission', departmentId: '', roleId: '' });
	const [errors, setErrors] = useState<Record<string, string>>({});
	const set = (k: keyof typeof v) => (val: string) => setV((s) => ({ ...s, [k]: val }));
	const positions = useGetPositionsQuery().data?.data ?? [];
	const picked = positions.find((p) => positionKey(p) === v.positionKey);
	const placement = picked?.placement;
	const regions = useGetRegionsQuery().data?.data ?? [];
	const bus = useGetBusinessUnitsQuery().data?.data ?? [];
	const staff = useGetStaffListQuery({ limit: 100 }).data?.data ?? [];
	const managers = staff.filter((s) => s.profile && LINE_MANAGER_POSITIONS.includes(s.profile.position));
	const leadPositions = picked && !picked.customPositionId ? functionalLeadPositionsFor(picked.code as PositionCode) : [];
	const leads = staff.filter((s) => s.profile && leadPositions.includes(s.profile.position));
	const allDepartments = useGetDepartmentsQuery().data?.data ?? [];
	const me = useGetMyDepartmentsQuery().data?.data;
	const departments = allDepartments.filter((d) => !me || me.bypass || (me.departmentAdmin ? d.code === me.departmentAdmin : me.departments.some((m) => m.id === d.id)));
	const departmentId = v.departmentId || departments.find((d) => d.code === defaultDepartment)?.id || (departments.length === 1 ? departments[0]!.id : '');
	const isSales = departments.find((d) => d.id === departmentId)?.code === 'SALES';
	const roles = useCompanyRoles().filter((r) => departmentId && r.departmentId === departmentId);
	const [create, { isLoading }] = useCreateStaffMutation();
	const department = departments.find((d) => d.id === departmentId);
	// The user ID is made by the system once there's an email (or a name), as on the web: it follows
	// the email, name and department until it's typed over.
	const [suggestLoginId] = useLazySuggestLoginIdQuery();
	const [autoId, setAutoId] = useState('');
	const emailOk = /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(v.email.trim());
	useEffect(() => {
		if (!emailOk && !v.name.trim()) return;
		if (v.loginId && v.loginId !== autoId) return;
		const t = setTimeout(async () => {
			const r = await suggestLoginId({ name: v.name.trim() || undefined, email: emailOk ? v.email.trim() : undefined, departmentId: departmentId || undefined }).unwrap().catch(() => null);
			if (!r) return;
			setAutoId(r.data.loginId);
			setV((x) => (x.loginId && x.loginId !== autoId ? x : { ...x, loginId: r.data.loginId }));
		}, 400);
		return () => clearTimeout(t);
		// eslint-disable-next-line react-hooks/exhaustive-deps
	}, [v.email, v.name, departmentId, emailOk]);
	// Outside Sales: they report to anyone in their department (expenses and the org chart follow it).
	const deptPeople = useGetDepartmentPeopleQuery(department?.code ?? '', { skip: !department || isSales }).data?.data ?? [];
	const [setDepartmentManager] = useSetDepartmentManagerMutation();
	const save = async () => {
		const e: Record<string, string> = {};
		if (!v.name.trim()) e.name = 'Name is required';
		if (!v.email.trim() && !v.loginId.trim()) e.email = 'Give an email or a user ID to sign in with';
		if (v.password.length < 8) e.password = 'At least 8 characters';
		if (!departmentId) e.departmentId = 'Pick a department';
		if (!v.roleId) e.roleId = 'Pick a role';
		if (isSales && placement === 'region' && !v.regionId) e.regionId = 'Pick a region';
		if (isSales && placement === 'businessUnit' && !v.businessUnitId) e.businessUnitId = 'Pick a business unit';
		setErrors(e);
		if (Object.keys(e).length) return toastError(Object.values(e)[0]!);
		try {
			const r = await create({
				name: v.name.trim(),
				email: v.email.trim() || undefined,
				loginId: v.loginId.trim() || undefined,
				phone: v.phone.trim() || undefined,
				password: v.password,
				...(isSales && picked
					? { position: !picked.customPositionId ? picked.code : undefined, customPositionId: picked.customPositionId, regionId: v.regionId || undefined, businessUnitId: v.businessUnitId || undefined, managerId: v.managerId || undefined, functionalLeadId: leadPositions.length ? v.functionalLeadId || undefined : undefined, employmentType: v.employmentType || undefined }
					: {}),
				employeeCode: v.employeeCode.trim() || undefined,
				roleId: v.roleId || undefined,
				departments: [{ departmentId, roleId: v.roleId || undefined }],
			} as Parameters<typeof create>[0]).unwrap();
			if (!isSales && department && v.managerId) {
				await setDepartmentManager({ id: String(r.data.id), departmentId: department.id, managerId: v.managerId, code: department.code })
					.unwrap()
					.catch(() => toastError(`${r.data.name} was added, but their manager wasn't saved: set it on their page.`));
			}
			toastSuccess(`${r.data.name} added`);
			onClose();
		} catch (err) {
			setErrors(orgFieldErrors(err));
			toastError(orgErrorMessage(err));
		}
	};
	const err = (k: string) => (errors[k] ? <Text tone="error" size={12}>{errors[k]}</Text> : null);
	return (
		<Sheet visible onClose={onClose} title="Add staff" maxHeight="95%">
			<View style={{ padding: 16, gap: 14 }}>
				<Input label="Full name" required value={v.name} onChangeText={set('name')} error={errors.name} />
				<Input label="Phone" keyboardType="phone-pad" value={v.phone} onChangeText={set('phone')} error={errors.phone} />
				<Input label="Email" keyboardType="email-address" autoCapitalize="none" value={v.email} onChangeText={set('email')} error={errors.email} />
				<Input label="User ID" value={v.loginId} onChangeText={(x) => set('loginId')(x.toUpperCase())} error={errors.loginId} placeholder="e.g. REP001" />
				<Text tone="tertiary" size={12} style={{ marginTop: -8 }}>
					Email or user ID: they sign in with either.
				</Text>
				<Input label="First password" value={v.password} onChangeText={set('password')} error={errors.password} />
				<Select label="Department *" options={departments.map((d) => ({ value: d.id, label: d.name }))} value={departmentId} onChange={(x) => setV((s) => ({ ...s, departmentId: x, roleId: '' }))} placeholder="Pick a department" />
				{err('departmentId')}
				<Select label="Role *" options={roles.map((r) => ({ value: r.id, label: r.name }))} value={v.roleId} onChange={set('roleId')} placeholder={departmentId ? 'Pick a role' : 'Pick the department first'} />
				{err('roleId')}
				<Input label="Employee code" value={v.employeeCode} onChangeText={(x) => set('employeeCode')(x.toUpperCase())} error={errors.employeeCode} />
				{isSales ? (
					<>
						<Select label="Position" options={[{ value: '', label: 'No position (login only)' }, ...positions.map((p) => ({ value: positionKey(p), label: p.label }))]} value={v.positionKey} onChange={set('positionKey')} />
						{placement === 'region' || placement === 'businessUnit' ? <Select label="Region" options={regions.map((r) => ({ value: r.id, label: r.name }))} value={v.regionId} onChange={(x) => setV((s) => ({ ...s, regionId: x, businessUnitId: '' }))} placeholder="Pick a region" /> : null}
						{err('regionId')}
						{placement === 'businessUnit' ? <Select label="Business unit" options={bus.filter((b) => !v.regionId || b.regionId === v.regionId).map((b) => ({ value: b.id, label: b.name }))} value={v.businessUnitId} onChange={set('businessUnitId')} placeholder="Pick a business unit" /> : null}
						{err('businessUnitId')}
						{picked ? <Select label="Reports to" options={[{ value: '', label: 'Nobody yet' }, ...managers.map((m) => ({ value: m.id, label: `${m.name} · ${m.profile!.positionLabel}` }))]} value={v.managerId} onChange={set('managerId')} /> : null}
						{leadPositions.length ? <Select label="Functional lead" options={[{ value: '', label: 'Nobody yet' }, ...leads.map((m) => ({ value: m.id, label: `${m.name} · ${m.profile!.positionLabel}` }))]} value={v.functionalLeadId} onChange={set('functionalLeadId')} /> : null}
						{picked ? <Select label="Employment" options={[{ value: '', label: 'Not set' }, { value: 'payroll', label: 'Payroll' }, { value: 'commission', label: 'Commission only' }]} value={v.employmentType} onChange={set('employmentType')} /> : null}
					</>
				) : department ? (
					<Select label={`Reports to in ${department.name}`} options={[{ value: '', label: 'Nobody yet' }, ...deptPeople.map((m) => ({ value: m.id, label: m.roleName ? `${m.name} · ${m.roleName}` : m.name }))]} value={v.managerId} onChange={set('managerId')} />
				) : null}
				<Button title="Add staff" loading={isLoading} onPress={save} />
			</View>
		</Sheet>
	);
}

/**
 * Who they report to in one of their departments (outside Sales, whose line is the position's):
 * anyone in that department. Expense requests and the department's org chart follow it.
 */
function DepartmentReportsTo({ personId, department, canEdit }: { personId: string; department: { id: string; code: string; name: string }; canEdit: boolean }) {
	const people = useGetDepartmentPeopleQuery(department.code).data?.data ?? [];
	const [setManager, { isLoading }] = useSetDepartmentManagerMutation();
	const me = people.find((p) => p.id === personId);
	const current = me?.managerId ?? '';
	if (!canEdit) {
		const name = people.find((p) => p.id === current)?.name;
		return (
			<Text tone="tertiary" size={12}>
				{name ? `reports to ${name}` : 'reports to nobody yet'}
			</Text>
		);
	}
	return (
		<Select
			label={`Reports to in ${department.name}`}
			placeholder="Nobody yet"
			options={[{ value: '', label: 'Nobody yet' }, ...people.filter((p) => p.id !== personId).map((p) => ({ value: p.id, label: p.roleName ? `${p.name} · ${p.roleName}` : p.name }))]}
			value={current}
			onChange={async (managerId) => {
				if (isLoading || !me || managerId === current) return;
				try {
					await setManager({ id: personId, departmentId: department.id, managerId: managerId || null, code: department.code }).unwrap();
					toastSuccess(managerId ? `Now reports to ${people.find((p) => p.id === managerId)?.name ?? 'them'}` : 'Reports to nobody now');
				} catch (e) {
					toastError(orgErrorMessage(e));
				}
			}}
		/>
	);
}

/** A person: login details, departments, role, password, their place in the structure. */
export function StaffDetailSheet({ person: initial, onClose }: { person: StaffMember; onClose: () => void }) {
	const { colors } = useTheme();
	const canEdit = useCan('teamMembers').edit;
	const person = useGetStaffMemberQuery(initial.id).data?.data ?? initial;
	const [draft, setDraft] = useState<{ name: string; email: string; loginId: string; phone: string } | null>(null);
	const v = draft ?? { name: person.name ?? '', email: person.email ?? '', loginId: person.loginId ?? '', phone: person.phone ?? '' };
	const setV = (patch: Partial<typeof v>) => setDraft({ ...v, ...patch });
	const [password, setPassword] = useState('');
	const [errors, setErrors] = useState<Record<string, string>>({});
	const [update, { isLoading }] = useUpdateStaffAccountMutation();
	const roles = useCompanyRoles();
	const [changingDepartment, setChangingDepartment] = useState(false);
	const roleName = (id: string | null) => (id ? roles.find((r) => r.id === id)?.name : null);
	const run = async (body: Parameters<typeof update>[0], done: string) => {
		try {
			await update(body).unwrap();
			toastSuccess(done);
			setErrors({});
			return true;
		} catch (error) {
			setErrors(orgFieldErrors(error));
			toastError(orgErrorMessage(error));
			return false;
		}
	};
	const section = (title: string, children: React.ReactNode) => (
		<View style={{ gap: 10, paddingTop: 14, borderTopWidth: 1, borderTopColor: colors.border }}>
			<Text weight="semibold" size={15}>
				{title}
			</Text>
			{children}
		</View>
	);
	const pr = person.profile;
	return (
		<Sheet visible onClose={onClose} title={person.name} maxHeight="95%">
			<View style={{ padding: 16, gap: 14 }}>
				{!person.isActive ? <Tag text="Login switched off: they can't sign in" tone="error" /> : null}
				{canEdit ? <Button title={person.isActive ? 'Switch login off' : 'Switch login on'} variant={person.isActive ? 'outline' : 'primary'} onPress={() => void run({ id: person.id, isActive: !person.isActive }, person.isActive ? `${person.name} can no longer sign in` : `${person.name} can sign in again`)} /> : null}
				{section(
					'Login',
					<>
						<Input label="Full name" value={v.name} editable={canEdit} onChangeText={(x) => setV({ name: x })} error={errors.name} />
						<Input label="Phone" keyboardType="phone-pad" value={v.phone} editable={canEdit} onChangeText={(x) => setV({ phone: x })} error={errors.phone} />
						<Input label="Email" keyboardType="email-address" autoCapitalize="none" value={v.email} editable={canEdit} onChangeText={(x) => setV({ email: x })} error={errors.email} />
						<Input label="User ID" value={v.loginId} editable={canEdit} onChangeText={(x) => setV({ loginId: x.toUpperCase() })} error={errors.loginId} />
						{canEdit ? <Button title="Save login details" loading={isLoading} disabled={!v.name.trim()} onPress={async () => (await run({ id: person.id, name: v.name.trim(), email: v.email.trim() || null, loginId: v.loginId.trim() || null, phone: v.phone.trim() || null }, 'Login details saved')) && setDraft(null)} /> : null}
					</>,
				)}
				{section(
					'Departments',
					<>
						{person.departments?.length ? (
							person.departments.map((d) => (
								<View key={d.id} style={{ gap: 6 }}>
									<Text size={13}>
										{d.name} <Text tone="tertiary">as {roleName(d.roleId) ?? person.role?.name ?? 'their role'}</Text>
									</Text>
									{d.code !== 'SALES' ? <DepartmentReportsTo personId={person.id} department={d} canEdit={canEdit} /> : null}
								</View>
							))
						) : (
							<Text tone="tertiary" size={13}>
								Not in a department yet: they only see “contact your admin” until they’re put in one.
							</Text>
						)}
						{canEdit ? <Button title={person.departments?.length ? 'Change departments' : 'Put in a department'} variant="outline" onPress={() => setChangingDepartment(true)} /> : null}
					</>,
				)}
				{section(
					'Role',
					<>
						<Select
							label="Role"
							options={[...(pr ? [{ value: '', label: `Same as position (${pr.positionLabel})` }] : []), ...(person.role && !roles.some((r) => r.id === person.role!.id) ? [{ value: person.role.id, label: person.role.name }] : []), ...roles.map((r) => ({ value: r.id, label: r.name }))]}
							value={person.role?.id ?? ''}
							onChange={(next) => {
								if (!canEdit || next === (person.role?.id ?? '')) return;
								const name = roles.find((r) => r.id === next)?.name;
								void run({ id: person.id, roleId: next || null }, next ? `${person.name} now has the ${name ?? 'new'} role` : `${person.name} is back on their position's role`);
							}}
						/>
						<Text tone="tertiary" size={12}>
							Decides which pages they can open (Settings → Roles). What data they see still follows their position.
						</Text>
					</>,
				)}
				{canEdit
					? section(
							'Reset password',
							<>
								<Input label="New password" password value={password} onChangeText={setPassword} error={errors.password} placeholder="At least 8 characters" />
								<Button title="Set password" variant="outline" loading={isLoading} onPress={async () => (password.length < 8 ? setErrors({ password: 'At least 8 characters' }) : (await run({ id: person.id, password }, `New password set for ${person.name}`)) && setPassword(''))} />
							</>,
						)
					: null}
				{section(
					'Place in the structure',
					pr ? (
						<View style={{ gap: 4 }}>
							{[
								['Position', pr.positionLabel],
								['Region', pr.region?.name],
								['Business unit', pr.businessUnit?.name],
								['Reports to', pr.manager?.name],
								['Employee code', pr.employeeCode],
								['Employment', pr.employmentType === 'commission' ? 'Commission only' : 'Payroll'],
								['Functional lead', pr.functionalLead?.name],
							]
								.filter(([, x]) => x)
								.map(([k, x]) => (
									<Text key={k} size={13}>
										<Text tone="tertiary">{k}: </Text>
										{x}
									</Text>
								))}
						</View>
					) : (
						<Text tone="tertiary" size={13}>
							No position: a login with their role’s privileges only.
						</Text>
					),
				)}
			</View>
			{changingDepartment ? <AssignDepartmentSheet people={[person]} onClose={() => setChangingDepartment(false)} onDone={() => setChangingDepartment(false)} /> : null}
		</Sheet>
	);
}

/** Team members of one department (web: app/<department>/team-members). */
export default function TeamMembers({ code, viewOnly = false }: { code: Exclude<DepartmentCode, 'SHARED'>; viewOnly?: boolean }) {
	const { colors } = useTheme();
	const { isSuperAdmin, canAccess } = usePrivilege();
	const canView = isSuperAdmin || canAccess('teamMembers', 'view');
	const canAdd = canAccess('teamMembers', 'create') && !viewOnly;
	const canBulkEdit = canAccess('teamMembers', 'edit') && !viewOnly;
	const [search, setSearch] = useState('');
	const [query, setQuery] = useState('');
	const [position, setPosition] = useState('');
	const [businessUnitId, setBusinessUnitId] = useState('');
	const [pickedDepartmentId, setDepartmentId] = useState<string | null>(null);
	const [unplaced, setUnplaced] = useState(false);
	const [includeInactive, setIncludeInactive] = useState(false);
	const [page, setPage] = useState(1);
	const [selected, setSelected] = useState<Map<string, StaffMember>>(new Map());
	const [adding, setAdding] = useState(false);
	const [moving, setMoving] = useState(false);
	const [assigning, setAssigning] = useState(false);
	const [viewing, setViewing] = useState<StaffMember | null>(null);
	const departments = useGetDepartmentsQuery(undefined, { skip: !canView }).data?.data ?? [];
	const scopeDepartment = departments.find((d) => d.code === code);
	const departmentId = pickedDepartmentId || scopeDepartment?.id || '';
	useEffect(() => {
		const t = setTimeout(() => (setQuery(search.trim()), setPage(1)), 300);
		return () => clearTimeout(t);
	}, [search]);
	const positions = useGetPositionsQuery().data?.data ?? [];
	const bus = useGetBusinessUnitsQuery().data?.data ?? [];
	const { data, isLoading, isFetching, isError, error, refetch } = useGetStaffListQuery(
		{ search: query || undefined, position: (position || undefined) as PositionCode | undefined, businessUnitId: businessUnitId || undefined, departmentId: departmentId && departmentId !== NO_DEPARTMENT ? departmentId : undefined, noDepartment: departmentId === NO_DEPARTMENT || undefined, unplaced: unplaced || undefined, includeInactive: includeInactive || undefined, page, limit: PAGE_SIZE },
		{ skip: !canView || !departmentId },
	);
	useApiError(isError, error, "Couldn't load team members.");
	const rows = data?.data ?? [];
	const total = data?.pagination.total ?? 0;
	const filtered = Boolean(query || position || businessUnitId || unplaced || (departmentId && departmentId !== scopeDepartment?.id));
	// Attendance: who this department counts (its Attendance tab, total team and attendance rate). Everyone is counted until taken out.
	const showAttendance = !viewOnly && Boolean(scopeDepartment) && departmentId === scopeDepartment?.id;
	const roster = useGetAttendanceRosterQuery(code, { skip: !canView || !showAttendance });
	const untracked = useMemo(() => new Set(roster.data?.data.untracked ?? []), [roster.data]);
	const [setTracked, { isLoading: savingTracked }] = useSetAttendanceTrackedMutation();
	const trackPeople = async (people: StaffMember[], tracked: boolean) => {
		if (!people.length) return;
		try {
			await setTracked({ department: code, memberIds: people.map((p) => p.id), tracked }).unwrap();
			const who = people.length === 1 ? people[0]!.name : `${people.length} people`;
			toastSuccess(tracked ? `${who} now counted in attendance` : `${who} taken out of attendance`);
		} catch (e) {
			toastError((e as { data?: { message?: string } })?.data?.message ?? "Couldn't change attendance. Try again.");
		}
	};
	const trackedOnPage = rows.filter((r) => !untracked.has(r.id)).length;
	const [uploading, setUploading] = useState(false);
	const toggle = (p: StaffMember) =>
		setSelected((m) => {
			const next = new Map(m);
			if (next.has(p.id)) next.delete(p.id);
			else next.set(p.id, p);
			return next;
		});
	if (!canView)
		return (
			<Page>
				<AccessRestricted />
			</Page>
		);
	return (
		<Page>
			<PageHeading title={viewOnly ? 'Sales team members' : 'Team Members'} subtitle={viewOnly ? 'Everyone in Sales: their position, business unit and manager. Sales manages them; here you can look them up.' : code === 'SALES' ? 'Everyone with a login: their department, position, business unit and manager.' : `Everyone in ${DEPARTMENT_LABEL[code]}.`} />
			<View style={{ gap: 12 }}>
				{canAdd ? (
					<View style={{ flexDirection: 'row', gap: 8 }}>
						<Button title="Add staff" size="sm" onPress={() => setAdding(true)} />
						<Button title="Upload staff" size="sm" variant="outline" icon={<Upload size={14} color={colors.textPrimary} />} onPress={() => setUploading(true)} />
					</View>
				) : null}
				<SearchBox value={search} onChangeText={setSearch} placeholder="Search name, email, user ID or employee code" />
				<Select label="Department" options={[...(scopeDepartment ? [{ value: scopeDepartment.id, label: scopeDepartment.name }] : []), { value: NO_DEPARTMENT, label: 'No department yet' }]} value={departmentId} onChange={(v) => (setDepartmentId(v), setPage(1))} />
				<View style={{ flexDirection: 'row', gap: 12 }}>
					<Select style={{ flex: 1 }} label="Position" options={[{ value: '', label: 'All positions' }, ...positions.map((p) => ({ value: p.code, label: p.label }))]} value={position} onChange={(v) => (setPosition(v), setPage(1))} />
					<Select style={{ flex: 1 }} label="Business unit" options={[{ value: '', label: 'All business units' }, ...bus.map((b) => ({ value: b.id, label: `${b.name} (${b.code})` }))]} value={businessUnitId} onChange={(v) => (setBusinessUnitId(v), setPage(1))} />
				</View>
				<View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
					{isSuperAdmin ? <Chip on={unplaced} onPress={() => (setUnplaced(!unplaced), setPage(1))} label="Only people without a position" /> : null}
					<Chip on={includeInactive} onPress={() => (setIncludeInactive(!includeInactive), setPage(1))} label="Show switched-off logins" />
				</View>
				<View style={{ flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', gap: 8 }}>
					<Text tone="tertiary" size={13} style={{ flex: 1 }}>
						{total} {total === 1 ? 'person' : 'people'}
						{showAttendance && rows.length > 0 ? ` · ${trackedOnPage} of ${rows.length} on this page counted in attendance` : ''}
					</Text>
					{canBulkEdit && selected.size > 0 ? (
						<>
							<Text weight="medium" size={13}>
								{selected.size} selected
							</Text>
							<Button title="Clear" size="sm" variant="ghost" onPress={() => setSelected(new Map())} />
							{showAttendance ? (
								<>
									<Button title="Count in attendance" size="sm" variant="outline" disabled={savingTracked} onPress={async () => (await trackPeople([...selected.values()], true), setSelected(new Map()))} />
									<Button title="Leave out of attendance" size="sm" variant="outline" disabled={savingTracked} onPress={async () => (await trackPeople([...selected.values()], false), setSelected(new Map()))} />
								</>
							) : null}
							<Button title="Assign department" size="sm" variant="outline" onPress={() => setAssigning(true)} />
							<Button title="Move" size="sm" onPress={() => setMoving(true)} />
						</>
					) : null}
				</View>
				<Card style={{ opacity: isFetching && !isLoading ? 0.7 : 1 }}>
					{isError ? (
						<EmptyState icon={Users} title="Team members aren't available" message="Check your connection and try again." action={<Button title="Try again" variant="outline" onPress={() => refetch()} />} />
					) : isLoading || !departmentId ? (
						<Skeleton style={{ height: 200, margin: 16 }} />
					) : rows.length === 0 ? (
						<EmptyState icon={Users} title={filtered ? 'Nobody matches' : 'No team members yet'} message={filtered ? 'Try a different search or clear the filters.' : canAdd ? 'Add people one by one, or upload a sheet.' : 'People placed in your team show up here.'} action={!filtered && canAdd ? <Button title="Add staff" onPress={() => setAdding(true)} /> : undefined} />
					) : (
						rows.map((p, i) => {
							const on = selected.has(p.id);
							return (
								<View key={p.id} style={{ flexDirection: 'row', alignItems: 'center', borderTopWidth: i ? 1 : 0, borderTopColor: colors.border, opacity: p.isActive ? 1 : 0.6 }}>
									{canBulkEdit ? (
										<Pressable onPress={() => toggle(p)} accessibilityRole="checkbox" accessibilityState={{ checked: on }} accessibilityLabel={`Select ${p.name}`} style={{ paddingLeft: 14, paddingVertical: 14 }}>
											<View style={{ width: 20, height: 20, borderRadius: 4, borderWidth: 1.5, borderColor: on ? colors.primary : colors.borderStrong, backgroundColor: on ? colors.primary : 'transparent', alignItems: 'center', justifyContent: 'center' }}>{on ? <Check size={13} color={colors.onPrimary} strokeWidth={3} /> : null}</View>
										</Pressable>
									) : null}
									<Pressable onPress={() => setViewing(p)} accessibilityRole="button" style={{ flex: 1, flexDirection: 'row', alignItems: 'center', gap: 8, padding: 14 }}>
										<View style={{ flex: 1, gap: 2 }}>
											<View style={{ flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', gap: 6 }}>
												<Text weight="semibold" size={14}>
													{p.name}
												</Text>
												{!p.isActive ? <Tag text="Login off" /> : null}
											</View>
											<Text tone="tertiary" size={12}>
												{[p.profile?.positionLabel ?? 'No position', p.profile?.businessUnit?.name ?? p.profile?.region?.name, p.profile?.manager ? `reports to ${p.profile.manager.name}` : null, showAttendance && untracked.has(p.id) ? 'Left out of attendance' : null].filter(Boolean).join(' · ')}
											</Text>
											<Text tone="secondary" size={12} numberOfLines={1}>
												{[p.email, p.loginId, p.phone].filter(Boolean).join(' · ')}
											</Text>
										</View>
										<ChevronRight size={18} color={colors.textTertiary} />
									</Pressable>
									{showAttendance && canBulkEdit ? (
										<View style={{ paddingRight: 12, alignItems: 'center' }}>
											<Switch value={!untracked.has(p.id)} disabled={savingTracked || roster.isLoading} onValueChange={(on) => void trackPeople([p], on)} accessibilityLabel={`Count ${p.name} in attendance`} trackColor={{ true: colors.primary, false: colors.border }} />
											<Text tone="tertiary" size={10}>
												Attendance
											</Text>
										</View>
									) : null}
								</View>
							);
						})
					)}
				</Card>
				<Pager page={page} pages={data?.pagination.totalPages ?? 1} onChange={setPage} />
			</View>
			{viewing ? <StaffDetailSheet person={viewing} onClose={() => setViewing(null)} /> : null}
			{adding ? <StaffFormSheet defaultDepartment={code} onClose={() => setAdding(false)} /> : null}
			{uploading ? <StaffImportSheet onClose={() => setUploading(false)} /> : null}
			{moving ? <MoveSheet people={[...selected.values()]} onClose={() => setMoving(false)} onDone={() => (setMoving(false), setSelected(new Map()))} /> : null}
			{assigning ? <AssignDepartmentSheet people={[...selected.values()]} onClose={() => setAssigning(false)} onDone={() => (setAssigning(false), setSelected(new Map()))} /> : null}
		</Page>
	);
}

/**
 * Add or place many staff at once (web: StaffImportModal): pick a CSV/Excel sheet, review every row
 * (errors shown per row), then save. People not found yet get a new login. Saving writes all rows or none.
 */
function StaffImportSheet({ onClose }: { onClose: () => void }) {
	const { colors } = useTheme();
	const [file, setFile] = useState<{ uri: string; name: string; type: string } | null>(null);
	const [result, setResult] = useState<StaffImportResult | null>(null);
	const [onlyErrors, setOnlyErrors] = useState(false);
	const [run, { isLoading }] = useImportStaffMutation();
	const [getTemplate, template] = useGetStaffImportTemplateMutation();
	const pick = async () => {
		const r = await DocumentPicker.getDocumentAsync({ type: ['text/csv', 'text/comma-separated-values', 'application/vnd.ms-excel', 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet'] });
		if (r.canceled) return;
		const a = r.assets[0]!;
		const f = { uri: a.uri, name: a.name, type: a.mimeType ?? 'text/csv' };
		setFile(f);
		setResult(null);
		try {
			const res = await run({ file: f as unknown as File, mode: 'preview' }).unwrap();
			setResult(res);
			setOnlyErrors(res.summary.invalid > 0);
		} catch (error) {
			toastError(orgErrorMessage(error, "Couldn't read that file."));
		}
	};
	const apply = async () => {
		if (!file) return;
		try {
			const r = await run({ file: file as unknown as File, mode: 'apply' }).unwrap();
			toastSuccess(`${r.summary.rows} staff saved (${r.summary.newAccounts ?? 0} new logins, ${r.summary.update} updated)`);
			onClose();
		} catch (error) {
			const body = (error as { data?: StaffImportResult })?.data;
			if (body?.rows) setResult(body);
			toastError(orgErrorMessage(error));
		}
	};
	const sample = async () => {
		try {
			const csv = await getTemplate().unwrap();
			const [head = '', ...lines] = csv.split(/\r?\n/).filter(Boolean);
			const split = (l: string) => l.match(/("([^"]|"")*"|[^,]*)(,|$)/g)?.map((c) => c.replace(/,$/, '').replace(/^"|"$/g, '').replace(/""/g, '"')).slice(0, -1) ?? [];
			await shareSheet('staff-sample', split(head), lines.map(split));
		} catch (error) {
			toastError(orgErrorMessage(error, "Couldn't download the template."));
		}
	};
	const s = result?.summary;
	const rows = (result?.rows ?? []).filter((r) => !onlyErrors || r.errors.length);
	const stat = (label: string, value: number, tone?: 'ok' | 'error') => (
		<View key={label} style={{ paddingHorizontal: 10, paddingVertical: 4, borderRadius: 999, borderWidth: 1, borderColor: colors.border }}>
			<Text size={12}>
				<Text tone="tertiary" size={12}>{`${label} `}</Text>
				<Text weight="bold" size={12} style={{ color: tone === 'error' ? colors.error : tone === 'ok' ? colors.success : colors.textPrimary }}>
					{value}
				</Text>
			</Text>
		</View>
	);
	return (
		<Sheet visible onClose={onClose} title="Upload staff" maxHeight="95%">
			<View style={{ padding: 16, gap: 12 }}>
				<Text tone="secondary" size={13}>
					One row per person. Sales staff need a position, business unit (or region) and manager’s employee code. Other departments (After Sales, Credit…) need no position: give their Role, and the Department if that role name is used in more than one. Someone new gets a login: give their name, an email or user ID, and a password.
				</Text>
				<View style={{ flexDirection: 'row', gap: 8 }}>
					<Button title="Sample sheet" size="sm" variant="outline" icon={<Download size={14} color={colors.textPrimary} />} loading={template.isLoading} onPress={sample} style={{ flex: 1 }} />
					<Button title={file ? 'Choose another file' : 'Choose a file'} size="sm" icon={<Upload size={14} color="#fff" />} loading={isLoading && !result} onPress={pick} style={{ flex: 1 }} />
				</View>
				<Text tone="tertiary" size={12}>
					{file ? file.name : 'CSV or Excel (.xlsx), up to 20 MB and 50,000 rows.'}
				</Text>
				{s ? (
					<>
						<View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 6 }}>
							{stat('Rows', s.rows)}
							{stat('Ready', s.valid, 'ok')}
							{stat('With errors', s.invalid, s.invalid ? 'error' : undefined)}
							{(s.newAccounts ?? 0) > 0 ? stat('New logins', s.newAccounts ?? 0) : null}
							{stat('Newly placed', s.create)}
							{stat('Updated', s.update)}
							{(s.roleOnly ?? 0) > 0 ? stat('Role only', s.roleOnly ?? 0) : null}
						</View>
						{s.invalid > 0 ? <Chip on={onlyErrors} onPress={() => setOnlyErrors(!onlyErrors)} label="Only rows with errors" /> : null}
						{rows.map((r) => (
							<View key={r.row} style={{ borderWidth: 1, borderColor: r.errors.length ? colors.error : colors.border, borderRadius: 10, padding: 10, gap: 2 }}>
								<View style={{ flexDirection: 'row', gap: 8 }}>
									<Text weight="semibold" size={13} style={{ flex: 1 }}>
										{`Row ${r.row} · ${r.person ?? '—'}`}
										{r.employeeCode ? <Text tone="tertiary" size={12}>{` · ${r.employeeCode}`}</Text> : null}
									</Text>
									<Text weight="medium" size={12} style={{ color: r.errors.length ? colors.error : colors.success }}>
										{r.errors.length ? `${r.errors.length} error${r.errors.length === 1 ? '' : 's'}` : r.newAccount ? 'New login' : r.action === 'role' ? 'Will set role' : r.action === 'update' ? 'Will update' : 'Will place'}
									</Text>
								</View>
								<Text tone="secondary" size={12}>
									{[r.positionLabel ?? r.role ?? 'No position', r.businessUnit ?? r.region ?? (r.position === 'NSM' ? 'National' : r.department), r.manager ? `reports to ${r.manager}` : null, r.functionalLead ? `lead ${r.functionalLead}` : null].filter(Boolean).join(' · ')}
								</Text>
								{r.errors.map((e) => (
									<Text key={e} size={12} style={{ color: colors.error }}>
										{e}
									</Text>
								))}
							</View>
						))}
					</>
				) : null}
				<View style={{ flexDirection: 'row', gap: 10 }}>
					<Button title="Cancel" variant="outline" onPress={onClose} style={{ flex: 1 }} />
					<Button title={isLoading && result ? 'Saving…' : !s ? 'Save' : s.invalid > 0 ? 'Fix the errors to save' : `Save ${s.valid} row${s.valid === 1 ? '' : 's'}`} disabled={!s || s.invalid > 0 || s.rows === 0} loading={isLoading && Boolean(result)} onPress={apply} style={{ flex: 1 }} />
				</View>
			</View>
		</Sheet>
	);
}
