import Announcements from '@/components/features/announcements/Announcements';

/** After Sales' own announcements: the same screen as Sales', reaching only After Sales' people. */
export default function AfterSalesAnnouncements() {
	return <Announcements department="AFTER_SALES" />;
}
