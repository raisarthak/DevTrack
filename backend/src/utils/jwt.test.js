import assert from 'node:assert/strict'
import { afterEach, beforeEach, describe, it } from 'node:test'
import jwt from 'jsonwebtoken'
import { signToken, verifyToken } from './jwt.js'

describe('jwt utilities', () => {
  const originalSecret = process.env.JWT_SECRET

  beforeEach(() => {
    process.env.JWT_SECRET = 'test-secret-key-for-unit-tests'
  })

  afterEach(() => {
    if (originalSecret === undefined) {
      delete process.env.JWT_SECRET
    } else {
      process.env.JWT_SECRET = originalSecret
    }
  })

  it('generates a valid JWT containing userId', () => {
    const token = signToken('11111111-1111-4111-8111-111111111111')
    assert.equal(typeof token, 'string')
    const decoded = verifyToken(token)
    assert.equal(decoded.userId, '11111111-1111-4111-8111-111111111111')
    assert.ok(decoded.exp > decoded.iat)
  })

  it('rejects an invalid token', () => {
    assert.throws(() => verifyToken('not-a-jwt-token'))
  })

  it('rejects a tampered token', () => {
    const token = signToken('11111111-1111-4111-8111-111111111111')
    const parts = token.split('.')
    const tampered = `${parts[0]}.${parts[1]}.tamperedSignature`
    assert.throws(() => verifyToken(tampered))
  })

  it('rejects an expired token', () => {
    const expiredToken = jwt.sign(
      { userId: '11111111-1111-4111-8111-111111111111' },
      process.env.JWT_SECRET,
      { expiresIn: -10 }
    )
    assert.throws(() => verifyToken(expiredToken), {
      name: 'TokenExpiredError',
    })
  })

  it('throws a clear error when JWT_SECRET is missing', () => {
    delete process.env.JWT_SECRET
    assert.throws(() => signToken('user-1'), {
      message: 'JWT_SECRET is not configured.',
    })
    assert.throws(() => verifyToken('any.token.here'), {
      message: 'JWT_SECRET is not configured.',
    })
  })
})
