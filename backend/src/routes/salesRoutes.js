import express from 'express';
import { getSalesLeads, qualifySalesLead, setFollowUpDate, getProjects } from '../controllers/salesController.js';
import { authenticateToken, authorizeRoles } from '../middleware/authMiddleware.js';

const router = express.Router();

router.get('/projects', authenticateToken, getProjects);
router.get('/leads', authenticateToken, authorizeRoles('ADMIN', 'MANAGER', 'SALES_REPRESENTATIVE'), getSalesLeads);
router.patch('/leads/:id/qualify', authenticateToken, authorizeRoles('ADMIN', 'MANAGER', 'SALES_REPRESENTATIVE'), qualifySalesLead);
router.patch('/leads/:id/follow-up', authenticateToken, authorizeRoles('ADMIN', 'MANAGER', 'SALES_REPRESENTATIVE'), setFollowUpDate);

export default router;

