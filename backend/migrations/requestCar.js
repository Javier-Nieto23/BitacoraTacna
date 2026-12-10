import pool from '../config/database.js';

export const ensureRequestCarSchema = async () => {
  const connection = await pool.connect();

  try {
    await connection.query('BEGIN');
    await connection.query(`
      CREATE TABLE IF NOT EXISTS request_car (
        id            SERIAL PRIMARY KEY,
        id_request    BIGINT,
        id_user       INT NOT NULL REFERENCES users(id),
        id_car        INT NOT NULL REFERENCES cars(id),
        reason        VARCHAR(500),
        destiny       VARCHAR(500),
        start_mileage REAL,
        start_date    DATE,
        end_date      DATE,
        create_date   DATE DEFAULT CURRENT_DATE,
        approved      VARCHAR(20) NOT NULL DEFAULT 'pendiente'
                      CHECK (approved IN ('pendiente', 'aprobada', 'rechazada')),
        CHECK (end_date IS NULL OR start_date IS NULL OR end_date >= start_date)
      )
    `);
    await connection.query('ALTER TABLE request_car ADD COLUMN IF NOT EXISTS id_request BIGINT');
    await connection.query('ALTER TABLE request_car ALTER COLUMN id_request DROP DEFAULT');
    await connection.query(`
      UPDATE request_car
      SET id_request = NULL
      WHERE id_request IS NOT NULL
        AND TRIM(id_request::text) !~ '^[0-9]+$'
    `);
    await connection.query(`
      ALTER TABLE request_car
      ALTER COLUMN id_request TYPE BIGINT
      USING NULLIF(TRIM(id_request::text), '')::BIGINT
    `);
    await connection.query(`
      WITH duplicates AS (
        SELECT id
        FROM (
          SELECT id, ROW_NUMBER() OVER (PARTITION BY id_request ORDER BY id) AS row_number
          FROM request_car
          WHERE id_request IS NOT NULL
        ) numbered
        WHERE row_number > 1
      )
      UPDATE request_car
      SET id_request = NULL
      WHERE id IN (SELECT id FROM duplicates)
    `);
    await connection.query('CREATE SEQUENCE IF NOT EXISTS request_car_id_request_seq');
    await connection.query(`
      SELECT setval(
        'request_car_id_request_seq',
        COALESCE((SELECT MAX(id_request) FROM request_car), 1),
        EXISTS (SELECT 1 FROM request_car WHERE id_request IS NOT NULL)
      )
    `);
    await connection.query(`
      UPDATE request_car
      SET id_request = nextval('request_car_id_request_seq')
      WHERE id_request IS NULL
    `);
    await connection.query(`
      ALTER TABLE request_car
      ALTER COLUMN id_request SET DEFAULT nextval('request_car_id_request_seq')
    `);
    await connection.query('ALTER SEQUENCE request_car_id_request_seq OWNED BY request_car.id_request');
    await connection.query('ALTER TABLE request_car ALTER COLUMN id_request SET NOT NULL');
    await connection.query(`
      CREATE UNIQUE INDEX IF NOT EXISTS request_car_id_request_unique
      ON request_car (id_request)
    `);
    await connection.query(
      'ALTER TABLE exit_request ADD COLUMN IF NOT EXISTS id_request BIGINT'
    );
    await connection.query(
      'ALTER TABLE exit_request DROP CONSTRAINT IF EXISTS exit_request_id_request_fkey'
    );
    await connection.query(`
      ALTER TABLE exit_request
      ADD CONSTRAINT exit_request_id_request_fkey
      FOREIGN KEY (id_request) REFERENCES request_car(id_request)
    `);
    await connection.query(`
      CREATE UNIQUE INDEX IF NOT EXISTS exit_request_id_request_unique
      ON exit_request (id_request)
    `);
    await connection.query(
      'ALTER TABLE exit_request ADD COLUMN IF NOT EXISTS departed_at TIMESTAMP'
    );
    await connection.query(
      'ALTER TABLE cars_status ADD COLUMN IF NOT EXISTS "exit" TIMESTAMP'
    );
    await connection.query(
      'ALTER TABLE entrance_request ADD COLUMN IF NOT EXISTS front_image TEXT'
    );
    await connection.query(
      'ALTER TABLE entrance_request ADD COLUMN IF NOT EXISTS side_image TEXT'
    );
    await connection.query(
      'ALTER TABLE entrance_request ADD COLUMN IF NOT EXISTS side_left_image TEXT'
    );
    await connection.query(
      'ALTER TABLE entrance_request ADD COLUMN IF NOT EXISTS side_right_image TEXT'
    );
    await connection.query(
      'ALTER TABLE entrance_request ADD COLUMN IF NOT EXISTS back_image TEXT'
    );
    await connection.query(
      'ALTER TABLE entrance_request ALTER COLUMN front_image TYPE TEXT'
    );
    await connection.query(
      'ALTER TABLE entrance_request ALTER COLUMN side_image TYPE TEXT'
    );
    await connection.query(
      'ALTER TABLE entrance_request ALTER COLUMN side_left_image TYPE TEXT'
    );
    await connection.query(
      'ALTER TABLE entrance_request ALTER COLUMN side_right_image TYPE TEXT'
    );
    await connection.query(
      'ALTER TABLE entrance_request ALTER COLUMN back_image TYPE TEXT'
    );
    await connection.query(
      'ALTER TABLE entrance_request ADD COLUMN IF NOT EXISTS registered_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP'
    );
    await connection.query(`
      CREATE UNIQUE INDEX IF NOT EXISTS entrance_request_exit_unique
      ON entrance_request (id_exit_request)
    `);
    await connection.query('COMMIT');
  } catch (error) {
    await connection.query('ROLLBACK');
    throw error;
  } finally {
    connection.release();
  }
};
