import cors from 'cors'
import express from 'express'
import { errorHandler } from './middleware/errorHandler.js'
import projectsRoutes from './routes/projectsRoutes.js'
import tasksRoutes from './routes/tasksRoutes.js'

const app = express()
const PORT = process.env.PORT || 5000

app.use(
  cors({
    origin: 'http://localhost:5173',
  })
)
app.use(express.json())

app.get('/api/health', (req, res) => {
  res.json({
    success: true,
    message: 'DevTrack backend is running!',
  })
})

app.use('/api/projects', projectsRoutes)
app.use('/api/tasks', tasksRoutes)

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
