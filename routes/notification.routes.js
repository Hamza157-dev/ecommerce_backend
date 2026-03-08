import express from 'express';
import { auth } from '../middleware/auth.js';
import {
  getAllNotifications,
  getNotificationById,
  sendCustomNotification,
  getNotificationStats,
  getMyNotifications,
} from '../controllers/notification.controller.js';
import { requireAdmin } from '../middleware/roles.js';

const router = express.Router();

router.get('/me', auth, getMyNotifications);

// Admin-only routes
router.get('/admin/stats', auth, requireAdmin, getNotificationStats);
router.get('/admin', auth, requireAdmin, getAllNotifications);
router.get('/admin/:id', auth, requireAdmin, getNotificationById);
router.post('/admin/send', auth, requireAdmin, sendCustomNotification);

export default router;
