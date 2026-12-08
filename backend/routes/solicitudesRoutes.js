import express from 'express';
import {
  crearSolicitud,
  obtenerSolicitudes,
  obtenerSolicitudesPendientes,
  obtenerSalidaDisponible,
  obtenerVehiculoParaDevolucion,
  obtenerVehiculosPorDevolver,
  obtenerHistorialDevoluciones,
  obtenerEstadisticasDashboard,
  monitorearVehiculosEnUso,
  registrarSalidaVehiculo,
  registrarDevolucionVehiculo,
  resolverSolicitud,
  verificarDisponibilidadVehiculo,
} from '../controllers/solicitudesController.js';
import { authMiddleware } from '../middleware/auth.js';
import { requireAdmin } from '../middleware/admin.js';

const router = express.Router();

router.get('/disponibilidad', authMiddleware, verificarDisponibilidadVehiculo);
router.get('/por-devolver', authMiddleware, obtenerVehiculosPorDevolver);
router.get('/pendientes', authMiddleware, requireAdmin, obtenerSolicitudesPendientes);
router.get('/monitoreo', authMiddleware, requireAdmin, monitorearVehiculosEnUso);
router.get('/historial-devoluciones', authMiddleware, requireAdmin, obtenerHistorialDevoluciones);
router.get('/estadisticas', authMiddleware, requireAdmin, obtenerEstadisticasDashboard);
router.post('/crear', authMiddleware, crearSolicitud);
router.post('/:id/resolver', authMiddleware, requireAdmin, resolverSolicitud);
router.post('/devolucion', authMiddleware, registrarDevolucionVehiculo);
router.get('/mis-solicitudes', authMiddleware, obtenerSolicitudes);
router.get('/salida-disponible', authMiddleware, obtenerSalidaDisponible);
router.get('/devolucion-activa', authMiddleware, obtenerVehiculoParaDevolucion);
router.post('/salida/:id', authMiddleware, registrarSalidaVehiculo);

export default router;
