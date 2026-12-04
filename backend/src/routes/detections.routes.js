import { Router } from 'express';
import * as controller from '../controllers/detections.controller.js';
import {
  detectionEstimationRules,
  detectionIdRule,
} from '../validators/detections.validator.js';
import { validate } from '../middlewares/validate.js';
import { rateLimit } from '../middlewares/rateLimit.js';
import { uploadDetectionImage } from '../middlewares/upload.js';

const router = Router();

router.post(
  '/',
  rateLimit({ windowMs: 60000, max: 10, keyPrefix: 'detections' }),
  uploadDetectionImage,
  controller.create,
);
router.post(
  '/:id/estimations',
  rateLimit({ windowMs: 60000, max: 30, keyPrefix: 'detection-estimations' }),
  detectionIdRule,
  detectionEstimationRules,
  validate,
  controller.estimate,
);
router.get('/:id', detectionIdRule, validate, controller.detail);
router.get('/:id/image', detectionIdRule, validate, controller.image);
router.get('/:id/annotated-image', detectionIdRule, validate, controller.annotatedImage);

export default router;
