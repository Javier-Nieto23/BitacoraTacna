import { useState } from 'react';
import axios from 'axios';
import { getAuthValue } from '../../utils/authSession';

const EMPTY_VEHICLE = {
    brand: '',
    model: '',
    year: '',
    placa: '',
    qr: '',
    series: '',
    class_type: '',
    cylinders: '',
    engine_serie: '',
    validity: '',
    image_data: '',
};

const FORM_FIELDS = [
    { id: 'brand', label: 'Marca', placeholder: 'Ej. Toyota', required: true },
    { id: 'model', label: 'Modelo', placeholder: 'Ej. Corolla', required: true },
    { id: 'year', label: 'Año', placeholder: '2024', type: 'number' },
    { id: 'placa', label: 'Placa', placeholder: 'ABC1234', required: true },
    { id: 'qr', label: 'QR', placeholder: 'QR-ABC1234' },
    { id: 'series', label: 'Series', placeholder: 'Series' },
    { id: 'class_type', label: 'Tipo de Clase', placeholder: 'Sedán / SUV' },
    { id: 'cylinders', label: 'Cilindros', placeholder: '4' },
    { id: 'engine_serie', label: 'Serie del Motor', placeholder: 'Serie motor' },
    { id: 'validity', label: 'Vigencia', placeholder: '2026-2027' },
];

// PANTALLA 3: Agregar vehículo
export default function AdminVehicleForm() {
    const [vehicleForm, setVehicleForm] = useState(EMPTY_VEHICLE);
    const [submitting, setSubmitting] = useState(false);
    const [message, setMessage] = useState({ type: '', text: '' });

    const handleChange = (event) => {
        const { name, value } = event.target;
        setVehicleForm((prev) => ({ ...prev, [name]: value }));
    };

    const handleReset = () => {
        setVehicleForm(EMPTY_VEHICLE);
        setMessage({ type: '', text: '' });
    };

    const handleImage = (event) => {
        const file = event.target.files?.[0];
        if (!file) return;

        if (!['image/jpeg', 'image/png', 'image/webp'].includes(file.type)) {
            setMessage({ type: 'error', text: 'Selecciona una imagen JPG, PNG o WebP.' });
            event.target.value = '';
            return;
        }

        if (file.size > 5 * 1024 * 1024) {
            setMessage({ type: 'error', text: 'La imagen debe pesar máximo 5 MB.' });
            event.target.value = '';
            return;
        }

        const reader = new FileReader();
        reader.onerror = () => setMessage({ type: 'error', text: 'No se pudo leer la imagen.' });
        reader.onload = () => {
            setVehicleForm((current) => ({ ...current, image_data: String(reader.result) }));
            setMessage({ type: '', text: '' });
        };
        reader.readAsDataURL(file);
    };

    const handleSubmit = async (event) => {
        event.preventDefault();
        setSubmitting(true);
        setMessage({ type: '', text: '' });

        try {
            const payload = {
                ...vehicleForm,
                year: vehicleForm.year ? Number(vehicleForm.year) : null,
            };

            const token = getAuthValue('token');
            const response = await axios.post(
                `${import.meta.env.VITE_API_URL}/api/vehiculos`,
                payload,
                { headers: { Authorization: `Bearer ${token}` } }
            );

            if (!response.data?.success) {
                throw new Error(response.data?.message || 'No se pudo registrar el vehículo');
            }

            setMessage({ type: 'success', text: '✅ Vehículo registrado correctamente.' });
            setVehicleForm(EMPTY_VEHICLE);
        } catch (error) {
            const mensaje = error?.response?.data?.message || error.message || '❌ Error al registrar el vehículo';
            setMessage({ type: 'error', text: mensaje });
        } finally {
            setSubmitting(false);
        }
    };

    return (
        <div className="admin-panel-card admin-vehicle-card">
            <div className="admin-form-heading">
                <div>
                    <span className="dashboard-kicker">Nuevo registro</span>
                    <h2>Registrar vehículo nuevo</h2>
                    <p>Los campos marcados con asterisco son obligatorios.</p>
                </div>
                <span className="admin-form-heading__badge">Inventario</span>
            </div>

            {message.text && (
                <div className={`submit-message ${message.type}`} role="status">
                    {message.text}
                </div>
            )}

            <form onSubmit={handleSubmit} className="request-form admin-form">
                <div className="admin-form-grid">
                    {FORM_FIELDS.map((field) => (
                        <div className="form-group admin-field-group" key={field.id}>
                            <label htmlFor={field.id}>
                                {field.label}
                                {field.required && <span aria-hidden="true"> *</span>}
                            </label>
                            <input
                                id={field.id}
                                name={field.id}
                                type={field.type || 'text'}
                                value={vehicleForm[field.id]}
                                onChange={handleChange}
                                required={field.required}
                                className="form-input admin-input"
                                placeholder={field.placeholder}
                            />
                        </div>
                    ))}
                    <div className="admin-vehicle-image-field">
                        <div className="admin-vehicle-image-field__copy">
                            <label htmlFor="vehicle-image">Imagen del vehículo</label>
                            <p>JPG, PNG o WebP. Tamaño máximo: 5 MB.</p>
                        </div>
                        {vehicleForm.image_data ? (
                            <div className="admin-vehicle-image-preview">
                                <img src={vehicleForm.image_data} alt="Vista previa del vehículo" />
                                <button
                                    type="button"
                                    onClick={() => setVehicleForm((current) => ({ ...current, image_data: '' }))}
                                >
                                    Quitar
                                </button>
                            </div>
                        ) : (
                            <label className="admin-vehicle-image-picker" htmlFor="vehicle-image">
                                <span aria-hidden="true">＋</span>
                                <strong>Agregar imagen</strong>
                                <small>Seleccionar archivo</small>
                            </label>
                        )}
                        <input
                            id="vehicle-image"
                            type="file"
                            accept="image/jpeg,image/png,image/webp"
                            onChange={handleImage}
                            className="admin-vehicle-image-input"
                            required={!vehicleForm.image_data}
                        />
                    </div>
                </div>

                <div className="admin-form-actions">
                    <button type="submit" className="submit-btn admin-submit" disabled={submitting}>
                        {submitting ? 'Guardando...' : 'Guardar Vehículo'}
                    </button>
                    <button
                        type="button"
                        className="action-btn secondary-action admin-cancel-btn"
                        onClick={handleReset}
                    >
                        Limpiar
                    </button>
                </div>
            </form>
        </div>
    );
}