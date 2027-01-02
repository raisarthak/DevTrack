import { pool } from '../config/db.js'
import { projects } from '../data/projects.js'
import { tasks } from '../data/tasks.js'
import {
  hashIdempotencyPayload,
  parseIdempotencyKey,
} from '../utils/idempotency.js'
import {
  isNonEmptyString,
  isValidDate,
  isValidUUID,
} from '../utils/validation.js'

const VALID_PRIORITIES = ['Low', 'Medium', 'High']
const VALID_STATUSES = ['To Do', 'In Progress', 'Completed']

export const getTasks = async (req, res, next) => {
  try {
    const result = await pool.query(
      `
      SELECT
        t.id,
        t.title,
        t.description,
        t.project_id AS "projectId",
        t.priority,
        t.status,
        TO_CHAR(t.due_date, 'YYYY-MM-DD') AS "dueDate",
        TO_CHAR(t.created_at, 'YYYY-MM-DD') AS "createdAt"
      FROM tasks t
      JOIN projects p ON t.project_id = p.id
      WHERE p.user_id = $1
      ORDER BY t.created_at DESC
    `,
      [req.user.id]
    )

    return res.status(200).json({
      success: true,
      message: 'Tasks fetched successfully.',
      count: result.rows.length,
      data: result.rows,
    })
  } catch (error) {
    return next(error)
  }
}

export const createTask = async (req, res, next) => {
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
      'SELECT id FROM projects WHERE id = $1 AND user_id = $2',
      [projectId, req.user.id]
    )

    if (projectCheck.rows.length === 0) {
      return res.status(400).json({
        success: false,
        message: 'Referenced projectId does not exist.',
      })
    }

    const trimmedTitle = title.trim()
    const trimmedDescription =
      typeof description === 'string' ? description.trim() : ''
    const idempotencyHash = idempotencyKey
      ? hashIdempotencyPayload({
          title: trimmedTitle,
          description: trimmedDescription,
          projectId,
          priority,
          status,
          dueDate,
        })
      : null

    const result = idempotencyKey
      ? await pool.query(
          `
          INSERT INTO tasks (
            title,
            description,
            project_id,
            priority,
            status,
            due_date,
            idempotency_key,
            idempotency_hash
          )
          VALUES ($1, $2, $3, $4, $5, $6, $7, $8)
          ON CONFLICT (project_id, idempotency_key)
          WHERE idempotency_key IS NOT NULL
          DO NOTHING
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
            trimmedTitle,
            trimmedDescription,
            projectId,
            priority,
            status,
            dueDate,
            idempotencyKey,
            idempotencyHash,
          ]
        )
      : await pool.query(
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
            trimmedTitle,
            trimmedDescription,
            projectId,
            priority,
            status,
            dueDate,
          ]
        )

    if (idempotencyKey && result.rows.length === 0) {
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
          TO_CHAR(created_at, 'YYYY-MM-DD') AS "createdAt",
          idempotency_hash AS "idempotencyHash"
        FROM tasks
        WHERE project_id = $1 AND idempotency_key = $2
        `,
        [projectId, idempotencyKey]
      )

      const existing = existingResult.rows[0]
      if (!existing) {
        return res.status(409).json({
          success: false,
          message: 'Idempotency conflict while creating task.',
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

      const { idempotencyHash: _hash, ...taskData } = existing
      return res.status(200).json({
        success: true,
        message: 'Task already created.',
        data: taskData,
      })
    }

    return res.status(201).json({
      success: true,
      message: 'Task created successfully.',
      data: result.rows[0],
    })
  } catch (error) {
    return next(error)
  }
}

export const updateTask = async (req, res, next) => {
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
        t.id,
        t.title,
        t.description,
        t.project_id AS "projectId",
        t.priority,
        t.status,
        TO_CHAR(t.due_date, 'YYYY-MM-DD') AS "dueDate",
        TO_CHAR(t.created_at, 'YYYY-MM-DD') AS "createdAt"
      FROM tasks t
      JOIN projects p ON t.project_id = p.id
      WHERE t.id = $1 AND p.user_id = $2
      `,
      [req.params.id, req.user.id]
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
        'SELECT id FROM projects WHERE id = $1 AND user_id = $2',
        [body.projectId, req.user.id]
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
      message: 'Task updated successfully.',
      data: result.rows[0],
    })
  } catch (error) {
    return next(error)
  }
}

export const deleteTask = async (req, res, next) => {
  if (!isValidUUID(req.params.id)) {
    return res.status(400).json({
      success: false,
      message: 'Invalid task ID.',
    })
  }

  try {
    const result = await pool.query(
      `
      DELETE FROM tasks t
      USING projects p
      WHERE t.id = $1 AND t.project_id = p.id AND p.user_id = $2
      RETURNING t.id
      `,
      [req.params.id, req.user.id]
    )

    if (result.rows.length === 0) {
      return res.status(404).json({
        success: false,
        message: 'Task not found.',
      })
    }

    return res.status(200).json({
      success: true,
      message: 'Task deleted successfully.',
      data: null,
    })
  } catch (error) {
    return next(error)
  }
}
