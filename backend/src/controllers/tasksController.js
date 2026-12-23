import { pool } from '../config/db.js'
import { projects } from '../data/projects.js'
import { tasks } from '../data/tasks.js'
import {
  isNonEmptyString,
  isValidDate,
  isValidUUID,
} from '../utils/validation.js'

const VALID_PRIORITIES = ['Low', 'Medium', 'High']
const VALID_STATUSES = ['To Do', 'In Progress', 'Completed']

export const getTasks = async (req, res) => {
  try {
    const result = await pool.query(`
      SELECT
        id,
        title,
        description,
        project_id AS "projectId",
        priority,
        status,
        TO_CHAR(due_date, 'YYYY-MM-DD') AS "dueDate",
        TO_CHAR(created_at, 'YYYY-MM-DD') AS "createdAt"
      FROM tasks
      ORDER BY created_at DESC
    `)

    return res.status(200).json({
      success: true,
      count: result.rows.length,
      data: result.rows,
    })
  } catch {
    return res.status(500).json({
      success: false,
      message: 'Failed to fetch tasks.',
    })
  }
}

export const createTask = async (req, res) => {
  const {
    title,
    description = '',
    projectId,
    priority = 'Medium',
    status = 'To Do',
    dueDate,
  } = req.body

  if (!isNonEmptyString(title) || !projectId || !dueDate) {
    return res.status(400).json({
      success: false,
      message: 'title, projectId, and dueDate are required.',
    })
  }

  if (!isValidUUID(String(projectId))) {
    return res.status(400).json({
      success: false,
      message: 'projectId must be a valid UUID.',
    })
  }

  if (!VALID_PRIORITIES.includes(priority)) {
    return res.status(400).json({
      success: false,
      message: 'Priority must be Low, Medium, or High.',
    })
  }

  if (!VALID_STATUSES.includes(status)) {
    return res.status(400).json({
      success: false,
      message: 'Status must be To Do, In Progress, or Completed.',
    })
  }

  if (!isValidDate(dueDate)) {
    return res.status(400).json({
      success: false,
      message: 'dueDate must be a valid YYYY-MM-DD date.',
    })
  }

  try {
    const projectCheck = await pool.query(
      'SELECT id FROM projects WHERE id = $1',
      [projectId]
    )

    if (projectCheck.rows.length === 0) {
      return res.status(400).json({
        success: false,
        message: 'Referenced projectId does not exist.',
      })
    }

    const result = await pool.query(
      `
      INSERT INTO tasks (
        title,
        description,
        project_id,
        priority,
        status,
        due_date
      )
      VALUES ($1, $2, $3, $4, $5, $6)
      RETURNING
        id,
        title,
        description,
        project_id AS "projectId",
        priority,
        status,
        TO_CHAR(due_date, 'YYYY-MM-DD') AS "dueDate",
        TO_CHAR(created_at, 'YYYY-MM-DD') AS "createdAt"
      `,
      [
        title.trim(),
        typeof description === 'string' ? description.trim() : '',
        projectId,
        priority,
        status,
        dueDate,
      ]
    )

    return res.status(201).json({
      success: true,
      data: result.rows[0],
    })
  } catch (error) {
    if (['22P02', '22007', '22008', '23503', '23514'].includes(error.code)) {
      return res.status(400).json({
        success: false,
        message: 'Invalid task data or projectId provided.',
      })
    }

    return res.status(500).json({
      success: false,
      message: 'Failed to create task.',
    })
  }
}

