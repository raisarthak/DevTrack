import { pool } from '../config/db.js'
import { isValidDate, isValidUUID } from '../utils/validation.js'

const ISO_TIMESTAMP_REGEX =
  /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}(?:\.\d+)?(?:Z|[+-]\d{2}:\d{2})$/

function isValidISOTimestamp(value) {
  if (typeof value !== 'string' || !ISO_TIMESTAMP_REGEX.test(value)) {
    return false
  }
  return (
    isValidDate(value.slice(0, 10)) && !Number.isNaN(Date.parse(value))
  )
}

const ENTRY_SELECT = `
  id,
  user_id AS "userId",
  project_id AS "projectId",
  task_id AS "taskId",
  description,
  entry_type AS "entryType",
  TO_CHAR(work_date, 'YYYY-MM-DD') AS "workDate",
  started_at AS "startedAt",
  ended_at AS "endedAt",
  duration_seconds AS "durationSeconds",
  status,
  last_resumed_at AS "lastResumedAt",
  paused_at AS "pausedAt",
  created_at AS "createdAt"
`

async function verifyProjectAndTaskOwnership(userId, projectId, taskId) {
  if (!isValidUUID(String(projectId || ''))) {
    return { error: 'projectId must be a valid UUID.' }
  }

  const projectCheck = await pool.query(
    'SELECT id FROM projects WHERE id = $1 AND user_id = $2',
    [projectId, userId]
  )

  if (projectCheck.rows.length === 0) {
    return { error: 'Referenced projectId does not exist.' }
  }

  if (taskId !== undefined && taskId !== null && taskId !== '') {
    if (!isValidUUID(String(taskId))) {
      return { error: 'taskId must be a valid UUID.' }
    }

    const taskCheck = await pool.query(
      'SELECT id FROM tasks WHERE id = $1 AND project_id = $2',
      [taskId, projectId]
    )

    if (taskCheck.rows.length === 0) {
      return { error: 'Referenced taskId does not belong to this project.' }
    }
  }

  return { error: null }
}

async function resolveTransitionFailure(id, userId, res, invalidMessage) {
  const existing = await pool.query(
    'SELECT id FROM time_entries WHERE id = $1 AND user_id = $2',
    [id, userId]
  )

  if (existing.rows.length === 0) {
    return res.status(404).json({
      success: false,
      message: 'Time entry not found.',
      data: null,
    })
  }

  return res.status(409).json({
    success: false,
    message: invalidMessage,
    data: null,
  })
}

export const getTimeEntries = async (req, res, next) => {
  const { projectId, taskId, startDate, endDate } = req.query

  if (projectId && !isValidUUID(String(projectId))) {
    return res.status(400).json({
      success: false,
      message: 'projectId must be a valid UUID.',
      data: null,
    })
  }

  if (taskId && !isValidUUID(String(taskId))) {
    return res.status(400).json({
      success: false,
      message: 'taskId must be a valid UUID.',
      data: null,
    })
  }

  if (startDate && !isValidDate(String(startDate))) {
    return res.status(400).json({
      success: false,
      message: 'startDate must be a valid YYYY-MM-DD date.',
      data: null,
    })
  }

  if (endDate && !isValidDate(String(endDate))) {
    return res.status(400).json({
      success: false,
      message: 'endDate must be a valid YYYY-MM-DD date.',
      data: null,
    })
  }

  if (startDate && endDate && String(endDate) < String(startDate)) {
    return res.status(400).json({
      success: false,
      message: 'endDate cannot be earlier than startDate.',
      data: null,
    })
  }

  const conditions = ['te.user_id = $1']
  const values = [req.user.id]

  if (projectId) {
    values.push(projectId)
    conditions.push(`te.project_id = $${values.length}`)
  }

  if (taskId) {
    values.push(taskId)
    conditions.push(`te.task_id = $${values.length}`)
  }

  if (startDate) {
    values.push(startDate)
    conditions.push(`te.work_date >= $${values.length}`)
  }

  if (endDate) {
    values.push(endDate)
    conditions.push(`te.work_date <= $${values.length}`)
  }

  try {
    const result = await pool.query(
      `
      SELECT
        te.id,
        te.user_id AS "userId",
        te.project_id AS "projectId",
        p.name AS "projectName",
        te.task_id AS "taskId",
        t.title AS "taskTitle",
        te.description,
        te.entry_type AS "entryType",
        TO_CHAR(te.work_date, 'YYYY-MM-DD') AS "workDate",
        te.started_at AS "startedAt",
        te.ended_at AS "endedAt",
        te.duration_seconds AS "durationSeconds",
        te.status,
        te.last_resumed_at AS "lastResumedAt",
        te.paused_at AS "pausedAt",
        te.created_at AS "createdAt"
      FROM time_entries te
      JOIN projects p ON te.project_id = p.id
      LEFT JOIN tasks t ON te.task_id = t.id
      WHERE ${conditions.join(' AND ')}
      ORDER BY te.work_date DESC, te.created_at DESC
      `,
      values
    )

    return res.status(200).json({
      success: true,
      message: 'Time entries fetched successfully.',
      count: result.rows.length,
      data: result.rows,
    })
  } catch (error) {
    return next(error)
  }
}

