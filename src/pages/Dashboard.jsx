import { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import AdminOverview from './DashboardAdmin/AdminOverview';
import AdminRequests from './DashboardAdmin/AdminRequests';
import AdminVehicleForm from './DashboardAdmin/AdminVehicleForm';
import ThemeToggle from '../components/ThemeToggle';
import HelpButton from '../components/HelpButton';
import { clearAuthSession, getAuthValue } from '../utils/authSession';
import '../styles/Dashboard.css';

// Estructura general: menú lateral + pantalla activa.
// Cada pantalla vive en su propio archivo dentro de ./DashboardAdmin/
const PANELS = {
  dashboard: AdminOverview,
  requests: AdminRequests,
  vehicles: AdminVehicleForm,
};

const MENU_ITEMS = [
  {
    id: 'dashboard',
    label: 'Dashboard',
    icon: (
      <svg viewBox="0 0 24 24">
        <path d="M3 20h18" />
        <rect x="5" y="11" width="3" height="7" rx="1" />
        <rect x="10.5" y="5" width="3" height="13" rx="1" />
        <rect x="16" y="9" width="3" height="9" rx="1" />
      </svg>
    ),
  },
  {
    id: 'requests',
    label: 'Solicitudes pendientes',
    icon: (
      <svg viewBox="0 0 24 24">
        <path d="M21 16V8a2 2 0 0 0-1-1.73l-7-4a2 2 0 0 0-2 0l-7 4A2 2 0 0 0 3 8v8a2 2 0 0 0 1 1.73l7 4a2 2 0 0 0 2 0l7-4A2 2 0 0 0 21 16z" />
        <path d="M3.27 6.96 12 12.01l8.73-5.05" />
        <path d="M12 22.08V12" />
      </svg>
    ),
  },
  {
    id: 'vehicles',
    label: 'Agregar vehículo',
    icon: (
      <svg viewBox="0 0 24 24">
        <path d="M19 17h2c.6 0 1-.4 1-1v-3c0-.9-.7-1.7-1.5-1.9C18.7 10.6 16 10 16 10s-1.3-1.4-2.2-2.3c-.5-.4-1.1-.7-1.8-.7H5c-.6 0-1.1.4-1.4.9l-1.4 2.9A3.7 3.7 0 0 0 2 12v4c0 .6.4 1 1 1h2" />
        <circle cx="7" cy="17" r="2" />
        <path d="M9 17h6" />
        <circle cx="17" cy="17" r="2" />
      </svg>
    ),
  },
];

export default function AdminDashboard() {
  const navigate = useNavigate();
  const [showMenu, setShowMenu] = useState(true);
  const [activePanel, setActivePanel] = useState('dashboard');

  const normalizedRole = String(getAuthValue('userRole') || 'Operacion').toLowerCase();
  const isAdmin = normalizedRole === 'admin' || normalizedRole === 'adm';

  useEffect(() => {
    // OJO: esto solo oculta la interfaz. El backend debe validar el rol.
    if (!isAdmin) navigate('/dashboard');
  }, [navigate, isAdmin]);

  const handleLogout = () => {
    clearAuthSession();
    navigate('/');
  };

  const ActivePanel = PANELS[activePanel] || AdminOverview;

  return (
    <div className="dashboard-container admin-dashboard-page">
      <div className="admin-shell">
        <aside
          id="admin-nav"
          className={`admin-nav-panel ${showMenu ? 'open' : 'closed'}`}
          aria-label="Menú de administración"
        >
          <div className="admin-nav-top">
            <button
              type="button"
              className="admin-nav-toggle"
              onClick={() => setShowMenu((prev) => !prev)}
              aria-label={showMenu ? 'Minimizar menú' : 'Expandir menú'}
              aria-expanded={showMenu}
              aria-controls="admin-nav"
            >
              {showMenu ? '⟨' : '⟩'}
            </button>
          </div>

          <nav className="admin-nav-actions">
            {MENU_ITEMS.map((item) => (
              <button
                key={item.id}
                type="button"
                data-label={item.label}
                className={`admin-nav-item ${activePanel === item.id ? 'active' : ''}`}
                onClick={() => setActivePanel(item.id)}
                aria-current={activePanel === item.id ? 'page' : undefined}
              >
                <span className="side-menu-icon" aria-hidden="true">{item.icon}</span>
                <span className="admin-nav-text">{item.label}</span>
              </button>
            ))}
          </nav>

          <div className="admin-nav-footer">
            <ThemeToggle compact className="admin-nav-item" />
            <HelpButton />
            <button
              type="button"
              data-label="Volver"
              className="admin-nav-item"
              onClick={() => navigate('/dashboard')}
            >
              <span className="side-menu-icon" aria-hidden="true">
                <svg viewBox="0 0 24 24">
                  <path d="m12 19-7-7 7-7" />
                  <path d="M19 12H5" />
                </svg>
              </span>
              <span className="admin-nav-text">Volver</span>
            </button>

            <button
              type="button"
              data-label="Cerrar sesión"
              className="admin-nav-item admin-nav-item--danger"
              onClick={handleLogout}
            >
              <span className="side-menu-icon" aria-hidden="true">
                <svg viewBox="0 0 24 24">
                  <path d="M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4" />
                  <path d="m16 17 5-5-5-5" />
                  <path d="M21 12H9" />
                </svg>
              </span>
              <span className="admin-nav-text">Cerrar sesión</span>
            </button>
          </div>
        </aside>

        <main className="dashboard-main admin-main">
          <div className="welcome-section admin-welcome">
            <h1>Administración de Bitácora</h1>
            <p>Consulta solicitudes pendientes y registra vehículos nuevos.</p>
          </div>
          <ActivePanel />
        </main>
      </div>
    </div>
  );
}