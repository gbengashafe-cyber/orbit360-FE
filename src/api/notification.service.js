import { apiClient } from './apiClient';
import { ApiRoutes } from './apiRoutes';
import { notificationQuery } from './notification-query';

export const notificationService = {
  getFeed: (params = {}) => apiClient.get(`${ApiRoutes.notifications.feed}?${notificationQuery(params)}`),
  getUnreadCount: () => apiClient.get(ApiRoutes.notifications.unreadCount),
  markRead: (id) => apiClient.patch(ApiRoutes.notifications.markRead(id), {}),
  markUnread: (id) => apiClient.patch(ApiRoutes.notifications.markUnread(id), {}),
  markAllRead: (category) =>
    apiClient.patch(`${ApiRoutes.notifications.markAllRead}${category ? `?category=${encodeURIComponent(category)}` : ''}`, {}),
  getPreferences: () => apiClient.get(ApiRoutes.notifications.preferences),
  updatePreference: (category, values) => apiClient.patch(ApiRoutes.notifications.preferences, { category, ...values }),
  getRealtime: () => apiClient.get(`${ApiRoutes.notifications.realtime}?rows=20`),
  acknowledgeRealtime: (ids) => apiClient.post(ApiRoutes.notifications.acknowledgeRealtime, { ids }),
};
