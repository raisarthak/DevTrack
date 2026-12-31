import assert from 'node:assert/strict'
import { afterEach, describe, it, mock } from 'node:test'
import { pool } from '../config/db.js'
import {
  createManualEntry,
  deleteTimeEntry,
  getActiveTimer,
  getAnalyticsReport,
  getDailyReport,
  getTimeEntries,
  getWeeklyReport,
  pauseTimer,
  resumeTimer,
  startTimer,
  stopTimer,
} from './timeEntriesController.js'

function createMockRes() {
  return {
    statusCode: 200,
    body: null,
    status(code) {
      this.statusCode = code
      return this
    },
    json(payload) {
      this.body = payload
      return this
    },
  }
}

const USER_ID = 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaa1'
const PROJ_ID = '11111111-1111-4111-8111-111111111111'
const TASK_ID = '22222222-2222-4222-8222-222222222222'
const ENTRY_ID = '33333333-3333-4333-8333-333333333333'

describe('timeEntriesController', () => {
  afterEach(() => {
    mock.restoreAll()
  })

  it('startTimer creates a Running timer and returns 201', async () => {
    let call = 0
    mock.method(pool, 'query', async () => {
      call += 1
      if (call === 1) return { rows: [{ id: PROJ_ID }] }
      return {
        rows: [{ id: ENTRY_ID, status: 'Running', entryType: 'Timer' }],
      }
    })

    const res = createMockRes()
    await startTimer(
      { user: { id: USER_ID }, body: { projectId: PROJ_ID, description: 'Work' } },
      res,
      mock.fn()
    )

    assert.equal(res.statusCode, 201)
    assert.equal(res.body.data.status, 'Running')
  })

  it('startTimer returns 409 on duplicate active timer (23505)', async () => {
    let call = 0
    mock.method(pool, 'query', async () => {
      call += 1
      if (call === 1) return { rows: [{ id: PROJ_ID }] }
      const err = new Error('duplicate active timer')
      err.code = '23505'
      throw err
    })

    const res = createMockRes()
    await startTimer(
      { user: { id: USER_ID }, body: { projectId: PROJ_ID } },
      res,
      mock.fn()
    )

    assert.equal(res.statusCode, 409)
    assert.equal(res.body.success, false)
  })

  it('startTimer rejects unowned projectId with 400', async () => {
    mock.method(pool, 'query', async () => ({ rows: [] }))

    const res = createMockRes()
    await startTimer(
      { user: { id: USER_ID }, body: { projectId: PROJ_ID } },
      res,
      mock.fn()
    )

    assert.equal(res.statusCode, 400)
  })

  it('pauseTimer pauses a Running timer and returns 409 on invalid transition', async () => {
    mock.method(pool, 'query', async () => ({
      rows: [{ id: ENTRY_ID, status: 'Paused', durationSeconds: 120 }],
    }))
    const resOk = createMockRes()
    await pauseTimer(
      { user: { id: USER_ID }, params: { id: ENTRY_ID } },
      resOk,
      mock.fn()
    )
    assert.equal(resOk.statusCode, 200)
    assert.equal(resOk.body.data.status, 'Paused')

    mock.restoreAll()
    let call = 0
    mock.method(pool, 'query', async () => {
      call += 1
      if (call === 1) return { rows: [] }
      return { rows: [{ id: ENTRY_ID }] }
    })
    const res409 = createMockRes()
    await pauseTimer(
      { user: { id: USER_ID }, params: { id: ENTRY_ID } },
      res409,
      mock.fn()
    )
    assert.equal(res409.statusCode, 409)
  })

  it('resumeTimer resumes a Paused timer and returns 404 when not found', async () => {
    mock.method(pool, 'query', async () => ({
      rows: [{ id: ENTRY_ID, status: 'Running' }],
    }))
    const resOk = createMockRes()
    await resumeTimer(
      { user: { id: USER_ID }, params: { id: ENTRY_ID } },
      resOk,
      mock.fn()
    )
    assert.equal(resOk.statusCode, 200)
    assert.equal(resOk.body.data.status, 'Running')

    mock.restoreAll()
    mock.method(pool, 'query', async () => ({ rows: [] }))
    const res404 = createMockRes()
    await resumeTimer(
      { user: { id: USER_ID }, params: { id: ENTRY_ID } },
      res404,
      mock.fn()
    )
    assert.equal(res404.statusCode, 404)
  })

  it('stopTimer completes Running or Paused timers', async () => {
    mock.method(pool, 'query', async () => ({
      rows: [{ id: ENTRY_ID, status: 'Completed', durationSeconds: 300 }],
    }))
    const res = createMockRes()
    await stopTimer(
      { user: { id: USER_ID }, params: { id: ENTRY_ID } },
      res,
      mock.fn()
    )
    assert.equal(res.statusCode, 200)
    assert.equal(res.body.data.status, 'Completed')
  })

  it('createManualEntry supports exact-time and duration-only modes and rejects invalid inputs', async () => {
    let call = 0
    mock.method(pool, 'query', async () => {
      call += 1
      if (call === 1) return { rows: [{ id: PROJ_ID }] }
      return {
        rows: [{ id: ENTRY_ID, entryType: 'Manual', durationSeconds: 3600 }],
      }
    })

    const resExact = createMockRes()
    await createManualEntry(
      {
        user: { id: USER_ID },
        body: {
          projectId: PROJ_ID,
          workDate: '2026-12-31',
          startedAt: '2026-12-31T09:00:00Z',
          endedAt: '2026-12-31T10:00:00Z',
        },
      },
      resExact,
      mock.fn()
    )
    assert.equal(resExact.statusCode, 201)

    mock.restoreAll()
    call = 0
    mock.method(pool, 'query', async () => {
      call += 1
      if (call === 1) return { rows: [{ id: PROJ_ID }] }
      return {
        rows: [{ id: ENTRY_ID, entryType: 'Manual', durationSeconds: 1800 }],
      }
    })
    const resDur = createMockRes()
    await createManualEntry(
      {
        user: { id: USER_ID },
        body: {
          projectId: PROJ_ID,
          workDate: '2026-12-31',
          durationSeconds: 1800,
        },
      },
      resDur,
      mock.fn()
    )
    assert.equal(resDur.statusCode, 201)

    const resMixed = createMockRes()
    await createManualEntry(
      {
        user: { id: USER_ID },
        body: {
          projectId: PROJ_ID,
          workDate: '2026-12-31',
          startedAt: '2026-12-31T09:00:00Z',
          endedAt: '2026-12-31T10:00:00Z',
          durationSeconds: 1800,
        },
      },
      resMixed,
      mock.fn()
    )
    assert.equal(resMixed.statusCode, 400)
  })

  it('getTimeEntries, getActiveTimer, and reports return user-scoped data', async () => {
    mock.method(pool, 'query', async () => ({ rows: [{ id: ENTRY_ID }] }))

    const resList = createMockRes()
    await getTimeEntries(
      { user: { id: USER_ID }, query: { projectId: PROJ_ID, taskId: TASK_ID } },
      resList,
      mock.fn()
    )
    assert.equal(resList.statusCode, 200)
    assert.equal(resList.body.count, 1)

    const resActive = createMockRes()
    await getActiveTimer({ user: { id: USER_ID } }, resActive, mock.fn())
    assert.equal(resActive.statusCode, 200)

    const resDaily = createMockRes()
    await getDailyReport({ user: { id: USER_ID } }, resDaily, mock.fn())
    assert.equal(resDaily.statusCode, 200)

    const resWeekly = createMockRes()
    await getWeeklyReport({ user: { id: USER_ID } }, resWeekly, mock.fn())
    assert.equal(resWeekly.statusCode, 200)

    const resAnalytics = createMockRes()
    await getAnalyticsReport({ user: { id: USER_ID } }, resAnalytics, mock.fn())
    assert.equal(resAnalytics.statusCode, 200)
    assert.ok(resAnalytics.body.data.summary)
  })

  it('deleteTimeEntry deletes owned entry and returns 404 when missing', async () => {
    mock.method(pool, 'query', async () => ({ rows: [{ id: ENTRY_ID }] }))
    const resOk = createMockRes()
    await deleteTimeEntry(
      { user: { id: USER_ID }, params: { id: ENTRY_ID } },
      resOk,
      mock.fn()
    )
    assert.equal(resOk.statusCode, 200)

    mock.restoreAll()
    mock.method(pool, 'query', async () => ({ rows: [] }))
    const res404 = createMockRes()
    await deleteTimeEntry(
      { user: { id: USER_ID }, params: { id: ENTRY_ID } },
      res404,
      mock.fn()
    )
    assert.equal(res404.statusCode, 404)
  })

  it('stopTimer uses CASE to add elapsed time only when Running, not when Paused', async () => {
    let capturedSql = ''
    let capturedParams = []
    mock.method(pool, 'query', async (sql, params) => {
      capturedSql = sql
      capturedParams = params
      return { rows: [{ id: ENTRY_ID, status: 'Completed' }] }
    })

    const res = createMockRes()
    await stopTimer(
      { user: { id: USER_ID }, params: { id: ENTRY_ID } },
      res,
      mock.fn()
    )

    assert.equal(res.statusCode, 200)
    assert.match(capturedSql, /WHEN status = 'Running' THEN/)
    assert.match(capturedSql, /ELSE duration_seconds/)
    assert.deepEqual(capturedParams, [ENTRY_ID, USER_ID])
  })

  it('createManualEntry rejects incomplete pairs, invalid ISO formats, impossible dates, and invalid durations', async () => {
    const invalidBodies = [
      { projectId: PROJ_ID, workDate: '2026-12-31', startedAt: '2026-12-31T09:00:00Z' },
      { projectId: PROJ_ID, workDate: '2026-12-31', startedAt: '2026-12-31 09:00:00', endedAt: '2026-12-31 10:00:00' },
      { projectId: PROJ_ID, workDate: '2026-12-31', startedAt: '2026-02-30T09:00:00Z', endedAt: '2026-02-30T10:00:00Z' },
      { projectId: PROJ_ID, workDate: '2026-12-31', durationSeconds: 0 },
      { projectId: PROJ_ID, workDate: '2026-12-31', durationSeconds: -10 },
      { projectId: PROJ_ID, workDate: '2026-12-31', durationSeconds: 12.5 },
      { projectId: PROJ_ID, workDate: '2026-12-31', durationSeconds: 'abc' },
    ]

    for (const body of invalidBodies) {
      const res = createMockRes()
      await createManualEntry({ user: { id: USER_ID }, body }, res, mock.fn())
      assert.equal(res.statusCode, 400)
      assert.equal(res.body.success, false)
    }
  })

  it('startTimer rejects invalid project UUID, invalid task UUID, and task from another project', async () => {
    const resBadProj = createMockRes()
    await startTimer(
      { user: { id: USER_ID }, body: { projectId: 'bad-uuid' } },
      resBadProj,
      mock.fn()
    )
    assert.equal(resBadProj.statusCode, 400)

    mock.method(pool, 'query', async () => ({ rows: [{ id: PROJ_ID }] }))
    const resBadTask = createMockRes()
    await startTimer(
      { user: { id: USER_ID }, body: { projectId: PROJ_ID, taskId: 'bad-uuid' } },
      resBadTask,
      mock.fn()
    )
    assert.equal(resBadTask.statusCode, 400)

    mock.restoreAll()
    let call = 0
    mock.method(pool, 'query', async () => {
      call += 1
      if (call === 1) return { rows: [{ id: PROJ_ID }] }
      return { rows: [] }
    })
    const resWrongTask = createMockRes()
    await startTimer(
      { user: { id: USER_ID }, body: { projectId: PROJ_ID, taskId: TASK_ID } },
      resWrongTask,
      mock.fn()
    )
    assert.equal(resWrongTask.statusCode, 400)
  })

  it('getTimeEntries rejects invalid date filters and reversed date ranges', async () => {
    for (const query of [
      { startDate: '2026-02-30' },
      { endDate: 'bad-date' },
      { startDate: '2026-12-31', endDate: '2026-12-01' },
    ]) {
      const res = createMockRes()
      await getTimeEntries({ user: { id: USER_ID }, query }, res, mock.fn())
      assert.equal(res.statusCode, 400)
    }
  })
})
