import assert from 'node:assert/strict'
import { afterEach, describe, it } from 'node:test'
import { pool } from '../config/db.js'
import { hashIdempotencyPayload } from '../utils/idempotency.js'
import { createProject } from './projectsController.js'
import { createTask } from './tasksController.js'

const originalQuery = pool.query.bind(pool)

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

function createMockReq({ userId = 'user-1', body = {}, headers = {} }) {
  const lowerHeaders = Object.fromEntries(
    Object.entries(headers).map(([k, v]) => [k.toLowerCase(), v])
  )
  return {
    user: { id: userId },
    body,
    headers: lowerHeaders,
    get(name) {
      return lowerHeaders[name.toLowerCase()]
    },
  }
}

afterEach(() => {
  pool.query = originalQuery
})

describe('Backend Idempotency (createProject & createTask)', () => {
  const validProjectBody = {
    name: 'DevTrack',
    description: 'App',
    category: 'Web',
    status: 'In Progress',
    progress: 10,
    tasksRemaining: 0,
    startDate: '2027-01-01',
    deadline: '2027-01-10',
  }

  const validTaskBody = {
    title: 'Add Idempotency',
    description: 'Details',
    projectId: '11111111-1111-4111-8111-111111111111',
    priority: 'High',
    status: 'To Do',
    dueDate: '2027-01-05',
  }

  it('first project create with X-Idempotency-Key returns 201', async () => {
    pool.query = async () => ({
      rows: [{ id: 'proj-1', ...validProjectBody }],
    })

    const req = createMockReq({
      body: validProjectBody,
      headers: { 'X-Idempotency-Key': 'op-proj-1' },
    })
    const res = createMockRes()
    await createProject(req, res, () => {})

    assert.equal(res.statusCode, 201)
    assert.equal(res.body.success, true)
    assert.equal(res.body.data.id, 'proj-1')
  })

  it('duplicate project create with same key and payload returns 200 with original record', async () => {
    const expectedHash = hashIdempotencyPayload(validProjectBody)
    let callCount = 0
    pool.query = async () => {
      callCount += 1
      if (callCount === 1) return { rows: [] } // ON CONFLICT DO NOTHING
      return {
        rows: [
          {
            id: 'proj-1',
            ...validProjectBody,
            idempotencyHash: expectedHash,
          },
        ],
      }
    }

    const req = createMockReq({
      body: validProjectBody,
      headers: { 'X-Idempotency-Key': 'op-proj-1' },
    })
    const res = createMockRes()
    await createProject(req, res, () => {})

    assert.equal(res.statusCode, 200)
    assert.equal(res.body.data.id, 'proj-1')
    assert.equal(res.body.data.idempotencyHash, undefined)
  })

  it('project key reused with different payload returns 409 Conflict', async () => {
    const otherHash = hashIdempotencyPayload({
      ...validProjectBody,
      name: 'Different Name',
    })
    let callCount = 0
    pool.query = async () => {
      callCount += 1
      if (callCount === 1) return { rows: [] }
      return {
        rows: [
          {
            id: 'proj-1',
            ...validProjectBody,
            idempotencyHash: otherHash,
          },
        ],
      }
    }

    const req = createMockReq({
      body: validProjectBody,
      headers: { 'X-Idempotency-Key': 'op-proj-1' },
    })
    const res = createMockRes()
    await createProject(req, res, () => {})

    assert.equal(res.statusCode, 409)
    assert.equal(res.body.success, false)
  })

  it('first task create with X-Idempotency-Key returns 201', async () => {
    let callCount = 0
    pool.query = async () => {
      callCount += 1
      if (callCount === 1) return { rows: [{ id: validTaskBody.projectId }] } // project ownership
      return { rows: [{ id: 'task-1', ...validTaskBody }] }
    }

    const req = createMockReq({
      body: validTaskBody,
      headers: { 'X-Idempotency-Key': 'op-task-1' },
    })
    const res = createMockRes()
    await createTask(req, res, () => {})

    assert.equal(res.statusCode, 201)
    assert.equal(res.body.data.id, 'task-1')
  })

  it('duplicate task create with same key and payload returns 200 with original record', async () => {
    const expectedHash = hashIdempotencyPayload(validTaskBody)
    let callCount = 0
    pool.query = async () => {
      callCount += 1
      if (callCount === 1) return { rows: [{ id: validTaskBody.projectId }] }
      if (callCount === 2) return { rows: [] } // ON CONFLICT DO NOTHING
      return {
        rows: [
          {
            id: 'task-1',
            ...validTaskBody,
            idempotencyHash: expectedHash,
          },
        ],
      }
    }

    const req = createMockReq({
      body: validTaskBody,
      headers: { 'X-Idempotency-Key': 'op-task-1' },
    })
    const res = createMockRes()
    await createTask(req, res, () => {})

    assert.equal(res.statusCode, 200)
    assert.equal(res.body.data.id, 'task-1')
  })

  it('task key reused with different payload returns 409 Conflict', async () => {
    const otherHash = hashIdempotencyPayload({
      ...validTaskBody,
      title: 'Other Title',
    })
    let callCount = 0
    pool.query = async () => {
      callCount += 1
      if (callCount === 1) return { rows: [{ id: validTaskBody.projectId }] }
      if (callCount === 2) return { rows: [] }
      return {
        rows: [
          {
            id: 'task-1',
            ...validTaskBody,
            idempotencyHash: otherHash,
          },
        ],
      }
    }

    const req = createMockReq({
      body: validTaskBody,
      headers: { 'X-Idempotency-Key': 'op-task-1' },
    })
    const res = createMockRes()
    await createTask(req, res, () => {})

    assert.equal(res.statusCode, 409)
    assert.equal(res.body.success, false)
  })

  it('concurrent duplicate requests create only one record (201 + 200)', async () => {
    const expectedHash = hashIdempotencyPayload(validProjectBody)
    let inserted = false
    pool.query = async (sql) => {
      if (sql.includes('INSERT INTO projects')) {
        if (!inserted) {
          inserted = true
          return { rows: [{ id: 'proj-concurrent', ...validProjectBody }] }
        }
        return { rows: [] }
      }
      return {
        rows: [
          {
            id: 'proj-concurrent',
            ...validProjectBody,
            idempotencyHash: expectedHash,
          },
        ],
      }
    }

    const req1 = createMockReq({
      body: validProjectBody,
      headers: { 'X-Idempotency-Key': 'op-conc-1' },
    })
    const req2 = createMockReq({
      body: validProjectBody,
      headers: { 'X-Idempotency-Key': 'op-conc-1' },
    })
    const res1 = createMockRes()
    const res2 = createMockRes()

    await Promise.all([
      createProject(req1, res1, () => {}),
      createProject(req2, res2, () => {}),
    ])

    const statuses = [res1.statusCode, res2.statusCode].sort()
    assert.deepEqual(statuses, [200, 201])
    assert.equal(res1.body.data.id, 'proj-concurrent')
    assert.equal(res2.body.data.id, 'proj-concurrent')
  })

  it('missing idempotency key preserves existing 201 behavior', async () => {
    pool.query = async () => ({
      rows: [{ id: 'proj-no-key', ...validProjectBody }],
    })

    const req = createMockReq({ body: validProjectBody })
    const res = createMockRes()
    await createProject(req, res, () => {})

    assert.equal(res.statusCode, 201)
    assert.equal(res.body.data.id, 'proj-no-key')
  })

  it('missing idempotency key on task create preserves existing 201 behavior', async () => {
    let callCount = 0
    pool.query = async () => {
      callCount += 1
      if (callCount === 1) return { rows: [{ id: validTaskBody.projectId }] }
      return { rows: [{ id: 'task-no-key', ...validTaskBody }] }
    }

    const req = createMockReq({ body: validTaskBody })
    const res = createMockRes()
    await createTask(req, res, () => {})

    assert.equal(res.statusCode, 201)
    assert.equal(res.body.success, true)
    assert.equal(res.body.data.id, 'task-no-key')
  })

  it('rejects empty and oversized (>100 chars) X-Idempotency-Key with 400', async () => {
    const emptyReq = createMockReq({
      body: validProjectBody,
      headers: { 'X-Idempotency-Key': '   ' },
    })
    const emptyRes = createMockRes()
    await createProject(emptyReq, emptyRes, () => {})
    assert.equal(emptyRes.statusCode, 400)

    const longReq = createMockReq({
      body: validTaskBody,
      headers: { 'X-Idempotency-Key': 'a'.repeat(101) },
    })
    const longRes = createMockRes()
    await createTask(longReq, longRes, () => {})
    assert.equal(longRes.statusCode, 400)
  })
})
