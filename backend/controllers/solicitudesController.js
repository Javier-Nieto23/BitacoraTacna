import pool from '../config/database.js';
import {
  deleteVehicleImages,
  resolveVehicleImageUrl,
  uploadReturnImages,
} from '../utils/r2Storage.js';

const normalizarPlaca = (valor) => String(valor ?? '')
  .trim()
  .replace(/^QR[-_\s]*/i, '')
  .replace(/\s+/g, '')
  .toUpperCase();

const normalizarEstadoVehiculo = (estado) => {
  const valor = String(estado ?? '').trim().toLowerCase();
  const equivalencias = {
    disponible: 'disponible',
    'en uso': 'en_uso',
    'en_uso': 'en_uso',
    reservado: 'reservado',
    ocupado: 'en_uso',
    mantenimiento: 'mantenimiento',
    baja: 'baja',
    'fuera de servicio': 'mantenimiento',
    'fuera_de_servicio': 'mantenimiento',
  };

  return equivalencias[valor] || valor || 'disponible';
};

const obtenerVehiculoPorReferencia = async (referencia) => {
  const valor = normalizarPlaca(referencia);

  if (!valor) {
    return null;
  }

  const result = await pool.query(
    `SELECT id, brand, model, license_plate, qr_code, image_url
     FROM cars
     WHERE UPPER(COALESCE(license_plate, '')) = $1
        OR UPPER(COALESCE(qr_code, '')) = $1
        OR UPPER(REPLACE(COALESCE(qr_code, ''), 'QR-', '')) = $1
        OR UPPER(REPLACE(COALESCE(qr_code, ''), 'QR_', '')) = $1
     ORDER BY id
     LIMIT 1`,
    [valor]
  );

  return result.rows[0] || null;
};

const asegurarEstadoVehiculo = async (connection, idCar) => {
  if (!idCar) return null;

  const existente = await connection.query(
    'SELECT id, id_car, id_rol, status FROM cars_status WHERE id_car = $1 ORDER BY id LIMIT 1',
    [idCar]
  );

  if (existente.rows.length > 0) {
    return existente.rows[0];
  }

  const rol = await connection.query('SELECT id FROM rol ORDER BY id LIMIT 1');
  if (!rol.rows.length) {
    return null;
  }

  const insertado = await connection.query(
    'INSERT INTO cars_status (id_car, id_rol, status) VALUES ($1, $2, $3) RETURNING id, id_car, id_rol, status',
    [idCar, rol.rows[0].id, 'disponible']
  );

  return insertado.rows[0];
};

export const actualizarEstadoVehiculo = async (connection, idCar, estado, exitAt = null) => {
  if (!idCar) return null;

  const valor = normalizarEstadoVehiculo(estado);
  if (!valor) return null;

  const existente = await asegurarEstadoVehiculo(connection, idCar);
  if (!existente) return null;

  if (exitAt) {
    await connection.query(
      'UPDATE cars_status SET status = $1, "exit" = CURRENT_TIMESTAMP WHERE id_car = $2',
      [valor, idCar]
    );
  } else {
    await connection.query(
      'UPDATE cars_status SET status = $1 WHERE id_car = $2',
      [valor, idCar]
    );
  }

  return valor;
};

const sincronizarEstadoVehiculo = async (connection, idCar) => {
  if (!idCar) return 'disponible';

  const solicitudActiva = await connection.query(
    `SELECT id
     FROM exit_request
     WHERE id_car = $1 AND end_date IS NULL
     ORDER BY start_date DESC NULLS LAST
     LIMIT 1`,
    [idCar]
  );

  const estado = solicitudActiva.rows.length > 0 ? 'en_uso' : 'disponible';
  await actualizarEstadoVehiculo(connection, idCar, estado);
  return estado;
};

