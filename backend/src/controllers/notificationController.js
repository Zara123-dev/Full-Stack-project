import prisma from '../utils/prisma.js';
import sseService from '../services/sseService.js';

// SSE Stream endpoint for real-time notifications
export const streamNotifications = (req, res, next) => {
  try {
    const userId = req.user?.id;
    const role = req.user?.role;
    if (!userId) {
      return res.status(401).json({ success: false, message: 'Unauthorized' });
    }

    sseService.addClient(userId, role, res, req);
  } catch (error) {
    next(error);
  }
};

export const getNotifications = async (req, res, next) => {
  try {
    const userId = req.user?.id;
    if (!userId) {
      return res.status(401).json({ success: false, message: 'Unauthorized' });
    }

    const notifications = await prisma.notification.findMany({
      where: { userId },
      orderBy: { createdAt: 'desc' },
      take: 50
    });

    const unreadCount = await prisma.notification.count({
      where: { userId, isRead: false }
    });

    res.json({
      success: true,
      unreadCount,
      notifications
    });
  } catch (error) {
    next(error);
  }
};

// Mark single notification as read
export const markAsRead = async (req, res, next) => {
  try {
    const { id } = req.params;
    const userId = req.user?.id;

    await prisma.notification.updateMany({
      where: { id, userId },
      data: { isRead: true }
    });

    res.json({
      success: true,
      message: 'Notification marked as read'
    });
  } catch (error) {
    next(error);
  }
};

// Mark all notifications as read for logged in user
export const markAllAsRead = async (req, res, next) => {
  try {
    const userId = req.user?.id;

    await prisma.notification.updateMany({
      where: { userId, isRead: false },
      data: { isRead: true }
    });

    res.json({
      success: true,
      message: 'All notifications marked as read'
    });
  } catch (error) {
    next(error);
  }
};

// Delete single notification for logged in user
export const deleteNotification = async (req, res, next) => {
  try {
    const { id } = req.params;
    const userId = req.user?.id;

    await prisma.notification.deleteMany({
      where: { id, userId }
    });

    res.json({
      success: true,
      message: 'Notification deleted successfully'
    });
  } catch (error) {
    next(error);
  }
};

// Clear all notifications for logged in user
export const clearAllNotifications = async (req, res, next) => {
  try {
    const userId = req.user?.id;

    await prisma.notification.deleteMany({
      where: { userId }
    });

    res.json({
      success: true,
      message: 'All notifications cleared successfully'
    });
  } catch (error) {
    next(error);
  }
};

// Delete multiple selected notifications for logged in user
export const deleteSelectedNotifications = async (req, res, next) => {
  try {
    const { ids } = req.body;
    const userId = req.user?.id;

    if (!Array.isArray(ids) || ids.length === 0) {
      return res.status(400).json({
        success: false,
        message: 'No notification IDs provided'
      });
    }

    await prisma.notification.deleteMany({
      where: {
        id: { in: ids },
        userId
      }
    });

    res.json({
      success: true,
      message: `${ids.length} notifications deleted successfully`
    });
  } catch (error) {
    next(error);
  }
};
