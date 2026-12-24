import { useEffect, useState } from 'react'
import Navbar from './components/Navbar'
import ProjectDetailsModal from './components/ProjectDetailsModal'
import Sidebar from './components/Sidebar'
import { initialProjects } from './data/initialProjects'
import { initialTasks } from './data/initialTasks'
import Dashboard from './pages/Dashboard'
import Projects from './pages/Projects'
import Tasks from './pages/Tasks'
import { api } from './services/api'

const loadFromStorage = (key, fallback) => {
  try {
    const saved = localStorage.getItem(key)
    if (!saved) return fallback
    const parsed = JSON.parse(saved)
    return Array.isArray(parsed) ? parsed : fallback
  } catch {
    return fallback
  }
}

const hasValidStoredData = (key) => {
  try {
    const saved = localStorage.getItem(key)
    if (!saved) return false
    const parsed = JSON.parse(saved)
    return Array.isArray(parsed) && parsed.length > 0
  } catch {
    return false
  }
}

export default function App() {
  const [sidebarOpen, setSidebarOpen] = useState(false)
  const [searchQuery, setSearchQuery] = useState('')
  const [projects, setProjects] = useState(() =>
    loadFromStorage('devtrack_projects', initialProjects)
  )
  const [projectsLoading, setProjectsLoading] = useState(true)
  const [projectsError, setProjectsError] = useState(null)
  const [tasks, setTasks] = useState(() =>
    loadFromStorage('devtrack_tasks', initialTasks)
  )
  const [tasksLoading, setTasksLoading] = useState(true)
  const [tasksError, setTasksError] = useState(null)
  const [activePage, setActivePage] = useState('Dashboard')
  const [selectedProject, setSelectedProject] = useState(null)

  useEffect(() => {
    const fetchProjects = async () => {
      try {
        const result = await api.get('/projects')
        if (Array.isArray(result.data)) {
          setProjects(result.data)
        }
        setProjectsError(null)
      } catch (err) {
        setProjectsError(
          err.isNetworkError
            ? 'Backend is offline. Showing locally cached projects.'
            : err.message
        )
      } finally {
        setProjectsLoading(false)
      }
    }

    const fetchTasks = async () => {
      try {
        const result = await api.get('/tasks')
        if (Array.isArray(result.data)) {
          setTasks(result.data)
        }
        setTasksError(null)
      } catch (err) {
        setTasksError(
          err.isNetworkError
            ? 'Backend is offline. Showing locally cached tasks.'
            : err.message
        )
      } finally {
        setTasksLoading(false)
      }
    }

    fetchProjects()
    fetchTasks()
  }, [])

  useEffect(() => {
    try {
      localStorage.setItem('devtrack_projects', JSON.stringify(projects))
    } catch {
      // Ignore storage errors
    }
  }, [projects])

  useEffect(() => {
    try {
      localStorage.setItem('devtrack_tasks', JSON.stringify(tasks))
    } catch {
      // Ignore storage errors
    }
  }, [tasks])

  const handleAddProject = async (newProject) => {
    try {
      const result = await api.post('/projects', newProject)
      if (!result.data) {
        setProjectsError('Failed to create project.')
        return
      }
      setProjects((prev) => [result.data, ...prev])
      setProjectsError(null)
    } catch (err) {
      if (err.isNetworkError) {
        setProjects((prev) => [newProject, ...prev])
      } else {
        setProjectsError(err.message)
      }
    }
  }

  const handleEditProject = async (updatedProject) => {
    try {
      const result = await api.patch(`/projects/${updatedProject.id}`, {
        name: updatedProject.name,
        description: updatedProject.description,
        category: updatedProject.category,
        status: updatedProject.status,
        progress: updatedProject.progress,
        startDate: updatedProject.startDate,
        deadline: updatedProject.deadline,
      })
      if (!result.data) {
        throw new Error('Failed to update project.')
      }
      setProjects((prev) =>
        prev.map((project) =>
          project.id === updatedProject.id ? result.data : project
        )
      )
      setSelectedProject(result.data)
      setProjectsError(null)
    } catch (err) {
      if (err.isNetworkError) {
        setProjects((prev) =>
          prev.map((project) =>
            project.id === updatedProject.id ? updatedProject : project
          )
        )
        setSelectedProject(updatedProject)
      } else {
        throw err
      }
    }
  }

  const handleDeleteProject = async (projectId) => {
    try {
      await api.delete(`/projects/${projectId}`)
      setProjects((prev) => prev.filter((project) => project.id !== projectId))
      setSelectedProject(null)
      setProjectsError(null)
    } catch (err) {
      if (err.isNetworkError) {
        const hasLinkedTasks = tasks.some(
          (task) => String(task.projectId) === String(projectId)
        )
        if (hasLinkedTasks) {
          throw new Error(
            'Cannot delete project because it still has associated tasks.'
          )
        }
        setProjects((prev) =>
          prev.filter((project) => project.id !== projectId)
        )
        setSelectedProject(null)
      } else {
        throw err
      }
    }
  }

  const handleAddTask = async (newTask) => {
    try {
      const result = await api.post('/tasks', newTask)
      if (!result.data) {
        setTasksError('Failed to create task.')
        return
      }
      setTasks((prev) => [result.data, ...prev])
      setTasksError(null)
    } catch (err) {
      if (err.isNetworkError) {
        setTasks((prev) => [newTask, ...prev])
      } else {
        setTasksError(err.message)
      }
    }
  }

  const handleUpdateTask = async (taskId, updatedStatus) => {
    try {
      const result = await api.patch(`/tasks/${taskId}`, {
        status: updatedStatus,
      })
      if (!result.data) {
        setTasksError('Failed to update task.')
        return
      }
      setTasks((prev) =>
        prev.map((task) => (task.id === taskId ? result.data : task))
      )
      setTasksError(null)
    } catch (err) {
      if (err.isNetworkError) {
        setTasks((prev) =>
          prev.map((task) =>
            task.id === taskId ? { ...task, status: updatedStatus } : task
          )
        )
      } else {
        setTasksError(err.message)
      }
    }
  }

  const handleEditTask = async (updatedTask) => {
    try {
      const result = await api.patch(`/tasks/${updatedTask.id}`, {
        title: updatedTask.title,
        description: updatedTask.description,
        projectId: updatedTask.projectId,
        priority: updatedTask.priority,
        status: updatedTask.status,
        dueDate: updatedTask.dueDate,
      })
      if (!result.data) {
        setTasksError('Failed to edit task.')
        return
      }
      setTasks((prev) =>
        prev.map((task) => (task.id === updatedTask.id ? result.data : task))
      )
      setTasksError(null)
    } catch (err) {
      if (err.isNetworkError) {
        setTasks((prev) =>
          prev.map((task) => (task.id === updatedTask.id ? updatedTask : task))
        )
      } else {
        setTasksError(err.message)
      }
    }
  }

  const handleDeleteTask = async (taskId) => {
    try {
      await api.delete(`/tasks/${taskId}`)
      setTasks((prev) => prev.filter((task) => task.id !== taskId))
      setTasksError(null)
    } catch (err) {
      if (err.isNetworkError) {
        setTasks((prev) => prev.filter((task) => task.id !== taskId))
      } else {
        setTasksError(err.message)
      }
    }
  }

  return (
    <div className="min-h-screen bg-slate-50 text-slate-900">
      <Navbar
        onToggleSidebar={() => setSidebarOpen((prev) => !prev)}
        searchQuery={searchQuery}
        onSearchChange={setSearchQuery}
      />
      <div className="flex min-h-[calc(100vh-4rem)]">
        <Sidebar
          isOpen={sidebarOpen}
          onClose={() => setSidebarOpen(false)}
          activePage={activePage}
          onNavigate={setActivePage}
        />
        <main className="flex-1 p-4 sm:p-6 lg:p-8">
          {(projectsLoading || tasksLoading) && (
            <div className="mb-4 flex items-center gap-2 rounded-lg border border-indigo-100 bg-indigo-50 px-3 py-2 text-xs font-medium text-indigo-700">
              <span className="h-2 w-2 animate-pulse rounded-full bg-indigo-600" />
              Syncing latest data from server...
            </div>
          )}

          {(projectsError || tasksError) && (
            <div className="mb-4 flex items-center justify-between gap-3 rounded-lg border border-amber-200 bg-amber-50 px-4 py-2.5 text-xs font-medium text-amber-800">
              <span>{projectsError || tasksError}</span>
              <button
                type="button"
                onClick={() => {
                  setProjectsError(null)
                  setTasksError(null)
                }}
                className="shrink-0 text-amber-700 underline hover:text-amber-900"
              >
                Dismiss
              </button>
            </div>
          )}

          {activePage === 'Dashboard' ? (
            <Dashboard
              projects={projects}
              tasks={tasks}
              searchQuery={searchQuery}
              onSearchChange={setSearchQuery}
              onSelectProject={setSelectedProject}
            />
          ) : activePage === 'Projects' ? (
            <Projects
              projects={projects}
              searchQuery={searchQuery}
              onSearchChange={setSearchQuery}
              onAddProject={handleAddProject}
              onSelectProject={setSelectedProject}
            />
          ) : activePage === 'Tasks' ? (
            <Tasks
              tasks={tasks}
              projects={projects}
              searchQuery={searchQuery}
              onSearchChange={setSearchQuery}
              onAddTask={handleAddTask}
              onUpdateTask={handleUpdateTask}
              onEditTask={handleEditTask}
              onDeleteTask={handleDeleteTask}
            />
          ) : (
            <div className="rounded-xl border border-dashed border-slate-300 bg-white p-8 text-center">
              <h2 className="text-lg font-semibold text-slate-800">
                {activePage}
              </h2>
              <p className="mt-1 text-sm text-slate-500">
                {activePage} view coming soon.
              </p>
            </div>
          )}
        </main>
      </div>
      <ProjectDetailsModal
        project={selectedProject}
        onClose={() => setSelectedProject(null)}
        onEditProject={handleEditProject}
        onDeleteProject={handleDeleteProject}
      />
    </div>
  )
}
