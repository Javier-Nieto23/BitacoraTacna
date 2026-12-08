import { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import axios from 'axios';
import { normalizeRole } from '../utils/roles';
import ThemeToggle from '../components/ThemeToggle';
import { saveAuthSession } from '../utils/authSession';
import '../styles/Login.css';

const COPYRIGHT_YEAR = new Date().getFullYear();

export default function Login() {
  const [usuario, setUsuario] = useState('');
  const [password, setPassword] = useState('');
  const [loading, setLoading] = useState(false);
  const [showPassword, setShowPassword] = useState(false);
  const [error, setError] = useState('');
  const [dbStatus, setDbStatus] = useState({ checking: true, connected: false });
  const navigate = useNavigate();

  useEffect(() => {
    let isMounted = true;

    const checkDatabaseConnection = async () => {
      try {
        const response = await axios.get(`${import.meta.env.VITE_API_URL}/api/health`, {
          timeout: 7000,
        });

        if (isMounted) {
          setDbStatus({
            checking: false,
            connected: response.data?.database === 'connected',
          });
        }
      } catch {
        if (isMounted) {
          setDbStatus({
            checking: false,
            connected: false,
          });
        }
      }
    };

    checkDatabaseConnection();

    return () => {
      isMounted = false;
    };
  }, []);

  const handleLogin = async (e) => {
    e.preventDefault();
    setError('');
    setLoading(true);

    try {
      const response = await axios.post(
        `${import.meta.env.VITE_API_URL}/api/auth/login`,
        {
          user_name: usuario,
          password,
        }
      );

      if (response.data.success) {
        const roleName = normalizeRole(
          response.data?.user?.role_name || response.data?.role_name
        );

        saveAuthSession({
          token: response.data.token,
          usuario,
          role: roleName,
        });
        navigate(roleName === 'Admin' ? '/admin' : '/dashboard', { replace: true });
      }
    } catch (err) {
      setError(err.response?.data?.message || 'Error en la autenticación');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="login-container">
      <ThemeToggle compact className="login-theme-toggle" />
      <div className="login-showcase">
        <div className="login-showcase__copy">
          <span className="login-kicker">Control inteligente de vehículos</span>
          <h2>Cada vehículo.<br />Cada recorrido.<br /><em>Bajo control.</em></h2>

        </div>

        <div className="login-car-scene" aria-hidden="true">
          <div className="login-road">
            <span />
            <span />
            <span />
          </div>
          <svg className="login-car" viewBox="0 0 680 270">
            <defs>
              <linearGradient id="carBody" x1="0" x2="1" y1="0" y2="1">
                <stop offset="0" stopColor="#f4d4e7" />
                <stop offset=".45" stopColor="#d81b8c" />
                <stop offset="1" stopColor="#7b1f8f" />
              </linearGradient>
              <linearGradient id="carGlass" x1="0" x2="1">
                <stop offset="0" stopColor="#3f263d" />
                <stop offset="1" stopColor="#120d18" />
              </linearGradient>
              <filter id="carShadow" x="-20%" y="-40%" width="140%" height="180%">
                <feDropShadow dx="0" dy="18" stdDeviation="14" floodColor="#100612" floodOpacity=".45" />
              </filter>
            </defs>
            <ellipse cx="350" cy="232" rx="260" ry="25" fill="#140813" opacity=".45" />
            <g filter="url(#carShadow)">
              <path d="M132 151c13-17 32-27 54-30l65-10 54-66c8-10 20-16 34-16h103c16 0 30 7 40 20l56 72 56 10c23 4 40 22 43 45l3 23H89l5-22c3-11 17-19 38-26Z" fill="url(#carBody)" />
              <path d="m281 111 48-60h102c10 0 19 5 25 13l43 56Z" fill="url(#carGlass)" />
              <path d="M370 51v62M459 68l34 42" stroke="#c68ab0" strokeOpacity=".65" strokeWidth="5" />
              <path d="M94 174h541l4 25H89Z" fill="#4e0f42" opacity=".7" />
              <path d="M114 194h46m404 0h-43" stroke="#ffe9f5" strokeWidth="9" strokeLinecap="round" />
              <path d="M503 139h77c15 0 29 10 33 25" fill="none" stroke="#ffcae9" strokeWidth="5" strokeLinecap="round" />
              <g>
                <circle cx="203" cy="196" r="46" fill="#17111a" />
                <circle cx="203" cy="196" r="26" fill="#d4cbd1" />
                <circle cx="203" cy="196" r="9" fill="#5e4b59" />
                <circle cx="521" cy="196" r="46" fill="#17111a" />
                <circle cx="521" cy="196" r="26" fill="#d4cbd1" />
                <circle cx="521" cy="196" r="9" fill="#5e4b59" />
              </g>
            </g>
          </svg>
        </div>

        <div className="login-showcase__features">

        </div>
      </div>

      <div className="login-panel">
        <div className="login-box">
          <div className="login-header">
            <span className="login-access-label">Acceso seguro</span>
            <h1>Bienvenido de nuevo</h1>
            <p>Ingresa tus credenciales para administrar la bitácora.</p>
          </div>

          <div className={`db-status ${dbStatus.connected ? 'db-status--online' : 'db-status--offline'}`}>
            <span className="db-status__dot" />
            <span>
              {dbStatus.checking
                ? 'Verificando conexión...'
                : dbStatus.connected
                  ? 'Sistema operativo'
                  : 'Sistema temporalmente no disponible'}
            </span>
          </div>

          <form onSubmit={handleLogin} className="login-form">
            <div className="form-group">
              <label htmlFor="usuario">Usuario</label>
              <div className="login-input-wrap">
                <svg viewBox="0 0 24 24" aria-hidden="true">
                  <circle cx="12" cy="8" r="4" />
                  <path d="M4 21a8 8 0 0 1 16 0" />
                </svg>
                <input
                  id="usuario"
                  type="text"
                  placeholder="Ingresa tu usuario"
                  autoComplete="username"
                  value={usuario}
                  onChange={(e) => setUsuario(e.target.value)}
                  required
                  className="form-input"
                />
              </div>
            </div>

            <div className="form-group">
              <label htmlFor="password">Contraseña</label>
              <div className="login-input-wrap">
                <svg viewBox="0 0 24 24" aria-hidden="true">
                  <rect x="4" y="10" width="16" height="11" rx="2" />
                  <path d="M8 10V7a4 4 0 0 1 8 0v3" />
                </svg>
                <input
                  id="password"
                  type={showPassword ? 'text' : 'password'}
                  placeholder="Ingresa tu contraseña"
                  autoComplete="current-password"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  required
                  className="form-input"
                />
                <button
                  type="button"
                  className="login-password-toggle"
                  onClick={() => setShowPassword((visible) => !visible)}
                  aria-label={showPassword ? 'Ocultar contraseña' : 'Mostrar contraseña'}
                >
                  {showPassword ? 'Ocultar' : 'Ver'}
                </button>
              </div>
            </div>

            {error && <div className="error-message" role="alert">{error}</div>}

            <button type="submit" disabled={loading} className="login-button">
              {loading ? <span className="button-loader" aria-label="Iniciando sesión" /> : (
                <>
                  <span>Iniciar sesión</span>
                  <svg viewBox="0 0 24 24" aria-hidden="true">
                    <path d="M5 12h14M14 7l5 5-5 5" />
                  </svg>
                </>
              )}
            </button>
          </form>

          <div className="login-footer">
            <p>© {COPYRIGHT_YEAR} Javier Nieto</p>
            <span>Control interno Tacna</span>
          </div>
        </div>
      </div>

      <div className="login-grid-glow" aria-hidden="true" />
    </div>
  );
}