export const getActiveTimer = async (req, res, next) => {
  try {
    const result = await pool.query(
      `
      SELECT
        ${ENTRY_SELECT}
      FROM time_entries
      WHERE user_id = $1 AND status IN ('Running', 'Paused')
      LIMIT 1
      `,
      [req.user.id]
    )

    return res.status(200).json({
      success: true,
      message: 'Active timer fetched successfully.',
      data: result.rows[0] || null,
    })
  } catch (error) {
    return next(error)
  }
}

export const startTimer = async (req, res, next) => {
  const { projectId, taskId = null, description = '' } = req.body

  try {
    const { error } = await verifyProjectAndTaskOwnership(
      req.user.id,
      projectId,
      taskId
    )
    if (error) {
      return res.status(400).json({
        success: false,
        message: error,
        data: null,
      })
    }

    const normalizedTaskId =
      taskId !== undefined && taskId !== null && taskId !== '' ? taskId : null

    const result = await pool.query(
      `
      INSERT INTO time_entries (
        user_id,
        project_id,
        task_id,
        description,
        entry_type,
        work_date,
        started_at,
        last_resumed_at,
        status,
        duration_seconds
      )
      VALUES (
        $1, $2, $3, $4,
        'Timer',
        CURRENT_DATE,
        CURRENT_TIMESTAMP,
        CURRENT_TIMESTAMP,
        'Running',
        0
      )
      RETURNING ${ENTRY_SELECT}
      `,
      [
        req.user.id,
        projectId,
        normalizedTaskId,
        typeof description === 'string' ? description.trim() : '',
      ]
    )

    return res.status(201).json({
      success: true,
      message: 'Timer started successfully.',
      data: result.rows[0],
    })
  } catch (error) {
    if (error.code === '23505') {
      return res.status(409).json({
        success: false,
        message: 'You already have an active timer.',
        data: null,
      })
    }
    return next(error)
  }
}

export const pauseTimer = async (req, res, next) => {
  if (!isValidUUID(req.params.id)) {
    return res.status(400).json({
      success: false,
      message: 'Invalid time entry ID.',
      data: null,
    })
  }

  try {
    const result = await pool.query(
      `
      UPDATE time_entries
      SET
        status = 'Paused',
        duration_seconds = duration_seconds + GREATEST(
          0,
          FLOOR(EXTRACT(EPOCH FROM (CURRENT_TIMESTAMP - last_resumed_at)))::int
        ),
        last_resumed_at = NULL,
        paused_at = CURRENT_TIMESTAMP
      WHERE id = $1
        AND user_id = $2
        AND entry_type = 'Timer'
        AND status = 'Running'
      RETURNING ${ENTRY_SELECT}
      `,
      [req.params.id, req.user.id]
    )

    if (result.rows.length === 0) {
      return resolveTransitionFailure(
        req.params.id,
        req.user.id,
        res,
        'Only a running timer can be paused.'
      )
    }

    return res.status(200).json({
      success: true,
      message: 'Timer paused successfully.',
      data: result.rows[0],
    })
  } catch (error) {
    return next(error)
  }
}

export const resumeTimer = async (req, res, next) => {
  if (!isValidUUID(req.params.id)) {
    return res.status(400).json({
      success: false,
      message: 'Invalid time entry ID.',
      data: null,
    })
  }

  try {
    const result = await pool.query(
      `
      UPDATE time_entries
      SET
        status = 'Running',
        last_resumed_at = CURRENT_TIMESTAMP,
        paused_at = NULL
      WHERE id = $1
        AND user_id = $2
        AND entry_type = 'Timer'
        AND status = 'Paused'
      RETURNING ${ENTRY_SELECT}
      `,
      [req.params.id, req.user.id]
    )

    if (result.rows.length === 0) {
      return resolveTransitionFailure(
        req.params.id,
        req.user.id,
        res,
        'Only a paused timer can be resumed.'
      )
    }

    return res.status(200).json({
      success: true,
      message: 'Timer resumed successfully.',
      data: result.rows[0],
    })
  } catch (error) {
    return next(error)
  }
}

