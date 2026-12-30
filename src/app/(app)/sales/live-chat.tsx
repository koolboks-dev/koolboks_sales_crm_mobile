import ChatInbox from '@/components/features/chatAdmin/ChatInbox';

/** Sales → Live chat: telesales' own WhatsApp chats (only chats owned by people in Sales). */
export default function SalesLiveChat() {
	return <ChatInbox department="SALES" />;
}
