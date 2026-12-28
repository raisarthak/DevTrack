import assert from 'node:assert/strict'
import { afterEach, describe, it, mock } from 'node:test'
import { pool } from '../config/db.js'
import { register } from './authController.js'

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

describe('authController.register', () => {
  afterEach(() => {
    mock.restoreAll()
  })

  it('registers a valid user, normalizes email, hashes password, and omits password_hash', async () => {
    let insertedHash = ''
    let insertedEmail = ''
    let callCount = 0

    mock.method(pool, 'query', async (sql, params) => {
      callCount += 1
      if (callCount === 1) {
        return { rows: [] }
      }
      insertedEmail = params[1]
      insertedHash = params[2]
      return {
        rows: [
          {
            id: '11111111-1111-4111-8111-111111111111',
            name: params[0],
            email: params[1],
            createdAt: '2026-12-28T00:00:00.000Z',
          },
        ],
      }
    })

    const req = {
      body: {
        name: '  Sarthak  ',
        email: '  Sarthak@Example.COM  ',
        password: 'DevTrack123',
      },
    }
    const res = createMockRes()
    const next = mock.fn()

    await register(req, res, next)

    assert.equal(res.statusCode, 201)
    assert.equal(res.body.success, true)
    assert.equal(insertedEmail, 'sarthak@example.com')
    assert.ok(insertedHash.startsWith('$2'))
    assert.notEqual(insertedHash, 'DevTrack123')
    assert.equal(res.body.data.password_hash, undefined)
    assert.equal(next.mock.callCount(), 0)
  })

  it('returns 400 when name, email, or password is missing', async () => {
    for (const body of [
      { email: 'a@b.com', password: 'DevTrack123' },
      { name: 'Sarthak', password: 'DevTrack123' },
      { name: 'Sarthak', email: 'a@b.com' },
    ]) {
      const res = createMockRes()
      await register({ body }, res, mock.fn())
      assert.equal(res.statusCode, 400)
      assert.equal(res.body.success, false)
    }
  })

  it('returns 400 for invalid email format', async () => {
    const res = createMockRes()
    await register(
      { body: { name: 'Sarthak', email: 'not-an-email', password: 'DevTrack123' } },
      res,
      mock.fn()
    )
    assert.equal(res.statusCode, 400)
    assert.equal(res.body.success, false)
  })

  it('returns 400 for weak password (< 8 chars)', async () => {
    const res = createMockRes()
    await register(
      { body: { name: 'Sarthak', email: 'a@b.com', password: 'short' } },
      res,
      mock.fn()
    )
    assert.equal(res.statusCode, 400)
    assert.equal(res.body.success, false)
  })

  it('returns 409 when email already exists', async () => {
    mock.method(pool, 'query', async () => ({ rows: [{ id: 'existing-id' }] }))
    const res = createMockRes()

    await register(
      { body: { name: 'Sarthak', email: 'a@b.com', password: 'DevTrack123' } },
      res,
      mock.fn()
    )

    assert.equal(res.statusCode, 409)
    assert.equal(res.body.success, false)
  })

  it('handles PostgreSQL 23505 unique violation as 409 and forwards unexpected errors', async () => {
    let callCount = 0
    mock.method(pool, 'query', async () => {
      callCount += 1
      if (callCount === 1) return { rows: [] }
      const err = new Error('duplicate key')
      err.code = '23505'
      throw err
    })

    const res409 = createMockRes()
    await register(
      { body: { name: 'Sarthak', email: 'a@b.com', password: 'DevTrack123' } },
      res409,
      mock.fn()
    )
    assert.equal(res409.statusCode, 409)

    mock.restoreAll()
    mock.method(pool, 'query', async () => {
      throw new Error('connection lost')
    })
    const next = mock.fn()
    await register(
      { body: { name: 'Sarthak', email: 'a@b.com', password: 'DevTrack123' } },
      createMockRes(),
      next
    )
    assert.equal(next.mock.callCount(), 1)
  })
})
