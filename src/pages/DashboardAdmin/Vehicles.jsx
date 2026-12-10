import { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import axios from 'axios';

export default function Vehicles({ embedded = false }) {
  const navigate = useNavigate();
  const [vehicles, setVehicles] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  useEffect(() => {
    const fetchVehicles = async () => {
      try {
        setLoading(true);
        const response = await axios.get(`${import.meta.env.VITE_API_URL}/api/vehiculos/disponibles`);
        if (response.data?.success) {
          setVehicles(response.data.data || []);
        } else {
          setError('No se pudieron cargar los vehículos disponibles.');
        }
      } catch {
        setError('No fue posible consultar los vehículos disponibles.');
      } finally {
        setLoading(false);
      }
    };

    fetchVehicles();
  }, []);

  return (
    <div className={`vehicles-page${embedded ? ' vehicles-page--embedded' : ''}`}>
      <div className="vehicles-shell">
        <div className="vehicles-header">
          <div className="vehicles-heading">
            <span className="vehicles-kicker">Parque vehicular</span>
            <h1>Vehículos disponibles</h1>
            <p>Selecciona un vehículo desde esta lista antes de iniciar tu solicitud.</p>
          </div>
          <div className="vehicles-header__actions">
            {!loading && !error && (
              <span className="vehicles-count">
                <i aria-hidden="true" />
                {vehicles.length} {vehicles.length === 1 ? 'disponible' : 'disponibles'}
              </span>
            )}
            {!embedded && (
              <button className="back-btn" onClick={() => navigate('/dashboard')}>
                <svg viewBox="0 0 24 24" aria-hidden="true">
                  <path d="m14 7-5 5 5 5" />
                  <path d="M9 12h11" />
                  <path d="M4 5v14" />
                </svg>
                Volver al portal
              </button>
            )}
          </div>
        </div>

        {loading && (
          <div className="vehicles-state vehicles-state--loading" role="status">
            <span />
            Consultando el parque vehicular...
          </div>
        )}

        {!loading && error && (
          <div className="vehicles-state error" role="alert">
            <strong>No fue posible cargar los vehículos</strong>
            <span>{error}</span>
          </div>
        )}

        {!loading && !error && vehicles.length === 0 && (
          <div className="vehicles-state vehicles-state--empty">
            <span className="vehicles-state__icon" aria-hidden="true">
              <svg viewBox="0 0 24 24">
                <path d="M19 17h2c.6 0 1-.4 1-1v-3c0-.9-.7-1.7-1.5-1.9C18.7 10.6 16 10 16 10s-1.3-1.4-2.2-2.3c-.5-.4-1.1-.7-1.8-.7H5c-.6 0-1.1.4-1.4.9l-1.4 2.9A3.7 3.7 0 0 0 2 12v4c0 .6.4 1 1 1h2" />
                <circle cx="7" cy="17" r="2" />
                <path d="M9 17h6" />
                <circle cx="17" cy="17" r="2" />
              </svg>
            </span>
            <strong>No hay vehículos disponibles</strong>
            <p>Cuando una unidad quede libre aparecerá automáticamente en este listado.</p>
          </div>
        )}

        {!loading && !error && vehicles.length > 0 && (
          <div className="vehicles-grid">
            {vehicles.map((vehicle) => (
              <article className="vehicle-card" key={vehicle.id || vehicle.placa}>
                <div className="vehicle-card__top">
                  <div className="vehicle-badge" aria-hidden="true">
                    {vehicle.image_url && (
                      <img
                        src={vehicle.image_url}
                        alt=""
                        loading="lazy"
                        decoding="async"
                        onError={(event) => {
                          event.currentTarget.hidden = true;
                          event.currentTarget.nextElementSibling?.removeAttribute('hidden');
                        }}
                      />
                    )}
                    <svg viewBox="0 0 24 24" hidden={Boolean(vehicle.image_url)}>
                      <path d="M19 17h2c.6 0 1-.4 1-1v-3c0-.9-.7-1.7-1.5-1.9C18.7 10.6 16 10 16 10s-1.3-1.4-2.2-2.3c-.5-.4-1.1-.7-1.8-.7H5c-.6 0-1.1.4-1.4.9l-1.4 2.9A3.7 3.7 0 0 0 2 12v4c0 .6.4 1 1 1h2" />
                      <circle cx="7" cy="17" r="2" />
                      <path d="M9 17h6" />
                      <circle cx="17" cy="17" r="2" />
                    </svg>
                  </div>
                  <span className={`vehicle-status status-${String(vehicle.estado || 'disponible').toLowerCase()}`}>
                    <i aria-hidden="true" />
                    {vehicle.estado || 'disponible'}
                  </span>
                </div>
                <div className="vehicle-info">
                  <span className="vehicle-label">{vehicle.marca || 'Unidad disponible'}</span>
                  <strong>{vehicle.modelo || 'Modelo no especificado'}</strong>
                  <div className="vehicle-plate">
                    <span>Placa</span>
                    <b>{vehicle.placa || 'Sin placa'}</b>
                  </div>
                  <dl className="vehicle-specs">
                    <div>
                      <dt>Color</dt>
                      <dd>{vehicle.color || 'No indicado'}</dd>
                    </div>
                    <div>
                      <dt>Año</dt>
                      <dd>{vehicle.anio || '—'}</dd>
                    </div>
                  </dl>
                </div>
              </article>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
