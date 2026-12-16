import express from 'express';
import { getManagerLeads } from '../controllers/managerController.js';
import { authenticateToken, authorizeRoles } from '../middleware/authMiddleware.js';

const router = express.Router();

router.get('/leads', authenticateToken, authorizeRoles('ADMIN', 'MANAGER'), getManagerLeads);

export default router;
