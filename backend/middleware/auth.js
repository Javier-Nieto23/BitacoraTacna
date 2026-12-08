import { verifyToken } from '../config/jwt.js';
import { sessionIpMatches } from '../utils/sessionIp.js';

export const authMiddleware = (req, res, next) => {
  try {
    const authHeader = req.headers.authorization;

    if (!authHeader || !authHeader.startsWith('Bearer ')) {
      return res.status(401).json({
        success: false,
        message: 'Token no proporcionado',
      });
    }

    const token = authHeader.substring(7);
    const decoded = verifyToken(token);

    if (!decoded) {
      return res.status(401).json({
        success: false,
        message: 'Token inválido o expirado',
      });
    }

    if (!sessionIpMatches(req, decoded.session_ip)) {
      return res.status(401).json({
        success: false,
        code: 'SESSION_IP_CHANGED',
        message: 'La sesión no es válida desde esta dirección IP. Inicia sesión nuevamente.',
      });
    }

    req.user = decoded;
    next();
  } catch (error) {
    res.status(500).json({
      success: false,
      message: 'Error en autenticación',
    });
  }
};
