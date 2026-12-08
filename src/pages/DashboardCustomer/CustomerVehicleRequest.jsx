import { useCallback, useEffect, useRef, useState } from 'react';
import axios from 'axios';
import jsQR from 'jsqr';
import { getAuthValue } from '../../utils/authSession';

const EMPTY_REQUEST = {
  id_car: '',
  motivo: '',
  destino: '',
  kilometraje_inicial: '',
  fecha_salida: new Date().toISOString().slice(0, 10),
};

export default function CustomerVehicleRequest() {
  const videoRef = useRef(null);
  const canvasRef = useRef(null);
  const streamRef = useRef(null);
  const frameRef = useRef(null);
  const scanningRef = useRef(false);
  const [vehicle, setVehicle] = useState(null);
  const [scannedQr, setScannedQr] = useState('');
  const [form, setForm] = useState(EMPTY_REQUEST);
  const [cameraActive, setCameraActive] = useState(false);
  const [identifying, setIdentifying] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [message, setMessage] = useState({ type: '', text: '' });

  const stopCamera = useCallback(() => {
    if (frameRef.current) {
      cancelAnimationFrame(frameRef.current);
      frameRef.current = null;
    }

    streamRef.current?.getTracks().forEach((track) => track.stop());
    streamRef.current = null;
    scanningRef.current = false;
    setCameraActive(false);
  }, []);

  useEffect(() => stopCamera, [stopCamera]);

  const handleChange = (event) => {
    const { name, value } = event.target;
    setForm((current) => ({ ...current, [name]: value }));
  };

  const handleSubmit = async (event) => {
    event.preventDefault();
    setSubmitting(true);
    setMessage({ type: '', text: '' });

    try {
      const token = getAuthValue('token');
      const response = await axios.post(
        `${import.meta.env.VITE_API_URL}/api/solicitudes/crear`,
        {
          id_car: Number(form.id_car),
          motivo: form.motivo.trim(),
          destino: form.destino.trim(),
          kilometraje_inicial: Number(form.kilometraje_inicial),
          fecha_salida: form.fecha_salida,
        },
        { headers: { Authorization: `Bearer ${token}` } }
      );

      if (!response.data?.success) {
        throw new Error(response.data?.message || 'No se pudo crear la solicitud');
      }

      setMessage({
        type: 'success',
        text: `Solicitud #${response.data.id_request} enviada correctamente.`,
      });
      setForm(EMPTY_REQUEST);
      setVehicle(null);
      setScannedQr('');
    } catch (error) {
      setMessage({
        type: 'error',
        text: error.response?.data?.message || error.message || 'No se pudo enviar la solicitud',
      });
    } finally {
      setSubmitting(false);
    }
  };

  const identifyVehicle = useCallback(async (licensePlate) => {
    if (scanningRef.current) return false;

    setScannedQr(licensePlate.trim());
    scanningRef.current = true;
    setIdentifying(true);
    setMessage({ type: '', text: '' });

    try {
      const token = getAuthValue('token');
      const response = await axios.get(
        `${import.meta.env.VITE_API_URL}/api/vehiculos/lookup`,
        {
          params: { placa: licensePlate },
          headers: { Authorization: `Bearer ${token}` },
        }
      );
      const foundVehicle = response.data?.data;

      if (String(foundVehicle?.estado || '').toLowerCase() !== 'disponible') {
        setMessage({
          type: 'error',
          text: 'El vehículo escaneado no se encuentra disponible.',
        });
        scanningRef.current = false;
        return false;
      }

      setVehicle(foundVehicle);
      setForm((current) => ({ ...current, id_car: String(foundVehicle.id) }));
      stopCamera();
      setMessage({
        type: 'success',
        text: `Vehículo ${foundVehicle.marca} ${foundVehicle.modelo} identificado.`,
      });
      return true;
    } catch (error) {
      setMessage({
        type: 'error',
        text: error.response?.data?.message || 'El código QR no corresponde a un vehículo registrado',
      });
      scanningRef.current = false;
      return false;
    } finally {
      setIdentifying(false);
    }
  }, [stopCamera]);

  const scanFrame = useCallback(async () => {
    const video = videoRef.current;
    const canvas = canvasRef.current;

    if (!video || !canvas || !cameraActive) return;

    if (video.readyState === video.HAVE_ENOUGH_DATA) {
      const context = canvas.getContext('2d', { willReadFrequently: true });
      const width = video.videoWidth;
      const height = video.videoHeight;

      if (width && height && context) {
        canvas.width = width;
        canvas.height = height;
        context.drawImage(video, 0, 0, width, height);
        const imageData = context.getImageData(0, 0, width, height);
        const qrCode = jsQR(imageData.data, width, height, {
          inversionAttempts: 'dontInvert',
        });

        if (qrCode?.data) {
          const identified = await identifyVehicle(qrCode.data);
          if (identified) return;
        }
      }
    }

    frameRef.current = requestAnimationFrame(scanFrame);
  }, [cameraActive, identifyVehicle]);

  useEffect(() => {
    if (cameraActive) {
      frameRef.current = requestAnimationFrame(scanFrame);
    }

    return () => {
      if (frameRef.current) cancelAnimationFrame(frameRef.current);
    };
  }, [cameraActive, scanFrame]);

  const startCamera = async () => {
    setMessage({ type: '', text: '' });
    setVehicle(null);
    setScannedQr('');
    setForm(EMPTY_REQUEST);

    if (!navigator.mediaDevices?.getUserMedia) {
      setMessage({
        type: 'error',
        text: 'La cámara no está disponible. Abre el portal mediante HTTPS o localhost.',
      });
      return;
    }

    try {
      const stream = await navigator.mediaDevices.getUserMedia({
        video: { facingMode: { ideal: 'environment' } },
        audio: false,
      });

      streamRef.current = stream;
      scanningRef.current = false;

      if (videoRef.current) {
        videoRef.current.srcObject = stream;
        await videoRef.current.play();
      }

      setCameraActive(true);
    } catch (error) {
      const denied = error?.name === 'NotAllowedError';
      setMessage({
        type: 'error',
        text: denied
          ? 'Permiso de cámara denegado. Habilítalo en la configuración del navegador.'
          : 'No se pudo iniciar la cámara.',
      });
    }
  };

  return (
    <section className="admin-panel-card customer-request-card">
      <h2>Solicitar vehículo</h2>
      <p className="admin-panel-description">
        Escanea el código QR del vehículo para identificarlo antes de completar la solicitud.
      </p>

      {message.text && (
        <div className={`submit-message ${message.type}`} role="status">
          {message.text}
        </div>
      )}

      {scannedQr && (
        <div className="customer-scanned-qr" role="status">
          <span className="customer-scanned-qr__icon" aria-hidden="true">▣</span>
          <div>
            <small>Contenido detectado del QR</small>
            <strong>{scannedQr}</strong>
          </div>
        </div>
      )}

      {!vehicle && (
        <div className="customer-qr-scanner">
          <div className="customer-camera-frame">
            <video
              ref={videoRef}
              className="customer-camera-video"
              muted
              playsInline
              aria-label="Vista de cámara para escanear código QR"
            />
            {!cameraActive && (
              <div className="customer-camera-placeholder">
                <span aria-hidden="true">▣</span>
                <p>Activa la cámara y coloca el QR dentro del recuadro.</p>
              </div>
            )}
            <div className="customer-scan-guide" aria-hidden="true" />
            <canvas ref={canvasRef} className="customer-scan-canvas" />
          </div>

          <div className="admin-form-actions">
            {!cameraActive ? (
              <button type="button" className="submit-btn admin-submit" onClick={startCamera}>
                Activar cámara
              </button>
            ) : (
              <button type="button" className="action-btn secondary-action admin-cancel-btn" onClick={stopCamera}>
                Detener cámara
              </button>
            )}
          </div>
          {identifying && <p className="customer-scan-status">Identificando vehículo...</p>}
        </div>
      )}

      {vehicle && <form className="admin-form" onSubmit={handleSubmit}>
        <div className="admin-user-form-grid">
          <div className="form-group admin-field-group admin-user-role">
            <label>Vehículo identificado</label>
            <div className="customer-identified-vehicle">
              <strong>{vehicle.marca} {vehicle.modelo}</strong>
              <span>Placa: {vehicle.placa}</span>
            </div>
          </div>

          <div className="form-group admin-field-group">
            <label htmlFor="motivo">Motivo</label>
            <input
              id="motivo"
              name="motivo"
              value={form.motivo}
              onChange={handleChange}
              className="form-input admin-input"
              placeholder="Motivo del traslado"
              required
            />
          </div>

          <div className="form-group admin-field-group">
            <label htmlFor="destino">Destino</label>
            <input
              id="destino"
              name="destino"
              value={form.destino}
              onChange={handleChange}
              className="form-input admin-input"
              placeholder="Lugar de destino"
              required
            />
          </div>

          <div className="form-group admin-field-group">
            <label htmlFor="kilometraje_inicial">Kilometraje inicial</label>
            <input
              id="kilometraje_inicial"
              name="kilometraje_inicial"
              type="number"
              min="0"
              value={form.kilometraje_inicial}
              onChange={handleChange}
              className="form-input admin-input"
              placeholder="0"
              required
            />
          </div>

          <div className="form-group admin-field-group">
            <label htmlFor="fecha_salida">Fecha de salida</label>
            <input
              id="fecha_salida"
              name="fecha_salida"
              type="date"
              value={form.fecha_salida}
              onChange={handleChange}
              className="form-input admin-input"
              required
            />
          </div>
        </div>

        <div className="admin-form-actions">
          <button
            type="submit"
            className="submit-btn admin-submit"
            disabled={submitting}
          >
            {submitting ? 'Enviando...' : 'Solicitar vehículo'}
          </button>
          <button
            type="button"
            className="action-btn secondary-action admin-cancel-btn"
            onClick={startCamera}
            disabled={submitting}
          >
            Escanear otro
          </button>
        </div>
      </form>}
    </section>
  );
}
