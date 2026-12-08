export function normalizeRole(role) {
  const normalized = String(role || '').trim().toLowerCase();

  if (normalized === 'admin' || normalized === 'adm') {
    return 'Admin';
  }

  if (normalized === 'customer' || normalized === 'cliente' || normalized === 'operacion') {
    return 'Customer';
  }

  return '';
}
