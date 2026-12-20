import { useEffect, useRef, useState } from 'react'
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
  const hadStoredProjects = useRef(hasValidStoredData('devtrack_projects'))
  const hadStoredTasks = useRef(hasValidStoredData('devtrack_tasks'))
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
          throw new Error(`HTTP error: ${response.status}`)
        }
        const result = await response.json()
        if (
          result.success &&
          Array.isArray(result.data) &&
          result.data.length > 0 &&
          !hadStoredProjects.current
        ) {
          setProjects(result.data)
        }
      } catch (err) {
        setProjectsError(err.message)
      } finally {
        setProjectsLoading(false)
      }
    }

    const fetchTasks = async () => {
      try {
        const response = await fetch(`${API_BASE_URL}/tasks`)
        if (!response.ok) {
          throw new Error(`HTTP error: ${response.status}`)
        }
        const result = await response.json()
        if (
          result.success &&
          Array.isArray(result.data) &&
          result.data.length > 0 &&
          !hadStoredTasks.current
        ) {
          setTasks(result.data)
        }
      } catch (err) {
        setTasksError(err.message)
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
