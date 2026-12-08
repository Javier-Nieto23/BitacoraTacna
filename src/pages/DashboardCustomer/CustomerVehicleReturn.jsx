import { useEffect, useState } from 'react';
import axios from 'axios';
import { getAuthValue } from '../../utils/authSession';

const PHOTO_FIELDS = [
  { id: 'frente', label: 'Frente' },
  { id: 'lateral_izquierdo', label: 'Lateral izquierdo' },
  { id: 'lateral_derecho', label: 'Lateral derecho' },
  { id: 'trasera', label: 'Trasera' },
];

const compressImage = (file) => new Promise((resolve, reject) => {
  const reader = new FileReader();
  reader.onerror = () => reject(new Error('No se pudo leer la imagen.'));
  reader.onload = () => {
    const image = new Image();
    image.onerror = () => reject(new Error('El archivo seleccionado no es una imagen válida.'));
    image.onload = () => {
      const maxSize = 1280;
      const scale = Math.min(1, maxSize / Math.max(image.width, image.height));
      const canvas = document.createElement('canvas');
      canvas.width = Math.round(image.width * scale);
      canvas.height = Math.round(image.height * scale);
      canvas.getContext('2d').drawImage(image, 0, 0, canvas.width, canvas.height);
      resolve(canvas.toDataURL('image/jpeg', 0.76));
    };
    image.src = reader.result;
  };
  reader.readAsDataURL(file);
});

export default function CustomerVehicleReturn() {
  const [vehicle, setVehicle] = useState(null);
  const [form, setForm] = useState({
    kilometraje_final: '',
    gasolina_restante: '',
    comentarios: '',
  });
  const [photos, setPhotos] = useState({
    frente: '',
    lateral_izquierdo: '',
    lateral_derecho: '',
    trasera: '',
  });
  const [loading, setLoading] = useState(true);
  const [processingPhoto, setProcessingPhoto] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [message, setMessage] = useState({ type: '', text: '' });

  useEffect(() => {
    const loadVehicle = async () => {
      try {
        const token = getAuthValue('token');
        const response = await axios.get(
          `${import.meta.env.VITE_API_URL}/api/solicitudes/devolucion-activa`,
          { headers: { Authorization: `Bearer ${token}` } }
        );
        setVehicle(response.data.data);
      } catch (error) {
        setMessage({
          type: 'error',
          text: error.response?.data?.message || 'No se pudo consultar el vehículo en uso.',
        });
      } finally {
        setLoading(false);
      }
    };

    loadVehicle();
  }, []);

  const handlePhoto = async (field, file) => {
    if (!file) return;
    setProcessingPhoto(field);
    setMessage({ type: '', text: '' });

    try {
      const photo = await compressImage(file);
      setPhotos((current) => ({ ...current, [field]: photo }));
    } catch (error) {
      setMessage({ type: 'error', text: error.message });
    } finally {
      setProcessingPhoto('');
    }
  };

  const handleSubmit = async (event) => {
    event.preventDefault();
    setSubmitting(true);
    setMessage({ type: '', text: '' });

    try {
      const token = getAuthValue('token');
      const response = await axios.post(
        `${import.meta.env.VITE_API_URL}/api/solicitudes/devolucion`,
        { ...form, fotos: photos },
        { headers: { Authorization: `Bearer ${token}` } }
      );

      setMessage({ type: 'success', text: response.data.message });
      setVehicle(null);
    } catch (error) {
      setMessage({
        type: 'error',
        text: error.response?.data?.message || 'No se pudo registrar el regreso.',
      });
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <section className="admin-panel-card customer-request-card">
      <h2>Reportar regreso del vehículo</h2>
      <p className="admin-panel-description">
        Registra el kilometraje, combustible y evidencias del estado de entrega.
      </p>

      {message.text && (
        <div className={`submit-message ${message.type}`} role="status">{message.text}</div>
      )}

      {loading ? (
        <p className="admin-empty-state">Consultando vehículo en uso...</p>
      ) : vehicle ? (
        <form className="admin-form" onSubmit={handleSubmit}>
          <div className="customer-exit-summary">
            <div><span>Solicitud</span><strong>#{vehicle.id_request}</strong></div>
            <div><span>Vehículo</span><strong>{vehicle.marca} {vehicle.modelo}</strong></div>
            <div><span>Placa</span><strong>{vehicle.placa}</strong></div>
          </div>

          <div className="admin-user-form-grid">
            <div className="form-group admin-field-group">
              <label htmlFor="final-mileage">Kilometraje final</label>
              <input
                id="final-mileage"
                type="number"
                min={vehicle.kilometraje_inicial || 0}
                value={form.kilometraje_final}
                onChange={(event) => setForm((current) => ({
                  ...current,
                  kilometraje_final: event.target.value,
                }))}
                className="form-input admin-input"
                placeholder="Kilometraje al regresar"
                required
              />
            </div>
            <div className="form-group admin-field-group">
              <label htmlFor="remaining-fuel">Combustible restante (%)</label>
              <input
                id="remaining-fuel"
                type="number"
                min="0"
                max="100"
                value={form.gasolina_restante}
                onChange={(event) => setForm((current) => ({
                  ...current,
                  gasolina_restante: event.target.value,
                }))}
                className="form-input admin-input"
                placeholder="0 a 100"
                required
              />
            </div>
          </div>

          <div className="form-group admin-field-group">
            <label htmlFor="return-comments">Comentarios / novedades</label>
            <textarea
              id="return-comments"
              value={form.comentarios}
              onChange={(event) => setForm((current) => ({
                ...current,
                comentarios: event.target.value,
              }))}
              className="form-input admin-input customer-return-comments"
              placeholder="Describe daños, incidentes o condiciones relevantes"
            />
          </div>

          <div className="customer-return-photos" aria-label="Evidencia fotográfica">
            {PHOTO_FIELDS.map((field) => (
              <label className="customer-photo-field" key={field.id}>
                <span>{field.label}</span>
                {photos[field.id] ? (
                  <img src={photos[field.id]} alt={`Evidencia ${field.label.toLowerCase()}`} />
                ) : (
                  <div className="customer-photo-placeholder">
                    <span aria-hidden="true">📷</span>
                    <small>Tomar o seleccionar foto</small>
                  </div>
                )}
                <input
                  type="file"
                  accept="image/*"
                  capture="environment"
                  onChange={(event) => handlePhoto(field.id, event.target.files?.[0])}
                  disabled={submitting}
                  required={!photos[field.id]}
                />
                {processingPhoto === field.id && <small>Procesando imagen...</small>}
              </label>
            ))}
          </div>

          <div className="admin-form-actions">
            <button
              type="submit"
              className="submit-btn admin-submit"
              disabled={submitting || Boolean(processingPhoto)}
            >
              {submitting ? 'Registrando...' : 'Registrar regreso'}
            </button>
          </div>
        </form>
      ) : null}
    </section>
  );
}