const validarDisponibilidadVehiculo = async (connection, idCar, fecha_salida) => {
  if (!idCar || !fecha_salida) {
    return {
      disponible: false,
      mensaje: 'La fecha de salida y el vehículo son requeridos.',
    };
  }

  const fecha = new Date(fecha_salida);
  const fechaIso = Number.isNaN(fecha.getTime())
    ? new Date().toISOString().slice(0, 10)
    : fecha.toISOString().slice(0, 10);

  const mismoDia = await connection.query(
    `SELECT id
     FROM exit_request
     WHERE id_car = $1
       AND start_date = $2
       AND end_date IS NULL
     LIMIT 1`,
    [idCar, fechaIso]
  );

  if (mismoDia.rows.length > 0) {
    await sincronizarEstadoVehiculo(connection, idCar);
    return {
      disponible: false,
      mensaje: 'El vehículo ya tiene una solicitud activa para ese mismo día.',
    };
  }

  await sincronizarEstadoVehiculo(connection, idCar);
  return {
    disponible: true,
    mensaje: 'Disponibilidad correcta.',
  };
};

export const verificarDisponibilidadVehiculo = async (req, res) => {
  try {
    const { matricula, id_car, fecha_salida } = req.query;

    if (!fecha_salida || (!matricula && !id_car)) {
      return res.status(400).json({
        success: false,
        message: 'La placa o ID del vehículo y la fecha de salida son requeridas.',
      });
    }

    const referencia = matricula || id_car;
    const carro = Number.isFinite(Number(referencia))
      ? (await pool.query('SELECT id, license_plate, brand, model FROM cars WHERE id = $1 LIMIT 1', [Number(referencia)])).rows[0]
      : await obtenerVehiculoPorReferencia(referencia);

    if (!carro) {
      return res.status(404).json({
        success: false,
        message: 'No se encontró el vehículo solicitado.',
      });
    }

    const resultado = await validarDisponibilidadVehiculo(pool, carro.id, String(fecha_salida).trim());

    return res.json({
      success: true,
      disponible: resultado.disponible,
      message: resultado.mensaje,
      vehiculo: {
        id: carro.id,
        placa: carro.license_plate,
        marca: carro.brand,
        modelo: carro.model,
      },
    });
  } catch (error) {
    console.error('Error verificando disponibilidad del vehículo:', error);
    return res.status(500).json({
      success: false,
      message: 'No fue posible verificar la disponibilidad del vehículo.',
    });
  }
};

