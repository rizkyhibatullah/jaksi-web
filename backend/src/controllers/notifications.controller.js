import { queryValue } from '../middlewares/validate.js';
import { sendData } from '../utils/response.js';
import * as notificationsService from '../services/notifications.service.js';

export async function list(req, res) {
  const { rows, meta } = await notificationsService.listNotifications(req.user, {
    page: queryValue(req, 'page', 1),
    limit: queryValue(req, 'limit', 20),
    unreadOnly: queryValue(req, 'unread_only', 'false') === 'true',
  });
  return sendData(res, rows, meta);
}

export async function markRead(req, res) {
  return sendData(res, {
    notification: await notificationsService.markRead(req.user, req.validatedParams.id),
  });
}

export async function markAllRead(req, res) {
  return sendData(res, await notificationsService.markAllRead(req.user));
}
