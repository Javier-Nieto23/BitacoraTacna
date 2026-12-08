import pool from '../config/database.js';

export const ensureSupportReportsSchema = async () => {
  const connection = await pool.connect();

  try {
    await connection.query('BEGIN');
    await connection.query(`
      CREATE TABLE IF NOT EXISTS Report_Bugs (
        Id SERIAL PRIMARY KEY,
        Id_User INT,
        Type_Report VARCHAR(500),
        Subject VARCHAR(500),
        Detail VARCHAR(500)
      )
    `);
    await connection.query('CREATE SEQUENCE IF NOT EXISTS report_bugs_id_seq');
    await connection.query(`
      SELECT setval(
        'report_bugs_id_seq',
        COALESCE((SELECT MAX(Id) FROM Report_Bugs), 1),
        EXISTS (SELECT 1 FROM Report_Bugs WHERE Id IS NOT NULL)
      )
    `);
    await connection.query(`ALTER SEQUENCE report_bugs_id_seq OWNED BY Report_Bugs.Id`);
    await connection.query(`ALTER TABLE Report_Bugs ALTER COLUMN Id SET DEFAULT nextval('report_bugs_id_seq')`);
    await connection.query('COMMIT');
  } catch (error) {
    await connection.query('ROLLBACK');
    throw error;
  } finally {
    connection.release();
  }
};
