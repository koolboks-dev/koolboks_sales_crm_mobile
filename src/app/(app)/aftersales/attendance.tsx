import TeamAttendance from '@/components/features/attendance/TeamAttendance';

/** After Sales' own attendance (web: app/aftersales/attendance): the same screen, its own people. */
export default function AfterSalesAttendance() {
	return <TeamAttendance department="AFTER_SALES" />;
}
