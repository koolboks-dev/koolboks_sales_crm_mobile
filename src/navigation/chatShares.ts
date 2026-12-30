import { DEPARTMENT_PREFIX, type DepartmentCode } from '@/utils/permissionModules';

// From the web's components/features/chatAdmin/ChatPlace.tsx: a Chat Admin
// screen the Chat Admin shared with a department opens inside it
// (/credit/chat/reassignments), and the departments with their own Live chat.

export type ScopedDepartment = Exclude<DepartmentCode, 'SHARED'>;

export const LIVE_CHAT_PATH: Partial<Record<ScopedDepartment, string>> = {
	SALES: '/sales/live-chat',
	CUSTOMER_SUCCESS: '/customer-success/live-chat',
	CREDIT: '/credit/live-chat',
	COMMUNITY_MANAGERS: '/community-managers/live-chat',
};

/** The departments that have a /<department>/chat/<screen> route for shared chat screens. */
export const CHAT_SCREEN_DEPARTMENTS: ScopedDepartment[] = ['SALES', 'AFTER_SALES', 'CUSTOMER_SUCCESS', 'COMMUNITY_MANAGERS', 'REPOSSESSION', 'CREDIT', 'SCRAP4NEW', 'INVENTORY', 'KOOLSPACE', 'FINANCE', 'KYC'];

/** "/chat-admin/reassignments" as Credit opens it: "/credit/chat/reassignments" (its own Live chat for Conversations). */
export const departmentChatPath = (code: ScopedDepartment, chatAdminPath: string) => {
	const screen = chatAdminPath.replace(/^\/chat-admin\/?/, '');
	if (screen === 'conversations' && LIVE_CHAT_PATH[code]) return LIVE_CHAT_PATH[code]!;
	return `${DEPARTMENT_PREFIX[code]}/chat/${screen}`;
};
