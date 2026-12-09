import express from 'express';
import {
  buscarVehiculoPorPlaca,
  crearVehiculo,
  actualizarVehiculo,
  eliminarVehiculo,
  listarVehiculosAdmin,
  listarVehiculosDisponibles,
} from '../controllers/vehiculosController.js';
import { authMiddleware } from '../middleware/auth.js';
import { requireAdmin } from '../middleware/admin.js';

const router = express.Router();

router.post('/', authMiddleware, requireAdmin, crearVehiculo);
router.get('/', authMiddleware, requireAdmin, listarVehiculosAdmin);
router.put('/:id', authMiddleware, requireAdmin, actualizarVehiculo);
router.delete('/:id', authMiddleware, requireAdmin, eliminarVehiculo);
router.get('/lookup', authMiddleware, buscarVehiculoPorPlaca);
router.get('/disponibles', listarVehiculosDisponibles);

export default router;