export const stopTimer = async (req, res, next) => {
  if (!isValidUUID(req.params.id)) {
    return res.status(400).json({
      success: false,
      message: 'Invalid time entry ID.',
      data: null,
    })
  }

  try {
    const result = await pool.query(
      `
      UPDATE time_entries
      SET
        duration_seconds = CASE
          WHEN status = 'Running' THEN
            duration_seconds + GREATEST(
              0,
              FLOOR(EXTRACT(EPOCH FROM (CURRENT_TIMESTAMP - last_resumed_at)))::int
            )
          ELSE duration_seconds
        END,
        status = 'Completed',
        ended_at = CURRENT_TIMESTAMP,
        last_resumed_at = NULL,
        paused_at = NULL
      WHERE id = $1
        AND user_id = $2
        AND entry_type = 'Timer'
        AND status IN ('Running', 'Paused')
      RETURNING ${ENTRY_SELECT}
      `,
      [req.params.id, req.user.id]
    )

    if (result.rows.length === 0) {
      return resolveTransitionFailure(
        req.params.id,
        req.user.id,
        res,
        'Only a running or paused timer can be stopped.'
      )
    }

    return res.status(200).json({
      success: true,
      message: 'Timer stopped successfully.',
      data: result.rows[0],
    })
  } catch (error) {
    return next(error)
  }
}

export const createManualEntry = async (req, res, next) => {
  const {
    projectId,
    taskId = null,
    description = '',
    workDate,
    startedAt,
    endedAt,
    durationSeconds,
  } = req.body

  if (!workDate || !isValidDate(String(workDate))) {
    return res.status(400).json({
      success: false,
      message: 'workDate must be a valid YYYY-MM-DD date.',
      data: null,
    })
  }

  const hasStartedAt = startedAt !== undefined && startedAt !== null && startedAt !== ''
  const hasEndedAt = endedAt !== undefined && endedAt !== null && endedAt !== ''
  const hasDuration =
    durationSeconds !== undefined && durationSeconds !== null && durationSeconds !== ''

  if ((hasStartedAt || hasEndedAt) && hasDuration) {
    return res.status(400).json({
      success: false,
      message: 'Provide either startedAt/endedAt or durationSeconds, not both.',
      data: null,
    })
  }

  if (hasStartedAt !== hasEndedAt) {
    return res.status(400).json({
      success: false,
      message: 'Both startedAt and endedAt are required for exact-time entries.',
      data: null,
    })
  }

  if (!hasStartedAt && !hasDuration) {
    return res.status(400).json({
      success: false,
      message: 'Provide either startedAt/endedAt or durationSeconds.',
      data: null,
    })
  }

  let computedDuration = 0
  let finalStartedAt = null
  let finalEndedAt = null

  if (hasStartedAt) {
    if (!isValidISOTimestamp(startedAt) || !isValidISOTimestamp(endedAt)) {
      return res.status(400).json({
        success: false,
        message:
          'startedAt and endedAt must be valid ISO-8601 timestamps with timezone.',
        data: null,
      })
    }
    const startMs = Date.parse(startedAt)
    const endMs = Date.parse(endedAt)
    if (endMs <= startMs) {
      return res.status(400).json({
        success: false,
        message: 'endedAt must be a valid timestamp later than startedAt.',
        data: null,
      })
    }
    computedDuration = Math.floor((endMs - startMs) / 1000)
    finalStartedAt = new Date(startMs).toISOString()
    finalEndedAt = new Date(endMs).toISOString()
  } else {
    const parsedDuration = Number(durationSeconds)
    if (!Number.isInteger(parsedDuration) || parsedDuration <= 0) {
      return res.status(400).json({
        success: false,
        message: 'durationSeconds must be a positive integer.',
        data: null,
      })
    }
    computedDuration = parsedDuration
  }

  try {
    const { error } = await verifyProjectAndTaskOwnership(
      req.user.id,
      projectId,
      taskId
    )
    if (error) {
      return res.status(400).json({
        success: false,
        message: error,
        data: null,
      })
    }

    const normalizedTaskId =
      taskId !== undefined && taskId !== null && taskId !== '' ? taskId : null

    const result = await pool.query(
      `
      INSERT INTO time_entries (
        user_id,
        project_id,
        task_id,
        description,
        entry_type,
        work_date,
        started_at,
        ended_at,
        duration_seconds,
        status
      )
      VALUES ($1, $2, $3, $4, 'Manual', $5, $6, $7, $8, 'Completed')
      RETURNING ${ENTRY_SELECT}
      `,
      [
        req.user.id,
        projectId,
        normalizedTaskId,
        typeof description === 'string' ? description.trim() : '',
        workDate,
        finalStartedAt,
        finalEndedAt,
        computedDuration,
      ]
    )

    return res.status(201).json({
      success: true,
      message: 'Manual time entry created successfully.',
      data: result.rows[0],
    })
  } catch (error) {
    return next(error)
  }
}

