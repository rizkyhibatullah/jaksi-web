import { get, patch, post } from './client.js';

export async function listNotifications(params = {}) {
  const payload = await get('/notifications', params);
  return { rows: payload.data, meta: payload.meta };
}

export async function markNotificationRead(id) {
  const payload = await patch(`/notifications/${id}/read`);
  return payload.data.notification;
}

export async function markAllNotificationsRead() {
  const payload = await post('/notifications/read-all');
  return payload.data;
}
