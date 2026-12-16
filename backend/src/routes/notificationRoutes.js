import express from 'express';
import { authenticateToken } from '../middleware/authMiddleware.js';
import {
  getNotifications,
  streamNotifications,
  markAsRead,
  markAllAsRead,
  deleteNotification,
  clearAllNotifications,
  deleteSelectedNotifications
} from '../controllers/notificationController.js';

const router = express.Router();

router.use(authenticateToken);

router.get('/stream', streamNotifications);
router.get('/', getNotifications);
router.patch('/read-all', markAllAsRead);
router.patch('/:id/read', markAsRead);
router.delete('/clear-all', clearAllNotifications);
router.post('/delete-batch', deleteSelectedNotifications);
router.delete('/:id', deleteNotification);

export default router;
