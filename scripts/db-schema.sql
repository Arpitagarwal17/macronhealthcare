-- Provision once in the server-only database. No client or anonymous access.
CREATE SCHEMA IF NOT EXISTS macron;
REVOKE ALL ON SCHEMA macron FROM PUBLIC;
CREATE TABLE IF NOT EXISTS macron.documents (
  scope text NOT NULL,
  path text NOT NULL,
  data jsonb NOT NULL,
  rev bigint NOT NULL DEFAULT 1,
  updated_at timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY(scope,path)
);
CREATE TABLE IF NOT EXISTS macron.files (
  scope text NOT NULL,
  path text NOT NULL,
  seq int NOT NULL,
  parts int NOT NULL,
  body bytea NOT NULL,
  PRIMARY KEY(scope,path,seq),
  CHECK (seq >= 0 AND seq < parts)
);
CREATE TABLE IF NOT EXISTS macron.staging (
  scope text NOT NULL,
  path text NOT NULL,
  body bytea NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY(scope,path)
);
REVOKE ALL ON ALL TABLES IN SCHEMA macron FROM PUBLIC;
