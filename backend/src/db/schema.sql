-- DevTrack PostgreSQL Schema

-- Users table: stores registered user accounts
CREATE TABLE users (
  -- Primary key uniquely identifies each user using a generated UUID
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  name VARCHAR(100) NOT NULL,
  email VARCHAR(255) NOT NULL UNIQUE,
  password_hash TEXT NOT NULL,
  created_at TIMESTAMPTZ DEFAULT CURRENT_TIMESTAMP
);

-- Projects table: stores all developer projects
CREATE TABLE projects (
  -- Primary key uniquely identifies each project using a generated UUID
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  -- Foreign key linking each project to its owner (nullable during legacy migration)
  user_id UUID REFERENCES users(id),
  name VARCHAR(255) NOT NULL,
  description TEXT,
  category VARCHAR(100),
  status VARCHAR(50) NOT NULL,
  progress INTEGER DEFAULT 0 CHECK (progress >= 0 AND progress <= 100),
  tasks_remaining INTEGER DEFAULT 0,
  start_date DATE,
  deadline DATE,
  updated TIMESTAMPTZ DEFAULT CURRENT_TIMESTAMP,
  idempotency_key VARCHAR(100),
  idempotency_hash VARCHAR(64)
);

-- Tasks table: stores tasks associated with a project
CREATE TABLE tasks (
  -- Primary key uniquely identifies each task using a generated UUID
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  title VARCHAR(255) NOT NULL,
  description TEXT,
  -- Foreign key linking each task to an existing project (restricts deleting projects that still have tasks)
  project_id UUID NOT NULL REFERENCES projects(id),
  priority VARCHAR(50) NOT NULL,
  status VARCHAR(50) NOT NULL,
  due_date DATE,
  created_at TIMESTAMPTZ DEFAULT CURRENT_TIMESTAMP,
  idempotency_key VARCHAR(100),
  idempotency_hash VARCHAR(64)
);

-- Index to speed up queries filtering or joining projects by user_id
CREATE INDEX idx_projects_user_id ON projects(user_id);

-- Index to speed up queries filtering or joining tasks by project_id
CREATE INDEX idx_tasks_project_id ON tasks(project_id);

-- Partial unique indexes for idempotent create operations
CREATE UNIQUE INDEX idx_projects_user_idempotency_key
  ON projects(user_id, idempotency_key)
  WHERE idempotency_key IS NOT NULL;

CREATE UNIQUE INDEX idx_tasks_project_idempotency_key
  ON tasks(project_id, idempotency_key)
  WHERE idempotency_key IS NOT NULL;

-- Time Entries table: stores timer and manual time tracking logs
CREATE TABLE time_entries (
  -- Primary key uniquely identifies each time entry using a generated UUID
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  -- Foreign keys linking each entry to its owner, project, and optional task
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

-- Indexes to speed up user history, project, and task lookups
CREATE INDEX idx_time_entries_user_id ON time_entries(user_id, work_date DESC);
CREATE INDEX idx_time_entries_project_id ON time_entries(project_id);
CREATE INDEX idx_time_entries_task_id ON time_entries(task_id);

-- Partial unique index enforcing at most one active (Running or Paused) timer per user
CREATE UNIQUE INDEX idx_time_entries_one_active_timer_per_user
  ON time_entries(user_id)
  WHERE status IN ('Running', 'Paused');