export const registrarDevolucionVehiculo = async (req, res) => {
  const connection = await pool.connect();
  let uploadedImages = [];

  try {
    const { kilometraje_final, gasolina_restante, comentarios, fotos } = req.body;
    const usuario_id = req.user.id;

    if (kilometraje_final === undefined || gasolina_restante === undefined) {
      return res.status(400).json({
        success: false,
        message: 'El kilometraje final y la gasolina restante son requeridos.',
      });
    }

    const kilometrajeNumero = Number(kilometraje_final);
    const gasolinaNumero = Number(gasolina_restante);

    if (
      !Number.isFinite(kilometrajeNumero) ||
      kilometrajeNumero < 0 ||
      !Number.isFinite(gasolinaNumero) ||
      gasolinaNumero < 0 ||
      gasolinaNumero > 100
    ) {
      return res.status(400).json({
        success: false,
        message: 'El kilometraje y la gasolina deben ser valores válidos.',
      });
    }

    if (
      !fotos?.frente ||
      !fotos?.lateral_izquierdo ||
      !fotos?.lateral_derecho ||
      !fotos?.trasera
    ) {
      return res.status(400).json({
        success: false,
        message: 'Las cuatro fotografías de evidencia son requeridas.',
      });
    }

    await connection.query('BEGIN');
    const solicitudActiva = await connection.query(
      `SELECT er.id, er.id_request, er.id_car, c.license_plate, c.brand
       FROM exit_request er
       JOIN cars c ON c.id = er.id_car
       WHERE er.id_user = $1
         AND er.departed_at IS NOT NULL
         AND er.end_date IS NULL
       ORDER BY er.start_date DESC NULLS LAST
       LIMIT 1
       FOR UPDATE OF er`,
      [usuario_id]
    );

    if (!solicitudActiva.rows.length) {
      await connection.query('ROLLBACK');
      return res.status(404).json({
        success: false,
        message: 'No tienes un vehículo con salida confirmada para devolver.',
      });
    }

    const solicitud = solicitudActiva.rows[0];
    uploadedImages = await uploadReturnImages({
      images: {
        frente: fotos.frente,
        'lateral-izquierdo': fotos.lateral_izquierdo,
        'lateral-derecho': fotos.lateral_derecho,
        trasera: fotos.trasera,
      },
      brand: solicitud.brand,
      requestId: solicitud.id_request,
      returnDate: new Date().toISOString().slice(0, 10),
    });
    const uploadedBySide = Object.fromEntries(
      uploadedImages.map((image) => [image.side, image.url])
    );

    const entrada = await connection.query(
      `INSERT INTO entrance_request (
         id_user,
         id_exit_request,
         comment,
         oil,
         end_mileage,
         front_image,
         side_left_image,
         side_right_image,
         back_image
       ) VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9)
       RETURNING id`,
      [
        usuario_id,
        solicitud.id,
        comentarios || '',
        gasolinaNumero,
        kilometrajeNumero,
        uploadedBySide.frente,
        uploadedBySide['lateral-izquierdo'],
        uploadedBySide['lateral-derecho'],
        uploadedBySide.trasera,
      ]
    );

    await connection.query(
      'UPDATE exit_request SET end_date = CURRENT_DATE WHERE id = $1',
      [solicitud.id]
    );

    await actualizarEstadoVehiculo(connection, solicitud.id_car, 'disponible');
    await connection.query('COMMIT');

    return res.json({
      success: true,
      message: 'Devolución registrada correctamente.',
      matricula: solicitud.license_plate,
      entrada_id: entrada.rows[0]?.id,
    });
  } catch (error) {
    await connection.query('ROLLBACK');
    await deleteVehicleImages(uploadedImages).catch((storageError) => {
      console.error('No se pudieron eliminar las evidencias de R2:', storageError);
    });
    console.error('Error registrando devolución del vehículo:', error);
    return res.status(500).json({
      success: false,
      message: 'No fue posible registrar la devolución del vehículo.',
      error: error.message,
    });
  } finally {
    connection.release();
  }
};

export const crearSolicitud = async (req, res) => {
  try {
    const { matricula, id_car, motivo, destino, kilometraje_inicial, fecha_salida } = req.body;
    const usuario_id = req.user.id;

    const kilometraje = Number(kilometraje_inicial);

    if (
      (!matricula && !id_car) ||
      !motivo ||
      !destino ||
      kilometraje_inicial === undefined ||
      kilometraje_inicial === '' ||
      !Number.isFinite(kilometraje) ||
      !fecha_salida
    ) {
      return res.status(400).json({
        success: false,
        message: 'Todos los campos son requeridos',
      });
    }

    const solicitudActiva = await pool.query(
      'SELECT id, id_car FROM exit_request WHERE id_user = $1 AND end_date IS NULL LIMIT 1',
      [usuario_id]
    );

    if (solicitudActiva.rows.length > 0) {
      return res.status(409).json({
        success: false,
        message: 'No puedes solicitar otro vehículo porque ya tienes uno activo pendiente de devolución.',
      });
    }

    const solicitudPendiente = await pool.query(
      `SELECT id
       FROM request_car
       WHERE id_user = $1 AND approved = 'pendiente'
       LIMIT 1`,
      [usuario_id]
    );

    if (solicitudPendiente.rows.length > 0) {
      return res.status(409).json({
        success: false,
        message: 'Ya tienes una solicitud pendiente de aprobación.',
      });
    }

    const carro = id_car
      ? (await pool.query('SELECT id, brand, model, license_plate FROM cars WHERE id = $1 LIMIT 1', [id_car])).rows[0]
      : await obtenerVehiculoPorReferencia(matricula);

    if (!carro) {
      return res.status(404).json({
        success: false,
        message: 'No se encontró el vehículo solicitado.',
      });
    }

    const fechaSalida = new Date(fecha_salida);
    const startDate = Number.isNaN(fechaSalida.getTime())
      ? new Date().toISOString().slice(0, 10)
      : fechaSalida.toISOString().slice(0, 10);

    const insert = await pool.query(
      `INSERT INTO request_car (
         id_user,
         id_car,
         reason,
         destiny,
         start_mileage,
         start_date,
         create_date,
         approved
       ) VALUES ($1, $2, $3, $4, $5, $6, CURRENT_DATE, 'pendiente')
       RETURNING id, id_request`,
      [usuario_id, carro.id, motivo, destino, kilometraje, startDate]
    );

    return res.json({
      success: true,
      message: 'Solicitud enviada y pendiente de aprobación',
      solicitud_id: insert.rows[0].id,
      id_request: insert.rows[0].id_request,
      vehiculo: {
        id: carro.id,
        placa: carro.license_plate,
      },
    });
  } catch (error) {
    console.error('Error creando solicitud:', error);
    return res.status(500).json({
      success: false,
      message: 'Error al crear la solicitud',
      error: error.message,
    });
  }
};

