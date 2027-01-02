import { pool } from '../config/db.js'
import { projects } from '../data/projects.js'
import {
  hashIdempotencyPayload,
  parseIdempotencyKey,
} from '../utils/idempotency.js'
import {
  isNonEmptyString,
  isValidDate,
  isValidUUID,
} from '../utils/validation.js'

export const getProjects = async (req, res, next) => {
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
      WHERE user_id = $1
      ORDER BY updated DESC
    `,
      [req.user.id]
    )

    return res.status(200).json({
      success: true,
      message: 'Projects fetched successfully.',
      count: result.rows.length,
      data: result.rows,
    })
  } catch (error) {
    return next(error)
  }
}

const VALID_STATUSES = ['In Progress', 'Completed', 'On Hold']

export const createProject = async (req, res, next) => {
  const { key: idempotencyKey, error: idempotencyError } =
    parseIdempotencyKey(req)
  if (idempotencyError) {
    return res.status(400).json({
      success: false,
      message: idempotencyError,
      data: null,
    })
  }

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

  const trimmedName = name.trim()
  const trimmedDescription =
    typeof description === 'string' ? description.trim() : ''
  const trimmedCategory = category.trim()
  const normalizedTasksRemaining =
    typeof tasksRemaining === 'number' ? tasksRemaining : 0

  const idempotencyHash = idempotencyKey
    ? hashIdempotencyPayload({
        name: trimmedName,
        description: trimmedDescription,
        category: trimmedCategory,
        status,
        progress: parsedProgress,
        tasksRemaining: normalizedTasksRemaining,
        startDate,
        deadline,
      })
    : null

  const values = [
    req.user.id,
    trimmedName,
    trimmedDescription,
    trimmedCategory,
    status,
    parsedProgress,
    normalizedTasksRemaining,
    startDate,
    deadline,
  ]

  try {
    const result = idempotencyKey
      ? await pool.query(
          `
          INSERT INTO projects (
            user_id,
            name,
            description,
            category,
            status,
            progress,
            tasks_remaining,
            start_date,
            deadline,
            idempotency_key,
            idempotency_hash
          )
          VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11)
          ON CONFLICT (user_id, idempotency_key)
          WHERE idempotency_key IS NOT NULL
          DO NOTHING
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
          [...values, idempotencyKey, idempotencyHash]
        )
      : await pool.query(
          `
          INSERT INTO projects (
            user_id,
            name,
            description,
            category,
            status,
            progress,
            tasks_remaining,
            start_date,
            deadline
          )
          VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9)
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

    if (idempotencyKey && result.rows.length === 0) {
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
          updated,
          idempotency_hash AS "idempotencyHash"
        FROM projects
        WHERE user_id = $1 AND idempotency_key = $2
        `,
        [req.user.id, idempotencyKey]
      )

      const existing = existingResult.rows[0]
      if (!existing) {
        return res.status(409).json({
          success: false,
          message: 'Idempotency conflict while creating project.',
          data: null,
        })
      }

      if (existing.idempotencyHash !== idempotencyHash) {
        return res.status(409).json({
          success: false,
          message: 'Idempotency key already used with a different payload.',
          data: null,
        })
      }

      const { idempotencyHash: _hash, ...projectData } = existing
      return res.status(200).json({
        success: true,
        message: 'Project already created.',
        data: projectData,
      })
    }

    return res.status(201).json({
      success: true,
      message: 'Project created successfully.',
      data: result.rows[0],
    })
  } catch (error) {
    return next(error)
  }
}

export const updateProject = async (req, res, next) => {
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
      WHERE id = $1 AND user_id = $2
      `,
      [req.params.id, req.user.id]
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
      WHERE id = $9 AND user_id = $10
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
        req.user.id,
      ]
    )

    return res.status(200).json({
      success: true,
      message: 'Project updated successfully.',
      data: result.rows[0],
    })
  } catch (error) {
    return next(error)
  }
}

export const deleteProject = async (req, res, next) => {
  if (!isValidUUID(req.params.id)) {
    return res.status(400).json({
      success: false,
      message: 'Invalid project ID.',
    })
  }

  try {
    const result = await pool.query(
      'DELETE FROM projects WHERE id = $1 AND user_id = $2 RETURNING id',
      [req.params.id, req.user.id]
    )

    if (result.rows.length === 0) {
      return res.status(404).json({
        success: false,
        message: 'Project not found.',
      })
    }

    return res.status(200).json({
      success: true,
      message: 'Project deleted successfully.',
      data: null,
    })
  } catch (error) {
    if (error.code === '23503') {
      return res.status(409).json({
        success: false,
        message: 'Cannot delete project because it still has associated tasks.',
        data: null,
      })
    }

    return next(error)
  }
}
