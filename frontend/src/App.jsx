import { useCallback, useEffect, useRef, useState } from 'react'
import Navbar from './components/Navbar'
import ProjectDetailsModal from './components/ProjectDetailsModal'
import Sidebar from './components/Sidebar'
import { initialProjects } from './data/initialProjects'
import { initialTasks } from './data/initialTasks'
import Dashboard from './pages/Dashboard'
import Login from './pages/Login'
import Projects from './pages/Projects'
import Register from './pages/Register'
import Tasks from './pages/Tasks'
import TimeTracker from './pages/TimeTracker'
import { api, setUnauthorizedHandler } from './services/api'
import { loadUserStorage, saveUserStorage } from './utils/storage'

const loadSessionUser = () => {
  try {
    const saved = sessionStorage.getItem('devtrack_user')
    return saved ? JSON.parse(saved) : null
  } catch {
    return null
  }
}


export default function App() {
  const [sidebarOpen, setSidebarOpen] = useState(false)
  const [searchQuery, setSearchQuery] = useState('')
  const [projects, setProjects] = useState(() =>
    loadUserStorage('devtrack_projects', loadSessionUser()?.id, initialProjects)
  )
  const [projectsLoading, setProjectsLoading] = useState(true)
  const [projectsError, setProjectsError] = useState(null)
  const [tasks, setTasks] = useState(() =>
    loadUserStorage('devtrack_tasks', loadSessionUser()?.id, initialTasks)
  )
  const [tasksLoading, setTasksLoading] = useState(true)
  const [tasksError, setTasksError] = useState(null)
  const [timeEntries, setTimeEntries] = useState([])
  const [activeTimer, setActiveTimer] = useState(null)
  const [timeEntriesLoading, setTimeEntriesLoading] = useState(false)
  const [timeEntriesError, setTimeEntriesError] = useState(null)
  const timeEntriesRequestIdRef = useRef(0)
  const [activePage, setActivePage] = useState('Dashboard')
  const [selectedProject, setSelectedProject] = useState(null)
  const [token, setToken] = useState(() =>
    sessionStorage.getItem('devtrack_token')
  )
  const [currentUser, setCurrentUser] = useState(() => loadSessionUser())
  const [isAuthChecking, setIsAuthChecking] = useState(() =>
    Boolean(sessionStorage.getItem('devtrack_token'))
  )
  const [authView, setAuthView] = useState('login')
  const [authSuccessMessage, setAuthSuccessMessage] = useState('')

  const handleLogout = useCallback(() => {
    sessionStorage.removeItem('devtrack_token')
    sessionStorage.removeItem('devtrack_user')
    localStorage.removeItem('devtrack_projects')
    localStorage.removeItem('devtrack_tasks')
    setToken(null)
    setCurrentUser(null)
    setProjects([])
    setTasks([])
    setTimeEntries([])
    setActiveTimer(null)
    setSelectedProject(null)
    setProjectsError(null)
    setTasksError(null)
    setTimeEntriesError(null)
    setAuthView('login')
  }, [])

  useEffect(() => {
    setUnauthorizedHandler(handleLogout)
    return () => setUnauthorizedHandler(null)
  }, [handleLogout])

  const handleRegister = async (userData) => {
    const result = await api.register(userData)
    setAuthSuccessMessage(
      result.message || 'Account created successfully. Please sign in.'
    )
    setAuthView('login')
  }

  const handleLogin = async (credentials) => {
    const result = await api.login(credentials)
    const nextToken = result.data?.token
    const nextUser = result.data?.user || null

    if (nextToken) {
      sessionStorage.setItem('devtrack_token', nextToken)
    }
    if (nextUser) {
      sessionStorage.setItem('devtrack_user', JSON.stringify(nextUser))
    }

    setProjects(
      loadUserStorage('devtrack_projects', nextUser?.id, initialProjects)
    )
    setTasks(loadUserStorage('devtrack_tasks', nextUser?.id, initialTasks))
    setSelectedProject(null)
    setToken(nextToken || null)
    setCurrentUser(nextUser)
    setAuthSuccessMessage('')
    setActivePage('Dashboard')
  }

  useEffect(() => {
    if (!token) {
      return
    }

    let isCancelled = false

    const fetchProjects = async () => {
      setProjectsLoading(true)
      try {
        const result = await api.get('/projects')
        if (!isCancelled && Array.isArray(result.data)) {
          setProjects(result.data)
        }
        if (!isCancelled) setProjectsError(null)
      } catch (err) {
        if (!isCancelled) {
          setProjectsError(
            err.isNetworkError
              ? 'Backend is offline. Showing locally cached projects.'
              : err.message
          )
        }
      } finally {
        if (!isCancelled) setProjectsLoading(false)
      }
    }

    const fetchTasks = async () => {
      setTasksLoading(true)
      try {
        const result = await api.get('/tasks')
        if (!isCancelled && Array.isArray(result.data)) {
          setTasks(result.data)
        }
        if (!isCancelled) setTasksError(null)
      } catch (err) {
        if (!isCancelled) {
          setTasksError(
            err.isNetworkError
              ? 'Backend is offline. Showing locally cached tasks.'
              : err.message
          )
        }
      } finally {
        if (!isCancelled) setTasksLoading(false)
      }
    }

    Promise.all([fetchProjects(), fetchTasks()]).finally(() => {
      if (!isCancelled) setIsAuthChecking(false)
    })

    return () => {
      isCancelled = true
    }
  }, [token])

  useEffect(() => {
    if (!token || activePage !== 'Time Tracker') {
      return
    }

    let isCancelled = false
    setTimeEntriesLoading(true)

    const fetchTimeTrackerData = async () => {
      try {
        const [entriesRes, activeRes] = await Promise.all([
          api.getTimeEntries(),
          api.getActiveTimer(),
        ])
        if (!isCancelled) {
          if (Array.isArray(entriesRes.data)) {
            setTimeEntries(entriesRes.data)
          }
          setActiveTimer(activeRes.data || null)
          setTimeEntriesError(null)
        }
      } catch (err) {
        if (!isCancelled) {
          setTimeEntriesError(
            err.isNetworkError
              ? 'Backend is offline. Unable to load time tracker data.'
              : err.message
          )
        }
      } finally {
        if (!isCancelled) {
          setTimeEntriesLoading(false)
        }
      }
    }

    fetchTimeTrackerData()

    return () => {
      isCancelled = true
    }
  }, [token, activePage])

  const handleFetchTimeEntries = useCallback(async (filters = {}) => {
    const requestId = ++timeEntriesRequestIdRef.current
    setTimeEntriesLoading(true)
    try {
      const res = await api.getTimeEntries(filters)
      if (requestId !== timeEntriesRequestIdRef.current) return
      if (Array.isArray(res?.data)) {
        setTimeEntries(res.data)
      }
      setTimeEntriesError(null)
    } catch (err) {
      if (requestId !== timeEntriesRequestIdRef.current) return
      setTimeEntriesError(
        err.isNetworkError
          ? 'Backend is offline. Unable to load time tracker data.'
          : err.message
      )
    } finally {
      if (requestId === timeEntriesRequestIdRef.current) {
        setTimeEntriesLoading(false)
      }
    }
  }, [])

  const handleDeleteTimeEntry = async (id) => {
    await api.deleteTimeEntry(id)
    setTimeEntries((prev) => prev.filter((entry) => entry.id !== id))
    setTimeEntriesError(null)
  }

  const handleCreateManualEntry = async (payload, filters = {}) => {
    await api.createManualTimeEntry(payload)
    await handleFetchTimeEntries(filters)
  }

  const handleStartTimer = async (payload) => {
    const res = await api.startTimer(payload)
    setActiveTimer(res.data || null)
    setTimeEntriesError(null)
    return res.data
  }

  const handlePauseTimer = async (id) => {
    const res = await api.pauseTimer(id)
    setActiveTimer(res.data || null)
    setTimeEntriesError(null)
    return res.data
  }

  const handleResumeTimer = async (id) => {
    const res = await api.resumeTimer(id)
    setActiveTimer(res.data || null)
    setTimeEntriesError(null)
    return res.data
  }

  const handleStopTimer = async (id) => {
    await api.stopTimer(id)
    setActiveTimer(null)
    setTimeEntriesError(null)
    const entriesRes = await api.getTimeEntries()
    if (Array.isArray(entriesRes?.data)) {
      setTimeEntries(entriesRes.data)
    }
  }

  useEffect(() => {
    if (!currentUser?.id) return
    saveUserStorage('devtrack_projects', currentUser.id, projects)
  }, [projects, currentUser?.id])

  useEffect(() => {
    if (!currentUser?.id) return
    saveUserStorage('devtrack_tasks', currentUser.id, tasks)
  }, [tasks, currentUser?.id])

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
        throw new Error('Failed to create task.')
      }
      setTasks((prev) => [result.data, ...prev])
      setTasksError(null)
    } catch (err) {
      if (err.isNetworkError) {
        setTasks((prev) => [newTask, ...prev])
      } else {
        throw err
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
        throw new Error('Failed to edit task.')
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
        throw err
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
        throw err
      }
    }
  }

  if (isAuthChecking) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-slate-50 px-4">
        <div className="rounded-xl border border-slate-200 bg-white px-6 py-4 text-sm font-medium text-slate-600 shadow-xs">
          Verifying session...
        </div>
      </div>
    )
  }

  if (!token || !currentUser) {
    return authView === 'register' ? (
      <Register
        onRegister={handleRegister}
        onSwitchToLogin={() => setAuthView('login')}
      />
    ) : (
      <Login
        onLogin={handleLogin}
        onSwitchToRegister={() => {
          setAuthSuccessMessage('')
          setAuthView('register')
        }}
        successMessage={authSuccessMessage}
      />
    )
  }

  return (
    <div className="min-h-screen bg-slate-50 text-slate-900">
      <Navbar
        onToggleSidebar={() => setSidebarOpen((prev) => !prev)}
        searchQuery={searchQuery}
        onSearchChange={setSearchQuery}
        currentUser={currentUser}
        onLogout={handleLogout}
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
          ) : activePage === 'Auth' ? (
            authView === 'register' ? (
              <Register
                onRegister={handleRegister}
                onSwitchToLogin={() => setAuthView('login')}
              />
            ) : (
              <Login
                onLogin={handleLogin}
                onSwitchToRegister={() => {
                  setAuthSuccessMessage('')
                  setAuthView('register')
                }}
                successMessage={authSuccessMessage}
              />
            )
          ) : activePage === 'Time Tracker' ? (
            <TimeTracker
              projects={projects}
              tasks={tasks}
              activeTimer={activeTimer}
              timeEntries={timeEntries}
              loading={timeEntriesLoading}
              error={timeEntriesError}
              onFetchTimeEntries={handleFetchTimeEntries}
              onCreateManualEntry={handleCreateManualEntry}
              onDeleteTimeEntry={handleDeleteTimeEntry}
              onStartTimer={handleStartTimer}
              onPauseTimer={handlePauseTimer}
              onResumeTimer={handleResumeTimer}
              onStopTimer={handleStopTimer}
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
