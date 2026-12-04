import { get, post } from './client.js';

export async function getAdminEmailSummary(params = {}) {
  const payload = await get('/admin/emails/summary', params);
  return payload.data;
}

export async function listAdminEmails(params = {}) {
  const payload = await get('/admin/emails', params);
  return { rows: payload.data, meta: payload.meta };
}

export async function resendAdminEmail(id) {
  const payload = await post(`/admin/emails/${id}/resend`);
  return payload.data.email;
}
