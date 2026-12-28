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
  updated TIMESTAMPTZ DEFAULT CURRENT_TIMESTAMP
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
  created_at TIMESTAMPTZ DEFAULT CURRENT_TIMESTAMP
);

-- Index to speed up queries filtering or joining projects by user_id
CREATE INDEX idx_projects_user_id ON projects(user_id);

-- Index to speed up queries filtering or joining tasks by project_id
CREATE INDEX idx_tasks_project_id ON tasks(project_id);
