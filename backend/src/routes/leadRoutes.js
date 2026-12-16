import express from 'express';
import {
  importLeads,
  createManualLead,
  getLeads,
  getLeadById,
  downloadSampleTemplate,
  exportLeadsCSV,
  updateLeadStage,
  getNegotiationLeads,
  getClosedDeals,
  deleteSingleLead,
  deleteAllLeads,
  deleteBulkLeads,
  assignLead,
  assignBulkLeads,
  getUncontactedReminders,
  getUnassignedReminders,
  getProjects,
  getSources,
  getSidebarStageAnalytics,
  getCallStatusAnalytics,
  requestAssistance,
  resolveAssistance
} from '../controllers/leadController.js';
import { uploadExcel } from '../middleware/uploadMiddleware.js';
import { authenticateToken, authorizeRoles } from '../middleware/authMiddleware.js';

const router = express.Router();

// Export all leads to CSV (Admin only)
router.get('/export-csv', authenticateToken, authorizeRoles('ADMIN'), exportLeadsCSV);

// Sidebar stage breakdown percentage analytics
router.get('/sidebar-stats', authenticateToken, getSidebarStageAnalytics);

// Call status analytics (project-wise)
router.get('/call-status-analytics', authenticateToken, getCallStatusAnalytics);

// Get unique project/property list
router.get('/projects', authenticateToken, getProjects);

// Get unique lead source list (dynamic filter)
router.get('/sources', authenticateToken, getSources);

// Download sample Excel template
router.get('/sample-template', downloadSampleTemplate);

// Uncontacted 10-min reminder notifications
router.get('/uncontacted-reminders', authenticateToken, getUncontactedReminders);

// Admin Unassigned 10-min lead popup notifications
router.get('/unassigned-reminders', authenticateToken, authorizeRoles('ADMIN'), getUnassignedReminders);

// Get leads in active negotiation stage
router.get('/negotiations', authenticateToken, getNegotiationLeads);

// Get closed deals
router.get('/closed-deals', authenticateToken, getClosedDeals);

// Create Manual Lead (All Portals: ADMIN, MANAGER, SALES_REPRESENTATIVE)
router.post(
  '/',
  authenticateToken,
  authorizeRoles('ADMIN', 'MANAGER', 'SALES_REPRESENTATIVE'),
  createManualLead
);

// Delete Bulk Leads by IDs
router.post(
  '/delete-bulk',
  authenticateToken,
  authorizeRoles('ADMIN', 'MANAGER'),
  deleteBulkLeads
);

// Assign Bulk Leads to Manager and/or Sales Representative (Admin & Manager)
router.patch(
  '/assign-bulk',
  authenticateToken,
  authorizeRoles('ADMIN', 'MANAGER'),
  assignBulkLeads
);

// Import Excel Leads (Admin Portal)
router.post(
  '/import',
  authenticateToken,
  authorizeRoles('ADMIN'),
  uploadExcel.single('file'),
  importLeads
);

// Delete All Leads (Admin only)
router.delete(
  '/all',
  authenticateToken,
  authorizeRoles('ADMIN'),
  deleteAllLeads
);

// Get All Leads with search, sorting, and date filters
router.get('/', authenticateToken, getLeads);

// Get Lead by ID
router.get('/:id', authenticateToken, getLeadById);

// Assign Lead to Manager and/or Sales Representative (Admin & Manager)
router.patch(
  '/:id/assign',
  authenticateToken,
  authorizeRoles('ADMIN', 'MANAGER'),
  assignLead
);

// Delete Single Lead by ID (Admin & Manager)
router.delete(
  '/:id',
  authenticateToken,
  authorizeRoles('ADMIN', 'MANAGER'),
  deleteSingleLead
);

// Update Lead Pipeline Stage
router.patch('/:id/stage', authenticateToken, authorizeRoles('ADMIN', 'MANAGER', 'SALES_REPRESENTATIVE'), updateLeadStage);

// Request Assistance on Lead (Sales Rep, Manager, Admin)
router.post(
  '/:id/request-assistance',
  authenticateToken,
  requestAssistance
);

// Resolve Assistance on Lead (Admin & Manager)
router.patch(
  '/:id/resolve-assistance',
  authenticateToken,
  authorizeRoles('ADMIN', 'MANAGER'),
  resolveAssistance
);

export default router;
