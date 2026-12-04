import { bodyValue, queryValue } from '../middlewares/validate.js';
import { sendData } from '../utils/response.js';
import * as rewardsService from '../services/rewards.service.js';

export async function listRewards(req, res) {
  return sendData(res, await rewardsService.listNasabahRewards(req.user.id));
}

export async function listRedemptions(req, res) {
  const { rows, meta } = await rewardsService.listNasabahRedemptions(req.user.id, {
    page: queryValue(req, 'page', 1),
    limit: queryValue(req, 'limit', 20),
  });
  return sendData(res, rows, meta);
}

export async function redeem(req, res) {
  const result = await rewardsService.redeemReward(req.user, req.validatedParams.id, {
    note: bodyValue(req, 'note'),
  });
  res.status(201);
  return sendData(res, result);
}

export async function adminListRewards(req, res) {
  return sendData(res, await rewardsService.listAdminRewards());
}

export async function adminCreateReward(req, res) {
  const reward = await rewardsService.createReward(req.user, {
    name: bodyValue(req, 'name'),
    description: bodyValue(req, 'description'),
    points_cost: bodyValue(req, 'points_cost'),
    stock: bodyValue(req, 'stock'),
    is_active: bodyValue(req, 'is_active', true),
  });
  res.status(201);
  return sendData(res, { reward });
}

export async function adminUpdateReward(req, res) {
  const reward = await rewardsService.updateReward(req.user, req.validatedParams.id, {
    name: bodyValue(req, 'name'),
    description: bodyValue(req, 'description'),
    points_cost: bodyValue(req, 'points_cost'),
    stock: bodyValue(req, 'stock'),
    is_active: bodyValue(req, 'is_active'),
  });
  return sendData(res, { reward });
}

export async function adminListRedemptions(req, res) {
  const { rows, meta } = await rewardsService.listAdminRedemptions({
    page: queryValue(req, 'page', 1),
    limit: queryValue(req, 'limit', 20),
    status: queryValue(req, 'status'),
    search: queryValue(req, 'search'),
  });
  return sendData(res, rows, meta);
}

export async function adminProcessRedemption(req, res) {
  const redemption = await rewardsService.processRedemption(
    req.user,
    req.validatedParams.id,
    {
      status: bodyValue(req, 'status'),
      admin_note: bodyValue(req, 'admin_note'),
    },
  );
  return sendData(res, { redemption });
}
