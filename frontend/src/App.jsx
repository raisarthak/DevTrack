import { useEffect, useRef, useState } from 'react'
import Navbar from './components/Navbar'
import ProjectDetailsModal from './components/ProjectDetailsModal'
import Sidebar from './components/Sidebar'
import { initialProjects } from './data/initialProjects'
import { initialTasks } from './data/initialTasks'
import Dashboard from './pages/Dashboard'
import Projects from './pages/Projects'
import Tasks from './pages/Tasks'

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

const hasValidStoredProjects = () => {
  try {
    const saved = localStorage.getItem('devtrack_projects')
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
  const hadStoredProjects = useRef(hasValidStoredProjects())
  const [projects, setProjects] = useState(() =>
    loadFromStorage('devtrack_projects', initialProjects)
  )
  const [projectsLoading, setProjectsLoading] = useState(true)
  const [projectsError, setProjectsError] = useState(null)
  const [tasks, setTasks] = useState(() =>
    loadFromStorage('devtrack_tasks', initialTasks)
  )
  const [activePage, setActivePage] = useState('Dashboard')
  const [selectedProject, setSelectedProject] = useState(null)

  useEffect(() => {
    const fetchProjects = async () => {
      try {
        const response = await fetch('http://localhost:5000/api/projects')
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

    fetchProjects()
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

  const handleAddProject = (newProject) => {
    setProjects((prev) => [newProject, ...prev])
  }

  const handleAddTask = (newTask) => {
    setTasks((prev) => [newTask, ...prev])
  }

  const handleUpdateTask = (taskId, updatedStatus) => {
    setTasks((prev) =>
      prev.map((task) =>
        task.id === taskId ? { ...task, status: updatedStatus } : task
      )
    )
  }

  const handleEditTask = (updatedTask) => {
    setTasks((prev) =>
      prev.map((task) => (task.id === updatedTask.id ? updatedTask : task))
    )
  }

  const handleDeleteTask = (taskId) => {
    setTasks((prev) => prev.filter((task) => task.id !== taskId))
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
