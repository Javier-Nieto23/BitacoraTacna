export const requireAdmin = (req, res, next) => {
  const roleName = String(req.user?.role_name || req.user?.role || '').toLowerCase();
  const isAdminRole = roleName === 'admin' || roleName === 'adm';

  if (!isAdminRole) {
    return res.status(403).json({
      success: false,
      message: 'Acceso restringido para administradores.',
    });
  }

  next();
};
