import pool from '../config/database.js';
import {
  deleteVehicleImage,
  getVehicleImageKey,
  isR2Configured,
  resolveVehicleImageUrl,
  uploadVehicleImage,
} from '../utils/r2Storage.js';

const ALLOWED_IMAGE_TYPES = {
  'image/jpeg': 'jpg',
  'image/png': 'png',
  'image/webp': 'webp',
};
const MAX_IMAGE_SIZE = 5 * 1024 * 1024;

const saveVehicleImage = async (dataUrl, licensePlate, brand) => {
  const match = String(dataUrl || '').match(/^data:(image\/(?:jpeg|png|webp));base64,(.+)$/);
  if (!match) {
    throw new Error('La imagen debe estar en formato JPG, PNG o WebP.');
  }

  const extension = ALLOWED_IMAGE_TYPES[match[1]];
  const imageBuffer = Buffer.from(match[2], 'base64');

  if (!extension || imageBuffer.length > MAX_IMAGE_SIZE) {
    throw new Error('La imagen debe pesar máximo 5 MB.');
  }

  return uploadVehicleImage({
    buffer: imageBuffer,
    contentType: match[1],
    extension,
    licensePlate,
    brand,
  });
};

const normalizarPlaca = (valor) => String(valor ?? '')
  .trim()
  .replace(/^QR[-_\s]*/i, '')
  .replace(/\s+/g, '')
  .toUpperCase();

export const crearVehiculo = async (req, res) => {
  let savedImage = null;

  try {
    const payload = req.body || {};
    const brand = String(payload.brand || payload.marca || '').trim();
    const model = String(payload.model || payload.modelo || '').trim();
    const year = Number(payload.year || payload.anio || 0);
    const license_plate = String(payload.license_plate || payload.placa || '').trim();
    const qr_code = String(payload.qr_code || payload.qr || '').trim();
    let image_url = String(payload.image_url || payload.imagen || '').trim();
    const series = String(payload.series || '').trim();
    const class_type = String(payload.class_type || payload.clase || '').trim();
    const cylinders = String(payload.cylinders || payload.cilindros || '').trim();
    const engine_serie = String(payload.engine_serie || payload.serie_motor || '').trim();
    const validity = String(payload.validity || payload.vigencia || '').trim();

    if (!brand || !model || !license_plate) {
      return res.status(400).json({
        success: false,
        message: 'Marca, modelo y placa son requeridos',
      });
    }

    const normalizedPlate = normalizarPlaca(license_plate);
    const normalizedQr = qr_code ? normalizarPlaca(qr_code) : '';

    if (!payload.image_data) {
      return res.status(400).json({
        success: false,
        message: 'Debes seleccionar una imagen para el vehículo.',
      });
    }

    if (!isR2Configured()) {
      return res.status(503).json({
        success: false,
        message: 'El almacenamiento R2 no está configurado en el servidor.',
      });
    }

    savedImage = await saveVehicleImage(payload.image_data, normalizedPlate, brand);
    image_url = savedImage.url;

    const result = await pool.query(
      `INSERT INTO cars (
          brand,
          model,
          year,
          license_plate,
          qr_code,
          image_url,
          series,
          class_type,
          cylinders,
          engine_serie,
          validity
      ) VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11)
      RETURNING *`,
      [
        brand,
        model,
        Number.isFinite(year) && year > 0 ? year : null,
        normalizedPlate,
        normalizedQr || null,
        image_url || null,
        series || null,
        class_type || null,
        cylinders || null,
        engine_serie || null,
        validity || null,
      ]
    );

    return res.status(201).json({
      success: true,
      message: 'Vehículo registrado correctamente',
      data: {
        ...result.rows[0],
        image_url: await resolveVehicleImageUrl(result.rows[0].image_url),
      },
    });
  } catch (error) {
    console.error('Error creando vehículo:', error);

    if (savedImage?.key) {
      await deleteVehicleImage(savedImage.key).catch((storageError) => {
        console.error('No se pudo eliminar la imagen temporal de R2:', storageError);
      });
    }

    if (error.message?.includes('imagen')) {
      return res.status(400).json({
        success: false,
        message: error.message,
      });
    }

    if (error.code === '23505') {
      return res.status(409).json({
        success: false,
        message: 'Ya existe un vehículo con la misma placa o QR.',
      });
    }

    return res.status(500).json({
      success: false,
      message: 'Error al registrar el vehículo',
      error: error.message,
    });
  }
};