export const obtenerSolicitudesPendientes = async (_req, res) => {
  try {
    const result = await pool.query(
      `SELECT rc.id,
              rc.id_request,
              rc.id_user,
              rc.id_car,
              c.license_plate AS matricula,
              c.brand AS marca,
              c.model AS modelo,
              u.user_name AS usuario,
              u.name,
              u.last_name,
              rc.reason AS motivo,
              rc.destiny AS destino,
              rc.start_mileage AS kilometraje_inicial,
              rc.start_date AS fecha_salida,
              rc.approved
       FROM request_car rc
       JOIN cars c ON c.id = rc.id_car
       JOIN users u ON u.id = rc.id_user
       WHERE rc.approved = 'pendiente'
       ORDER BY rc.create_date ASC, rc.id ASC`
    );

    return res.json({ success: true, data: result.rows });
  } catch (error) {
    console.error('Error obteniendo solicitudes pendientes:', error);
    return res.status(500).json({
      success: false,
      message: 'No se pudieron cargar las solicitudes pendientes',
    });
  }
};

export const resolverSolicitud = async (req, res) => {
  const requestId = Number(req.params.id);
  const decision = String(req.body.decision || '').toLowerCase();

  if (!Number.isInteger(requestId) || requestId <= 0) {
    return res.status(400).json({
      success: false,
      message: 'La solicitud no es válida',
    });
  }

  if (!['aprobar', 'rechazar'].includes(decision)) {
    return res.status(400).json({
      success: false,
      message: 'La decisión debe ser aprobar o rechazar',
    });
  }

  const connection = await pool.connect();

  try {
    await connection.query('BEGIN');

    const requestResult = await connection.query(
      `SELECT rc.*, c.license_plate
       FROM request_car rc
       JOIN cars c ON c.id = rc.id_car
       WHERE rc.id = $1
       FOR UPDATE OF rc, c`,
      [requestId]
    );
    const request = requestResult.rows[0];

    if (!request) {
      await connection.query('ROLLBACK');
      return res.status(404).json({
        success: false,
        message: 'No se encontró la solicitud',
      });
    }

    if (request.approved !== 'pendiente') {
      await connection.query('ROLLBACK');
      return res.status(409).json({
        success: false,
        message: 'La solicitud ya fue procesada',
      });
    }

    if (decision === 'rechazar') {
      await connection.query(
        `UPDATE request_car SET approved = 'rechazada' WHERE id = $1`,
        [requestId]
      );
      await connection.query('COMMIT');
      return res.json({ success: true, message: 'Solicitud rechazada' });
    }

    const unavailable = await connection.query(
      `SELECT id
       FROM exit_request
       WHERE id_car = $1 AND end_date IS NULL
       LIMIT 1`,
      [request.id_car]
    );

    if (unavailable.rows.length > 0) {
      await connection.query('ROLLBACK');
      return res.status(409).json({
        success: false,
        message: 'Este vehículo ya fue aprobado para otro usuario. Asigna otro vehículo o rechaza la solicitud.',
      });
    }

    const userHasVehicle = await connection.query(
      `SELECT id
       FROM exit_request
       WHERE id_user = $1 AND end_date IS NULL
       LIMIT 1`,
      [request.id_user]
    );

    if (userHasVehicle.rows.length > 0) {
      await connection.query('ROLLBACK');
      return res.status(409).json({
        success: false,
        message: 'El usuario ya tiene otro vehículo en uso.',
      });
    }

    const insertResult = await connection.query(
      `INSERT INTO exit_request (
         id_request, id_user, id_car, reason, destiny, start_mileage, start_date, create_date
       ) VALUES ($1, $2, $3, $4, $5, $6, $7, CURRENT_DATE)
       RETURNING id, id_request`,
      [
        request.id_request,
        request.id_user,
        request.id_car,
        request.reason,
        request.destiny,
        request.start_mileage,
        request.start_date,
      ]
    );

    await connection.query(
      `UPDATE request_car SET approved = 'aprobada' WHERE id = $1`,
      [requestId]
    );
    const vehicleStatus = request.start_date <= new Date().toISOString().slice(0, 10)
      ? 'en_uso'
      : 'reservado';
    await actualizarEstadoVehiculo(connection, request.id_car, vehicleStatus);
    await connection.query('COMMIT');

    return res.json({
      success: true,
      message: 'Solicitud aprobada y vehículo asignado',
      salida_id: insertResult.rows[0].id,
      id_request: insertResult.rows[0].id_request,
      placa: request.license_plate,
      fecha_salida: request.start_date,
    });
  } catch (error) {
    await connection.query('ROLLBACK');
    console.error('Error resolviendo solicitud:', error);
    return res.status(500).json({
      success: false,
      message: 'No se pudo procesar la solicitud',
    });
  } finally {
    connection.release();
  }
};

