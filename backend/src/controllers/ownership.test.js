import assert from 'node:assert/strict'
import { afterEach, describe, it, mock } from 'node:test'
import { pool } from '../config/db.js'
import {
  createProject,
  deleteProject,
  getProjects,
  updateProject,
} from './projectsController.js'
import {
  createTask,
  deleteTask,
  getTasks,
  updateTask,
} from './tasksController.js'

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

const USER_A = 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaa1'
const PROJ_1 = '11111111-1111-4111-8111-111111111111'
const TASK_1 = '22222222-2222-4222-8222-222222222222'

describe('user data ownership', () => {
  afterEach(() => {
    mock.restoreAll()
  })

  it('getProjects scopes query to req.user.id', async () => {
    let queriedUserId = null
    mock.method(pool, 'query', async (_sql, params) => {
      queriedUserId = params[0]
      return { rows: [{ id: PROJ_1, name: 'My Project' }] }
    })

    const res = createMockRes()
    await getProjects({ user: { id: USER_A } }, res, mock.fn())

    assert.equal(res.statusCode, 200)
    assert.equal(queriedUserId, USER_A)
    assert.equal(res.body.count, 1)
  })

  it('createProject uses req.user.id and ignores client-supplied user_id', async () => {
    let insertedUserId = null
    mock.method(pool, 'query', async (_sql, params) => {
      insertedUserId = params[0]
      return { rows: [{ id: PROJ_1, name: params[1] }] }
    })

    const res = createMockRes()
    await createProject(
      {
        user: { id: USER_A },
        body: {
          user_id: 'bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb',
          name: 'Owned Project',
          category: 'Backend',
          startDate: '2026-12-29',
          deadline: '2026-12-30',
        },
      },
      res,
      mock.fn()
    )

    assert.equal(res.statusCode, 201)
    assert.equal(insertedUserId, USER_A)
  })

  it('updateProject and deleteProject return 404 when project is not owned by user', async () => {
    mock.method(pool, 'query', async () => ({ rows: [] }))

    const resPatch = createMockRes()
    await updateProject(
      { user: { id: USER_A }, params: { id: PROJ_1 }, body: { progress: 50 } },
      resPatch,
      mock.fn()
    )
    assert.equal(resPatch.statusCode, 404)

    const resDel = createMockRes()
    await deleteProject(
      { user: { id: USER_A }, params: { id: PROJ_1 } },
      resDel,
      mock.fn()
    )
    assert.equal(resDel.statusCode, 404)
  })

  it('getTasks scopes query to projects owned by req.user.id', async () => {
    let queriedUserId = null
    mock.method(pool, 'query', async (_sql, params) => {
      queriedUserId = params[0]
      return { rows: [{ id: TASK_1, title: 'My Task' }] }
    })

    const res = createMockRes()
    await getTasks({ user: { id: USER_A } }, res, mock.fn())

    assert.equal(res.statusCode, 200)
    assert.equal(queriedUserId, USER_A)
  })

  it('createTask rejects referencing another user project with 400', async () => {
    mock.method(pool, 'query', async () => ({ rows: [] }))

    const res = createMockRes()
    await createTask(
      {
        user: { id: USER_A },
        headers: { 'x-idempotency-key': 'op-unowned-task-1' },
        body: {
          title: 'Unauthorized Task',
          projectId: PROJ_1,
          dueDate: '2026-12-30',
        },
      },
      res,
      mock.fn()
    )

    assert.equal(res.statusCode, 400)
    assert.equal(res.body.success, false)
  })

  it('updateTask and deleteTask return 404 when task is not owned by user', async () => {
    mock.method(pool, 'query', async () => ({ rows: [] }))

    const resPatch = createMockRes()
    await updateTask(
      { user: { id: USER_A }, params: { id: TASK_1 }, body: { status: 'Completed' } },
      resPatch,
      mock.fn()
    )
    assert.equal(resPatch.statusCode, 404)

    const resDel = createMockRes()
    await deleteTask(
      { user: { id: USER_A }, params: { id: TASK_1 } },
      resDel,
      mock.fn()
    )
    assert.equal(resDel.statusCode, 404)
  })
})
