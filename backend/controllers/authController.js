import pool from '../config/database.js';
import bcrypt from 'bcryptjs';
import { generateToken } from '../config/jwt.js';
import { createSessionIpFingerprint } from '../utils/sessionIp.js';

const normalizeRoleName = (role) => {
  const normalized = String(role || '').trim().toLowerCase();
  return normalized === 'admin' || normalized === 'adm' ? 'Admin' : 'Customer';
};

export const login = async (req, res) => {
  try {
    const user_name = req.body.user_name ?? req.body.usuario ?? '';
    const password = req.body.password ?? req.body.password_hash ?? '';

    if (!user_name || !password) {
      return res.status(400).json({
        success: false,
        message: 'Usuario y contraseña son requeridos',
      });
    }

    const result = await pool.query(
      `SELECT u.id, u.user_name, u.password_hash, u.name, u.last_name, u.id_rol, r.name_rol AS role_name
       FROM users u
       LEFT JOIN rol r ON r.id = u.id_rol
       WHERE u.user_name = $1`,
      [user_name]
    );

    const user = result.rows[0];

    if (!user) {
      return res.status(401).json({
        success: false,
        message: 'Usuario o contraseña incorrectos',
      });
    }

    const isPasswordValid = await bcrypt.compare(password, user.password_hash);

    if (!isPasswordValid) {
      return res.status(401).json({
        success: false,
        message: 'Usuario o contraseña incorrectos',
      });
    }

    const roleName = normalizeRoleName(user.role_name);
    const token = generateToken({
      id: user.id,
      role_name: roleName,
      user_name: user.user_name,
      session_ip: createSessionIpFingerprint(req),
    });

    res.json({
      success: true,
      message: 'Login exitoso',
      token,
      usuario: user.user_name,
      role_name: roleName,
      user: {
        id: user.id,
        user_name: user.user_name,
        name: user.name,
        last_name: user.last_name,
        role_name: roleName,
      },
    });
  } catch (error) {
    console.error('Error en login:', error);
    res.status(500).json({
      success: false,
      message: 'Error en el servidor',
      error: error.message,
    });
  }
};

export const verifyLogin = async (req, res) => {
  try {
    const result = await pool.query(
      `SELECT u.id, u.user_name, u.name, u.last_name, u.id_rol, r.name_rol AS role_name
       FROM users u
       LEFT JOIN rol r ON r.id = u.id_rol
       WHERE u.id = $1`,
      [req.user.id]
    );

    const user = result.rows[0];

    if (!user) {
      return res.status(404).json({
        success: false,
        message: 'Usuario no encontrado',
      });
    }

    res.json({
      success: true,
      usuario: {
        id: user.id,
        user_name: user.user_name,
        name: user.name,
        last_name: user.last_name,
        role_name: normalizeRoleName(user.role_name),
      },
    });
  } catch (error) {
    console.error('Error verificando usuario:', error);
    res.status(500).json({
      success: false,
      message: 'Error en el servidor',
    });
  }
};

export const listRoles = async (_req, res) => {
  try {
    const result = await pool.query(
      'SELECT id, name_rol FROM rol ORDER BY id'
    );

    return res.json({
      success: true,
      data: result.rows.map((role) => ({
        ...role,
        name_rol: normalizeRoleName(role.name_rol),
      })),
    });
  } catch (error) {
    console.error('Error listando roles:', error);
    return res.status(500).json({
      success: false,
      message: 'No se pudieron cargar los roles',
    });
  }
};

export const listUsers = async (_req, res) => {
  try {
    const result = await pool.query(
      `SELECT u.id, u.name, u.last_name, u.user_name, r.name_rol AS role_name
       FROM users u
       INNER JOIN rol r ON r.id = u.id_rol
       ORDER BY u.id DESC`
    );

    return res.json({
      success: true,
      data: result.rows.map((user) => ({
        ...user,
        role_name: normalizeRoleName(user.role_name),
      })),
    });
  } catch (error) {
    console.error('Error listando usuarios:', error);
    return res.status(500).json({
      success: false,
      message: 'No se pudieron cargar los usuarios',
    });
  }
};

export const createUser = async (req, res) => {
  const name = String(req.body.name || '').trim();
  const lastName = String(req.body.last_name || '').trim();
  const userName = String(req.body.user_name || '').trim();
  const password = String(req.body.password || '');
  const roleId = Number(req.body.id_rol);

  if (!name || !lastName || !userName || !password || !Number.isInteger(roleId)) {
    return res.status(400).json({
      success: false,
      message: 'Todos los campos son requeridos y el rol debe ser válido',
    });
  }

  if (password.length < 8) {
    return res.status(400).json({
      success: false,
      message: 'La contraseña debe tener al menos 8 caracteres',
    });
  }

  try {
    const roleResult = await pool.query(
      'SELECT id, name_rol FROM rol WHERE id = $1',
      [roleId]
    );

    if (!roleResult.rows[0]) {
      return res.status(400).json({
        success: false,
        message: 'El rol seleccionado no existe',
      });
    }

    const passwordHash = await bcrypt.hash(password, 10);
    const result = await pool.query(
      `INSERT INTO users (id_rol, name, last_name, user_name, password_hash)
       VALUES ($1, $2, $3, $4, $5)
       RETURNING id, name, last_name, user_name, id_rol`,
      [roleId, name, lastName, userName, passwordHash]
    );

    return res.status(201).json({
      success: true,
      message: 'Usuario creado correctamente',
      data: {
        ...result.rows[0],
        role_name: normalizeRoleName(roleResult.rows[0].name_rol),
      },
    });
  } catch (error) {
    if (error.code === '23505') {
      return res.status(409).json({
        success: false,
        message: 'Ese nombre de usuario ya está registrado',
      });
    }

    console.error('Error creando usuario:', error);
    return res.status(500).json({
      success: false,
      message: 'No se pudo crear el usuario',
    });
  }
};
