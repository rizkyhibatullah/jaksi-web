import { Router } from 'express';
import * as controller from '../controllers/kebakaran.controller.js';
import {
  analisisJarakRules,
  createHidranRules,
  createKejadianRules,
  hidranPresisiRules,
  hidranRules,
  hotspotRules,
  objekVitalRules,
  posPemadamRules,
  rekomendasiHidranRules,
  risikoKelurahanRules,
  updateHidranRules,
} from '../validators/kebakaran.validator.js';
import { validate } from '../middlewares/validate.js';
import {
  optionalAuth,
  requireAuth,
  requirePasswordChanged,
  requireRole,
} from '../middlewares/auth.js';
import { ADMIN_ROLES } from '../constants/roles.js';

const router = Router();

router.get('/akses-saya', optionalAuth, controller.aksesSaya);
router.get('/batas-wilayah', controller.batasWilayah);
router.get('/ringkasan-eksekutif', controller.ringkasanEksekutif);
router.get('/risiko-kelurahan', risikoKelurahanRules, validate, controller.risikoKelurahan);
router.get('/hotspot-stdbscan', hotspotRules, validate, controller.hotspot);
router.get('/pos-pemadam', posPemadamRules, validate, controller.posPemadam);
router.get('/hidran', hidranRules, validate, controller.hidran);
router.get('/hidran-presisi', hidranPresisiRules, validate, controller.hidranPresisi);
router.post(
  '/hidran-presisi',
  requireAuth,
  requirePasswordChanged,
  requireRole(...ADMIN_ROLES),
  createHidranRules,
  validate,
  controller.createHidranPresisi,
);
router.patch(
  '/hidran-presisi/:id_hidran',
  requireAuth,
  requirePasswordChanged,
  requireRole(...ADMIN_ROLES),
  updateHidranRules,
  validate,
  controller.updateHidranPresisi,
);
router.get(
  '/rekomendasi-hidran-baru',
  rekomendasiHidranRules,
  validate,
  controller.rekomendasiHidran,
);
router.get('/objek-vital', objekVitalRules, validate, controller.objekVital);
router.get('/statistik-grafik', controller.statistikGrafik);
router.get('/analisis-jarak-mitigasi', analisisJarakRules, validate, controller.analisisJarak);
router.post(
  '/kejadian-kebakaran',
  requireAuth,
  requirePasswordChanged,
  requireRole(...ADMIN_ROLES),
  createKejadianRules,
  validate,
  controller.createKejadianKebakaran,
);
router.get(
  '/admin/status-pemodelan',
  requireAuth,
  requirePasswordChanged,
  requireRole(...ADMIN_ROLES),
  controller.statusPemodelan,
);
router.post(
  '/admin/jalankan-ulang-pemodelan',
  requireAuth,
  requirePasswordChanged,
  requireRole(...ADMIN_ROLES),
  controller.jalankanUlangPemodelan,
);

export default router;