export const updateTask = async (req, res) => {
  if (!isValidUUID(req.params.id)) {
    return res.status(400).json({
      success: false,
      message: 'Invalid task ID.',
    })
  }

  try {
    const existingResult = await pool.query(
      `
      SELECT
        id,
        title,
        description,
        project_id AS "projectId",
        priority,
        status,
        TO_CHAR(due_date, 'YYYY-MM-DD') AS "dueDate",
        TO_CHAR(created_at, 'YYYY-MM-DD') AS "createdAt"
      FROM tasks
      WHERE id = $1
      `,
      [req.params.id]
    )

    if (existingResult.rows.length === 0) {
      return res.status(404).json({
        success: false,
        message: 'Task not found.',
      })
    }

    const existing = existingResult.rows[0]
    const body = req.body

    if ('title' in body && !isNonEmptyString(body.title)) {
      return res.status(400).json({
        success: false,
        message: 'Task title cannot be empty.',
      })
    }

    let nextProjectId = existing.projectId
    if ('projectId' in body) {
      if (!isValidUUID(String(body.projectId))) {
        return res.status(400).json({
          success: false,
          message: 'projectId must be a valid UUID.',
        })
      }
      const projectCheck = await pool.query(
        'SELECT id FROM projects WHERE id = $1',
        [body.projectId]
      )
      if (projectCheck.rows.length === 0) {
        return res.status(400).json({
          success: false,
          message: 'Referenced projectId does not exist.',
        })
      }
      nextProjectId = projectCheck.rows[0].id
    }

    if ('priority' in body && !VALID_PRIORITIES.includes(body.priority)) {
      return res.status(400).json({
        success: false,
        message: 'Priority must be Low, Medium, or High.',
      })
    }

    if ('status' in body && !VALID_STATUSES.includes(body.status)) {
      return res.status(400).json({
        success: false,
        message: 'Status must be To Do, In Progress, or Completed.',
      })
    }

    if ('dueDate' in body && !isValidDate(body.dueDate)) {
      return res.status(400).json({
        success: false,
        message: 'dueDate must be a valid YYYY-MM-DD date.',
      })
    }

    const nextTitle =
      'title' in body ? String(body.title).trim() : existing.title
    const nextDescription =
      'description' in body
        ? typeof body.description === 'string'
          ? body.description.trim()
          : ''
        : existing.description
    const nextPriority =
      'priority' in body ? body.priority : existing.priority
    const nextStatus = 'status' in body ? body.status : existing.status
    const nextDueDate = 'dueDate' in body ? body.dueDate : existing.dueDate

    const result = await pool.query(
      `
      UPDATE tasks
      SET
        title = $1,
        description = $2,
        project_id = $3,
        priority = $4,
        status = $5,
        due_date = $6
      WHERE id = $7
      RETURNING
        id,
        title,
        description,
        project_id AS "projectId",
        priority,
        status,
        TO_CHAR(due_date, 'YYYY-MM-DD') AS "dueDate",
        TO_CHAR(created_at, 'YYYY-MM-DD') AS "createdAt"
      `,
      [
        nextTitle,
        nextDescription,
        nextProjectId,
        nextPriority,
        nextStatus,
        nextDueDate,
        req.params.id,
      ]
    )

    return res.status(200).json({
      success: true,
      data: result.rows[0],
    })
  } catch (error) {
    if (['22P02', '22007', '22008', '23503', '23514'].includes(error.code)) {
      return res.status(400).json({
        success: false,
        message: 'Invalid task ID or data provided.',
      })
    }

    return res.status(500).json({
      success: false,
      message: 'Failed to update task.',
    })
  }
}

export const deleteTask = async (req, res) => {
  if (!isValidUUID(req.params.id)) {
    return res.status(400).json({
      success: false,
      message: 'Invalid task ID.',
    })
  }

  try {
    const result = await pool.query(
      'DELETE FROM tasks WHERE id = $1 RETURNING id',
      [req.params.id]
    )

    if (result.rows.length === 0) {
      return res.status(404).json({
        success: false,
        message: 'Task not found.',
      })
    }

    return res.status(200).json({
      success: true,
      message: 'Task deleted successfully',
    })
  } catch (error) {
    if (error.code === '22P02') {
      return res.status(400).json({
        success: false,
        message: 'Invalid task ID.',
      })
    }

    return res.status(500).json({
      success: false,
      message: 'Failed to delete task.',
    })
  }
}
