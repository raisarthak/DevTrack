import express from 'express'
import {
  createManualEntry,
  deleteTimeEntry,
  getActiveTimer,
  getAnalyticsReport,
  getDailyReport,
  getTimeEntries,
  getWeeklyReport,
  pauseTimer,
  resumeTimer,
  startTimer,
  stopTimer,
} from '../controllers/timeEntriesController.js'
import { authenticate } from '../middleware/authMiddleware.js'

const router = express.Router()

router.use(authenticate)

// Static routes must be registered before parameterized /:id routes
router.get('/active', getActiveTimer)
router.post('/start', startTimer)
router.post('/manual', createManualEntry)
router.get('/reports/daily', getDailyReport)
router.get('/reports/weekly', getWeeklyReport)
router.get('/reports/analytics', getAnalyticsReport)

router.get('/', getTimeEntries)
router.patch('/:id/pause', pauseTimer)
router.patch('/:id/resume', resumeTimer)
router.patch('/:id/stop', stopTimer)
router.delete('/:id', deleteTimeEntry)

export default router
