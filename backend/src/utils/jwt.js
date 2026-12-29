import jwt from 'jsonwebtoken'

function getJwtSecret() {
  const secret = process.env.JWT_SECRET
  if (!secret) {
    throw new Error('JWT_SECRET is not configured.')
  }
  return secret
}

export function signToken(userId, options = {}) {
  const secret = getJwtSecret()
  return jwt.sign({ userId }, secret, {
    expiresIn: '1h',
    ...options,
  })
}

export function verifyToken(token) {
  const secret = getJwtSecret()
  return jwt.verify(token, secret)
}
