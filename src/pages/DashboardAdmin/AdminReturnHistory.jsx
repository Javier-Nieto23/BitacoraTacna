import { useEffect, useState } from 'react';
import axios from 'axios';
import { getAuthValue } from '../../utils/authSession';

const PHOTO_FIELDS = [
  { key: 'front_image', label: 'Frente' },
  { key: 'side_left_image', label: 'Lateral izquierdo' },
  { key: 'side_right_image', label: 'Lateral derecho' },
  { key: 'back_image', label: 'Trasera' },
];

export default function AdminReturnHistory() {
  const [returns, setReturns] = useState([]);
  const [loading, setLoading] = useState(true);
  const [message, setMessage] = useState('');
  const [selectedPhoto, setSelectedPhoto] = useState(null);

  useEffect(() => {
    const loadHistory = async () => {
      try {
        const token = getAuthValue('token');
        const response = await axios.get(
          `${import.meta.env.VITE_API_URL}/api/solicitudes/historial-devoluciones`,
          { headers: { Authorization: `Bearer ${token}` } }
        );
        setReturns(response.data?.data || []);
      } catch (error) {
        setMessage(error.response?.data?.message || 'No se pudo cargar el historial.');
      } finally {
        setLoading(false);
      }
    };

    loadHistory();
  }, []);

  useEffect(() => {
    if (!selectedPhoto) return undefined;

    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';

    const closeOnEscape = (event) => {
      if (event.key === 'Escape') setSelectedPhoto(null);
    };

    window.addEventListener('keydown', closeOnEscape);
    return () => {
      document.body.style.overflow = previousOverflow;
      window.removeEventListener('keydown', closeOnEscape);
    };
  }, [selectedPhoto]);

  return (
    <section className="admin-panel-card admin-panel-card--large admin-return-history">
      <div className="admin-requests-heading">
        <div>
          <h2>Historial de devoluciones</h2>
          <p className="admin-panel-description">
            Revisa las entregas, recorridos y evidencias registradas al devolver cada vehículo.
          </p>
        </div>
        <span className="admin-role-badge">{returns.length} registros</span>
      </div>

      {message && <div className="submit-message error" role="alert">{message}</div>}

      {loading ? (
        <div className="admin-return-loading" role="status">
          <span />
          Consultando devoluciones...
        </div>
      ) : returns.length === 0 ? (
        <div className="admin-empty-state admin-empty-state--panel">
          <span className="admin-empty-state__icon" aria-hidden="true">↩</span>
          <strong>Sin devoluciones registradas</strong>
          <p>Las entregas confirmadas aparecerán aquí con sus métricas y fotografías.</p>
        </div>
      ) : (
        <div className="admin-return-list">
          {returns.map((item) => {
            const fuel = Math.min(100, Math.max(0, Number(item.gasolina_restante) || 0));
            const initialMileage = Number(item.kilometraje_inicial) || 0;
            const finalMileage = Number(item.kilometraje_final) || 0;
            const distance = Math.max(0, finalMileage - initialMileage);
            const photos = PHOTO_FIELDS.filter((photo) => item[photo.key]);

            return (
              <article className="admin-return-card" key={item.id}>
                <div className="admin-return-card__header">
                  <div className="admin-return-identity">
                    <span className="admin-return-request">Solicitud #{item.id_request}</span>
                    <h3>{item.marca} {item.modelo} <i aria-hidden="true">·</i> {item.placa}</h3>
                    <p>
                      <span className="admin-return-user-avatar" aria-hidden="true">
                        {String(item.name || item.usuario || '?').charAt(0).toUpperCase()}
                      </span>
                      <span>{item.name} {item.last_name} <small>@{item.usuario}</small></span>
                    </p>
                  </div>
                  <div className="admin-return-date">
                    <span>Devuelto el</span>
                    <strong>
                      {item.fecha_regreso
                        ? new Date(item.fecha_regreso).toLocaleDateString('es-MX', {
                            day: '2-digit',
                            month: 'short',
                            year: 'numeric',
                          })
                        : 'Sin fecha'}
                    </strong>
                  </div>
                </div>

                <div className="admin-return-metrics">
                  <div>
                    <span>Kilometraje inicial</span>
                    <strong>{item.kilometraje_inicial ?? '—'} km</strong>
                  </div>
                  <div>
                    <span>Kilometraje final</span>
                    <strong>{item.kilometraje_final ?? '—'} km</strong>
                  </div>
                  <div className="admin-return-fuel">
                    <span>Combustible</span>
                    <strong>{fuel}%</strong>
                    <div className="admin-return-fuel__track" aria-label={`Combustible restante: ${fuel}%`}>
                      <i style={{ width: `${fuel}%` }} />
                    </div>
                  </div>
                  <div>
                    <span>Recorrido</span>
                    <strong>{distance} km</strong>
                  </div>
                  <div className="admin-return-destination">
                    <span>Destino</span>
                    <strong>{item.destino || 'No especificado'}</strong>
                  </div>
                </div>

                <div className="admin-return-content">
                  <div className="admin-return-comment">
                    <span>Observaciones de entrega</span>
                    <p>{item.comentarios || 'Sin novedades reportadas.'}</p>
                  </div>

                  <div className="admin-return-evidence">
                    <div className="admin-return-section-heading">
                      <span>Evidencias fotográficas</span>
                      <small>{photos.length} de {PHOTO_FIELDS.length}</small>
                    </div>
                    {photos.length > 0 ? (
                      <div className="admin-return-photos">
                        {photos.map((photo) => (
                          <button
                            key={photo.key}
                            type="button"
                            className="admin-return-photo"
                            onClick={() => setSelectedPhoto({ src: item[photo.key], label: photo.label })}
                            aria-label={`Ampliar evidencia ${photo.label.toLowerCase()}`}
                          >
                            <img
                              src={item[photo.key]}
                              alt={`Evidencia ${photo.label.toLowerCase()}`}
                              loading="lazy"
                              decoding="async"
                            />
                            <span>{photo.label}</span>
                            <b aria-hidden="true">⌕</b>
                          </button>
                        ))}
                      </div>
                    ) : (
                      <p className="admin-return-no-photos">No se adjuntaron fotografías en esta devolución.</p>
                    )}
                  </div>
                </div>
              </article>
            );
          })}
        </div>
      )}

      {selectedPhoto && (
        <div
          className="admin-photo-modal"
          role="dialog"
          aria-modal="true"
          aria-label={`Evidencia: ${selectedPhoto.label}`}
          onClick={() => setSelectedPhoto(null)}
        >
          <figure
            className="admin-photo-modal__figure"
            onClick={(event) => event.stopPropagation()}
          >
            <button
              type="button"
              className="admin-photo-modal__close"
              onClick={() => setSelectedPhoto(null)}
              aria-label="Cerrar imagen"
            >
              ×
            </button>
            <img
              src={selectedPhoto.src}
              alt={`Evidencia ${selectedPhoto.label.toLowerCase()}`}
            />
            <figcaption>{selectedPhoto.label}</figcaption>
          </figure>
        </div>
      )}
    </section>
  );
}
