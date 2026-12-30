import { useLocalSearchParams } from 'expo-router';
import ChatInbox from '@/components/features/chatAdmin/ChatInbox';
import NotOnMobileYet from '../../[...path]';

/**
 * A Chat Admin screen shared with After Sales (/aftersales/chat/<screen>, web: DepartmentChatScreen).
 * Conversations is the inbox; the admin screens open on the web until they're on the phone.
 */
export default function AfterSalesChatScreen() {
	const { screen } = useLocalSearchParams<{ screen: string }>();
	return screen === 'conversations' ? <ChatInbox /> : <NotOnMobileYet />;
}
