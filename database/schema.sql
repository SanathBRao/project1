-- ─────────────────────────────────────────────────────────────────────────────
-- STMS Database Schema
-- Smart Traffic Management System · Bengaluru · v1.0
-- Run with: psql -U stms -d stms -f schema.sql
-- ─────────────────────────────────────────────────────────────────────────────

-- Extensions
CREATE EXTENSION IF NOT EXISTS "pgcrypto";

-- ─── ENUMs ───────────────────────────────────────────────────────────────────
CREATE TYPE user_role        AS ENUM ('admin', 'dispatcher', 'driver');
CREATE TYPE driver_status    AS ENUM ('available', 'on_mission', 'off_duty');
CREATE TYPE ambulance_type   AS ENUM ('ALS', 'BLS', 'neonatal');
CREATE TYPE ambulance_status AS ENUM ('idle', 'dispatched', 'maintenance');
CREATE TYPE signal_state     AS ENUM ('GREEN', 'RED', 'ORANGE');
CREATE TYPE signal_mode      AS ENUM ('normal', 'priority', 'manual');
CREATE TYPE mission_status   AS ENUM ('pending','accepted','en_route','arrived','complete','cancelled');
CREATE TYPE mission_priority AS ENUM ('low','medium','high','critical');
CREATE TYPE sensor_type      AS ENUM ('microphone', 'ir', 'esp32', 'gps');
CREATE TYPE corridor_status  AS ENUM ('active', 'completed', 'aborted');

-- ─────────────────────────────────────────────────────────────────────────────
-- Table 1: users
-- ─────────────────────────────────────────────────────────────────────────────
CREATE TABLE users (
    id            UUID        PRIMARY KEY DEFAULT gen_random_uuid(),
    name          VARCHAR(100) NOT NULL,
    email         VARCHAR(150) UNIQUE,
    phone         VARCHAR(20)  UNIQUE,
    password_hash TEXT         NOT NULL,
    role          user_role    NOT NULL DEFAULT 'driver',
    is_active     BOOLEAN      NOT NULL DEFAULT true,
    created_at    TIMESTAMPTZ  NOT NULL DEFAULT now(),
    updated_at    TIMESTAMPTZ  NOT NULL DEFAULT now()
);

CREATE INDEX idx_users_email ON users(email);
CREATE INDEX idx_users_phone ON users(phone);

-- ─────────────────────────────────────────────────────────────────────────────
-- Table 2: drivers
-- ─────────────────────────────────────────────────────────────────────────────
CREATE TABLE drivers (
    id                UUID          PRIMARY KEY DEFAULT gen_random_uuid(),
    user_id           UUID          NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    driver_code       VARCHAR(20)   UNIQUE NOT NULL,
    licence_number    VARCHAR(30),
    licence_type      VARCHAR(20),
    station           VARCHAR(100),
    status            driver_status NOT NULL DEFAULT 'available',
    total_missions    INT           NOT NULL DEFAULT 0,
    avg_response_min  NUMERIC(5,2)
);

CREATE INDEX idx_drivers_user_id ON drivers(user_id);
CREATE INDEX idx_drivers_status  ON drivers(status);

-- ─────────────────────────────────────────────────────────────────────────────
-- Table 3: ambulances
-- ─────────────────────────────────────────────────────────────────────────────
CREATE TABLE ambulances (
    id                 UUID             PRIMARY KEY DEFAULT gen_random_uuid(),
    unit_code          VARCHAR(20)      UNIQUE NOT NULL,
    registration       VARCHAR(30),
    type               ambulance_type   NOT NULL DEFAULT 'ALS',
    status             ambulance_status NOT NULL DEFAULT 'idle',
    current_driver_id  UUID             REFERENCES drivers(id),
    last_lat           NUMERIC(10,7),
    last_lng           NUMERIC(10,7),
    last_gps_at        TIMESTAMPTZ,
    last_service_date  DATE
);

CREATE INDEX idx_ambulances_status ON ambulances(status);

-- ─────────────────────────────────────────────────────────────────────────────
-- Table 4: hospitals
-- ─────────────────────────────────────────────────────────────────────────────
CREATE TABLE hospitals (
    id              UUID         PRIMARY KEY DEFAULT gen_random_uuid(),
    name            VARCHAR(150) NOT NULL,
    address         TEXT,
    lat             NUMERIC(10,7) NOT NULL,
    lng             NUMERIC(10,7) NOT NULL,
    er_capacity     INT          DEFAULT 10,
    er_available    INT          DEFAULT 10,
    contact_phone   VARCHAR(20),
    is_active       BOOLEAN      NOT NULL DEFAULT true
);

