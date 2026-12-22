import { useEffect, useState } from 'react'
import Navbar from './components/Navbar'
import ProjectDetailsModal from './components/ProjectDetailsModal'
import Sidebar from './components/Sidebar'
import { initialProjects } from './data/initialProjects'
import { initialTasks } from './data/initialTasks'
import Dashboard from './pages/Dashboard'
import Projects from './pages/Projects'
import Tasks from './pages/Tasks'

const API_BASE_URL = 'http://localhost:5000/api'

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
        const response = await fetch(`${API_BASE_URL}/projects`)
        if (!response.ok) {
          throw new Error('Unable to load projects from the server.')
        }
        const result = await response.json()
        if (!result.success || !Array.isArray(result.data)) {
          throw new Error('Received an unexpected response from the server.')
        }
        setProjects(result.data)
        setProjectsError(null)
      } catch (err) {
        setProjectsError(
          err.message === 'Failed to fetch'
            ? 'Backend is offline. Showing locally cached projects.'
            : err.message
        )
      } finally {
        setProjectsLoading(false)
      }
    }

    const fetchTasks = async () => {
      try {
        const response = await fetch(`${API_BASE_URL}/tasks`)
        if (!response.ok) {
          throw new Error('Unable to load tasks from the server.')
        }
        const result = await response.json()
        if (!result.success || !Array.isArray(result.data)) {
          throw new Error('Received an unexpected response from the server.')
        }
        setTasks(result.data)
        setTasksError(null)
      } catch (err) {
        setTasksError(
          err.message === 'Failed to fetch'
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
      const response = await fetch(`${API_BASE_URL}/projects`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(newProject),
      })
      const result = await response.json()
      if (!response.ok || !result.success || !result.data) {
        setProjectsError(result.message || `HTTP error: ${response.status}`)
        return
      }
      setProjects((prev) => [result.data, ...prev])
      setProjectsError(null)
    } catch {
      // Backend unreachable: fall back to local creation
      setProjects((prev) => [newProject, ...prev])
    }
  }

  const handleAddTask = async (newTask) => {
    try {
      const response = await fetch(`${API_BASE_URL}/tasks`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(newTask),
      })
      const result = await response.json()
      if (!response.ok || !result.success || !result.data) {
        setTasksError(result.message || `HTTP error: ${response.status}`)
        return
      }
      setTasks((prev) => [result.data, ...prev])
      setTasksError(null)
    } catch {
      // Backend unreachable: fall back to local creation
      setTasks((prev) => [newTask, ...prev])
    }
  }

  const handleUpdateTask = async (taskId, updatedStatus) => {
    try {
      const response = await fetch(`${API_BASE_URL}/tasks/${taskId}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ status: updatedStatus }),
      })
      const result = await response.json()
      if (!response.ok || !result.success || !result.data) {
        setTasksError(result.message || `HTTP error: ${response.status}`)
        return
      }
      setTasks((prev) =>
        prev.map((task) => (task.id === taskId ? result.data : task))
      )
      setTasksError(null)
    } catch {
      // Backend unreachable: fall back to local update
      setTasks((prev) =>
        prev.map((task) =>
          task.id === taskId ? { ...task, status: updatedStatus } : task
        )
      )
    }
  }

  const handleEditTask = async (updatedTask) => {
    try {
      const response = await fetch(`${API_BASE_URL}/tasks/${updatedTask.id}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          title: updatedTask.title,
          description: updatedTask.description,
          projectId: updatedTask.projectId,
          priority: updatedTask.priority,
          status: updatedTask.status,
          dueDate: updatedTask.dueDate,
        }),
      })
      const result = await response.json()
      if (!response.ok || !result.success || !result.data) {
        setTasksError(result.message || `HTTP error: ${response.status}`)
        return
      }
      setTasks((prev) =>
        prev.map((task) => (task.id === updatedTask.id ? result.data : task))
      )
      setTasksError(null)
    } catch {
      // Backend unreachable: fall back to local edit
      setTasks((prev) =>
        prev.map((task) => (task.id === updatedTask.id ? updatedTask : task))
      )
    }
  }

  const handleDeleteTask = async (taskId) => {
    try {
      const response = await fetch(`${API_BASE_URL}/tasks/${taskId}`, {
        method: 'DELETE',
      })
      const result = await response.json()
      if (!response.ok || !result.success) {
        setTasksError(result.message || `HTTP error: ${response.status}`)
        return
      }
      setTasks((prev) => prev.filter((task) => task.id !== taskId))
      setTasksError(null)
    } catch {
      // Backend unreachable: fall back to local deletion
      setTasks((prev) => prev.filter((task) => task.id !== taskId))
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
      />
    </div>
  )
}
