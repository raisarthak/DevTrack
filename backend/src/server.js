import 'dotenv/config'
import cors from 'cors'
import express from 'express'
import { errorHandler } from './middleware/errorHandler.js'
import authRoutes from './routes/authRoutes.js'
import projectsRoutes from './routes/projectsRoutes.js'
import tasksRoutes from './routes/tasksRoutes.js'
import timeEntriesRoutes from './routes/timeEntriesRoutes.js'

const app = express()
const PORT = process.env.PORT || 5000
const FRONTEND_URL = process.env.FRONTEND_URL || 'http://localhost:5173'

const allowedOrigins = new Set(
  FRONTEND_URL.split(',')
    .map((origin) => origin.trim().replace(/\/+$/, ''))
    .filter(Boolean)
)

// Allow both localhost and 127.0.0.1 for local Vite development
for (const origin of [...allowedOrigins]) {
  if (origin.includes('://localhost')) {
    allowedOrigins.add(origin.replace('://localhost', '://127.0.0.1'))
  } else if (origin.includes('://127.0.0.1')) {
    allowedOrigins.add(origin.replace('://127.0.0.1', '://localhost'))
  }
}

app.use(
  cors({
    origin(origin, callback) {
      if (!origin || allowedOrigins.has(origin)) {
        return callback(null, true)
      }
      return callback(new Error('Not allowed by CORS'))
    },
  })
)
app.use(express.json())

app.get('/api/health', (req, res) => {
  res.json({
    success: true,
    message: 'DevTrack backend is running!',
  })
})

app.use('/api/auth', authRoutes)
app.use('/api/projects', projectsRoutes)
app.use('/api/tasks', tasksRoutes)
app.use('/api/time-entries', timeEntriesRoutes)

app.use((req, res) => {
  res.status(404).json({
    success: false,
    message: 'Route not found',
    data: null,
  })
})

app.use(errorHandler)

const server = app.listen(PORT, () => {
  console.log(`DevTrack backend running on http://localhost:${PORT}`)
})

server.on('error', (err) => {
  if (err.code === 'EADDRINUSE') {
    console.error(`Port ${PORT} is already in use. Stop the existing process or set a different PORT.`)
  } else {
    console.error('Failed to start DevTrack backend:', err.message)
  }
  process.exit(1)
})
