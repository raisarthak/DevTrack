import { projects } from '../data/projects.js'

export const getProjects = (req, res) => {
  res.status(200).json({
    success: true,
    count: projects.length,
    data: projects,
  })
}

const VALID_STATUSES = ['In Progress', 'Completed', 'On Hold']

export const createProject = (req, res) => {
  const {
    name,
    description = '',
    category,
    status = 'In Progress',
    progress = 0,
    tasksRemaining,
    startDate,
    deadline,
  } = req.body

  if (!name?.trim() || !category?.trim() || !startDate || !deadline) {
    return res.status(400).json({
      success: false,
      message: 'Name, category, startDate, and deadline are required.',
    })
  }

  if (deadline < startDate) {
    return res.status(400).json({
      success: false,
      message: 'Deadline cannot be earlier than startDate.',
    })
  }

  if (!VALID_STATUSES.includes(status)) {
    return res.status(400).json({
      success: false,
      message: 'Status must be In Progress, Completed, or On Hold.',
    })
  }

  const parsedProgress = Number(progress)
  if (Number.isNaN(parsedProgress) || parsedProgress < 0 || parsedProgress > 100) {
    return res.status(400).json({
      success: false,
      message: 'Progress must be a number between 0 and 100.',
    })
  }

  const newProject = {
    id: crypto.randomUUID(),
    name: name.trim(),
    description: typeof description === 'string' ? description.trim() : '',
    category: category.trim(),
    status,
    progress: parsedProgress,
    tasksRemaining: typeof tasksRemaining === 'number' ? tasksRemaining : 0,
    startDate,
    deadline,
    updated: 'Just now',
  }

  projects.unshift(newProject)

  return res.status(201).json({
    success: true,
    data: newProject,
  })
}

const DATE_REGEX = /^\d{4}-\d{2}-\d{2}$/

export const updateProject = (req, res) => {
  const index = projects.findIndex(
    (project) => String(project.id) === String(req.params.id)
  )

  if (index === -1) {
    return res.status(404).json({
      success: false,
      message: 'Project not found.',
    })
  }

  const existing = projects[index]
  const body = req.body

  if ('name' in body && (!body.name || !String(body.name).trim())) {
    return res.status(400).json({
      success: false,
      message: 'Project name cannot be empty.',
    })
  }

  if ('category' in body && (!body.category || !String(body.category).trim())) {
    return res.status(400).json({
      success: false,
      message: 'Project category cannot be empty.',
    })
  }

  if ('status' in body && !VALID_STATUSES.includes(body.status)) {
    return res.status(400).json({
      success: false,
      message: 'Status must be In Progress, Completed, or On Hold.',
    })
  }

  if ('progress' in body) {
    const parsedProgress = Number(body.progress)
    if (
      body.progress === '' ||
      body.progress === null ||
      Number.isNaN(parsedProgress) ||
      parsedProgress < 0 ||
      parsedProgress > 100
    ) {
      return res.status(400).json({
        success: false,
        message: 'Progress must be a number between 0 and 100.',
      })
    }
  }

  if ('startDate' in body && !DATE_REGEX.test(String(body.startDate))) {
    return res.status(400).json({
      success: false,
      message: 'startDate must be a valid YYYY-MM-DD date.',
    })
  }

  if ('deadline' in body && !DATE_REGEX.test(String(body.deadline))) {
    return res.status(400).json({
      success: false,
      message: 'deadline must be a valid YYYY-MM-DD date.',
    })
  }

  const nextStartDate = 'startDate' in body ? body.startDate : existing.startDate
  const nextDeadline = 'deadline' in body ? body.deadline : existing.deadline

  if (nextDeadline < nextStartDate) {
    return res.status(400).json({
      success: false,
      message: 'Deadline cannot be earlier than startDate.',
    })
  }

  const updatedProject = {
    ...existing,
    ...('name' in body ? { name: String(body.name).trim() } : {}),
    ...('description' in body
      ? {
          description:
            typeof body.description === 'string'
              ? body.description.trim()
              : '',
        }
      : {}),
    ...('category' in body ? { category: String(body.category).trim() } : {}),
    ...('status' in body ? { status: body.status } : {}),
    ...('progress' in body ? { progress: Number(body.progress) } : {}),
    ...('tasksRemaining' in body
      ? { tasksRemaining: Number(body.tasksRemaining) }
      : {}),
    startDate: nextStartDate,
    deadline: nextDeadline,
    updated: 'Just now',
  }

  projects[index] = updatedProject

  return res.status(200).json({
    success: true,
    data: updatedProject,
  })
}

export const deleteProject = (req, res) => {
  const index = projects.findIndex(
    (project) => String(project.id) === String(req.params.id)
  )

  if (index === -1) {
    return res.status(404).json({
      success: false,
      message: 'Project not found.',
    })
  }

  projects.splice(index, 1)

  return res.status(200).json({
    success: true,
    message: 'Project deleted successfully',
  })
}
