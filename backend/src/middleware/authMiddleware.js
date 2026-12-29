import { verifyToken } from '../utils/jwt.js'

export function authenticate(req, res, next) {
  const authHeader = req.headers?.authorization

  if (!authHeader || typeof authHeader !== 'string' || !authHeader.startsWith('Bearer ')) {
    return res.status(401).json({
      success: false,
      message: 'Authentication required.',
      data: null,
    })
  }

  const token = authHeader.slice(7).trim()
  if (!token) {
    return res.status(401).json({
      success: false,
      message: 'Authentication required.',
      data: null,
    })
  }

  try {
    const decoded = verifyToken(token)
    if (!decoded?.userId) {
      return res.status(401).json({
        success: false,
        message: 'Invalid or expired token.',
        data: null,
      })
    }

    req.user = { id: decoded.userId }
    return next()
  } catch {
    return res.status(401).json({
      success: false,
      message: 'Invalid or expired token.',
      data: null,
    })
  }
}
