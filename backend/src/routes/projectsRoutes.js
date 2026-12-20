import express from 'express'
import {
  createProject,
  deleteProject,
  getProjects,
  updateProject,
} from '../controllers/projectsController.js'

const router = express.Router()

router.get('/', getProjects)
router.post('/', createProject)
router.patch('/:id', updateProject)
router.delete('/:id', deleteProject)

export default router
