import assert from 'node:assert/strict'
import { afterEach, describe, it, mock } from 'node:test'
import { pool } from '../config/db.js'
import { verifyToken } from '../utils/jwt.js'
import { hashPassword } from '../utils/password.js'
import { login, register } from './authController.js'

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

describe('authController.login', () => {
  const originalSecret = process.env.JWT_SECRET

  afterEach(() => {
    mock.restoreAll()
    if (originalSecret === undefined) {
      delete process.env.JWT_SECRET
    } else {
      process.env.JWT_SECRET = originalSecret
    }
  })

  it('logs in a valid user, returns JWT with userId, and omits password_hash', async () => {
    process.env.JWT_SECRET = 'test-login-secret'
    const passwordHash = await hashPassword('DevTrack123')

    mock.method(pool, 'query', async () => ({
      rows: [
        {
          id: '11111111-1111-4111-8111-111111111111',
          name: 'Sarthak',
          email: 'sarthak@example.com',
          password_hash: passwordHash,
          createdAt: '2026-12-29T00:00:00.000Z',
        },
      ],
    }))

    const res = createMockRes()
    await login(
      { body: { email: '  Sarthak@Example.COM ', password: 'DevTrack123' } },
      res,
      mock.fn()
    )

    assert.equal(res.statusCode, 200)
    assert.equal(res.body.success, true)
    assert.equal(res.body.data.user.email, 'sarthak@example.com')
    assert.equal(res.body.data.user.password_hash, undefined)
    const decoded = verifyToken(res.body.data.token)
    assert.equal(decoded.userId, '11111111-1111-4111-8111-111111111111')
  })

  it('returns generic 401 for unknown email or incorrect password', async () => {
    mock.method(pool, 'query', async () => ({ rows: [] }))
    const res1 = createMockRes()
    await login(
      { body: { email: 'unknown@example.com', password: 'DevTrack123' } },
      res1,
      mock.fn()
    )
    assert.equal(res1.statusCode, 401)
    assert.equal(res1.body.message, 'Invalid email or password.')

    mock.restoreAll()
    const passwordHash = await hashPassword('DevTrack123')
    mock.method(pool, 'query', async () => ({
      rows: [
        {
          id: '11111111-1111-4111-8111-111111111111',
          name: 'Sarthak',
          email: 'sarthak@example.com',
          password_hash: passwordHash,
        },
      ],
    }))
    const res2 = createMockRes()
    await login(
      { body: { email: 'sarthak@example.com', password: 'WrongPassword' } },
      res2,
      mock.fn()
    )
    assert.equal(res2.statusCode, 401)
    assert.equal(res2.body.message, 'Invalid email or password.')
  })

  it('returns 400 for missing or invalid email/password', async () => {
    for (const body of [
      { password: 'DevTrack123' },
      { email: 'a@b.com' },
      { email: 123, password: 'DevTrack123' },
      { email: 'bad-email', password: 'DevTrack123' },
    ]) {
      const res = createMockRes()
      await login({ body }, res, mock.fn())
      assert.equal(res.statusCode, 400)
      assert.equal(res.body.success, false)
    }
  })

  it('forwards unexpected database errors to next()', async () => {
    mock.method(pool, 'query', async () => {
      throw new Error('DB down')
    })
    const next = mock.fn()
    await login(
      { body: { email: 'a@b.com', password: 'DevTrack123' } },
      createMockRes(),
      next
    )
    assert.equal(next.mock.callCount(), 1)
  })
})
