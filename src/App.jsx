import { BrowserRouter as Router, Routes, Route, Navigate, useLocation, useNavigate } from 'react-router-dom';
import { useEffect } from 'react';
import axios from 'axios';
import Login from './pages/Login';
import CustomerDashboard from './pages/CustomerDashboard';
import AdminDashboard from './pages/AdminDashboard';
import { normalizeRole } from './utils/roles';
import { clearAuthSession, getAuthValue } from './utils/authSession';
import './App.css';

function AdminRoute({ children }) {
  const token = getAuthValue('token');
  const role = normalizeRole(getAuthValue('userRole'));

  if (!token) return <Navigate to="/" replace />;
  if (role !== 'Admin') return <Navigate to="/dashboard" />;

  return children;
}

function CustomerRoute({ children }) {
  const token = getAuthValue('token');
  const role = normalizeRole(getAuthValue('userRole'));

  if (!token) return <Navigate to="/" replace />;
  if (role === 'Admin') return <Navigate to="/admin" replace />;
  if (role !== 'Customer') return <Navigate to="/" replace />;

  return children;
}

function SessionMonitor({ children }) {
  const location = useLocation();
  const navigate = useNavigate();

  useEffect(() => {
    let active = true;
    const token = getAuthValue('token');

    if (!token || location.pathname === '/') return undefined;

    const verifySession = async () => {
      try {
        await axios.get(`${import.meta.env.VITE_API_URL}/api/auth/verify`, {
          headers: { Authorization: `Bearer ${token}` },
        });
      } catch (error) {
        if (!active || error.response?.status !== 401) return;
        clearAuthSession();
        navigate('/', { replace: true });
      }
    };

    verifySession();
    const interval = window.setInterval(verifySession, 60000);

    return () => {
      active = false;
      window.clearInterval(interval);
    };
  }, [location.pathname, navigate]);

  useEffect(() => {
    const token = getAuthValue('token');
    if (!token || location.pathname === '/') return undefined;

    window.history.replaceState(null, '', window.location.href);

    const keepCurrentDashboard = () => {
      if (getAuthValue('token') && window.location.pathname === '/') {
        const role = normalizeRole(getAuthValue('userRole'));
        navigate(role === 'Admin' ? '/admin' : '/dashboard', { replace: true });
      }
    };

    window.addEventListener('popstate', keepCurrentDashboard);
    return () => window.removeEventListener('popstate', keepCurrentDashboard);
  }, [location.pathname, navigate]);

  useEffect(() => {
    const token = getAuthValue('token');
    if (!token || location.pathname !== '/') return undefined;

    const role = normalizeRole(getAuthValue('userRole'));
    navigate(role === 'Admin' ? '/admin' : '/dashboard', { replace: true });
    return undefined;
  }, [location.pathname, navigate]);

  return children;
}

export default function App() {
  return (
    <Router>
      <SessionMonitor>
        <Routes>
          <Route path="/" element={<Login />} />
          <Route
            path="/dashboard"
            element={
              <CustomerRoute>
                <CustomerDashboard />
              </CustomerRoute>
            }
          />
          <Route
            path="/admin"
            element={
              <AdminRoute>
                <AdminDashboard />
              </AdminRoute>
            }
          />
          <Route
            path="/vehiculos"
            element={
              <CustomerRoute>
                <CustomerDashboard initialPanel="vehicles" />
              </CustomerRoute>
            }
          />
        </Routes>
      </SessionMonitor>
    </Router>
  );
}
