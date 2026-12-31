-- Migration 002: Create time_entries table for Advanced Time Tracker

CREATE TABLE IF NOT EXISTS time_entries (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES users(id),
  project_id UUID NOT NULL REFERENCES projects(id),
  task_id UUID REFERENCES tasks(id) ON DELETE SET NULL,
  description TEXT,
  entry_type VARCHAR(20) NOT NULL CHECK (entry_type IN ('Timer', 'Manual')),
  work_date DATE NOT NULL,
  started_at TIMESTAMPTZ,
  ended_at TIMESTAMPTZ,
  duration_seconds INTEGER NOT NULL DEFAULT 0 CHECK (duration_seconds >= 0),
  status VARCHAR(20) NOT NULL CHECK (status IN ('Running', 'Paused', 'Completed')),
  last_resumed_at TIMESTAMPTZ,
  paused_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,

  -- Timer lifecycle constraints
  CONSTRAINT chk_timer_lifecycle CHECK (
    entry_type <> 'Timer' OR (
      started_at IS NOT NULL AND (
        (status = 'Running' AND last_resumed_at IS NOT NULL AND paused_at IS NULL AND ended_at IS NULL) OR
        (status = 'Paused' AND last_resumed_at IS NULL AND paused_at IS NOT NULL AND ended_at IS NULL) OR
        (status = 'Completed' AND ended_at IS NOT NULL AND last_resumed_at IS NULL AND paused_at IS NULL AND ended_at >= started_at)
      )
    )
  ),

  -- Manual entry constraints (exact-time or duration-only)
  CONSTRAINT chk_manual_entry CHECK (
    entry_type <> 'Manual' OR (
      status = 'Completed' AND
      last_resumed_at IS NULL AND
      paused_at IS NULL AND (
        (started_at IS NOT NULL AND ended_at IS NOT NULL AND ended_at > started_at) OR
        (started_at IS NULL AND ended_at IS NULL AND duration_seconds > 0)
      )
    )
  )
);

CREATE INDEX IF NOT EXISTS idx_time_entries_user_id ON time_entries(user_id, work_date DESC);
CREATE INDEX IF NOT EXISTS idx_time_entries_project_id ON time_entries(project_id);
CREATE INDEX IF NOT EXISTS idx_time_entries_task_id ON time_entries(task_id);

-- Enforce at most one active (Running or Paused) timer per user
CREATE UNIQUE INDEX IF NOT EXISTS idx_time_entries_one_active_timer_per_user
  ON time_entries(user_id)
  WHERE status IN ('Running', 'Paused');
