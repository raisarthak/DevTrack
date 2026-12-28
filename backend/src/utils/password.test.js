import assert from 'node:assert/strict'
import { describe, it } from 'node:test'
import { comparePassword, hashPassword } from './password.js'

describe('password utilities', () => {
  it('returns a hash different from the original password', async () => {
    const plain = 'SecurePass123!'
    const hash = await hashPassword(plain)
    assert.notEqual(hash, plain)
    assert.ok(hash.length > 20)
  })

  it('verifies the correct password successfully', async () => {
    const plain = 'SecurePass123!'
    const hash = await hashPassword(plain)
    const isMatch = await comparePassword(plain, hash)
    assert.equal(isMatch, true)
  })

  it('fails verification for an incorrect password', async () => {
    const hash = await hashPassword('SecurePass123!')
    const isMatch = await comparePassword('WrongPass456!', hash)
    assert.equal(isMatch, false)
  })

  it('produces different hashes for the same password due to random salts', async () => {
    const plain = 'SecurePass123!'
    const hash1 = await hashPassword(plain)
    const hash2 = await hashPassword(plain)
    assert.notEqual(hash1, hash2)
  })
})
