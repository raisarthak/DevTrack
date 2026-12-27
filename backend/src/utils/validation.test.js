import assert from 'node:assert/strict'
import { describe, it } from 'node:test'
import {
  isNonEmptyString,
  isValidDate,
  isValidUUID,
} from './validation.js'

describe('validation utilities', () => {
  it('validates UUID strings correctly', () => {
    assert.equal(isValidUUID('11111111-1111-4111-8111-111111111111'), true)
    assert.equal(isValidUUID('not-a-uuid'), false)
    assert.equal(isValidUUID(123), false)
  })

  it('validates non-empty strings correctly', () => {
    assert.equal(isNonEmptyString('DevTrack'), true)
    assert.equal(isNonEmptyString('   '), false)
    assert.equal(isNonEmptyString(null), false)
  })

  it('validates YYYY-MM-DD calendar dates correctly', () => {
    assert.equal(isValidDate('2026-12-27'), true)
    assert.equal(isValidDate('2026-02-30'), false)
    assert.equal(isValidDate('27-12-2026'), false)
  })
})
