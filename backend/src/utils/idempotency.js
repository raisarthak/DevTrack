import crypto from 'node:crypto'

export function parseIdempotencyKey(req) {
  const raw = req.get?.('X-Idempotency-Key') ?? req.headers?.['x-idempotency-key']
  if (raw === undefined) {
    return { present: false, key: null, error: null }
  }

  if (typeof raw !== 'string') {
    return {
      present: true,
      key: null,
      error: 'X-Idempotency-Key must be a non-empty string up to 100 characters.',
    }
  }

  const trimmed = raw.trim()
  if (!trimmed || trimmed.length > 100) {
    return {
      present: true,
      key: null,
      error: 'X-Idempotency-Key must be a non-empty string up to 100 characters.',
    }
  }

  return { present: true, key: trimmed, error: null }
}

export function hashIdempotencyPayload(normalizedPayload) {
  return crypto
    .createHash('sha256')
    .update(JSON.stringify(normalizedPayload))
    .digest('hex')
}
