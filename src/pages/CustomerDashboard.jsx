import { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import CustomerVehicleRequest from './DashboardCustomer/CustomerVehicleRequest';
import CustomerVehicleExit from './DashboardCustomer/CustomerVehicleExit';
import CustomerVehicleReturn from './DashboardCustomer/CustomerVehicleReturn';
import Vehicles from './DashboardAdmin/Vehicles';
import { normalizeRole } from '../utils/roles';
import ThemeToggle from '../components/ThemeToggle';
import HelpButton from '../components/HelpButton';
import { clearAuthSession, getAuthValue } from '../utils/authSession';
import '../styles/Dashboard.css';

const CUSTOMER_PANELS = {
  dashboard: {
    eyebrow: 'Centro de movilidad',
    title: 'Portal de Bitácora',
    description: 'Todo lo que necesitas para solicitar, utilizar y devolver un vehículo.',
  },
  request: {
    eyebrow: 'Nueva solicitud',
    title: 'Solicitar un vehículo',
    description: 'Identifica un vehículo disponible y completa los datos de tu traslado.',
  },
  exit: {
    eyebrow: 'Inicio de recorrido',
    title: 'Registrar salida',
    description: 'Confirma la información aprobada y el kilometraje antes de partir.',
  },
  return: {
    eyebrow: 'Cierre de recorrido',
    title: 'Reportar devolución',
    description: 'Entrega el vehículo, registra sus condiciones y adjunta las evidencias.',
  },
  vehicles: {
    eyebrow: 'Parque vehicular',
    title: 'Vehículos disponibles',
    description: 'Consulta las unidades disponibles antes de iniciar una solicitud.',
  },
};

const DASHBOARD_ACTIONS = [
  {
    panel: 'request',
    step: '01',
    title: 'Solicitar un vehículo',
    description: 'Escanea un vehículo disponible y crea una nueva solicitud.',
    icon: (
      <svg viewBox="0 0 24 24">
        <path d="M8 3H5a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2v-3" />
        <path d="M13 3h8v8M10 14 21 3" />
      </svg>
    ),
  },
  {
    panel: 'exit',
    step: '02',
    title: 'Dar salida al vehículo',
    description: 'Confirma una solicitud aprobada e inicia tu traslado.',
    icon: (
      <svg viewBox="0 0 24 24">
        <path d="M10 17l5-5-5-5" />
        <path d="M15 12H3" />
        <path d="M21 19V5a2 2 0 0 0-2-2h-4" />
      </svg>
    ),
  },
  {
    panel: 'return',
    step: '03',
    title: 'Reportar regreso',
    description: 'Registra kilometraje, combustible y fotografías de entrega.',
    icon: (
      <svg viewBox="0 0 24 24">
        <path d="m14 7-5 5 5 5" />
        <path d="M9 12h12" />
        <path d="M3 5v14a2 2 0 0 0 2 2h4" />
      </svg>
    ),
  },
  {
    panel: 'vehicles',
    step: '04',
    title: 'Vehículos disponibles',
    description: 'Consulta el parque vehicular listo para tu próximo recorrido.',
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

export default function CustomerDashboard({ initialPanel = 'dashboard' }) {
  const navigate = useNavigate();
  const [activePanel, setActivePanel] = useState(initialPanel);
  const role = normalizeRole(getAuthValue('userRole'));
  const userName = getAuthValue('usuario') || 'Usuario';
  const panelCopy = CUSTOMER_PANELS[activePanel] || CUSTOMER_PANELS.dashboard;

  useEffect(() => {
    if (role === 'Admin') {
      navigate('/admin', { replace: true });
    } else if (role !== 'Customer') {
      navigate('/', { replace: true });
    }
  }, [navigate, role]);

  const handleLogout = () => {
    clearAuthSession();
    navigate('/');
  };

  return (
    <div className="dashboard-container customer-dashboard-page">
      <div className="admin-shell">
        <aside
          id="customer-nav"
          className="admin-nav-panel closed"
          aria-label="Menú de cliente"
        >
          <button
            type="button"
            className="admin-nav-brand admin-nav-item"
            data-label="Inicio"
            onClick={() => navigate('/dashboard')}
            aria-label="Ir al inicio"
            aria-current="page"
          >
            <span className="admin-nav-brand-icon" aria-hidden="true">
              <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
                <path d="M19 17h2c.6 0 1-.4 1-1v-3c0-.9-.7-1.7-1.5-1.9C18.7 10.6 16 10 16 10s-1.3-1.4-2.2-2.3c-.5-.4-1.1-.7-1.8-.7H5c-.6 0-1.1.4-1.4.9l-1.4 2.9A3.7 3.7 0 0 0 2 12v4c0 .6.4 1 1 1h2" />
                <circle cx="7" cy="17" r="2" />
                <path d="M9 17h6" />
                <circle cx="17" cy="17" r="2" />
              </svg>
            </span>
            <span className="admin-nav-brand-text">Bitácora</span>
          </button>

          <nav className="admin-nav-actions">
            <button
              type="button"
              data-label="Dashboard"
              className={`admin-nav-item ${activePanel === 'dashboard' ? 'active' : ''}`}
              onClick={() => setActivePanel('dashboard')}
              aria-current={activePanel === 'dashboard' ? 'page' : undefined}
            >
              <span className="side-menu-icon" aria-hidden="true">
                <svg viewBox="0 0 24 24">
                  <path d="M3 20h18" />
                  <rect x="5" y="11" width="3" height="7" rx="1" />
                  <rect x="10.5" y="5" width="3" height="13" rx="1" />
                  <rect x="16" y="9" width="3" height="9" rx="1" />
                </svg>
              </span>
              <span className="admin-nav-text">Dashboard</span>
            </button>

            <button
              type="button"
              data-label="Solicitar vehículo"
              className={`admin-nav-item ${activePanel === 'request' ? 'active' : ''}`}
              onClick={() => setActivePanel('request')}
              aria-current={activePanel === 'request' ? 'page' : undefined}
            >
              <span className="side-menu-icon" aria-hidden="true">
                <svg viewBox="0 0 24 24">
                  <path d="M12 5v14M5 12h14" />
                </svg>
              </span>
              <span className="admin-nav-text">Solicitar vehículo</span>
            </button>

            <button
              type="button"
              data-label="Dar salida"
              className={`admin-nav-item ${activePanel === 'exit' ? 'active' : ''}`}
              onClick={() => setActivePanel('exit')}
              aria-current={activePanel === 'exit' ? 'page' : undefined}
            >
              <span className="side-menu-icon" aria-hidden="true">
                <svg viewBox="0 0 24 24">
                  <path d="M10 17l5-5-5-5" />
                  <path d="M15 12H3" />
                  <path d="M21 19V5a2 2 0 0 0-2-2h-4" />
                </svg>
              </span>
              <span className="admin-nav-text">Dar salida</span>
            </button>

            <button
              type="button"
              data-label="Regresar vehículo"
              className={`admin-nav-item ${activePanel === 'return' ? 'active' : ''}`}
              onClick={() => setActivePanel('return')}
              aria-current={activePanel === 'return' ? 'page' : undefined}
            >
              <span className="side-menu-icon" aria-hidden="true">
                <svg viewBox="0 0 24 24">
                  <path d="m14 7-5 5 5 5" />
                  <path d="M9 12h12" />
                  <path d="M3 5v14a2 2 0 0 0 2 2h4" />
                </svg>
              </span>
              <span className="admin-nav-text">Regresar vehículo</span>
            </button>

            <button
              type="button"
              data-label="Vehículos disponibles"
              className={`admin-nav-item ${activePanel === 'vehicles' ? 'active' : ''}`}
              onClick={() => setActivePanel('vehicles')}
              aria-current={activePanel === 'vehicles' ? 'page' : undefined}
            >
              <span className="side-menu-icon" aria-hidden="true">
                <svg viewBox="0 0 24 24">
                  <path d="M19 17h2c.6 0 1-.4 1-1v-3c0-.9-.7-1.7-1.5-1.9C18.7 10.6 16 10 16 10s-1.3-1.4-2.2-2.3c-.5-.4-1.1-.7-1.8-.7H5c-.6 0-1.1.4-1.4.9l-1.4 2.9A3.7 3.7 0 0 0 2 12v4c0 .6.4 1 1 1h2" />
                  <circle cx="7" cy="17" r="2" />
                  <path d="M9 17h6" />
                  <circle cx="17" cy="17" r="2" />
                </svg>
              </span>
              <span className="admin-nav-text">Vehículos disponibles</span>
            </button>
          </nav>

          <div className="admin-nav-footer">
            <ThemeToggle compact className="admin-nav-item" />
            <HelpButton />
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

        <main className="dashboard-main admin-main customer-main">
          <div className="welcome-section admin-welcome customer-welcome">
            <div>
              <span className="admin-welcome-eyebrow">{panelCopy.eyebrow}</span>
              <h1>{panelCopy.title}</h1>
              <p>{panelCopy.description}</p>
            </div>
            <div className="customer-user-chip">
              <span aria-hidden="true">{userName.charAt(0).toUpperCase()}</span>
              <div>
                <small>Sesión activa</small>
                <strong>{userName}</strong>
              </div>
            </div>
          </div>

          {activePanel === 'dashboard' && (
            <div className="customer-dashboard-content">
              <section className="customer-portal-hero">
                <div className="customer-portal-hero__copy">
                  <span>Movilidad de principio a fin</span>
                  <h2>Tu recorrido comienza aquí</h2>
                  <p>El portal te guía desde la solicitud hasta la devolución, manteniendo toda la información organizada.</p>
                </div>
                <div className="customer-portal-hero__visual" aria-hidden="true">
                  <svg viewBox="0 0 470 220">
                    <path d="M24 172h422" stroke="rgba(255,255,255,.16)" strokeWidth="2" strokeDasharray="14 12" />
                    <path d="M104 132c8-12 22-20 38-22l50-7 36-45c6-7 14-11 24-11h70c11 0 20 5 27 14l40 48 35 6c15 3 27 15 29 30l2 16H72l4-13c2-8 12-13 28-16Z" fill="rgba(255,255,255,.92)" />
                    <path d="m208 101 36-40h68c7 0 13 3 18 9l28 31Z" fill="#54233f" />
                    <circle cx="153" cy="160" r="31" fill="#26121f" />
                    <circle cx="153" cy="160" r="16" fill="#e7d8e2" />
                    <circle cx="352" cy="160" r="31" fill="#26121f" />
                    <circle cx="352" cy="160" r="16" fill="#e7d8e2" />
                  </svg>
                </div>
              </section>

              <div className="customer-dashboard-heading">
                <div>
                  <span className="dashboard-kicker">Acciones rápidas</span>
                  <h2>¿Qué deseas hacer?</h2>
                </div>
                <p>Selecciona una opción para comenzar.</p>
              </div>

              <section className="customer-action-grid" aria-label="Acciones del portal">
                {DASHBOARD_ACTIONS.map((action) => (
                  <button
                    key={action.panel}
                    type="button"
                    className="customer-quick-action"
                    onClick={() => setActivePanel(action.panel)}
                  >
                    <span className="customer-quick-action__top">
                      <span className="customer-quick-action__icon" aria-hidden="true">{action.icon}</span>
                      <span className="customer-quick-action__step">{action.step}</span>
                    </span>
                    <span className="customer-quick-action__copy">
                      <strong>{action.title}</strong>
                      <span>{action.description}</span>
                    </span>
                    <span className="customer-quick-action__link">
                      Comenzar
                      <svg viewBox="0 0 24 24" aria-hidden="true">
                        <path d="M5 12h14M14 7l5 5-5 5" />
                      </svg>
                    </span>
                  </button>
                ))}
              </section>
            </div>
          )}

          {activePanel === 'request' && <CustomerVehicleRequest />}
          {activePanel === 'exit' && <CustomerVehicleExit />}
          {activePanel === 'return' && <CustomerVehicleReturn />}
          {activePanel === 'vehicles' && <Vehicles embedded />}
        </main>
      </div>
    </div>
  );
}
