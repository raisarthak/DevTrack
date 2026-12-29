import { pool } from '../config/db.js'
import { signToken } from '../utils/jwt.js'
import { comparePassword, hashPassword } from '../utils/password.js'
import { isNonEmptyString } from '../utils/validation.js'

const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]+$/

export const register = async (req, res, next) => {
  const { name, email, password } = req.body

  if (!isNonEmptyString(name) || !isNonEmptyString(email) || typeof password !== 'string') {
    return res.status(400).json({
      success: false,
      message: 'Name, email, and password are required.',
      data: null,
    })
  }

  const trimmedName = name.trim()
  if (trimmedName.length > 100) {
    return res.status(400).json({
      success: false,
      message: 'Name must not exceed 100 characters.',
      data: null,
    })
  }

  const normalizedEmail = email.trim().toLowerCase()
  if (normalizedEmail.length > 255 || !EMAIL_REGEX.test(normalizedEmail)) {
    return res.status(400).json({
      success: false,
      message: 'Please provide a valid email address.',
      data: null,
    })
  }

  if (password.length < 8) {
    return res.status(400).json({
      success: false,
      message: 'Password must be at least 8 characters long.',
      data: null,
    })
  }

  if (Buffer.byteLength(password, 'utf8') > 72) {
    return res.status(400).json({
      success: false,
      message: 'Password must not exceed 72 bytes.',
      data: null,
    })
  }

  try {
    const existing = await pool.query(
      'SELECT id FROM users WHERE email = $1',
      [normalizedEmail]
    )

    if (existing.rows.length > 0) {
      return res.status(409).json({
        success: false,
        message: 'An account with this email already exists.',
        data: null,
      })
    }

    const passwordHash = await hashPassword(password)

    const result = await pool.query(
      `
      INSERT INTO users (name, email, password_hash)
      VALUES ($1, $2, $3)
      RETURNING id, name, email, created_at AS "createdAt"
      `,
      [trimmedName, normalizedEmail, passwordHash]
    )

    return res.status(201).json({
      success: true,
      message: 'User registered successfully.',
      data: result.rows[0],
    })
  } catch (error) {
    if (error.code === '23505') {
      return res.status(409).json({
        success: false,
        message: 'An account with this email already exists.',
        data: null,
      })
    }

    return next(error)
  }
}

export const login = async (req, res, next) => {
  const { email, password } = req.body

  if (!isNonEmptyString(email) || typeof password !== 'string' || password.length === 0) {
    return res.status(400).json({
      success: false,
      message: 'Email and password are required.',
      data: null,
    })
  }

  const normalizedEmail = email.trim().toLowerCase()
  if (!EMAIL_REGEX.test(normalizedEmail)) {
    return res.status(400).json({
      success: false,
      message: 'Please provide a valid email address.',
      data: null,
    })
  }

  try {
    const result = await pool.query(
      `
      SELECT id, name, email, password_hash, created_at AS "createdAt"
      FROM users
      WHERE email = $1
      `,
      [normalizedEmail]
    )

    if (result.rows.length === 0) {
      return res.status(401).json({
        success: false,
        message: 'Invalid email or password.',
        data: null,
      })
    }

    const user = result.rows[0]
    const isMatch = await comparePassword(password, user.password_hash)

    if (!isMatch) {
      return res.status(401).json({
        success: false,
        message: 'Invalid email or password.',
        data: null,
      })
    }

    const token = signToken(user.id)

    return res.status(200).json({
      success: true,
      message: 'Login successful.',
      data: {
        user: {
          id: user.id,
          name: user.name,
          email: user.email,
          createdAt: user.createdAt,
        },
        token,
      },
    })
  } catch (error) {
    return next(error)
  }
}