export const obtenerVehiculosPorDevolver = async (req, res) => {
  try {
    const result = await pool.query(
      `SELECT er.id,
              er.id_user,
              er.id_car,
              c.license_plate AS matricula,
              u.user_name AS usuario,
              er.reason AS motivo,
              er.destiny AS destino,
              er.start_mileage AS kilometraje_inicial,
              er.start_date AS fecha_salida,
              CASE WHEN er.end_date IS NULL THEN 'pendiente' ELSE 'devuelto' END AS estado
       FROM exit_request er
       JOIN cars c ON c.id = er.id_car
       JOIN users u ON u.id = er.id_user
       WHERE er.end_date IS NULL
       ORDER BY er.start_date DESC`
    );

    return res.json({
      success: true,
      data: (result.rows || []).map((vehiculo) => ({
        id: vehiculo.id,
        usuario_id: vehiculo.id_user,
        usuario: vehiculo.usuario || `Usuario ${vehiculo.id_user}`,
        matricula: vehiculo.matricula,
        motivo: vehiculo.motivo,
        destino: vehiculo.destino,
        kilometraje_inicial: vehiculo.kilometraje_inicial,
        fecha_salida: vehiculo.fecha_salida,
        estado: vehiculo.estado,
      })),
    });
  } catch (error) {
    console.error('Error obteniendo vehículos por devolver:', error);
    return res.status(500).json({
      success: false,
      message: 'Error al obtener los vehículos pendientes de devolución',
    });
  }
};

export const obtenerSalidaDisponible = async (req, res) => {
  try {
    const result = await pool.query(
      `SELECT er.id,
              er.id_request,
              er.start_mileage AS kilometraje_inicial,
              er.start_date AS fecha_salida,
              er.reason AS motivo,
              er.destiny AS destino,
              er.departed_at,
              c.brand AS marca,
              c.model AS modelo,
              c.license_plate AS placa
       FROM exit_request er
       JOIN cars c ON c.id = er.id_car
       WHERE er.id_user = $1
         AND er.departed_at IS NULL
         AND er.end_date IS NULL
       ORDER BY er.id_request DESC
       LIMIT 1`,
      [req.user.id]
    );

    if (!result.rows[0]) {
      return res.status(404).json({
        success: false,
        message: 'No tienes una solicitud aprobada pendiente de salida.',
      });
    }

    return res.json({ success: true, data: result.rows[0] });
  } catch (error) {
    console.error('Error consultando salida disponible:', error);
    return res.status(500).json({
      success: false,
      message: 'No se pudo consultar la salida disponible.',
    });
  }
};

