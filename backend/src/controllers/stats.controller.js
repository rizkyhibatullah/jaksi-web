import * as statsService from '../services/stats.service.js';
import { sendData } from '../utils/response.js';

export async function dashboard(req, res) {
  return sendData(res, await statsService.getDashboard());
}

export async function overview(req, res) {
  return sendData(res, await statsService.getOverview());
}