-- ─────────────────────────────────────────────────────────────────────────────
-- Table 5: junctions
-- ─────────────────────────────────────────────────────────────────────────────
CREATE TABLE junctions (
    id                UUID        PRIMARY KEY DEFAULT gen_random_uuid(),
    junction_code     VARCHAR(10) UNIQUE NOT NULL,
    name              VARCHAR(100) NOT NULL,
    lat               NUMERIC(10,7) NOT NULL,
    lng               NUMERIC(10,7) NOT NULL,
    area              VARCHAR(100),
    microphone_count  INT         DEFAULT 4,
    ir_sensor_count   INT         DEFAULT 4,
    esp32_id          VARCHAR(50),
    is_active         BOOLEAN     NOT NULL DEFAULT true
);

-- ─────────────────────────────────────────────────────────────────────────────
-- Table 6: traffic_signals
-- ─────────────────────────────────────────────────────────────────────────────
CREATE TABLE traffic_signals (
    id               UUID         PRIMARY KEY DEFAULT gen_random_uuid(),
    junction_id      UUID         NOT NULL REFERENCES junctions(id) ON DELETE CASCADE,
    state            signal_state NOT NULL DEFAULT 'RED',
    mode             signal_mode  NOT NULL DEFAULT 'normal',
    queue_count      INT          NOT NULL DEFAULT 0,
    green_duration_s INT          NOT NULL DEFAULT 45,
    red_duration_s   INT          NOT NULL DEFAULT 45,
    last_changed_at  TIMESTAMPTZ  NOT NULL DEFAULT now(),
    override_by      UUID         REFERENCES users(id)
);

CREATE UNIQUE INDEX idx_signals_junction ON traffic_signals(junction_id);

-- ─────────────────────────────────────────────────────────────────────────────
-- Table 7: emergency_missions
-- ─────────────────────────────────────────────────────────────────────────────
CREATE TABLE emergency_missions (
    id                 UUID             PRIMARY KEY DEFAULT gen_random_uuid(),
    mission_code       VARCHAR(20)      UNIQUE NOT NULL,
    ambulance_id       UUID             REFERENCES ambulances(id),
    driver_id          UUID             REFERENCES drivers(id),
    hospital_id        UUID             REFERENCES hospitals(id),
    dispatched_by      UUID             REFERENCES users(id),
    status             mission_status   NOT NULL DEFAULT 'pending',
    priority           mission_priority NOT NULL DEFAULT 'high',
    patient_condition  TEXT,
    pickup_lat         NUMERIC(10,7),
    pickup_lng         NUMERIC(10,7),
    pickup_address     TEXT,
    dispatched_at      TIMESTAMPTZ      NOT NULL DEFAULT now(),
    accepted_at        TIMESTAMPTZ,
    pickup_at          TIMESTAMPTZ,
    arrived_at         TIMESTAMPTZ,
    response_time_min  NUMERIC(5,2),
    ai_confidence      NUMERIC(5,2),
    notes              TEXT
);

CREATE INDEX idx_missions_status   ON emergency_missions(status);
CREATE INDEX idx_missions_driver   ON emergency_missions(driver_id);
CREATE INDEX idx_missions_dispatch ON emergency_missions(dispatched_at DESC);

-- ─────────────────────────────────────────────────────────────────────────────
-- Table 8: sensor_logs  (high-volume — partition in production)
-- ─────────────────────────────────────────────────────────────────────────────
CREATE TABLE sensor_logs (
    id           BIGSERIAL    PRIMARY KEY,
    junction_id  UUID         NOT NULL REFERENCES junctions(id),
    sensor_type  sensor_type  NOT NULL,
    sensor_index SMALLINT     DEFAULT 1,
    raw_value    JSONB        NOT NULL DEFAULT '{}',
    recorded_at  TIMESTAMPTZ  NOT NULL DEFAULT now()
);

CREATE INDEX idx_sensor_junction ON sensor_logs(junction_id, recorded_at DESC);
CREATE INDEX idx_sensor_type     ON sensor_logs(sensor_type, recorded_at DESC);

