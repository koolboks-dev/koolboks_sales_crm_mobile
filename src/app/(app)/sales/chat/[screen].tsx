import { useLocalSearchParams } from 'expo-router';
import ChatInbox from '@/components/features/chatAdmin/ChatInbox';
import NotOnMobileYet from '../../[...path]';

/**
 * A Chat Admin screen shared with Sales (/sales/chat/<screen>). Conversations
 * is the inbox; the admin screens (templates, bots, routing…) come with the
 * Chat Admin department and open on the web until then.
 */
export default function SalesChatScreen() {
	const { screen } = useLocalSearchParams<{ screen: string }>();
	return screen === 'conversations' ? <ChatInbox department="SALES" /> : <NotOnMobileYet />;
}
