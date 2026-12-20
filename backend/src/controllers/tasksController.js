import { projects } from '../data/projects.js'
import { tasks } from '../data/tasks.js'

const VALID_PRIORITIES = ['Low', 'Medium', 'High']
const VALID_STATUSES = ['To Do', 'In Progress', 'Completed']
const DATE_REGEX = /^\d{4}-\d{2}-\d{2}$/

export const getTasks = (req, res) => {
  res.status(200).json({
    success: true,
    count: tasks.length,
    data: tasks,
  })
}

export const createTask = (req, res) => {
  const {
    title,
    description = '',
    projectId,
    priority = 'Medium',
    status = 'To Do',
    dueDate,
    createdAt,
  } = req.body

  if (!title?.trim() || projectId === undefined || projectId === null || projectId === '' || !dueDate) {
    return res.status(400).json({
      success: false,
      message: 'title, projectId, and dueDate are required.',
    })
  }

  if (!VALID_PRIORITIES.includes(priority)) {
    return res.status(400).json({
      success: false,
      message: 'Priority must be Low, Medium, or High.',
    })
  }

  if (!VALID_STATUSES.includes(status)) {
    return res.status(400).json({
      success: false,
      message: 'Status must be To Do, In Progress, or Completed.',
    })
  }

  if (!DATE_REGEX.test(String(dueDate))) {
    return res.status(400).json({
      success: false,
      message: 'dueDate must be a valid YYYY-MM-DD date.',
    })
  }

  const matchedProject = projects.find(
    (project) => String(project.id) === String(projectId)
  )

  if (!matchedProject) {
    return res.status(400).json({
      success: false,
      message: 'Referenced projectId does not exist.',
    })
  }

  const newTask = {
    id: crypto.randomUUID(),
    title: title.trim(),
    description: typeof description === 'string' ? description.trim() : '',
    projectId: matchedProject.id,
    priority,
    status,
    dueDate,
    createdAt: createdAt || new Date().toISOString().split('T')[0],
  }

  tasks.unshift(newTask)

  return res.status(201).json({
    success: true,
    data: newTask,
  })
}

export const updateTask = (req, res) => {
  const index = tasks.findIndex(
    (task) => String(task.id) === String(req.params.id)
  )

  if (index === -1) {
    return res.status(404).json({
      success: false,
      message: 'Task not found.',
    })
  }

  const existing = tasks[index]
  const body = req.body

  if ('title' in body && (!body.title || !String(body.title).trim())) {
    return res.status(400).json({
      success: false,
      message: 'Task title cannot be empty.',
    })
  }

  let nextProjectId = existing.projectId
  if ('projectId' in body) {
    const matchedProject = projects.find(
      (project) => String(project.id) === String(body.projectId)
    )
    if (!matchedProject) {
      return res.status(400).json({
        success: false,
        message: 'Referenced projectId does not exist.',
      })
    }
    nextProjectId = matchedProject.id
  }

  if ('priority' in body && !VALID_PRIORITIES.includes(body.priority)) {
    return res.status(400).json({
      success: false,
      message: 'Priority must be Low, Medium, or High.',
    })
  }

  if ('status' in body && !VALID_STATUSES.includes(body.status)) {
    return res.status(400).json({
      success: false,
      message: 'Status must be To Do, In Progress, or Completed.',
    })
  }

  if ('dueDate' in body && !DATE_REGEX.test(String(body.dueDate))) {
    return res.status(400).json({
      success: false,
      message: 'dueDate must be a valid YYYY-MM-DD date.',
    })
  }

  const updatedTask = {
    ...existing,
    ...('title' in body ? { title: String(body.title).trim() } : {}),
    ...('description' in body
      ? {
          description:
            typeof body.description === 'string'
              ? body.description.trim()
              : '',
        }
      : {}),
    projectId: nextProjectId,
    ...('priority' in body ? { priority: body.priority } : {}),
    ...('status' in body ? { status: body.status } : {}),
    ...('dueDate' in body ? { dueDate: body.dueDate } : {}),
    id: existing.id,
    createdAt: existing.createdAt,
  }

  tasks[index] = updatedTask

  return res.status(200).json({
    success: true,
    data: updatedTask,
  })
}

export const deleteTask = (req, res) => {
  const index = tasks.findIndex(
    (task) => String(task.id) === String(req.params.id)
  )

  if (index === -1) {
    return res.status(404).json({
      success: false,
      message: 'Task not found.',
    })
  }

  tasks.splice(index, 1)

  return res.status(200).json({
    success: true,
    message: 'Task deleted successfully',
  })
}
