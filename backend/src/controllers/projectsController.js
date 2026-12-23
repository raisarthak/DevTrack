import { pool } from '../config/db.js'
import { projects } from '../data/projects.js'
import {
  isNonEmptyString,
  isValidDate,
  isValidUUID,
} from '../utils/validation.js'

export const getProjects = async (req, res) => {
  try {
    const result = await pool.query(`
      SELECT
        id,
        name,
        description,
        category,
        status,
        progress,
        tasks_remaining AS "tasksRemaining",
        TO_CHAR(start_date, 'YYYY-MM-DD') AS "startDate",
        TO_CHAR(deadline, 'YYYY-MM-DD') AS deadline,
        updated
      FROM projects
      ORDER BY updated DESC
    `)

    return res.status(200).json({
      success: true,
      count: result.rows.length,
      data: result.rows,
    })
  } catch {
    return res.status(500).json({
      success: false,
      message: 'Failed to fetch projects.',
    })
  }
}

const VALID_STATUSES = ['In Progress', 'Completed', 'On Hold']

export const createProject = async (req, res) => {
  const {
    name,
    description = '',
    category,
    status = 'In Progress',
    progress = 0,
    tasksRemaining,
    startDate,
    deadline,
  } = req.body

  if (!isNonEmptyString(name) || !isNonEmptyString(category) || !startDate || !deadline) {
    return res.status(400).json({
      success: false,
      message: 'Name, category, startDate, and deadline are required.',
    })
  }

  if (!isValidDate(startDate) || !isValidDate(deadline)) {
    return res.status(400).json({
      success: false,
      message: 'startDate and deadline must be valid YYYY-MM-DD dates.',
    })
  }

  if (deadline < startDate) {
    return res.status(400).json({
      success: false,
      message: 'Deadline cannot be earlier than startDate.',
    })
  }

  if (!VALID_STATUSES.includes(status)) {
    return res.status(400).json({
      success: false,
      message: 'Status must be In Progress, Completed, or On Hold.',
    })
  }

  const parsedProgress = Number(progress)
  if (Number.isNaN(parsedProgress) || parsedProgress < 0 || parsedProgress > 100) {
    return res.status(400).json({
      success: false,
      message: 'Progress must be a number between 0 and 100.',
    })
  }

  const values = [
    name.trim(),
    typeof description === 'string' ? description.trim() : '',
    category.trim(),
    status,
    parsedProgress,
    typeof tasksRemaining === 'number' ? tasksRemaining : 0,
    startDate,
    deadline,
  ]

  try {
    const result = await pool.query(
      `
      INSERT INTO projects (
        name,
        description,
        category,
        status,
        progress,
        tasks_remaining,
        start_date,
        deadline
      )
      VALUES ($1, $2, $3, $4, $5, $6, $7, $8)
      RETURNING
        id,
        name,
        description,
        category,
        status,
        progress,
        tasks_remaining AS "tasksRemaining",
        TO_CHAR(start_date, 'YYYY-MM-DD') AS "startDate",
        TO_CHAR(deadline, 'YYYY-MM-DD') AS deadline,
        updated
      `,
      values
    )

    return res.status(201).json({
      success: true,
      data: result.rows[0],
    })
  } catch (error) {
    if (['22P02', '22007', '22008', '23514'].includes(error.code)) {
      return res.status(400).json({
        success: false,
        message: 'Invalid project data provided.',
      })
    }

    return res.status(500).json({
      success: false,
      message: 'Failed to create project.',
    })
  }
}

