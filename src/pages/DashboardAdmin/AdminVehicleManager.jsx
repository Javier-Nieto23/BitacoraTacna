import { useCallback, useEffect, useState } from 'react';
import axios from 'axios';
import { getAuthValue } from '../../utils/authSession';

const readImage = (file) => new Promise((resolve, reject) => {
  if (!['image/jpeg', 'image/png', 'image/webp'].includes(file?.type)) {
    reject(new Error('Selecciona una imagen JPG, PNG o WebP.'));
    return;
  }
  if (file.size > 5 * 1024 * 1024) {
    reject(new Error('La imagen debe pesar máximo 5 MB.'));
    return;
  }
  const reader = new FileReader();
  reader.onerror = () => reject(new Error('No se pudo leer la imagen.'));
  reader.onload = () => resolve(String(reader.result));
  reader.readAsDataURL(file);
});

const fields = [
  ['brand', 'Marca'],
  ['model', 'Modelo'],
  ['year', 'Año'],
  ['placa', 'Placa'],
  ['qr', 'QR'],
  ['series', 'Serie'],
  ['class_type', 'Tipo de clase'],
  ['cylinders', 'Cilindros'],
  ['engine_serie', 'Serie del motor'],
  ['validity', 'Vigencia'],
];

export default function AdminVehicleManager() {
  const [vehicles, setVehicles] = useState([]);
  const [loading, setLoading] = useState(true);
  const [message, setMessage] = useState({ type: '', text: '' });
  const [editing, setEditing] = useState(null);
  const [form, setForm] = useState({});
  const [saving, setSaving] = useState(false);
  const [deleting, setDeleting] = useState(null);

  const loadVehicles = useCallback(async () => {
    setLoading(true);
    try {
      const response = await axios.get(`${import.meta.env.VITE_API_URL}/api/vehiculos`, {
        headers: { Authorization: `Bearer ${getAuthValue('token')}` },
      });
      setVehicles(response.data.data || []);
    } catch (error) {
      setMessage({ type: 'error', text: error.response?.data?.message || 'No se pudo cargar el inventario.' });
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadVehicles();
  }, [loadVehicles]);

  const openEditor = (vehicle) => {
    setEditing(vehicle);
    setForm({
      brand: vehicle.brand || '',
      model: vehicle.model || '',
      year: vehicle.year || '',
      placa: vehicle.license_plate || '',
      qr: vehicle.qr_code || '',
      series: vehicle.series || '',
      class_type: vehicle.class_type || '',
      cylinders: vehicle.cylinders || '',
      engine_serie: vehicle.engine_serie || '',
      validity: vehicle.validity || '',
      image_data: '',
    });
    setMessage({ type: '', text: '' });
  };

  const handleImage = async (event) => {
    try {
      const image = await readImage(event.target.files?.[0]);
      setForm((current) => ({ ...current, image_data: image }));
    } catch (error) {
      setMessage({ type: 'error', text: error.message });
    }
  };

  const saveVehicle = async (event) => {
    event.preventDefault();
    setSaving(true);
    try {
      const response = await axios.put(
        `${import.meta.env.VITE_API_URL}/api/vehiculos/${editing.id}`,
        form,
        { headers: { Authorization: `Bearer ${getAuthValue('token')}` } }
      );
      setVehicles((current) => current.map((vehicle) => (
        vehicle.id === editing.id ? response.data.data : vehicle
      )));
      setEditing(null);
      setMessage({ type: 'success', text: response.data.message });
    } catch (error) {
      setMessage({ type: 'error', text: error.response?.data?.message || 'No se pudo actualizar el vehículo.' });
    } finally {
      setSaving(false);
    }
  };

  const deleteVehicle = async (vehicle) => {
    const confirmed = window.confirm(`¿Eliminar ${vehicle.brand} ${vehicle.model} (${vehicle.license_plate})?`);
    if (!confirmed) return;

    setDeleting(vehicle.id);
    setMessage({ type: '', text: '' });
    try {
      const response = await axios.delete(
        `${import.meta.env.VITE_API_URL}/api/vehiculos/${vehicle.id}`,
        { headers: { Authorization: `Bearer ${getAuthValue('token')}` } }
      );
      setVehicles((current) => current.filter((item) => item.id !== vehicle.id));
      setMessage({ type: 'success', text: response.data.message });
    } catch (error) {
      setMessage({ type: 'error', text: error.response?.data?.message || 'No se pudo eliminar el vehículo.' });
    } finally {
      setDeleting(null);
    }
  };

  return (
    <section className="admin-panel-card admin-vehicle-manager">
      <div className="admin-requests-heading">
        <div>
          <h2>Inventario de vehículos</h2>
          <p className="admin-panel-description">Actualiza los datos o elimina unidades sin historial activo.</p>
        </div>
        <button type="button" className="action-btn secondary-action" onClick={loadVehicles}>Actualizar</button>
      </div>

      {message.text && <div className={`submit-message ${message.type}`} role="status">{message.text}</div>}

      {loading ? (
        <p className="admin-empty-state">Cargando inventario...</p>
      ) : (
        <div className="admin-vehicle-manager__grid">
          {vehicles.map((vehicle) => (
            <article className="admin-managed-vehicle" key={vehicle.id}>
              <div className="admin-managed-vehicle__image">
                {vehicle.image_url ? (
                  <img src={vehicle.image_url} alt={`${vehicle.brand} ${vehicle.model}`} />
                ) : (
                  <span aria-hidden="true">🚗</span>
                )}
                <span>{vehicle.status}</span>
              </div>
              <div className="admin-managed-vehicle__body">
                <small>{vehicle.license_plate}</small>
                <h3>{vehicle.brand} {vehicle.model}</h3>
                <p>{vehicle.year || 'Sin año'} · {vehicle.qr_code || 'Sin QR'}</p>
                <div className="admin-managed-vehicle__actions">
                  <button type="button" className="submit-btn admin-submit" onClick={() => openEditor(vehicle)}>
                    Editar
                  </button>
                  <button
                    type="button"
                    className="action-btn secondary-action admin-cancel-btn"
                    onClick={() => deleteVehicle(vehicle)}
                    disabled={deleting === vehicle.id}
                  >
                    {deleting === vehicle.id ? 'Eliminando...' : 'Eliminar'}
                  </button>
                </div>
              </div>
            </article>
          ))}
        </div>
      )}

      {editing && (
        <div className="admin-photo-modal admin-vehicle-edit-modal" role="dialog" aria-modal="true" aria-label="Editar vehículo">
          <form className="admin-panel-card admin-vehicle-edit" onSubmit={saveVehicle}>
            <div className="admin-requests-heading">
              <div>
                <span className="dashboard-kicker">Editar inventario</span>
                <h2>{editing.brand} {editing.model}</h2>
              </div>
              <button type="button" className="admin-vehicle-edit__close" onClick={() => setEditing(null)} aria-label="Cerrar edición">×</button>
            </div>
            <div className="admin-form-grid">
              {fields.map(([name, label]) => (
                <div className="form-group admin-field-group" key={name}>
                  <label htmlFor={`edit-${name}`}>{label}</label>
                  <input
                    id={`edit-${name}`}
                    type={name === 'year' ? 'number' : 'text'}
                    className="form-input admin-input"
                    value={form[name]}
                    onChange={(event) => setForm((current) => ({ ...current, [name]: event.target.value }))}
                    required={['brand', 'model', 'placa'].includes(name)}
                  />
                </div>
              ))}
              <div className="admin-vehicle-image-field">
                <div className="admin-vehicle-image-field__copy">
                  <label>Reemplazar imagen</label>
                  <p>Opcional. La imagen anterior se eliminará al guardar.</p>
                </div>
                <label className="admin-vehicle-image-picker">
                  <span aria-hidden="true">＋</span>
                  <strong>Seleccionar imagen</strong>
                  <input type="file" accept="image/jpeg,image/png,image/webp" onChange={handleImage} className="admin-vehicle-image-input" />
                </label>
              </div>
              {form.image_data && <img className="admin-vehicle-edit__preview" src={form.image_data} alt="Nueva imagen del vehículo" />}
            </div>
            <div className="admin-form-actions">
              <button type="button" className="action-btn secondary-action admin-cancel-btn" onClick={() => setEditing(null)}>Cancelar</button>
              <button type="submit" className="submit-btn admin-submit" disabled={saving}>
                {saving ? 'Guardando...' : 'Guardar cambios'}
              </button>
            </div>
          </form>
        </div>
      )}
    </section>
  );
}
