import { projects } from '../data/projects.js'

export const getProjects = (req, res) => {
  res.status(200).json({
    success: true,
    count: projects.length,
    data: projects,
  })
}
