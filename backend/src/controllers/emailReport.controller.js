import { queryValue } from '../middlewares/validate.js';
import { sendData } from '../utils/response.js';
import * as emailReportService from '../services/emailReport.service.js';

function filters(req) {
  return {
    search: queryValue(req, 'search'),
    dateFrom: queryValue(req, 'date_from'),
    dateTo: queryValue(req, 'date_to'),
  };
}

export async function summary(req, res) {
  return sendData(res, await emailReportService.getEmailSummary(filters(req)));
}

export async function resend(req, res) {
  const email = await emailReportService.resendEmail(req.user, req.validatedParams.id);
  return sendData(res, { email });
}

export async function list(req, res) {
  const { rows, meta } = await emailReportService.listEmails({
    ...filters(req),
    status: queryValue(req, 'status'),
    page: queryValue(req, 'page', 1),
    limit: queryValue(req, 'limit', 20),
  });
  return sendData(res, rows, meta);
}
