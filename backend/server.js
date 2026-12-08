import express from 'express';
import cors from 'cors';
import dotenv from 'dotenv';
import pool from './config/database.js';
import authRoutes from './routes/authRoutes.js';
import solicitudesRoutes from './routes/solicitudesRoutes.js';
import vehiculosRoutes from './routes/vehiculosRoutes.js';
import supportRoutes from './routes/supportRoutes.js';
import { ensureRequestCarSchema } from './migrations/requestCar.js';
import { ensureSupportReportsSchema } from './migrations/supportReports.js';

dotenv.config();

const app = express();
const PORT = process.env.PORT || 3000;
const jwtSecret = String(process.env.JWT_SECRET || '').trim();

if (!jwtSecret) {
  console.error('[CONFIG] Falta JWT_SECRET. Configúralo como secreto antes de iniciar el backend.');
  process.exit(1);
}

const configuredFrontendUrl = String(process.env.FRONTEND_URL || '')
  .split(',')
  .map((url) => url.trim())
  .filter(Boolean);
const allowedOrigins = [
  'http://localhost:5173',
  'http://127.0.0.1:5173',
  ...configuredFrontendUrl,
];

app.set('trust proxy', 1);

// Middleware
app.use(cors({
  origin(origin, callback) {
    if (!origin || allowedOrigins.includes(origin)) {
      return callback(null, true);
    }

    return callback(new Error(`Origen no permitido por CORS: ${origin}`));
  },
  credentials: true,
}));
app.use(express.json({ limit: '12mb' }));

// Rutas
app.use('/api/auth', authRoutes);
app.use('/api/solicitudes', solicitudesRoutes);
app.use('/api/vehiculos', vehiculosRoutes);
app.use('/api/support', supportRoutes);

// Ruta de prueba
app.get('/api/health', async (req, res) => {
  try {
    await pool.query('SELECT 1');
    res.json({
      status: 'Backend activo',
      database: 'connected',
      timestamp: new Date(),
    });
  } catch (error) {
    res.status(503).json({
      status: 'Backend activo',
      database: 'disconnected',
      timestamp: new Date(),
      error: error.message,
    });
  }
});

// Manejo de errores 404
app.use((req, res) => {
  res.status(404).json({ success: false, message: 'Ruta no encontrada' });
});

const startServer = async () => {
  try {
    await ensureRequestCarSchema();
    await ensureSupportReportsSchema();
    console.log('[DB] Esquema request_car verificado correctamente.');
  } catch (error) {
    console.error('[DB] No se pudo verificar request_car:', error);
    process.exitCode = 1;
    await pool.end();
    return;
  }

  app.listen(PORT, () => {
    const databaseTarget = process.env.DATABASE_URL
      ? 'DATABASE_URL configurada'
      : `${process.env.DB_HOST || 'N/A'}:${process.env.DB_PORT || 'N/A'}/${process.env.DB_NAME || 'N/A'}`;

    console.log(`🚀 Servidor ejecutándose en http://localhost:${PORT}`);
    console.log(`📦 Base de datos: ${databaseTarget}`);
  });
};

startServer();
