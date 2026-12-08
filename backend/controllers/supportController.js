import pool from '../config/database.js';

const ALLOWED_CATEGORIES = new Set(['problema', 'error', 'sugerencia', 'pregunta']);

export const createSupportReport = async (req, res) => {
  const summary = String(req.body.summary || '').trim();
  const description = String(req.body.description || '').trim();
  const category = String(req.body.category || 'problema').trim().toLowerCase();
  if (summary.length < 5 || description.length < 10 || summary.length > 500 || description.length > 500) {
    return res.status(400).json({
      success: false,
      message: 'El asunto requiere entre 5 y 500 caracteres y el detalle entre 10 y 500.',
    });
  }

  if (!ALLOWED_CATEGORIES.has(category)) {
    return res.status(400).json({
      success: false,
      message: 'La categoría seleccionada no es válida.',
    });
  }

  try {
    const result = await pool.query(
      `INSERT INTO Report_Bugs (Id_User, Type_Report, Subject, Detail)
       VALUES ($1, $2, $3, $4)
       RETURNING Id`,
      [req.user.id, category, summary, description]
    );

    return res.status(201).json({
      success: true,
      message: 'Reporte enviado. Gracias por ayudarnos a mejorar el portal.',
      data: result.rows[0],
    });
  } catch (error) {
    console.error('Error creando reporte de soporte:', error);
    return res.status(500).json({
      success: false,
      message: 'No se pudo enviar el reporte. Intenta nuevamente.',
    });
  }
};
