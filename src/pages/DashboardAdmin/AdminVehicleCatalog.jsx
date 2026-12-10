import { useCallback, useEffect, useMemo, useState } from 'react';
import axios from 'axios';
import { getAuthValue } from '../../utils/authSession';

export default function AdminVehicleCatalog() {
  const [vehicles, setVehicles] = useState([]);
  const [loading, setLoading] = useState(true);
  const [message, setMessage] = useState('');
  const [search, setSearch] = useState('');

  const loadVehicles = useCallback(async () => {
    setLoading(true);
    setMessage('');
    try {
      const response = await axios.get(`${import.meta.env.VITE_API_URL}/api/vehiculos`, {
        headers: { Authorization: `Bearer ${getAuthValue('token')}` },
      });
      setVehicles(response.data?.data || []);
    } catch (error) {
      setMessage(error.response?.data?.message || 'No se pudo cargar el catálogo.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadVehicles();
  }, [loadVehicles]);

  const filteredVehicles = useMemo(() => {
    const query = search.trim().toLowerCase();
    if (!query) return vehicles;
    return vehicles.filter((vehicle) => [
      vehicle.brand,
      vehicle.model,
      vehicle.license_plate,
      vehicle.qr_code,
      vehicle.status,
    ].some((value) => String(value || '').toLowerCase().includes(query)));
  }, [search, vehicles]);

  return (
    <section className="admin-panel-card admin-vehicle-catalog">
      <div className="admin-requests-heading">
        <div>
          <h2>Catálogo completo</h2>
          <p className="admin-panel-description">
            Consulta todos los vehículos registrados, disponibles o en uso.
          </p>
        </div>
        <span className="admin-role-badge">{filteredVehicles.length} vehículos</span>
      </div>

      <div className="admin-vehicle-catalog__toolbar">
        <input
          type="search"
          className="form-input admin-input"
          value={search}
          onChange={(event) => setSearch(event.target.value)}
          placeholder="Buscar por marca, modelo, placa, QR o estado"
          aria-label="Buscar vehículos"
        />
        <button type="button" className="action-btn secondary-action" onClick={loadVehicles}>
          Actualizar
        </button>
      </div>

      {message && <div className="submit-message error" role="alert">{message}</div>}

      {loading ? (
        <p className="admin-empty-state">Cargando catálogo...</p>
      ) : filteredVehicles.length === 0 ? (
        <div className="admin-empty-state admin-empty-state--panel">
          <span className="admin-empty-state__icon" aria-hidden="true">🚗</span>
          <strong>{search ? 'Sin resultados' : 'No hay vehículos registrados'}</strong>
          <p>{search ? 'Prueba con otro dato de búsqueda.' : 'Los vehículos registrados aparecerán aquí.'}</p>
        </div>
      ) : (
        <div className="admin-vehicle-catalog__grid">
          {filteredVehicles.map((vehicle) => (
            <article className="admin-catalog-vehicle" key={vehicle.id}>
              <div className="admin-catalog-vehicle__image">
                {vehicle.image_url ? (
                  <img
                    src={vehicle.image_url}
                    alt={`${vehicle.brand} ${vehicle.model}`}
                    loading="lazy"
                    decoding="async"
                  />
                ) : (
                  <span aria-hidden="true">🚗</span>
                )}
                <span className={`admin-catalog-vehicle__status status-${String(vehicle.status || 'disponible').toLowerCase()}`}>
                  <i aria-hidden="true" />
                  {vehicle.status || 'disponible'}
                </span>
              </div>
              <div className="admin-catalog-vehicle__body">
                <span>{vehicle.brand}</span>
                <h3>{vehicle.model}</h3>
                <div className="admin-catalog-vehicle__plate">
                  <small>Placa</small>
                  <strong>{vehicle.license_plate}</strong>
                </div>
                <dl>
                  <div><dt>Año</dt><dd>{vehicle.year || '—'}</dd></div>
                  <div><dt>QR</dt><dd>{vehicle.qr_code || '—'}</dd></div>
                  <div><dt>Serie</dt><dd>{vehicle.series || '—'}</dd></div>
                  <div><dt>Clase</dt><dd>{vehicle.class_type || '—'}</dd></div>
                  <div><dt>Cilindros</dt><dd>{vehicle.cylinders || '—'}</dd></div>
                  <div><dt>Vigencia</dt><dd>{vehicle.validity || '—'}</dd></div>
                </dl>
              </div>
            </article>
          ))}
        </div>
      )}
    </section>
  );
}