export const obtenerVehiculoParaDevolucion = async (req, res) => {
  try {
    const result = await pool.query(
      `SELECT er.id,
              er.id_request,
              er.start_mileage AS kilometraje_inicial,
              er.start_date AS fecha_salida,
              er.departed_at,
              c.brand AS marca,
              c.model AS modelo,
              c.license_plate AS placa
       FROM exit_request er
       JOIN cars c ON c.id = er.id_car
       WHERE er.id_user = $1
         AND er.departed_at IS NOT NULL
         AND er.end_date IS NULL
       ORDER BY er.departed_at DESC
       LIMIT 1`,
      [req.user.id]
    );

    if (!result.rows[0]) {
      return res.status(404).json({
        success: false,
        message: 'No tienes un vehículo en uso para reportar su regreso.',
      });
    }

    return res.json({ success: true, data: result.rows[0] });
  } catch (error) {
    console.error('Error consultando vehículo para devolución:', error);
    return res.status(500).json({
      success: false,
      message: 'No se pudo consultar el vehículo en uso.',
    });
  }
};

export const monitorearVehiculosEnUso = async (_req, res) => {
  try {
    const result = await pool.query(
      `SELECT er.id,
              er.id_request,
              er.departed_at,
              er.start_date AS fecha_salida,
              er.start_mileage AS kilometraje_inicial,
              er.reason AS motivo,
              er.destiny AS destino,
              c.id AS id_car,
              c.brand AS marca,
              c.model AS modelo,
              c.license_plate AS placa,
              c.qr_code,
              u.id AS id_user,
              u.user_name AS usuario,
              u.name,
              u.last_name
       FROM exit_request er
       JOIN cars c ON c.id = er.id_car
       JOIN users u ON u.id = er.id_user
       WHERE er.departed_at IS NOT NULL
         AND er.end_date IS NULL
       ORDER BY er.departed_at DESC, er.id DESC`
    );

    return res.json({
      success: true,
      data: result.rows,
      total: result.rowCount,
    });
  } catch (error) {
    console.error('Error monitoreando vehículos en uso:', error);
    return res.status(500).json({
      success: false,
      message: 'No se pudieron cargar los vehículos en uso.',
    });
  }
};

export const obtenerHistorialDevoluciones = async (_req, res) => {
  try {
    const result = await pool.query(
      `SELECT en.id,
              en.comment AS comentarios,
              en.oil AS gasolina_restante,
              en.end_mileage AS kilometraje_final,
              en.front_image,
              en.side_left_image,
              en.side_right_image,
              en.back_image,
              er.id_request,
              er.start_mileage AS kilometraje_inicial,
              er.start_date AS fecha_salida,
              er.end_date AS fecha_regreso,
              er.departed_at,
              er.reason AS motivo,
              er.destiny AS destino,
              c.brand AS marca,
              c.model AS modelo,
              c.license_plate AS placa,
              u.user_name AS usuario,
              u.name,
              u.last_name
       FROM entrance_request en
       JOIN exit_request er ON er.id = en.id_exit_request
       JOIN cars c ON c.id = er.id_car
       JOIN users u ON u.id = en.id_user
       ORDER BY er.end_date DESC, en.id DESC`
    );

    const data = await Promise.all(result.rows.map(async (row) => ({
      ...row,
      front_image: await resolveVehicleImageUrl(row.front_image),
      side_left_image: await resolveVehicleImageUrl(row.side_left_image),
      side_right_image: await resolveVehicleImageUrl(row.side_right_image),
      back_image: await resolveVehicleImageUrl(row.back_image),
    })));

    return res.json({ success: true, data });
  } catch (error) {
    console.error('Error obteniendo historial de devoluciones:', error);
    return res.status(500).json({
      success: false,
      message: 'No se pudo cargar el historial de devoluciones.',
    });
  }
};

