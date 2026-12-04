import { Router } from 'express';
import healthRoutes from './health.routes.js';
import wasteClassesRoutes from './wasteClasses.routes.js';
import facilitiesRoutes from './facilities.routes.js';
import estimationsRoutes from './estimations.routes.js';
import detectionsRoutes from './detections.routes.js';
import statsRoutes from './stats.routes.js';
import gisRoutes from './gis.routes.js';
import kebakaranRoutes from './kebakaran.routes.js';
import recommendationsRoutes from './recommendations.routes.js';
import authRoutes from './auth.routes.js';
import adminRoutes from './admin.routes.js';
import usersRoutes from './users.routes.js';
import unitsRoutes from './units.routes.js';
import publicUnitsRoutes from './publicUnits.routes.js';
import unitRoutes from './unit.routes.js';
import nasabahRoutes from './nasabah.routes.js';
import auditRoutes from './audit.routes.js';
import notificationsRoutes from './notifications.routes.js';
import adminTransactionsRoutes from './adminTransactions.routes.js';
import adminEmailsRoutes from './adminEmails.routes.js';
import adminRewardsRoutes from './adminRewards.routes.js';
import adminPointsRoutes from './adminPoints.routes.js';
import wastePricesRoutes from './wastePrices.routes.js';
import rewardsRoutes from './rewards.routes.js';
import pointsRoutes from './points.routes.js';

const router = Router();

router.use('/health', healthRoutes);
router.use('/waste-classes', wasteClassesRoutes);
router.use('/waste-prices', wastePricesRoutes);
router.use('/facilities', facilitiesRoutes);
router.use('/estimations', estimationsRoutes);
router.use('/detections', detectionsRoutes);
router.use('/stats', statsRoutes);
router.use('/gis', gisRoutes);
router.use('/kebakaran', kebakaranRoutes);
router.use('/recommendations', recommendationsRoutes);
router.use('/auth', authRoutes);
router.use('/admin/auth', authRoutes);
router.use('/admin/users', usersRoutes);
router.use('/admin/units', unitsRoutes);
router.use('/admin/audit', auditRoutes);
router.use('/admin/transactions', adminTransactionsRoutes);
router.use('/admin/emails', adminEmailsRoutes);
router.use('/admin/rewards', adminRewardsRoutes);
router.use('/admin/points', adminPointsRoutes);
router.use('/admin', adminRoutes);
router.use('/unit', unitRoutes);
router.use('/nasabah/rewards', rewardsRoutes);
router.use('/nasabah/points', pointsRoutes);
router.use('/nasabah', nasabahRoutes);
router.use('/units', publicUnitsRoutes);
router.use('/notifications', notificationsRoutes);

export default router;


