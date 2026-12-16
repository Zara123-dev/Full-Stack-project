import express from 'express';
import { createSiteVisit, getSiteVisits, updateSiteVisitStatus, deleteSiteVisit } from '../controllers/siteVisitController.js';
import { authenticateToken, authorizeRoles } from '../middleware/authMiddleware.js';

const router = express.Router();

router.get('/', authenticateToken, getSiteVisits);

router.post(
  '/',
  authenticateToken,
  authorizeRoles('ADMIN', 'MANAGER', 'SALES_REPRESENTATIVE'),
  createSiteVisit
);

router.patch(
  '/:id/status',
  authenticateToken,
  authorizeRoles('ADMIN', 'MANAGER', 'SALES_REPRESENTATIVE'),
  updateSiteVisitStatus
);

router.delete(
  '/:id',
  authenticateToken,
  authorizeRoles('ADMIN', 'MANAGER'),
  deleteSiteVisit
);

export default router;
