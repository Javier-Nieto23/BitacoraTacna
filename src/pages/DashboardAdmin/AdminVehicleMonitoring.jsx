import { useCallback, useEffect, useState } from 'react';
import axios from 'axios';
import { getAuthValue } from '../../utils/authSession';

export default function AdminVehicleMonitoring() {
  const [vehicles, setVehicles] = useState([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [message, setMessage] = useState('');

  const loadVehicles = useCallback(async (manual = false) => {
    if (manual) setRefreshing(true);
    setMessage('');

    try {
      const token = getAuthValue('token');
      const response = await axios.get(
        `${import.meta.env.VITE_API_URL}/api/solicitudes/monitoreo`,
        { headers: { Authorization: `Bearer ${token}` } }
      );
      setVehicles(response.data?.data || []);
    } catch (error) {
      setMessage(error.response?.data?.message || 'No se pudo actualizar el monitoreo.');
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, []);

  useEffect(() => {
    loadVehicles();
    const interval = window.setInterval(() => loadVehicles(), 30000);
    return () => window.clearInterval(interval);
  }, [loadVehicles]);

  return (
    <section className="admin-panel-card admin-panel-card--large admin-monitoring">
      <div className="admin-requests-heading">
        <div>
          <h2>Monitoreo de vehículos</h2>
          <p className="admin-panel-description">
            Vehículos cuya salida ya fue registrada y continúan en uso.
          </p>
        </div>
        <button
          type="button"
          className="action-btn secondary-action admin-monitoring-refresh"
          onClick={() => loadVehicles(true)}
          disabled={refreshing}
        >
          {refreshing ? 'Actualizando...' : `Actualizar (${vehicles.length})`}
        </button>
      </div>

      {message && <div className="submit-message error" role="alert">{message}</div>}

      {loading ? (
        <p className="admin-empty-state">Cargando vehículos en uso...</p>
      ) : vehicles.length === 0 ? (
        <div className="admin-monitoring-empty">
          <span className="admin-monitoring-empty__icon" aria-hidden="true">🚗</span>
          <h3>No hay vehículos en uso</h3>
          <p>Las salidas confirmadas aparecerán aquí automáticamente.</p>
        </div>
      ) : (
        <div className="admin-monitoring-grid">
          {vehicles.map((vehicle) => (
            <article className="admin-monitoring-card" key={vehicle.id}>
              <div className="admin-monitoring-card__top">
                <div className="admin-monitoring-car">
                  <span aria-hidden="true">🚗</span>
                  <div>
                    <strong>{vehicle.marca} {vehicle.modelo}</strong>
                    <span>{vehicle.placa}</span>
                  </div>
                </div>
                <span className="admin-monitoring-status">
                  <i aria-hidden="true" /> En uso
                </span>
              </div>

              <div className="admin-monitoring-user">
                <span>Responsable</span>
                <strong>{vehicle.name} {vehicle.last_name}</strong>
                <small>@{vehicle.usuario}</small>
              </div>

              <div className="admin-monitoring-details">
                <div><span>Solicitud</span><strong>#{vehicle.id_request}</strong></div>
                <div><span>Salida</span><strong>{new Date(vehicle.departed_at).toLocaleString('es-MX')}</strong></div>
                <div><span>Kilometraje</span><strong>{vehicle.kilometraje_inicial} km</strong></div>
                <div><span>Destino</span><strong>{vehicle.destino || 'No especificado'}</strong></div>
              </div>

              <div className="admin-monitoring-reason">
                <span>Motivo</span>
                <p>{vehicle.motivo || 'No especificado'}</p>
              </div>
            </article>
          ))}
        </div>
      )}
    </section>
  );
}