-- ─────────────────────────────────────────────────────────────────────────────
-- Table 9: ai_predictions
-- ─────────────────────────────────────────────────────────────────────────────
CREATE TABLE ai_predictions (
    id                UUID         PRIMARY KEY DEFAULT gen_random_uuid(),
    junction_id       UUID         NOT NULL REFERENCES junctions(id),
    mission_id        UUID         REFERENCES emergency_missions(id),
    model_version     VARCHAR(30)  NOT NULL DEFAULT 'CNN-LSTM-v1.0',
    feature_type      VARCHAR(20)  NOT NULL DEFAULT 'MFCC',
    siren_type        VARCHAR(50),
    confidence        NUMERIC(5,2) NOT NULL,
    tdoa_angle_deg    NUMERIC(6,2),
    tdoa_direction    VARCHAR(20),
    is_false_positive BOOLEAN      NOT NULL DEFAULT false,
    detected_at       TIMESTAMPTZ  NOT NULL DEFAULT now(),
    raw_audio_path    TEXT
);

CREATE INDEX idx_ai_junction ON ai_predictions(junction_id, detected_at DESC);
CREATE INDEX idx_ai_mission  ON ai_predictions(mission_id);

-- ─────────────────────────────────────────────────────────────────────────────
-- Table 10: green_corridor_sessions
-- ─────────────────────────────────────────────────────────────────────────────
CREATE TABLE green_corridor_sessions (
    id                 UUID            PRIMARY KEY DEFAULT gen_random_uuid(),
    mission_id         UUID            NOT NULL REFERENCES emergency_missions(id),
    ambulance_id       UUID            NOT NULL REFERENCES ambulances(id),
    junction_sequence  JSONB           NOT NULL DEFAULT '[]',
    status             corridor_status NOT NULL DEFAULT 'active',
    activated_at       TIMESTAMPTZ     NOT NULL DEFAULT now(),
    completed_at       TIMESTAMPTZ,
    total_duration_s   INT,
    delay_saved_min    NUMERIC(5,2),
    signals_overridden INT             NOT NULL DEFAULT 0
);

CREATE INDEX idx_corridor_mission ON green_corridor_sessions(mission_id);
CREATE INDEX idx_corridor_status  ON green_corridor_sessions(status);

-- ─────────────────────────────────────────────────────────────────────────────
-- Seed data (development)
-- ─────────────────────────────────────────────────────────────────────────────
-- Password hash = 'admin123' (bcrypt)
INSERT INTO users (name, email, phone, password_hash, role) VALUES
  ('Traffic Admin',  'admin@stms.gov.in',      '+919900000001', '$2b$12$LQv3c1yqBWVHxkd0LHAkCOYz6TtxMlJbekRBw.9Hbx8FaHkiqR7oe', 'admin'),
  ('Dispatch Ctrl',  'dispatch@stms.gov.in',   '+919900000002', '$2b$12$LQv3c1yqBWVHxkd0LHAkCOYz6TtxMlJbekRBw.9Hbx8FaHkiqR7oe', 'dispatcher'),
  ('Ravi Kumar',     'ravi@stms.gov.in',        '+919900000003', '$2b$12$LQv3c1yqBWVHxkd0LHAkCOYz6TtxMlJbekRBw.9Hbx8FaHkiqR7oe', 'driver');

INSERT INTO hospitals (name, address, lat, lng, er_capacity, er_available) VALUES
  ('Victoria Hospital',       'KR Market, Bengaluru',    12.9704, 77.5925, 20, 14),
  ('St. Johns Trauma Center', 'Koramangala, Bengaluru',  12.9347, 77.6186, 15, 8),
  ('Command Medical Hub',     'Hebbal, Bengaluru',        12.9782, 77.6032, 10, 10);

INSERT INTO junctions (junction_code, name, lat, lng, area, microphone_count, ir_sensor_count) VALUES
  ('J1', 'Junction 1', 12.9701, 77.5908, 'City Market',   4, 4),
  ('J2', 'Junction 2', 12.9718, 77.5937, 'Vidhana Soudha',4, 4),
  ('J3', 'Junction 3', 12.9735, 77.5962, 'Cubbon Park',   4, 4),
  ('J4', 'Junction 4', 12.9722, 77.5990, 'MG Road',       4, 4),
  ('J5', 'Junction 5', 12.9755, 77.5992, 'Brigade Road',  4, 4),
  ('J6', 'Junction 6', 12.9780, 77.6022, 'Lavelle Road',  4, 4);

INSERT INTO traffic_signals (junction_id, state, mode) 
  SELECT id, 'RED', 'normal' FROM junctions;
