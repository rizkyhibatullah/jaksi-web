import { bodyValue, queryValue } from '../middlewares/validate.js';
import { sendData } from '../utils/response.js';
import * as wastePricesService from '../services/wastePrices.service.js';
import * as wastePriceMarginsService from '../services/wastePriceMargins.service.js';

export async function listAdminPrices(req, res) {
  const result = await wastePricesService.listAdminPrices(queryValue(req, 'date'));
  return sendData(res, result);
}

export async function listPriceHistory(req, res) {
  const history = await wastePricesService.getHistory({
    wasteClassId: queryValue(req, 'waste_class_id'),
    condition: queryValue(req, 'condition'),
  });
  return sendData(res, { history });
}

export async function createWastePrice(req, res) {
  const price = await wastePricesService.createPrice(req.user, {
    waste_class_id: bodyValue(req, 'waste_class_id'),
    condition: bodyValue(req, 'condition'),
    price: bodyValue(req, 'price'),
    effective_from: bodyValue(req, 'effective_from'),
    notes: bodyValue(req, 'notes'),
  });
  res.status(201);
  return sendData(res, { price });
}

export async function listUnitPrices(req, res) {
  const result = await wastePricesService.listUnitPrices(queryValue(req, 'date'));
  return sendData(res, result);
}

export async function listPriceNews(req, res) {
  const result = await wastePricesService.listPriceNews(queryValue(req, 'limit'));
  return sendData(res, result);
}

export async function listAdminSellPrices(req, res) {
  const result = await wastePricesService.listAdminSellPrices(queryValue(req, 'date'));
  return sendData(res, result);
}

export async function listSellPriceHistory(req, res) {
  const history = await wastePricesService.getSellHistory({
    wasteClassId: queryValue(req, 'waste_class_id'),
    condition: queryValue(req, 'condition'),
  });
  return sendData(res, { history });
}

export async function createWasteSellPrice(req, res) {
  const price = await wastePricesService.createSellPrice(req.user, {
    waste_class_id: bodyValue(req, 'waste_class_id'),
    condition: bodyValue(req, 'condition'),
    price: bodyValue(req, 'price'),
    effective_from: bodyValue(req, 'effective_from'),
    notes: bodyValue(req, 'notes'),
  });
  res.status(201);
  return sendData(res, { price });
}

export async function adminMarginDashboard(req, res) {
  const result = await wastePriceMarginsService.getMarginDashboard({
    date: queryValue(req, 'date'),
    dateFrom: queryValue(req, 'date_from'),
    dateTo: queryValue(req, 'date_to'),
  });
  return sendData(res, result);
}

export async function unitMarginDashboard(req, res) {
  const result = await wastePriceMarginsService.getMarginDashboard({
    unitId: req.user.unit_id,
    date: queryValue(req, 'date'),
    dateFrom: queryValue(req, 'date_from'),
    dateTo: queryValue(req, 'date_to'),
  });
  return sendData(res, result);
}