export const buscarVehiculoPorPlaca = async (req, res) => {
  try {
    const placa = String(req.query.placa || '').trim();

    if (!placa) {
      return res.status(400).json({
        success: false,
        message: 'La placa es requerida',
      });
    }

    const plate = normalizarPlaca(placa);
    const sql = `
      SELECT
        c.id,
        c.model,
        c.brand,
        c.license_plate AS placa,
        c.qr_code,
        c.image_url,
        c.series,
        c.class_type,
        c.cylinders,
        c.engine_serie,
        c.validity,
        COALESCE(cs.status, 'disponible') AS status
      FROM cars c
      LEFT JOIN cars_status cs ON cs.id_car = c.id
      WHERE UPPER(COALESCE(c.license_plate, '')) = $1
         OR UPPER(COALESCE(c.qr_code, '')) = $1
         OR UPPER(REPLACE(COALESCE(c.qr_code, ''), 'QR-', '')) = $1
         OR UPPER(REPLACE(COALESCE(c.qr_code, ''), 'QR_', '')) = $1
      ORDER BY cs.id DESC NULLS LAST
      LIMIT 1
    `;

    const result = await pool.query(sql, [plate]);
    const row = result.rows[0];

    if (!row) {
      return res.status(404).json({
        success: false,
        message: 'No se encontró el vehículo para la placa escaneada',
        placa,
      });
    }

    return res.json({
      success: true,
      data: {
        id: row.id,
        placa: row.placa || placa,
        marca: row.brand || 'Sin marca',
        modelo: row.model || 'Sin modelo',
        image_url: await resolveVehicleImageUrl(row.image_url),
        color: 'Sin color',
        estado: row.status || 'disponible',
      },
    });
  } catch (error) {
    console.error('Error buscando vehículo por placa:', error);
    return res.status(500).json({
      success: false,
      message: 'Error al consultar la información del vehículo',
      error: error.message,
    });
  }
};

export const listarVehiculosDisponibles = async (req, res) => {
  try {
    const sql = `
      SELECT
        c.id,
        c.brand,
        c.model,
        c.year,
        c.license_plate AS placa,
        c.qr_code,
        c.image_url,
        c.series,
        c.class_type,
        c.cylinders,
        c.engine_serie,
        c.validity,
        COALESCE(cs.status, 'disponible') AS status
      FROM cars c
      LEFT JOIN cars_status cs ON cs.id_car = c.id
      WHERE LOWER(COALESCE(cs.status, 'disponible')) = 'disponible'
      ORDER BY c.license_plate ASC
    `;

    const result = await pool.query(sql);

    return res.json({
      success: true,
      data: await Promise.all((result.rows || []).map(async (vehicle) => ({
        id: vehicle.id,
        placa: vehicle.placa,
        marca: vehicle.brand || 'Sin marca',
        modelo: vehicle.model || 'Sin modelo',
        anio: vehicle.year || 'Sin año',
        image_url: await resolveVehicleImageUrl(vehicle.image_url),
        color: 'Sin color',
        codigo_qr: vehicle.qr_code || '',
        estado: String(vehicle.status || 'disponible').trim() || 'disponible',
      }))),
    });
  } catch (error) {
    console.error('Error listando vehículos disponibles:', error);
    return res.status(500).json({
      success: false,
      message: 'Error al consultar vehículos disponibles',
      error: error.message,
    });
  }
};

export const listarVehiculosAdmin = async (_req, res) => {
  try {
    const result = await pool.query(`
      SELECT c.id, c.brand, c.model, c.year, c.license_plate, c.qr_code,
             c.image_url, c.series, c.class_type, c.cylinders, c.engine_serie,
             c.validity, COALESCE(cs.status, 'disponible') AS status
      FROM cars c
      LEFT JOIN cars_status cs ON cs.id_car = c.id
      ORDER BY c.id DESC
    `);

    const data = await Promise.all(result.rows.map(async (vehicle) => ({
      ...vehicle,
      image_url: await resolveVehicleImageUrl(vehicle.image_url),
    })));
    return res.json({ success: true, data });
  } catch (error) {
    console.error('Error listando vehículos administrativos:', error);
    return res.status(500).json({ success: false, message: 'No se pudo cargar el inventario.' });
  }
};

