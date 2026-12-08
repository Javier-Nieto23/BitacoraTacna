import express from 'express';
import { createSupportReport } from '../controllers/supportController.js';
import { authMiddleware } from '../middleware/auth.js';

const router = express.Router();

router.post('/reports', authMiddleware, createSupportReport);

export default router;