export const getDailyReport = async (req, res, next) => {
  try {
    const result = await pool.query(
      `
      SELECT
        TO_CHAR(work_date, 'YYYY-MM-DD') AS "workDate",
        COUNT(*)::int AS "entryCount",
        COALESCE(SUM(duration_seconds), 0)::int AS "totalSeconds"
      FROM time_entries
      WHERE user_id = $1 AND status = 'Completed'
      GROUP BY work_date
      ORDER BY work_date DESC
      `,
      [req.user.id]
    )

    return res.status(200).json({
      success: true,
      message: 'Daily report fetched successfully.',
      data: result.rows,
    })
  } catch (error) {
    return next(error)
  }
}

export const getWeeklyReport = async (req, res, next) => {
  try {
    const result = await pool.query(
      `
      SELECT
        TO_CHAR(DATE_TRUNC('week', work_date), 'YYYY-MM-DD') AS "weekStart",
        COUNT(*)::int AS "entryCount",
        COALESCE(SUM(duration_seconds), 0)::int AS "totalSeconds"
      FROM time_entries
      WHERE user_id = $1 AND status = 'Completed'
      GROUP BY DATE_TRUNC('week', work_date)
      ORDER BY DATE_TRUNC('week', work_date) DESC
      `,
      [req.user.id]
    )

    return res.status(200).json({
      success: true,
      message: 'Weekly report fetched successfully.',
      data: result.rows,
    })
  } catch (error) {
    return next(error)
  }
}

export const getAnalyticsReport = async (req, res, next) => {
  try {
    const [totalsResult, byProjectResult, byTaskResult] = await Promise.all([
      pool.query(
        `
        SELECT
          COUNT(*)::int AS "totalEntries",
          COALESCE(SUM(duration_seconds), 0)::int AS "totalSeconds"
        FROM time_entries
        WHERE user_id = $1 AND status = 'Completed'
        `,
        [req.user.id]
      ),
      pool.query(
        `
        SELECT
          p.id AS "projectId",
          p.name AS "projectName",
          COUNT(*)::int AS "entryCount",
          COALESCE(SUM(te.duration_seconds), 0)::int AS "totalSeconds"
        FROM time_entries te
        JOIN projects p ON te.project_id = p.id
        WHERE te.user_id = $1 AND te.status = 'Completed'
        GROUP BY p.id, p.name
        ORDER BY "totalSeconds" DESC
        `,
        [req.user.id]
      ),
      pool.query(
        `
        SELECT
          t.id AS "taskId",
          t.title AS "taskTitle",
          COUNT(*)::int AS "entryCount",
          COALESCE(SUM(te.duration_seconds), 0)::int AS "totalSeconds"
        FROM time_entries te
        JOIN tasks t ON te.task_id = t.id
        WHERE te.user_id = $1 AND te.status = 'Completed'
        GROUP BY t.id, t.title
        ORDER BY "totalSeconds" DESC
        `,
        [req.user.id]
      ),
    ])

    return res.status(200).json({
      success: true,
      message: 'Analytics report fetched successfully.',
      data: {
        summary: totalsResult.rows[0] || { totalEntries: 0, totalSeconds: 0 },
        byProject: byProjectResult.rows,
        byTask: byTaskResult.rows,
      },
    })
  } catch (error) {
    return next(error)
  }
}

export const deleteTimeEntry = async (req, res, next) => {
  if (!isValidUUID(req.params.id)) {
    return res.status(400).json({
      success: false,
      message: 'Invalid time entry ID.',
      data: null,
    })
  }

  try {
    const result = await pool.query(
      'DELETE FROM time_entries WHERE id = $1 AND user_id = $2 RETURNING id',
      [req.params.id, req.user.id]
    )

    if (result.rows.length === 0) {
      return res.status(404).json({
        success: false,
        message: 'Time entry not found.',
        data: null,
      })
    }

    return res.status(200).json({
      success: true,
      message: 'Time entry deleted successfully.',
      data: null,
    })
  } catch (error) {
    return next(error)
  }
}