export const obtenerEstadisticasDashboard = async (_req, res) => {
  try {
    const result = await pool.query(`
      WITH request_days AS (
        SELECT generate_series(
          CURRENT_DATE - INTERVAL '6 days',
          CURRENT_DATE,
          INTERVAL '1 day'
        )::date AS request_date
      ),
      requests_per_day AS (
        SELECT date, COUNT(*)::int AS value
        FROM (
          SELECT create_date::date AS date FROM request_car
          WHERE create_date >= CURRENT_DATE - INTERVAL '6 days'
        ) requests
        GROUP BY date
      ),
      vehicle_requests AS (
        SELECT c.id,
               COALESCE(NULLIF(TRIM(c.brand || ' ' || c.model), ''), c.license_plate, 'Sin placa') AS label,
               COUNT(rc.id)::int AS value
        FROM cars c
        INNER JOIN request_car rc ON rc.id_car = c.id
        GROUP BY c.id, c.brand, c.model, c.license_plate
        ORDER BY value DESC, label ASC
        LIMIT 6
      ),
      mileage_months AS (
        SELECT generate_series(
          date_trunc('month', CURRENT_DATE) - INTERVAL '5 months',
          date_trunc('month', CURRENT_DATE),
          INTERVAL '1 month'
        )::date AS month_start
      ),
      monthly_mileage AS (
        SELECT date_trunc('month', er.end_date)::date AS month_start,
               ROUND(AVG(GREATEST(en.end_mileage - er.start_mileage, 0)))::int AS value
        FROM entrance_request en
        JOIN exit_request er ON er.id = en.id_exit_request
        WHERE er.end_date >= date_trunc('month', CURRENT_DATE) - INTERVAL '5 months'
        GROUP BY date_trunc('month', er.end_date)::date
      ),
      user_requests AS (
        SELECT u.id,
               COALESCE(NULLIF(TRIM(u.name || ' ' || u.last_name), ''), u.user_name) AS label,
               COUNT(rc.id)::int AS value
        FROM users u
        LEFT JOIN request_car rc ON rc.id_user = u.id
        GROUP BY u.id, u.name, u.last_name, u.user_name
        HAVING COUNT(rc.id) > 0
        ORDER BY value DESC, label ASC
        LIMIT 6
      )
      SELECT
        (
          SELECT COALESCE(json_agg(json_build_object(
            'label', CASE EXTRACT(DOW FROM request_date)
              WHEN 0 THEN 'Dom'
              WHEN 1 THEN 'Lun'
              WHEN 2 THEN 'Mar'
              WHEN 3 THEN 'Mié'
              WHEN 4 THEN 'Jue'
              WHEN 5 THEN 'Vie'
              ELSE 'Sáb'
            END,
            'value', COALESCE(rpd.value, 0)
          ) ORDER BY request_date), '[]'::json)
          FROM request_days rd
          LEFT JOIN requests_per_day rpd ON rpd.date = rd.request_date
        ) AS requests_per_day,
        (
          SELECT COALESCE(json_agg(json_build_object(
            'label', label,
            'value', value
          )), '[]'::json)
          FROM vehicle_requests
        ) AS vehicle_usage_frequency,
        (
          SELECT COALESCE(json_agg(json_build_object(
            'label', TO_CHAR(months.month_start, 'Mon'),
            'value', COALESCE(mileage.value, 0)
          ) ORDER BY months.month_start), '[]'::json)
          FROM mileage_months months
          LEFT JOIN monthly_mileage mileage
            ON mileage.month_start = months.month_start
        ) AS average_mileage,
        (
          SELECT COALESCE(json_agg(json_build_object('label', label, 'value', value)), '[]'::json)
          FROM user_requests
        ) AS usage_by_user,
        (SELECT COUNT(*)::int FROM request_car) AS total_requests,
        (SELECT COUNT(*)::int FROM exit_request WHERE departed_at IS NOT NULL AND end_date IS NULL) AS active_vehicles
    `);

    const row = result.rows[0];
    const maxUserRequests = Math.max(...row.usage_by_user.map((item) => item.value), 1);

    return res.json({
      success: true,
      data: {
        requests_per_day: row.requests_per_day,
        vehicle_usage_frequency: row.vehicle_usage_frequency,
        average_mileage: row.average_mileage,
        usage_by_user: row.usage_by_user.map((item) => ({
          ...item,
          percentage: Math.round((item.value / maxUserRequests) * 100),
          displayValue: item.value,
        })),
        total_requests: row.total_requests,
        active_vehicles: row.active_vehicles,
      },
    });
  } catch (error) {
    console.error('Error obteniendo estadísticas del dashboard:', error);
    return res.status(500).json({
      success: false,
      message: 'No se pudieron calcular las estadísticas del dashboard.',
    });
  }
};

