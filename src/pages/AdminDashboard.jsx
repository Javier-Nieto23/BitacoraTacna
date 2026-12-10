import { useCallback, useEffect, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import axios from 'axios';
import AdminVehicleForm from './DashboardAdmin/AdminVehicleForm';
import AdminVehicleManager from './DashboardAdmin/AdminVehicleManager';
import AdminVehicleCatalog from './DashboardAdmin/AdminVehicleCatalog';
import AdminSettings from './DashboardAdmin/AdminSettings';
import AdminVehicleMonitoring from './DashboardAdmin/AdminVehicleMonitoring';
import AdminReturnHistory from './DashboardAdmin/AdminReturnHistory';
import { normalizeRole } from '../utils/roles';
import { downloadDashboardReport } from '../utils/dashboardReport';
import ThemeToggle from '../components/ThemeToggle';
import HelpButton from '../components/HelpButton';
import { clearAuthSession, getAuthValue } from '../utils/authSession';
import '../styles/Dashboard.css';

const EMPTY_STATISTICS = {
  requests_per_day: [],
  vehicle_usage_frequency: [],
  average_mileage: [],
  usage_by_user: [],
  total_requests: 0,
  active_vehicles: 0,
};

const PANEL_COPY = {
  dashboard: {
    eyebrow: 'Panel principal',
    title: 'Administración de Bitácora',
    description: 'Consulta la actividad, las solicitudes pendientes y el uso de vehículos.',
  },
  requests: {
    eyebrow: 'Flujo de aprobación',
    title: 'Solicitudes pendientes',
    description: 'Revisa cada solicitud antes de autorizar la salida de un vehículo.',
  },
  vehicles: {
    eyebrow: 'Catálogo de vehículos',
    title: 'Registro de vehículos',
    description: 'Completa la información del vehículo para mantener el inventario actualizado.',
  },
  'vehicle-manager': {
    eyebrow: 'Gestión de inventario',
    title: 'Administrar vehículos',
    description: 'Actualiza los datos, imágenes y disponibilidad documental del parque vehicular.',
  },
  'vehicle-catalog': {
    eyebrow: 'Inventario completo',
    title: 'Todos los vehículos',
    description: 'Consulta el catálogo completo de unidades registradas en el sistema.',
  },
  monitoring: {
    eyebrow: 'Control de salidas',
    title: 'Monitoreo de vehículos',
    description: 'Consulta en tiempo real los vehículos que continúan en uso.',
  },
  history: {
    eyebrow: 'Control documental',
    title: 'Historial de devoluciones',
    description: 'Revisa las devoluciones registradas, sus fotografías y observaciones.',
  },
  settings: {
    eyebrow: 'Administración',
    title: 'Configuración de usuarios',
    description: 'Gestiona los accesos y roles de quienes usan el sistema.',
  },
};

function BarChart({ data, color = '#4f46e5' }) {
  const max = Math.max(...data.map((item) => item.value), 1);

  return (
    <svg viewBox="0 0 330 170" className="chart-svg" role="img" aria-label="Gráfico de barras">
      {data.map((item, index) => {
        const barHeight = (item.value / max) * 110;
        const x = 24 + index * 46;
        const y = 135 - barHeight;
        const tooltipWidth = Math.max(32, String(item.value).length * 7 + 18);

        return (
          <g
            key={`${item.label}-${index}`}
            className="chart-bar-group"
            tabIndex="0"
            role="img"
            aria-label={`${item.label}: ${item.value}`}
          >
            <rect
              className="chart-bar-hitbox"
              x={x - 7}
              y={Math.max(4, y - 28)}
              width="38"
              height={163 - Math.max(4, y - 28)}
              rx="8"
            />
            <rect x={x} y={y} width={24} height={barHeight} rx={8} fill={color} opacity="0.9" />
            <g className="chart-bar-tooltip" aria-hidden="true">
              <rect
                x={x + 12 - tooltipWidth / 2}
                y={Math.max(2, y - 25)}
                width={tooltipWidth}
                height="20"
                rx="7"
              />
              <text x={x + 12} y={Math.max(15, y - 11)} textAnchor="middle">
                {item.value}
              </text>
            </g>
            <text x={x + 12} y="160" textAnchor="middle" fill="#475569" fontSize="10">
              {item.label}
            </text>
          </g>
        );
      })}
    </svg>
  );
}

function ProgressChart({ data, color = '#f59e0b' }) {
  if (data.length === 0) {
    return <p className="admin-empty-state">Sin solicitudes registradas.</p>;
  }

  return (
    <div className="progress-chart">
      {data.map((item) => (
        <div key={item.label} className="progress-row">
          <span>{item.label}</span>
          <div className="progress-track">
            <div className="progress-fill" style={{ width: `${item.percentage}%`, background: color }} />
          </div>
          <strong>{item.displayValue}</strong>
        </div>
      ))}
    </div>
  );
}

export default function AdminDashboard() {
  const navigate = useNavigate();
  const [pendingRequests, setPendingRequests] = useState([]);
  const [loading, setLoading] = useState(true);
  const [resolvingRequest, setResolvingRequest] = useState(null);
  const [requestMessage, setRequestMessage] = useState({ type: '', text: '' });
  const [activePanel, setActivePanel] = useState('dashboard');
  const [statistics, setStatistics] = useState(EMPTY_STATISTICS);
  const [statisticsLoading, setStatisticsLoading] = useState(true);
  const [statisticsMessage, setStatisticsMessage] = useState('');
  const pendingIdsRef = useRef(new Set());
  const refreshInProgressRef = useRef(false);
  const [lastRequestsUpdate, setLastRequestsUpdate] = useState(null);

  const isAdmin = normalizeRole(getAuthValue('userRole')) === 'Admin';
  const userName = getAuthValue('usuario') || 'Administrador';
  const panelCopy = PANEL_COPY[activePanel] || PANEL_COPY.dashboard;

  const loadPendingRequests = useCallback(async ({ silent = false, detectNew = false } = {}) => {
    if (refreshInProgressRef.current) return;
    refreshInProgressRef.current = true;
    if (!silent) setLoading(true);

    try {
      const token = getAuthValue('token');
      const response = await axios.get(
        `${import.meta.env.VITE_API_URL}/api/solicitudes/pendientes`,
        { headers: { Authorization: `Bearer ${token}` } }
      );

      const nextRequests = response.data?.data || [];
      const nextIds = new Set(nextRequests.map((request) => request.id));
      const previousIds = pendingIdsRef.current;
      const newRequests = detectNew
        ? nextRequests.filter((request) => !previousIds.has(request.id))
        : [];

      pendingIdsRef.current = nextIds;
      setPendingRequests(nextRequests);
      setLastRequestsUpdate(new Date());

      if (newRequests.length > 0) {
        setRequestMessage({
          type: 'success',
          text: newRequests.length === 1
            ? 'Se detectó una nueva solicitud pendiente.'
            : `Se detectaron ${newRequests.length} nuevas solicitudes pendientes.`,
        });
      }
    } catch (error) {
      console.error('Error cargando solicitudes pendientes:', error);
      setRequestMessage({
        type: 'error',
        text: error.response?.data?.message || 'No se pudieron cargar las solicitudes pendientes.',
      });
    } finally {
      refreshInProgressRef.current = false;
      if (!silent) setLoading(false);
    }
  }, []);

  const loadStatistics = useCallback(async () => {
    setStatisticsLoading(true);
    setStatisticsMessage('');

    try {
      const token = getAuthValue('token');
      const response = await axios.get(
        `${import.meta.env.VITE_API_URL}/api/solicitudes/estadisticas`,
        { headers: { Authorization: `Bearer ${token}` } }
      );
      setStatistics({ ...EMPTY_STATISTICS, ...(response.data?.data || {}) });
    } catch (error) {
      setStatisticsMessage(
        error.response?.data?.message || 'No se pudieron cargar las estadísticas.'
      );
    } finally {
      setStatisticsLoading(false);
    }
  }, []);

  useEffect(() => {
    if (!isAdmin) {
      navigate('/dashboard');
      return;
    }

    loadPendingRequests();
    loadStatistics();
  }, [navigate, isAdmin, loadPendingRequests, loadStatistics]);

  useEffect(() => {
    if (!isAdmin || activePanel !== 'requests') return undefined;

    loadPendingRequests({ detectNew: true });
    const interval = window.setInterval(() => {
      loadPendingRequests({ silent: true, detectNew: true });
    }, 10000);

    return () => window.clearInterval(interval);
  }, [activePanel, isAdmin, loadPendingRequests]);

  const handleLogout = () => {
    clearAuthSession();
    navigate('/');
  };

  const handlePanelChange = (panel) => {
    setActivePanel(panel);
  };

  const generateReport = () => {
    downloadDashboardReport(statistics, pendingRequests);
  };

  const resolveRequest = async (requestId, decision) => {
    setResolvingRequest(requestId);
    setRequestMessage({ type: '', text: '' });

    try {
      const token = getAuthValue('token');
      const response = await axios.post(
        `${import.meta.env.VITE_API_URL}/api/solicitudes/${requestId}/resolver`,
        { decision },
        { headers: { Authorization: `Bearer ${token}` } }
      );

      setRequestMessage({ type: 'success', text: response.data?.message || 'Solicitud actualizada.' });
      setPendingRequests((current) => current.filter((request) => request.id !== requestId));
    } catch (error) {
      setRequestMessage({
        type: 'error',
        text: error.response?.data?.message || 'No se pudo procesar la solicitud.',
      });
      if (error.response?.status === 409) {
        await loadPendingRequests();
      }
    } finally {
      setResolvingRequest(null);
    }
  };

  return (
    <div className="dashboard-container admin-dashboard-page">
      <div className="admin-shell">
        <aside
          id="admin-nav"
          className="admin-nav-panel closed"
          aria-label="Menú de administración"
        >
          <button
            type="button"
            className="admin-nav-brand admin-nav-item"
            data-label="Inicio administrador"
            onClick={() => handlePanelChange('dashboard')}
            aria-label="Ir al dashboard principal del administrador"
            aria-current={activePanel === 'dashboard' ? 'page' : undefined}
          >
            <span className="admin-nav-brand-icon" aria-hidden="true">
              <svg viewBox="0 0 24 24" fill="none" stroke="#fff" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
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
              onClick={() => handlePanelChange('dashboard')}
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
              data-label="Solicitudes pendientes "
              className={`admin-nav-item ${activePanel === 'requests' ? 'active' : ''}`}
              onClick={() => handlePanelChange('requests')}
              aria-current={activePanel === 'requests' ? 'page' : undefined}
            >
              <span className="side-menu-icon" aria-hidden="true">
                <svg viewBox="0 0 24 24">
                  <path d="M21 16V8a2 2 0 0 0-1-1.73l-7-4a2 2 0 0 0-2 0l-7 4A2 2 0 0 0 3 8v8a2 2 0 0 0 1 1.73l7 4a2 2 0 0 0 2 0l7-4A2 2 0 0 0 21 16z" />
                  <path d="M3.27 6.96 12 12.01l8.73-5.05" />
                  <path d="M12 22.08V12" />
                </svg>
              </span>
              <span className="admin-nav-text">Solicitudes pendientes</span>
            </button>

            <button
              type="button"
              data-label="Agregar vehículo"
              className={`admin-nav-item ${activePanel === 'vehicles' ? 'active' : ''}`}
              onClick={() => handlePanelChange('vehicles')}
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
              <span className="admin-nav-text">Agregar vehículo</span>
            </button>

            <button
              type="button"
              data-label="Administrar vehículos"
              className={`admin-nav-item ${activePanel === 'vehicle-manager' ? 'active' : ''}`}
              onClick={() => handlePanelChange('vehicle-manager')}
              aria-current={activePanel === 'vehicle-manager' ? 'page' : undefined}
            >
              <span className="side-menu-icon" aria-hidden="true">
                <svg viewBox="0 0 24 24">
                  <path d="M4 6h16M4 12h16M4 18h16" />
                  <path d="M8 3v6M16 9v6M8 15v6" />
                </svg>
              </span>
              <span className="admin-nav-text">Administrar vehículos</span>
            </button>

            <button
              type="button"
              data-label="Todos los vehículos"
              className={`admin-nav-item ${activePanel === 'vehicle-catalog' ? 'active' : ''}`}
              onClick={() => handlePanelChange('vehicle-catalog')}
              aria-current={activePanel === 'vehicle-catalog' ? 'page' : undefined}
            >
              <span className="side-menu-icon" aria-hidden="true">
                <svg viewBox="0 0 24 24">
                  <rect x="3" y="4" width="7" height="7" rx="1" />
                  <rect x="14" y="4" width="7" height="7" rx="1" />
                  <rect x="3" y="14" width="7" height="7" rx="1" />
                  <rect x="14" y="14" width="7" height="7" rx="1" />
                </svg>
              </span>
              <span className="admin-nav-text">Todos los vehículos</span>
            </button>

            <button
              type="button"
              data-label="Vehículos en uso"
              className={`admin-nav-item ${activePanel === 'monitoring' ? 'active' : ''}`}
              onClick={() => handlePanelChange('monitoring')}
              aria-current={activePanel === 'monitoring' ? 'page' : undefined}
            >
              <span className="side-menu-icon" aria-hidden="true">
                <svg viewBox="0 0 24 24">
                  <path d="M3 3v18h18" />
                  <path d="m7 15 4-4 3 3 5-6" />
                </svg>
              </span>
              <span className="admin-nav-text">Vehículos en uso</span>
            </button>

            <button
              type="button"
              data-label="Historial de devoluciones"
              className={`admin-nav-item ${activePanel === 'history' ? 'active' : ''}`}
              onClick={() => handlePanelChange('history')}
              aria-current={activePanel === 'history' ? 'page' : undefined}
            >
              <span className="side-menu-icon" aria-hidden="true">
                <svg viewBox="0 0 24 24">
                  <circle cx="12" cy="12" r="9" />
                  <path d="M12 7v5l3 2" />
                  <path d="M3 12h2" />
                </svg>
              </span>
              <span className="admin-nav-text">Historial de devoluciones</span>
            </button>

          </nav>

          <div className="admin-nav-footer">
            <ThemeToggle compact className="admin-nav-item" />
            <HelpButton />
            <button
              type="button"
              data-label="Configuración"
              className={`admin-nav-item ${activePanel === 'settings' ? 'active' : ''}`}
              onClick={() => handlePanelChange('settings')}
              aria-current={activePanel === 'settings' ? 'page' : undefined}
            >
              <span className="side-menu-icon" aria-hidden="true">
                <svg viewBox="0 0 24 24">
                  <circle cx="12" cy="12" r="3" />
                  <path d="M19.4 15a1.7 1.7 0 0 0 .34 1.88l.06.06-1.42 1.42-.06-.06a1.7 1.7 0 0 0-1.88-.34 1.7 1.7 0 0 0-1.04 1.55V20h-2v-.09A1.7 1.7 0 0 0 12.4 18.4a1.7 1.7 0 0 0-1.88.34l-.06.06-1.42-1.42.06-.06A1.7 1.7 0 0 0 9.4 15.4 1.7 1.7 0 0 0 7.9 14.4H7v-2h.09A1.7 1.7 0 0 0 8.6 11.4a1.7 1.7 0 0 0-.34-1.88l-.06-.06 1.42-1.42.06.06a1.7 1.7 0 0 0 1.88.34A1.7 1.7 0 0 0 12.6 6.9V6h2v.09A1.7 1.7 0 0 0 15.6 7.6a1.7 1.7 0 0 0 1.88-.34l.06-.06 1.42 1.42-.06.06a1.7 1.7 0 0 0-.34 1.88 1.7 1.7 0 0 0 1.54 1.04H21v2h-.09A1.7 1.7 0 0 0 19.4 15z" />
                </svg>
              </span>
              <span className="admin-nav-text">Configuración</span>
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
            <div className="admin-welcome__copy">
              <span className="admin-welcome-eyebrow">{panelCopy.eyebrow}</span>
              <h1>{panelCopy.title}</h1>
              <p>{panelCopy.description}</p>
            </div>
            <div className="admin-user-session">
              <span className="admin-user-session__avatar" aria-hidden="true">
                {userName.charAt(0).toUpperCase()}
              </span>
              <div>
                <small>Sesión activa</small>
                <strong>{userName}</strong>
              </div>
            </div>
          </div>

          {activePanel === 'dashboard' && (
            <>
              {statisticsMessage && (
                <div className="submit-message error" role="alert">{statisticsMessage}</div>
              )}
              <div className="dashboard-action-header">
                <p className="dashboard-action-header__status">
                  <span aria-hidden="true" />
                  Indicadores actualizados con la actividad reciente
                </p>
                <button
                  type="button"
                  className="analytics-report-btn"
                  onClick={generateReport}
                  disabled={statisticsLoading}
                >
                  <svg viewBox="0 0 24 24" aria-hidden="true">
                    <path d="M12 3v12" />
                    <path d="m7 10 5 5 5-5" />
                    <path d="M5 21h14a2 2 0 0 0 2-2v-3M3 16v3a2 2 0 0 0 2 2" />
                  </svg>
                  {statisticsLoading ? 'Preparando...' : 'Generar reporte PDF'}
                </button>
              </div>
              <div className="analytics-summary-grid">
                <div className="analytics-summary-card">
                  <span>Solicitudes totales</span>
                  <strong>{statisticsLoading ? '...' : statistics.total_requests}</strong>
                </div>
                <div className="analytics-summary-card">
                  <span>Vehículos en uso</span>
                  <strong>{statisticsLoading ? '...' : statistics.active_vehicles}</strong>
                </div>
                <div className="analytics-summary-card">
                  <span>Solicitudes pendientes</span>
                  <strong>{loading ? '...' : pendingRequests.length}</strong>
                </div>
              </div>
              <div className="analytics-grid">
                <div className="analytics-card">
                  <div className="analytics-header">
                    <h3>Solicitudes por día</h3>
                    <span>Semana</span>
                  </div>
                  <BarChart data={statistics.requests_per_day} color="#d81b8c" />
                </div>

                <div className="analytics-card">
                  <div className="analytics-header">
                    <h3>Solicitudes por vehículo</h3>
                    <span>Total histórico</span>
                  </div>
                  <BarChart data={statistics.vehicle_usage_frequency} color="#8c2bd3" />
                </div>

                <div className="analytics-card">
                  <div className="analytics-header">
                    <h3>Kilometraje promedio</h3>
                    <span>kms / mes</span>
                  </div>
                  <BarChart data={statistics.average_mileage} color="#f59e0b" />
                </div>

                <div className="analytics-card">
                  <div className="analytics-header">
                    <h3>Uso por usuario</h3>
                    <span>Solicitudes</span>
                  </div>
                  <ProgressChart data={statistics.usage_by_user} color="#ec4899" />
                </div>
              </div>

              <div className="dashboard-activity-grid">
                <div className="admin-stat-grid">
                  <button
                    type="button"
                    className="admin-stat-card admin-active-vehicles-card"
                    onClick={() => setActivePanel('monitoring')}
                  >
                    <span className="admin-active-vehicles-card__icon" aria-hidden="true">
                      <svg viewBox="0 0 24 24">
                        <path d="M19 17h2c.6 0 1-.4 1-1v-3c0-.9-.7-1.7-1.5-1.9C18.7 10.6 16 10 16 10s-1.3-1.4-2.2-2.3c-.5-.4-1.1-.7-1.8-.7H5c-.6 0-1.1.4-1.4.9l-1.4 2.9A3.7 3.7 0 0 0 2 12v4c0 .6.4 1 1 1h2" />
                        <circle cx="7" cy="17" r="2" />
                        <path d="M9 17h6" />
                        <circle cx="17" cy="17" r="2" />
                      </svg>
                    </span>
                    <div className="card-content">
                      <span className="admin-active-vehicles-card__label">Flota activa</span>
                      <strong>{statisticsLoading ? '...' : statistics.active_vehicles}</strong>
                      <h3>{statistics.active_vehicles === 1 ? 'Vehículo en uso' : 'Vehículos en uso'}</h3>
                      <p>
                        {statistics.active_vehicles > 0
                          ? 'Consulta responsables, destinos y salidas.'
                          : 'No hay vehículos fuera de las instalaciones.'}
                      </p>
                    </div>
                    <span className="admin-active-vehicles-card__link">
                      Abrir monitoreo
                      <svg viewBox="0 0 24 24" aria-hidden="true">
                        <path d="M5 12h14M14 7l5 5-5 5" />
                      </svg>
                    </span>
                  </button>
                </div>

                <div className="admin-panel-card admin-panel-card--large admin-sent-requests">
                  <div className="admin-sent-requests__heading">
                    <div>
                      <span className="dashboard-kicker">Actividad reciente</span>
                      <h2>Solicitudes enviadas</h2>
                    </div>
                    <button type="button" onClick={() => setActivePanel('requests')}>
                      Ver todas
                      <svg viewBox="0 0 24 24" aria-hidden="true">
                        <path d="M5 12h14M14 7l5 5-5 5" />
                      </svg>
                    </button>
                  </div>

                  {loading ? (
                    <p className="admin-empty-state">Cargando solicitudes...</p>
                  ) : pendingRequests.length === 0 ? (
                    <div className="admin-empty-state admin-empty-state--panel">
                      <span className="admin-empty-state__icon" aria-hidden="true">✓</span>
                      <strong>Todo está al día</strong>
                      <p>No hay solicitudes pendientes por aprobar.</p>
                    </div>
                  ) : (
                    <div className="pending-return-list admin-request-list">
                      {pendingRequests.map((request) => (
                        <article className="pending-return-item" key={request.id}>
                          <div className="admin-sent-request__top">
                            <div>
                              <span>Solicitud</span>
                              <strong>#{request.id_request}</strong>
                            </div>
                            <span className="admin-sent-request__status">
                              <i aria-hidden="true" />
                              Pendiente
                            </span>
                          </div>
                          <div className="admin-sent-request__vehicle">
                            <span className="admin-sent-request__vehicle-icon" aria-hidden="true">
                              <svg viewBox="0 0 24 24">
                                <path d="M19 17h2c.6 0 1-.4 1-1v-3c0-.9-.7-1.7-1.5-1.9C18.7 10.6 16 10 16 10s-1.3-1.4-2.2-2.3c-.5-.4-1.1-.7-1.8-.7H5c-.6 0-1.1.4-1.4.9l-1.4 2.9A3.7 3.7 0 0 0 2 12v4c0 .6.4 1 1 1h2" />
                                <circle cx="7" cy="17" r="2" />
                                <path d="M9 17h6" />
                                <circle cx="17" cy="17" r="2" />
                              </svg>
                            </span>
                            <div>
                              <strong>{request.marca} {request.modelo}</strong>
                              <span>{request.matricula}</span>
                            </div>
                          </div>
                          <div className="admin-sent-request__details">
                            <div>
                              <span>Solicitante</span>
                              <strong>{request.name || request.usuario} {request.last_name || ''}</strong>
                              <small>@{request.usuario}</small>
                            </div>
                            <div>
                              <span>Destino</span>
                              <strong>{request.destino || 'No especificado'}</strong>
                            </div>
                            <div>
                              <span>Motivo</span>
                              <strong>{request.motivo || 'No especificado'}</strong>
                            </div>
                            <div>
                              <span>Salida</span>
                              <strong>
                                {request.fecha_salida
                                  ? new Date(request.fecha_salida).toLocaleString('es-MX', {
                                      day: '2-digit',
                                      month: 'short',
                                      hour: '2-digit',
                                      minute: '2-digit',
                                    })
                                  : 'Sin fecha'}
                              </strong>
                            </div>
                          </div>
                        </article>
                      ))}
                    </div>
                  )}
                </div>
              </div>
            </>
          )}

          {activePanel === 'requests' && (
            <section className="admin-panel-card admin-panel-card--large">
              <div className="admin-requests-heading">
                <div>
                  <h2>Solicitudes por aprobar</h2>
                  <p className="admin-panel-description">
                    La salida se crea únicamente después de aprobar.
                  </p>
                </div>
                <div className="admin-requests-live">
                  <span><i aria-hidden="true" /> Actualización automática</span>
                  <small>
                    {lastRequestsUpdate
                      ? `Última revisión ${lastRequestsUpdate.toLocaleTimeString('es-MX', {
                          hour: '2-digit',
                          minute: '2-digit',
                          second: '2-digit',
                        })}`
                      : 'Verificando solicitudes...'}
                  </small>
                  <b className="admin-role-badge">{pendingRequests.length} pendientes</b>
                </div>
              </div>

              {requestMessage.text && (
                <div className={`submit-message ${requestMessage.type}`} role="status">
                  {requestMessage.text}
                </div>
              )}

              {loading ? (
                <p className="admin-empty-state">Cargando solicitudes...</p>
              ) : pendingRequests.length === 0 ? (
                <p className="admin-empty-state">No hay solicitudes pendientes.</p>
              ) : (
                <div className="admin-approval-list">
                  {pendingRequests.map((request) => (
                    <article className="admin-approval-card" key={request.id}>
                      <div className="admin-approval-card__top">
                        <div>
                          <strong>{request.matricula}</strong>
                          <span>{request.marca} {request.modelo}</span>
                        </div>
                        <span className="admin-role-badge">{request.approved}</span>
                      </div>
                      <div className="admin-approval-details">
                        <span><b>Usuario:</b> {request.name} {request.last_name} (@{request.usuario})</span>
                        <span><b>Motivo:</b> {request.motivo}</span>
                        <span><b>Destino:</b> {request.destino}</span>
                        <span><b>Kilometraje inicial:</b> {request.kilometraje_inicial}</span>
                        <span><b>Salida:</b> {request.fecha_salida
                          ? new Date(request.fecha_salida).toLocaleDateString('es-MX')
                          : 'Sin fecha'}</span>
                      </div>
                      <div className="admin-approval-actions">
                        <button
                          type="button"
                          className="submit-btn admin-submit admin-approval-btn"
                          disabled={resolvingRequest === request.id}
                          onClick={() => resolveRequest(request.id, 'aprobar')}
                        >
                          Aprobar
                        </button>
                        <button
                          type="button"
                          className="action-btn secondary-action admin-cancel-btn"
                          disabled={resolvingRequest === request.id}
                          onClick={() => resolveRequest(request.id, 'rechazar')}
                        >
                          Rechazar
                        </button>
                      </div>
                    </article>
                  ))}
                </div>
              )}
            </section>
          )}

          {activePanel === 'vehicles' && <AdminVehicleForm />}
          {activePanel === 'vehicle-manager' && <AdminVehicleManager />}
          {activePanel === 'vehicle-catalog' && <AdminVehicleCatalog />}
          {activePanel === 'monitoring' && <AdminVehicleMonitoring />}
          {activePanel === 'history' && <AdminReturnHistory />}
          {activePanel === 'settings' && <AdminSettings />}
        </main>
      </div >
    </div >
  );
}