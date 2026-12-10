-- tabla de roles
CREATE TABLE IF NOT EXISTS rol (
    id       SERIAL PRIMARY KEY,
    name_rol VARCHAR(500) NOT NULL
);

INSERT INTO rol (name_rol)
SELECT 'Customer'
WHERE NOT EXISTS (
    SELECT 1
    FROM rol
    WHERE LOWER(TRIM(name_rol)) IN ('customer', 'operacion', 'cliente', 'client')
);

INSERT INTO rol (name_rol)
SELECT 'Admin'
WHERE NOT EXISTS (
    SELECT 1
    FROM rol
    WHERE LOWER(TRIM(name_rol)) IN ('admin', 'adm', 'administrador')
);

-- tabla de usuarios
CREATE TABLE IF NOT EXISTS users (
    id            SERIAL PRIMARY KEY,
    id_rol        INT NOT NULL REFERENCES rol(id),
    name          VARCHAR(500) NOT NULL,
    last_name     VARCHAR(500) NOT NULL,
    user_name     VARCHAR(500) NOT NULL UNIQUE,
    password_hash VARCHAR(500) NOT NULL
);

CREATE TABLE IF NOT EXISTS Report_Bugs (
    Id SERIAL PRIMARY KEY,
    Id_User INT,
    Type_Report VARCHAR(500),
    Subject VARCHAR(500),
    Detail VARCHAR(500)
);

INSERT INTO users (id_rol, name, last_name, user_name, password_hash)
VALUES (
    (SELECT MIN(id) FROM rol
     WHERE LOWER(TRIM(name_rol)) IN ('customer', 'operacion', 'cliente', 'client')),
    'Javier',
    'Nieto',
    'jnieto',
    '$2b$10$y32KklHxDiPeKy2rcEj.eOqCKNkfH3VxJ1Kml8FdJMffeZGevP8Dq'
)
ON CONFLICT (user_name) DO NOTHING;

-- tabla de carros
CREATE TABLE IF NOT EXISTS cars (
    id            SERIAL PRIMARY KEY,
    brand         VARCHAR(500),
    model         VARCHAR(500),
    year          INT,
    license_plate VARCHAR(500) UNIQUE,
    qr_code       VARCHAR(500),
    image_url     VARCHAR(500),
    series        VARCHAR(500),
    class_type    VARCHAR(500),
    cylinders     VARCHAR(500),
    engine_serie  VARCHAR(500),
    validity      VARCHAR(500)
);

UPDATE cars
SET image_url = '/src/pages/images/kicks_e-power_qjtu0k.png'
WHERE id = 1;

ALTER TABLE cars
    ADD COLUMN IF NOT EXISTS series VARCHAR(500),
    ADD COLUMN IF NOT EXISTS class_type VARCHAR(500),
    ADD COLUMN IF NOT EXISTS cylinders VARCHAR(500),
    ADD COLUMN IF NOT EXISTS engine_serie VARCHAR(500),
    ADD COLUMN IF NOT EXISTS validity VARCHAR(500);

-- tabla de solicitud de salida de los carros
CREATE TABLE IF NOT EXISTS exit_request (
    id            SERIAL PRIMARY KEY,
    id_user       INT NOT NULL REFERENCES users(id),
    id_car        INT NOT NULL REFERENCES cars(id),
    reason        VARCHAR(500),
    destiny       VARCHAR(500),
    start_mileage REAL,
    start_date    DATE,
    end_date      DATE,
    create_date   DATE DEFAULT CURRENT_DATE
);

CREATE TABLE IF NOT EXISTS request_car (
    id            SERIAL PRIMARY KEY,
    id_request    BIGSERIAL UNIQUE NOT NULL,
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
);

ALTER TABLE request_car
    ADD COLUMN IF NOT EXISTS id_request BIGINT;

ALTER TABLE request_car
    ALTER COLUMN id_request DROP DEFAULT;

UPDATE request_car
SET id_request = NULL
WHERE id_request IS NOT NULL
  AND TRIM(id_request::text) !~ '^[0-9]+$';

ALTER TABLE request_car
    ALTER COLUMN id_request TYPE BIGINT
    USING NULLIF(TRIM(id_request::text), '')::BIGINT;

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
WHERE id IN (SELECT id FROM duplicates);

CREATE SEQUENCE IF NOT EXISTS request_car_id_request_seq;

ALTER TABLE request_car
    ALTER COLUMN id_request SET DEFAULT nextval('request_car_id_request_seq');

ALTER SEQUENCE request_car_id_request_seq
    OWNED BY request_car.id_request;

SELECT setval(
    'request_car_id_request_seq',
    COALESCE((SELECT MAX(id_request) FROM request_car), 1),
    EXISTS (SELECT 1 FROM request_car WHERE id_request IS NOT NULL)
);

UPDATE request_car
SET id_request = nextval('request_car_id_request_seq')
WHERE id_request IS NULL;

ALTER TABLE request_car
    ALTER COLUMN id_request SET NOT NULL;

CREATE UNIQUE INDEX IF NOT EXISTS request_car_id_request_unique
ON request_car (id_request);

ALTER TABLE exit_request
    ADD COLUMN IF NOT EXISTS id_request BIGINT;

ALTER TABLE exit_request
    DROP CONSTRAINT IF EXISTS exit_request_id_request_fkey;

ALTER TABLE exit_request
    ADD CONSTRAINT exit_request_id_request_fkey
    FOREIGN KEY (id_request) REFERENCES request_car(id_request);

CREATE UNIQUE INDEX IF NOT EXISTS exit_request_id_request_unique
ON exit_request (id_request);

