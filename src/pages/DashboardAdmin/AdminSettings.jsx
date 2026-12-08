import { useEffect, useState } from 'react';
import axios from 'axios';
import { getAuthValue } from '../../utils/authSession';

const EMPTY_USER = {
  name: '',
  last_name: '',
  user_name: '',
  password: '',
  id_rol: '',
};

export default function AdminSettings() {
  const [form, setForm] = useState(EMPTY_USER);
  const [roles, setRoles] = useState([]);
  const [users, setUsers] = useState([]);
  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [message, setMessage] = useState({ type: '', text: '' });

  const loadSettings = async () => {
    setLoading(true);
    setMessage({ type: '', text: '' });

    try {
      const token = getAuthValue('token');
      const headers = { Authorization: `Bearer ${token}` };
      const [rolesResponse, usersResponse] = await Promise.all([
        axios.get(`${import.meta.env.VITE_API_URL}/api/auth/roles`, { headers }),
        axios.get(`${import.meta.env.VITE_API_URL}/api/auth/users`, { headers }),
      ]);

      const loadedRoles = rolesResponse.data?.data || [];
      setRoles(loadedRoles);
      setUsers(usersResponse.data?.data || []);
      setForm((current) => ({
        ...current,
        id_rol: current.id_rol || (loadedRoles[0]?.id ? String(loadedRoles[0].id) : ''),
      }));
    } catch (error) {
      setMessage({
        type: 'error',
        text: error.response?.data?.message || 'No se pudo cargar la configuración',
      });
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadSettings();
  }, []);

  const handleChange = (event) => {
    const { name, value } = event.target;
    setForm((current) => ({ ...current, [name]: value }));
  };

  const handleSubmit = async (event) => {
    event.preventDefault();
    setSubmitting(true);
    setMessage({ type: '', text: '' });

    try {
      const token = getAuthValue('token');
      const response = await axios.post(
        `${import.meta.env.VITE_API_URL}/api/auth/users`,
        { ...form, id_rol: Number(form.id_rol) },
        { headers: { Authorization: `Bearer ${token}` } }
      );

      setUsers((current) => [response.data.data, ...current]);
      setForm((current) => ({ ...EMPTY_USER, id_rol: current.id_rol }));
      setMessage({ type: 'success', text: 'Usuario agregado correctamente.' });
    } catch (error) {
      setMessage({
        type: 'error',
        text: error.response?.data?.message || 'No se pudo agregar el usuario',
      });
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="admin-settings-grid">
      <section className="admin-panel-card admin-user-card">
        <h2>Agregar usuario</h2>
        <p className="admin-panel-description">Crea una cuenta con acceso al portal.</p>

        {message.text && (
          <div className={`submit-message ${message.type}`} role="status">
            {message.text}
          </div>
        )}

        <form className="admin-form" onSubmit={handleSubmit}>
          <div className="admin-user-form-grid">
            <div className="form-group admin-field-group">
              <label htmlFor="name">Nombre</label>
              <input
                id="name"
                name="name"
                value={form.name}
                onChange={handleChange}
                className="form-input admin-input"
                placeholder="Nombre"
                required
              />
            </div>
            <div className="form-group admin-field-group">
              <label htmlFor="last_name">Apellidos</label>
              <input
                id="last_name"
                name="last_name"
                value={form.last_name}
                onChange={handleChange}
                className="form-input admin-input"
                placeholder="Apellidos"
                required
              />
            </div>
            <div className="form-group admin-field-group">
              <label htmlFor="user_name">Usuario</label>
              <input
                id="user_name"
                name="user_name"
                value={form.user_name}
                onChange={handleChange}
                className="form-input admin-input"
                placeholder="usuario"
                autoComplete="off"
                required
              />
            </div>
            <div className="form-group admin-field-group">
              <label htmlFor="password">Contraseña</label>
              <input
                id="password"
                name="password"
                type="password"
                value={form.password}
                onChange={handleChange}
                className="form-input admin-input"
                placeholder="Mínimo 8 caracteres"
                minLength={8}
                autoComplete="new-password"
                required
              />
            </div>
            <div className="form-group admin-field-group admin-user-role">
              <label htmlFor="id_rol">Rol</label>
              <select
                id="id_rol"
                name="id_rol"
                value={form.id_rol}
                onChange={handleChange}
                className="form-input admin-input"
                required
                disabled={loading || roles.length === 0}
              >
                <option value="">Selecciona un rol</option>
                {roles.map((role) => (
                  <option key={role.id} value={role.id}>{role.name_rol}</option>
                ))}
              </select>
            </div>
          </div>

          <div className="admin-form-actions">
            <button type="submit" className="submit-btn admin-submit" disabled={submitting || loading}>
              {submitting ? 'Guardando...' : 'Agregar usuario'}
            </button>
            <button
              type="button"
              className="action-btn secondary-action admin-cancel-btn"
              onClick={() => setForm((current) => ({ ...EMPTY_USER, id_rol: current.id_rol }))}
            >
              Limpiar
            </button>
          </div>
        </form>
      </section>

      <section className="admin-panel-card admin-users-list">
        <h2>Usuarios del portal</h2>
        {loading ? (
          <p className="admin-empty-state">Cargando usuarios...</p>
        ) : users.length === 0 ? (
          <p className="admin-empty-state">No hay usuarios registrados.</p>
        ) : (
          <div className="admin-user-list">
            {users.map((user) => (
              <article className="admin-user-row" key={user.id}>
                <div className="admin-user-avatar" aria-hidden="true">
                  {user.name.charAt(0).toUpperCase()}
                </div>
                <div className="admin-user-details">
                  <strong>{user.name} {user.last_name}</strong>
                  <span>@{user.user_name}</span>
                </div>
                <span className="admin-role-badge">{user.role_name}</span>
              </article>
            ))}
          </div>
        )}
      </section>
    </div>
  );
}
