import express from 'express';
import { adminStats } from '../controllers/admin.controller.js';
import { auth } from '../middleware/auth.js';
import { requireAdmin } from '../middleware/roles.js';

const router = express.Router();

router.get('/stats', auth, requireAdmin, adminStats);

export default router;