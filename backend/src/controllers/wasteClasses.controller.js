import * as wasteClassesService from '../services/wasteClasses.service.js';
import { sendData } from '../utils/response.js';

export async function list(req, res) {
  return sendData(res, await wasteClassesService.listWasteClasses());
}

export async function detail(req, res) {
  return sendData(res, await wasteClassesService.getWasteClass(req.validatedParams.id));
}
