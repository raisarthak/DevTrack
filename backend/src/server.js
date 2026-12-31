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

app.use(
  cors({
    origin: FRONTEND_URL,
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

app.listen(PORT, () => {
  console.log(`DevTrack backend running on http://localhost:${PORT}`)
})