export const actualizarVehiculo = async (req, res) => {
  const id = Number(req.params.id);
  let savedImage = null;

  if (!Number.isInteger(id) || id <= 0) {
    return res.status(400).json({ success: false, message: 'Identificador de vehículo inválido.' });
  }

  const connection = await pool.connect();
  try {
    await connection.query('BEGIN');
    const currentResult = await connection.query(
      'SELECT * FROM cars WHERE id = $1 FOR UPDATE',
      [id]
    );
    const current = currentResult.rows[0];

    if (!current) {
      await connection.query('ROLLBACK');
      return res.status(404).json({ success: false, message: 'Vehículo no encontrado.' });
    }

    const payload = req.body || {};
    const normalizedPlate = normalizarPlaca(payload.placa || current.license_plate);
    const brand = String(payload.brand || current.brand || '').trim();
    const model = String(payload.model || current.model || '').trim();

    if (!brand || !model || !normalizedPlate) {
      await connection.query('ROLLBACK');
      return res.status(400).json({ success: false, message: 'Marca, modelo y placa son requeridos.' });
    }

    let imageUrl = current.image_url;
    if (payload.image_data) {
      if (!isR2Configured()) {
        throw new Error('El almacenamiento R2 no está configurado.');
      }
      savedImage = await saveVehicleImage(payload.image_data, normalizedPlate, brand);
      imageUrl = savedImage.url;
    }

    const result = await connection.query(
      `UPDATE cars
       SET brand = $1, model = $2, year = $3, license_plate = $4,
           qr_code = $5, image_url = $6, series = $7, class_type = $8,
           cylinders = $9, engine_serie = $10, validity = $11
       WHERE id = $12
       RETURNING *`,
      [
        brand,
        model,
        payload.year ? Number(payload.year) : current.year,
        normalizedPlate,
        normalizarPlaca(payload.qr || current.qr_code || '') || null,
        imageUrl,
        String(payload.series || current.series || '').trim() || null,
        String(payload.class_type || current.class_type || '').trim() || null,
        String(payload.cylinders || current.cylinders || '').trim() || null,
        String(payload.engine_serie || current.engine_serie || '').trim() || null,
        String(payload.validity || current.validity || '').trim() || null,
        id,
      ]
    );
    await connection.query('COMMIT');

    if (savedImage && current.image_url) {
      const oldKey = getVehicleImageKey(current.image_url);
      if (oldKey) await deleteVehicleImage(oldKey).catch(() => {});
    }

    return res.json({
      success: true,
      message: 'Vehículo actualizado correctamente.',
      data: {
        ...result.rows[0],
        image_url: await resolveVehicleImageUrl(result.rows[0].image_url),
      },
    });
  } catch (error) {
    await connection.query('ROLLBACK');
    if (savedImage?.key) {
      await deleteVehicleImage(savedImage.key).catch(() => {});
    }
    console.error('Error actualizando vehículo:', error);
    return res.status(error.code === '23505' ? 409 : 500).json({
      success: false,
      message: error.code === '23505'
        ? 'Ya existe otro vehículo con esa placa o QR.'
        : 'No se pudo actualizar el vehículo.',
    });
  } finally {
    connection.release();
  }
};

export const eliminarVehiculo = async (req, res) => {
  const id = Number(req.params.id);
  if (!Number.isInteger(id) || id <= 0) {
    return res.status(400).json({ success: false, message: 'Identificador inválido.' });
  }

  const connection = await pool.connect();
  try {
    await connection.query('BEGIN');
    const currentResult = await connection.query(
      'SELECT id, image_url FROM cars WHERE id = $1 FOR UPDATE',
      [id]
    );
    const current = currentResult.rows[0];
    if (!current) {
      await connection.query('ROLLBACK');
      return res.status(404).json({ success: false, message: 'Vehículo no encontrado.' });
    }

    const activeResult = await connection.query(
      `SELECT EXISTS (
         SELECT 1 FROM exit_request WHERE id_car = $1 AND end_date IS NULL
       ) AS active,
       EXISTS (
         SELECT 1 FROM request_car WHERE id_car = $1 AND approved IN ('pendiente', 'aprobada')
       ) AS has_pending`,
      [id]
    );

    if (activeResult.rows[0].active || activeResult.rows[0].has_pending) {
      await connection.query('ROLLBACK');
      return res.status(409).json({
        success: false,
        message: 'No puedes eliminar un vehículo con solicitudes activas o una salida pendiente.',
      });
    }

    await connection.query('DELETE FROM cars_status WHERE id_car = $1', [id]);
    await connection.query('DELETE FROM cars WHERE id = $1', [id]);
    await connection.query('COMMIT');

    const key = getVehicleImageKey(current.image_url);
    if (key) await deleteVehicleImage(key).catch(() => {});

    return res.json({ success: true, message: 'Vehículo eliminado correctamente.' });
  } catch (error) {
    await connection.query('ROLLBACK');
    if (error.code === '23503') {
      return res.status(409).json({
        success: false,
        message: 'No se puede eliminar el vehículo porque tiene historial asociado.',
      });
    }
    console.error('Error eliminando vehículo:', error);
    return res.status(500).json({ success: false, message: 'No se pudo eliminar el vehículo.' });
  } finally {
    connection.release();
  }
};
