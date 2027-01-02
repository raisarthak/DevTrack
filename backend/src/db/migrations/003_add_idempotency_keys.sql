-- Migration 003: Add idempotency_key and idempotency_hash to projects and tasks

ALTER TABLE projects
  ADD COLUMN IF NOT EXISTS idempotency_key VARCHAR(100),
  ADD COLUMN IF NOT EXISTS idempotency_hash VARCHAR(64);

ALTER TABLE tasks
  ADD COLUMN IF NOT EXISTS idempotency_key VARCHAR(100),
  ADD COLUMN IF NOT EXISTS idempotency_hash VARCHAR(64);

CREATE UNIQUE INDEX IF NOT EXISTS idx_projects_user_idempotency_key
  ON projects(user_id, idempotency_key)
  WHERE idempotency_key IS NOT NULL;

CREATE UNIQUE INDEX IF NOT EXISTS idx_tasks_project_idempotency_key
  ON tasks(project_id, idempotency_key)
  WHERE idempotency_key IS NOT NULL;
