-- Выполняется при первой инициализации Postgres (docker-entrypoint-initdb.d).
-- Основная БД создаётся через POSTGRES_DB; здесь — расширения.
CREATE EXTENSION IF NOT EXISTS "uuid-ossp";
CREATE EXTENSION IF NOT EXISTS "pgcrypto";

-- Пока одной БД достаточно. На прод аналитику можно вынести в отдельную БД.