ALTER TABLE exit_request
    ADD COLUMN IF NOT EXISTS departed_at TIMESTAMP;

-- tabla de solicitud de entrada de los carros
CREATE TABLE IF NOT EXISTS entrance_request (
    id              SERIAL PRIMARY KEY,
    id_user         INT NOT NULL REFERENCES users(id),
    id_exit_request INT NOT NULL REFERENCES exit_request(id),
    comment         VARCHAR(500),
    oil             REAL,
    end_mileage     REAL,
    front_image     VARCHAR(500),
    side_image      VARCHAR(500),
    side_left_image VARCHAR(500),
    side_right_image VARCHAR(500),
    back_image      VARCHAR(500),
    registered_at   TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP
);

-- disponibilidad de carros y a qué departamento (rol) pertenece cada uno
CREATE TABLE IF NOT EXISTS cars_status (
    id     SERIAL PRIMARY KEY,
    id_car INT NOT NULL REFERENCES cars(id),
    id_rol INT NOT NULL REFERENCES rol(id),
    status VARCHAR(500),
    "exit" TIMESTAMP,
    UNIQUE (id_car, id_rol)
);

ALTER TABLE cars_status
    ADD COLUMN IF NOT EXISTS "exit" TIMESTAMP;

ALTER TABLE entrance_request
    ADD COLUMN IF NOT EXISTS front_image TEXT,
    ADD COLUMN IF NOT EXISTS side_image TEXT,
    ADD COLUMN IF NOT EXISTS side_left_image TEXT,
    ADD COLUMN IF NOT EXISTS side_right_image TEXT,
    ADD COLUMN IF NOT EXISTS back_image TEXT;

ALTER TABLE entrance_request
    ALTER COLUMN front_image TYPE TEXT,
    ALTER COLUMN side_image TYPE TEXT,
    ALTER COLUMN side_left_image TYPE TEXT,
    ALTER COLUMN side_right_image TYPE TEXT,
    ALTER COLUMN back_image TYPE TEXT;

ALTER TABLE entrance_request
    ADD COLUMN IF NOT EXISTS registered_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP;

CREATE UNIQUE INDEX IF NOT EXISTS entrance_request_exit_unique
ON entrance_request (id_exit_request);

UPDATE rol SET name_rol = 'Customer'
WHERE LOWER(TRIM(name_rol)) IN ('operacion', 'cliente', 'client', 'customer');

UPDATE rol SET name_rol = 'Admin'
WHERE LOWER(TRIM(name_rol)) IN ('adm', 'admin', 'administrador');

WITH canonical AS (
    SELECT MIN(id) AS id FROM rol WHERE name_rol = 'Admin'
)
UPDATE users
SET id_rol = canonical.id
FROM canonical, rol duplicated
WHERE users.id_rol = duplicated.id
  AND duplicated.name_rol = 'Admin'
  AND duplicated.id <> canonical.id;

WITH canonical AS (
    SELECT MIN(id) AS id FROM rol WHERE name_rol = 'Admin'
)
INSERT INTO cars_status (id_car, id_rol, status)
SELECT duplicated.id_car, canonical.id, duplicated.status
FROM cars_status duplicated
JOIN rol role_to_merge ON role_to_merge.id = duplicated.id_rol
CROSS JOIN canonical
WHERE role_to_merge.name_rol = 'Admin'
  AND duplicated.id_rol <> canonical.id
ON CONFLICT (id_car, id_rol) DO NOTHING;

WITH canonical AS (
    SELECT MIN(id) AS id FROM rol WHERE name_rol = 'Admin'
)
DELETE FROM cars_status
USING rol duplicated, canonical
WHERE cars_status.id_rol = duplicated.id
  AND duplicated.name_rol = 'Admin'
  AND duplicated.id <> canonical.id;

WITH canonical AS (
    SELECT MIN(id) AS id FROM rol WHERE name_rol = 'Admin'
)
DELETE FROM rol USING canonical
WHERE rol.name_rol = 'Admin' AND rol.id <> canonical.id;

WITH canonical AS (
    SELECT MIN(id) AS id FROM rol WHERE name_rol = 'Customer'
)
UPDATE users
SET id_rol = canonical.id
FROM canonical, rol duplicated
WHERE users.id_rol = duplicated.id
  AND duplicated.name_rol = 'Customer'
  AND duplicated.id <> canonical.id;

WITH canonical AS (
    SELECT MIN(id) AS id FROM rol WHERE name_rol = 'Customer'
)
INSERT INTO cars_status (id_car, id_rol, status)
SELECT duplicated.id_car, canonical.id, duplicated.status
FROM cars_status duplicated
JOIN rol role_to_merge ON role_to_merge.id = duplicated.id_rol
CROSS JOIN canonical
WHERE role_to_merge.name_rol = 'Customer'
  AND duplicated.id_rol <> canonical.id
ON CONFLICT (id_car, id_rol) DO NOTHING;

WITH canonical AS (
    SELECT MIN(id) AS id FROM rol WHERE name_rol = 'Customer'
)
DELETE FROM cars_status
USING rol duplicated, canonical
WHERE cars_status.id_rol = duplicated.id
  AND duplicated.name_rol = 'Customer'
  AND duplicated.id <> canonical.id;

WITH canonical AS (
    SELECT MIN(id) AS id FROM rol WHERE name_rol = 'Customer'
)
DELETE FROM rol USING canonical
WHERE rol.name_rol = 'Customer' AND rol.id <> canonical.id;

CREATE UNIQUE INDEX IF NOT EXISTS rol_name_rol_unique
ON rol (LOWER(TRIM(name_rol)));

SELECT * FROM users;
