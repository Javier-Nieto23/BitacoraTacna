import { useEffect, useState } from 'react';
import axios from 'axios';
import { getAuthValue } from '../../utils/authSession';

export default function CustomerVehicleExit() {
  const [assignment, setAssignment] = useState(null);
  const [mileage, setMileage] = useState('');
  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [message, setMessage] = useState({ type: '', text: '' });

  useEffect(() => {
    const loadAssignment = async () => {
      try {
        const token = getAuthValue('token');
        const response = await axios.get(
          `${import.meta.env.VITE_API_URL}/api/solicitudes/salida-disponible`,
          { headers: { Authorization: `Bearer ${token}` } }
        );
        setAssignment(response.data.data);
        setMileage(String(response.data.data.kilometraje_inicial ?? ''));
      } catch (error) {
        setMessage({
          type: 'error',
          text: error.response?.status === 404
            ? 'No tienes una solicitud aprobada pendiente de salida.'
            : error.response?.data?.message || 'No se pudo consultar la salida.',
        });
      } finally {
        setLoading(false);
      }
    };

    loadAssignment();
  }, []);

  const handleSubmit = async (event) => {
    event.preventDefault();
    setSubmitting(true);
    setMessage({ type: '', text: '' });

    try {
      const token = getAuthValue('token');
      const response = await axios.post(
        `${import.meta.env.VITE_API_URL}/api/solicitudes/salida/${assignment.id}`,
        { kilometraje_inicial: Number(mileage) },
        { headers: { Authorization: `Bearer ${token}` } }
      );

      setAssignment((current) => ({ ...current, departed_at: new Date().toISOString() }));
      setMessage({ type: 'success', text: response.data.message });
    } catch (error) {
      setMessage({
        type: 'error',
        text: error.response?.data?.message || 'No se pudo registrar la salida.',
      });
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <section className="admin-panel-card customer-request-card">
      <h2>Dar salida al vehículo</h2>
      <p className="admin-panel-description">
        Confirma el kilometraje inicial antes de iniciar el traslado.
      </p>

      {message.text && (
        <div className={`submit-message ${message.type}`} role="status">{message.text}</div>
      )}

      {loading ? (
        <p className="admin-empty-state">Consultando solicitud aprobada...</p>
      ) : assignment ? (
        <form className="admin-form" onSubmit={handleSubmit}>
          <div className="customer-exit-summary">
            <div><span>Solicitud</span><strong>#{assignment.id_request}</strong></div>
            <div><span>Vehículo</span><strong>{assignment.marca} {assignment.modelo}</strong></div>
            <div><span>Placa</span><strong>{assignment.placa}</strong></div>
            <div><span>Destino</span><strong>{assignment.destino}</strong></div>
            <div><span>Motivo</span><strong>{assignment.motivo}</strong></div>
            <div><span>Fecha</span><strong>{new Date(assignment.fecha_salida).toLocaleDateString('es-MX')}</strong></div>
          </div>

          <div className="form-group admin-field-group">
            <label htmlFor="exit-mileage">Kilometraje inicial</label>
            <input
              id="exit-mileage"
              type="number"
              min="0"
              value={mileage}
              onChange={(event) => setMileage(event.target.value)}
              className="form-input admin-input"
              required
              disabled={Boolean(assignment.departed_at) || submitting}
            />
          </div>

          <div className="admin-form-actions">
            <button
              type="submit"
              className="submit-btn admin-submit"
              disabled={submitting || Boolean(assignment.departed_at)}
            >
              {assignment.departed_at ? 'Salida registrada' : submitting ? 'Registrando...' : 'Registrar salida'}
            </button>
          </div>
        </form>
      ) : null}
    </section>
  );
}
