import { useEffect, useState } from 'react';
import axios from 'axios';
import { getAuthValue } from '../utils/authSession';

const EMPTY_REPORT = {
  category: 'problema',
  summary: '',
  description: '',
};

export default function HelpButton({ className = '' }) {
  const [open, setOpen] = useState(false);
  const [form, setForm] = useState(EMPTY_REPORT);
  const [submitting, setSubmitting] = useState(false);
  const [message, setMessage] = useState({ type: '', text: '' });

  useEffect(() => {
    if (!open) return undefined;

    const closeOnEscape = (event) => {
      if (event.key === 'Escape' && !submitting) setOpen(false);
    };

    window.addEventListener('keydown', closeOnEscape);
    return () => window.removeEventListener('keydown', closeOnEscape);
  }, [open, submitting]);

  const closeModal = () => {
    if (submitting) return;
    setOpen(false);
    setMessage({ type: '', text: '' });
  };

  const handleSubmit = async (event) => {
    event.preventDefault();
    setSubmitting(true);
    setMessage({ type: '', text: '' });

    try {
      const token = getAuthValue('token');
      const response = await axios.post(
        `${import.meta.env.VITE_API_URL}/api/support/reports`,
        {
          ...form,
        },
        { headers: { Authorization: `Bearer ${token}` } }
      );

      const reportId = response.data?.data?.id;
      setMessage({
        type: 'success',
        text: `${response.data?.message || 'Reporte enviado.'}${reportId ? ` Folio: #${reportId}` : ''}`,
      });
      setForm(EMPTY_REPORT);
    } catch (error) {
      setMessage({
        type: 'error',
        text: error.response?.data?.message || 'No se pudo enviar el reporte.',
      });
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <>
      <button
        type="button"
        className={`admin-nav-item help-trigger ${className}`.trim()}
        data-label="Ayuda y reporte"
        onClick={() => setOpen(true)}
        aria-label="Abrir ayuda y reportar un problema"
      >
        <span className="side-menu-icon" aria-hidden="true">
          <svg viewBox="0 0 24 24">
            <circle cx="12" cy="12" r="9" />
            <path d="M9.6 9a2.6 2.6 0 1 1 3.7 2.35c-.8.4-1.3.9-1.3 1.65" />
            <path d="M12 17h.01" />
          </svg>
        </span>
        <span className="admin-nav-text">Ayuda</span>
      </button>

      {open && (
        <div className="help-modal-backdrop" role="presentation" onClick={closeModal}>
          <section
            className="help-modal"
            role="dialog"
            aria-modal="true"
            aria-labelledby="help-modal-title"
            onClick={(event) => event.stopPropagation()}
          >
            <div className="help-modal__header">
              <div>
                <span className="dashboard-kicker">Centro de ayuda</span>
                <h2 id="help-modal-title">Reportar un problema</h2>
                <p>Describe lo ocurrido para que el equipo pueda revisarlo.</p>
              </div>
              <button type="button" onClick={closeModal} aria-label="Cerrar ayuda" disabled={submitting}>
                ×
              </button>
            </div>

            {message.text && (
              <div className={`submit-message ${message.type}`} role="status">{message.text}</div>
            )}

            <form onSubmit={handleSubmit} className="help-modal__form">
              <div className="form-group admin-field-group">
                <label htmlFor="help-category">Tipo de reporte</label>
                <select
                  id="help-category"
                  className="form-input admin-input"
                  value={form.category}
                  onChange={(event) => setForm((current) => ({ ...current, category: event.target.value }))}
                  disabled={submitting}
                >
                  <option value="problema">Problema general</option>
                  <option value="error">Error o fallo</option>
                  <option value="sugerencia">Sugerencia</option>
                  <option value="pregunta">Pregunta</option>
                </select>
              </div>

              <div className="form-group admin-field-group">
                <label htmlFor="help-summary">Asunto</label>
                <input
                  id="help-summary"
                  className="form-input admin-input"
                  value={form.summary}
                  onChange={(event) => setForm((current) => ({ ...current, summary: event.target.value }))}
                  placeholder="Resume el problema en pocas palabras"
                  minLength={5}
                  maxLength={160}
                  required
                  disabled={submitting}
                />
              </div>

              <div className="form-group admin-field-group">
                <label htmlFor="help-description">Detalle</label>
                <textarea
                  id="help-description"
                  className="form-input admin-input help-modal__description"
                  value={form.description}
                  onChange={(event) => setForm((current) => ({ ...current, description: event.target.value }))}
                  placeholder="¿Qué intentabas hacer? ¿Qué ocurrió y cómo se puede reproducir?"
                  minLength={10}
                  maxLength={500}
                  required
                  disabled={submitting}
                />
              </div>

              <div className="help-modal__actions">
                <button type="button" className="action-btn secondary-action admin-cancel-btn" onClick={closeModal} disabled={submitting}>
                  Cancelar
                </button>
                <button type="submit" className="submit-btn admin-submit" disabled={submitting}>
                  {submitting ? 'Enviando...' : 'Enviar reporte'}
                </button>
              </div>
            </form>
          </section>
        </div>
      )}
    </>
  );
}