export const registrarSalidaVehiculo = async (req, res) => {
  const requestId = Number(req.params.id);
  const mileage = Number(req.body.kilometraje_inicial);

  if (!Number.isInteger(requestId) || requestId <= 0 || !Number.isFinite(mileage) || mileage < 0) {
    return res.status(400).json({
      success: false,
      message: 'El kilometraje inicial es requerido y debe ser válido.',
    });
  }

  const connection = await pool.connect();

  try {
    await connection.query('BEGIN');
    const result = await connection.query(
      `SELECT er.id, er.id_car, er.departed_at
       FROM exit_request er
       WHERE er.id = $1
         AND er.id_user = $2
         AND er.departed_at IS NULL
         AND er.end_date IS NULL
       FOR UPDATE`,
      [requestId, req.user.id]
    );
    const exitRequest = result.rows[0];

    if (!exitRequest) {
      await connection.query('ROLLBACK');
      return res.status(404).json({
        success: false,
        message: 'No se encontró una salida aprobada pendiente de registro.',
      });
    }

    if (exitRequest.departed_at) {
      await connection.query('ROLLBACK');
      return res.status(409).json({
        success: false,
        message: 'La salida de este vehículo ya fue registrada.',
      });
    }

    await connection.query(
      `UPDATE exit_request
       SET start_mileage = $1, departed_at = CURRENT_TIMESTAMP
       WHERE id = $2`,
      [mileage, requestId]
    );
    await actualizarEstadoVehiculo(connection, exitRequest.id_car, 'en_uso', true);
    await connection.query('COMMIT');

    return res.json({
      success: true,
      message: 'Salida registrada correctamente. El vehículo ya puede utilizarse.',
    });
  } catch (error) {
    await connection.query('ROLLBACK');
    console.error('Error registrando salida:', error);
    return res.status(500).json({
      success: false,
      message: 'No se pudo registrar la salida.',
    });
  } finally {
    connection.release();
  }
};

export const obtenerSolicitudes = async (req, res) => {
  try {
    const usuario_id = req.user.id;

    const result = await pool.query(
      `SELECT er.id,
              er.id_user,
              er.id_car,
              c.license_plate AS matricula,
              er.reason AS motivo,
              er.destiny AS destino,
              er.start_mileage AS kilometraje_inicial,
              er.start_date AS fecha_salida,
              er.end_date AS fecha_retorno,
              CASE WHEN er.end_date IS NULL THEN 'pendiente' ELSE 'devuelto' END AS estado,
              er.create_date AS fecha_creacion
       FROM exit_request er
       JOIN cars c ON c.id = er.id_car
       WHERE er.id_user = $1
       ORDER BY er.create_date DESC`,
      [usuario_id]
    );

    return res.json({
      success: true,
      solicitudes: result.rows,
    });
  } catch (error) {
    console.error('Error obteniendo solicitudes:', error);
    return res.status(500).json({
      success: false,
      message: 'Error al obtener solicitudes',
    });
  }
};
