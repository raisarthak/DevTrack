import express from 'express'
import {
  createTask,
  deleteTask,
  getTasks,
  updateTask,
} from '../controllers/tasksController.js'
import { authenticate } from '../middleware/authMiddleware.js'

const router = express.Router()

router.use(authenticate)

router.get('/', getTasks)
router.post('/', createTask)
router.patch('/:id', updateTask)
router.delete('/:id', deleteTask)

export default router
