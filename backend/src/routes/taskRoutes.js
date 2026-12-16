import express from 'express';
import {
  createTask,
  getTasks,
  updateTask,
  updateTaskStatus,
  deleteTask
} from '../controllers/taskController.js';
import { authenticateToken, authorizeRoles } from '../middleware/authMiddleware.js';

const router = express.Router();

// Get tasks (Admin gets all, Sales Rep gets only assigned)
router.get('/', authenticateToken, getTasks);

// Create task (Admin & Manager)
router.post('/', authenticateToken, authorizeRoles('ADMIN', 'MANAGER'), createTask);

// Update task status (Sales Rep only)
router.patch('/:id/status', authenticateToken, authorizeRoles('SALES_REPRESENTATIVE'), updateTaskStatus);

// Update task details (Admin & Manager)
router.put('/:id', authenticateToken, authorizeRoles('ADMIN', 'MANAGER'), updateTask);

// Delete task (Admin & Manager)
router.delete('/:id', authenticateToken, authorizeRoles('ADMIN', 'MANAGER'), deleteTask);

export default router;
