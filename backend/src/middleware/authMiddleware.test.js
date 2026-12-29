import assert from 'node:assert/strict'
import { afterEach, beforeEach, describe, it, mock } from 'node:test'
import jwt from 'jsonwebtoken'
import { signToken } from '../utils/jwt.js'
import { authenticate } from './authMiddleware.js'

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

describe('authMiddleware.authenticate', () => {
  const originalSecret = process.env.JWT_SECRET

  beforeEach(() => {
    process.env.JWT_SECRET = 'test-middleware-secret'
  })

  afterEach(() => {
    if (originalSecret === undefined) {
      delete process.env.JWT_SECRET
    } else {
      process.env.JWT_SECRET = originalSecret
    }
  })

  it('sets req.user and calls next() for a valid Bearer token', () => {
    const token = signToken('11111111-1111-4111-8111-111111111111')
    const req = { headers: { authorization: `Bearer ${token}` } }
    const res = createMockRes()
    const next = mock.fn()

    authenticate(req, res, next)

    assert.deepEqual(req.user, { id: '11111111-1111-4111-8111-111111111111' })
    assert.equal(next.mock.callCount(), 1)
  })

  it('returns 401 when Authorization header is missing', () => {
    const req = { headers: {} }
    const res = createMockRes()
    const next = mock.fn()

    authenticate(req, res, next)

    assert.equal(res.statusCode, 401)
    assert.equal(res.body.success, false)
    assert.equal(next.mock.callCount(), 0)
  })

  it('returns 401 for empty Bearer token or malformed header', () => {
    for (const authHeader of ['Bearer ', 'Basic abc123', 'InvalidToken']) {
      const req = { headers: { authorization: authHeader } }
      const res = createMockRes()
      const next = mock.fn()

      authenticate(req, res, next)

      assert.equal(res.statusCode, 401)
      assert.equal(res.body.success, false)
      assert.equal(next.mock.callCount(), 0)
    }
  })

  it('returns 401 for invalid, tampered, or expired JWTs', () => {
    const validToken = signToken('11111111-1111-4111-8111-111111111111')
    const parts = validToken.split('.')
    const tampered = `${parts[0]}.${parts[1]}.badSig`
    const expired = jwt.sign(
      { userId: '11111111-1111-4111-8111-111111111111' },
      process.env.JWT_SECRET,
      { expiresIn: -5 }
    )

    for (const token of ['not-a-jwt', tampered, expired]) {
      const req = { headers: { authorization: `Bearer ${token}` } }
      const res = createMockRes()
      const next = mock.fn()

      authenticate(req, res, next)

      assert.equal(res.statusCode, 401)
      assert.equal(res.body.success, false)
      assert.equal(next.mock.callCount(), 0)
    }
  })
})
