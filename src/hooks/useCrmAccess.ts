import { usePrivilege } from '@/contexts/PrivilegeContext';
import { useGetCrmMeQuery } from '@/store/services/shellApi';

/**
 * Who can use CRM Teamspace, and how (the web's hooks/useCrmAccess.ts):
 * super admins run it all; people in the CRM Teamspace department get what
 * their role there allows; a lead department's agents work only their own leads.
 */
export function useCrmAccess() {
	const { isSuperAdmin, userPrivileges, canAccess } = usePrivilege();
	const signedIn = Boolean(userPrivileges);
	const { data, isLoading, isError } = useGetCrmMeQuery(undefined, { skip: !signedIn || isSuperAdmin });
	const leads = isSuperAdmin || canAccess('crmLeads', 'view');
	const contacts = isSuperAdmin || canAccess('crmContacts', 'view');
	const setup = isSuperAdmin || canAccess('crmSetup', 'view');
	const agent = !isSuperAdmin && !leads && !isError && Boolean(data?.data.departments.length);
	const ke = !isSuperAdmin && !leads ? data?.data.ke : null;
	if (ke) {
		return {
			admin: ke.seesAll || ke.manager,
			superAdmin: false,
			canCreateLeads: ke.canCreate,
			canAssign: ke.manager,
			contacts: false,
			setup: false,
			setupEdit: false,
			addMembers: false,
			agent: !ke.seesAll && !ke.manager,
			access: true,
			loading: false,
			departments: data?.data.departments ?? [],
		};
	}
	return {
		admin: leads,
		superAdmin: isSuperAdmin,
		canCreateLeads: isSuperAdmin || canAccess('crmLeads', 'create'),
		canAssign: isSuperAdmin || canAccess('crmLeads', 'edit'),
		contacts,
		setup,
		setupEdit: isSuperAdmin || canAccess('crmSetup', 'edit'),
		addMembers: isSuperAdmin || canAccess('crmSetup', 'create'),
		agent,
		access: leads || contacts || setup || agent,
		loading: !isSuperAdmin && signedIn && isLoading,
		departments: data?.data.departments ?? [],
	};
}