export const updateProject = async (req, res) => {
  if (!isValidUUID(req.params.id)) {
    return res.status(400).json({
      success: false,
      message: 'Invalid project ID.',
    })
  }

  try {
    const existingResult = await pool.query(
      `
      SELECT
        id,
        name,
        description,
        category,
        status,
        progress,
        tasks_remaining AS "tasksRemaining",
        TO_CHAR(start_date, 'YYYY-MM-DD') AS "startDate",
        TO_CHAR(deadline, 'YYYY-MM-DD') AS deadline,
        updated
      FROM projects
      WHERE id = $1
      `,
      [req.params.id]
    )

    if (existingResult.rows.length === 0) {
      return res.status(404).json({
        success: false,
        message: 'Project not found.',
      })
    }

    const existing = existingResult.rows[0]
    const body = req.body

    if ('name' in body && !isNonEmptyString(body.name)) {
      return res.status(400).json({
        success: false,
        message: 'Project name cannot be empty.',
      })
    }

    if ('category' in body && !isNonEmptyString(body.category)) {
      return res.status(400).json({
        success: false,
        message: 'Project category cannot be empty.',
      })
    }

    if ('status' in body && !VALID_STATUSES.includes(body.status)) {
      return res.status(400).json({
        success: false,
        message: 'Status must be In Progress, Completed, or On Hold.',
      })
    }

    if ('progress' in body) {
      const parsedProgress = Number(body.progress)
      if (
        body.progress === '' ||
        body.progress === null ||
        Number.isNaN(parsedProgress) ||
        parsedProgress < 0 ||
        parsedProgress > 100
      ) {
        return res.status(400).json({
          success: false,
          message: 'Progress must be a number between 0 and 100.',
        })
      }
    }

    if ('startDate' in body && !isValidDate(body.startDate)) {
      return res.status(400).json({
        success: false,
        message: 'startDate must be a valid YYYY-MM-DD date.',
      })
    }

    if ('deadline' in body && !isValidDate(body.deadline)) {
      return res.status(400).json({
        success: false,
        message: 'deadline must be a valid YYYY-MM-DD date.',
      })
    }

    const nextStartDate =
      'startDate' in body ? body.startDate : existing.startDate
    const nextDeadline =
      'deadline' in body ? body.deadline : existing.deadline

    if (nextDeadline < nextStartDate) {
      return res.status(400).json({
        success: false,
        message: 'Deadline cannot be earlier than startDate.',
      })
    }

    const nextName =
      'name' in body ? String(body.name).trim() : existing.name
    const nextDescription =
      'description' in body
        ? typeof body.description === 'string'
          ? body.description.trim()
          : ''
        : existing.description
    const nextCategory =
      'category' in body ? String(body.category).trim() : existing.category
    const nextStatus = 'status' in body ? body.status : existing.status
    const nextProgress =
      'progress' in body ? Number(body.progress) : existing.progress
    const nextTasksRemaining =
      'tasksRemaining' in body
        ? Number(body.tasksRemaining)
        : existing.tasksRemaining

    const result = await pool.query(
      `
      UPDATE projects
      SET
        name = $1,
        description = $2,
        category = $3,
        status = $4,
        progress = $5,
        tasks_remaining = $6,
        start_date = $7,
        deadline = $8,
        updated = CURRENT_TIMESTAMP
      WHERE id = $9
      RETURNING
        id,
        name,
        description,
        category,
        status,
        progress,
        tasks_remaining AS "tasksRemaining",
        TO_CHAR(start_date, 'YYYY-MM-DD') AS "startDate",
        TO_CHAR(deadline, 'YYYY-MM-DD') AS deadline,
        updated
      `,
      [
        nextName,
        nextDescription,
        nextCategory,
        nextStatus,
        nextProgress,
        nextTasksRemaining,
        nextStartDate,
        nextDeadline,
        req.params.id,
      ]
    )

    return res.status(200).json({
      success: true,
      data: result.rows[0],
    })
  } catch (error) {
    if (['22P02', '22007', '22008', '23514'].includes(error.code)) {
      return res.status(400).json({
        success: false,
        message: 'Invalid project ID or data provided.',
      })
    }

    return res.status(500).json({
      success: false,
      message: 'Failed to update project.',
    })
  }
}

export const deleteProject = async (req, res) => {
  if (!isValidUUID(req.params.id)) {
    return res.status(400).json({
      success: false,
      message: 'Invalid project ID.',
    })
  }

  try {
    const result = await pool.query(
      'DELETE FROM projects WHERE id = $1 RETURNING id',
      [req.params.id]
    )

    if (result.rows.length === 0) {
      return res.status(404).json({
        success: false,
        message: 'Project not found.',
      })
    }

    return res.status(200).json({
      success: true,
      message: 'Project deleted successfully',
    })
  } catch (error) {
    if (error.code === '22P02') {
      return res.status(400).json({
        success: false,
        message: 'Invalid project ID.',
      })
    }

    if (error.code === '23503') {
      return res.status(409).json({
        success: false,
        message: 'Cannot delete project because it still has associated tasks.',
      })
    }

    return res.status(500).json({
      success: false,
      message: 'Failed to delete project.',
    })
  }
}
