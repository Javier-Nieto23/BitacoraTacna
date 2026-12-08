import express from 'express';
import {
  createUser,
  listRoles,
  listUsers,
  login,
  verifyLogin,
} from '../controllers/authController.js';
import { authMiddleware } from '../middleware/auth.js';
import { requireAdmin } from '../middleware/admin.js';

const router = express.Router();

router.post('/login', login);
router.get('/verify', authMiddleware, verifyLogin);
router.get('/roles', authMiddleware, requireAdmin, listRoles);
router.get('/users', authMiddleware, requireAdmin, listUsers);
router.post('/users', authMiddleware, requireAdmin, createUser);

export default router;
