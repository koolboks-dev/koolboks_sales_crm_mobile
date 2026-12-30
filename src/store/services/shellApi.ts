// What the app's frame (header, menu, tab bar) asks the API for: the web's own
// services, gathered in one place for the shell's imports.
export { useGetRolesByCompanyIdQuery } from './roleApi';
export { useGetNotificationsByUserIdQuery, useMarkNotificationAsReadMutation, useMarkAllNotificationsAsReadMutation, type Notification as AppNotification } from './notificationApi';
export { useGetFormDepartmentCountsQuery, type FormDepartment } from './formsApi';
export { useGetLeaveAccessQuery, type LeaveAccess } from './leaveApi';
export { useGetItPeopleQuery } from './itSupportApi';
export { useGetCrmMeQuery, type CrmMe } from './crmTeamspaceApi';
