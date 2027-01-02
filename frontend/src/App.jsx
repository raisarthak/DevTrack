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
import {
  enqueueOfflineOperation,
  readOfflineQueue,
  replayOfflineQueue,
} from './utils/offlineQueue'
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
  const currentUserId = currentUser?.id || null
  const [isOnline, setIsOnline] = useState(() =>
    typeof navigator !== 'undefined' ? navigator.onLine : true
  )
  const [offlineQueue, setOfflineQueue] = useState(() =>
    readOfflineQueue(loadSessionUser()?.id)
  )
  const [isSyncingQueue, setIsSyncingQueue] = useState(false)
  const activeSyncPromiseRef = useRef(null)
  const currentUserIdRef = useRef(currentUserId)

  useEffect(() => {
    currentUserIdRef.current = currentUserId
  }, [currentUserId])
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
    currentUserIdRef.current = null
    setProjects([])
    setTasks([])
    setOfflineQueue([])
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
    setOfflineQueue(readOfflineQueue(nextUser?.id))
    setSelectedProject(null)
    setToken(nextToken || null)
    setCurrentUser(nextUser)
    currentUserIdRef.current = nextUser?.id || null
    setAuthSuccessMessage('')
    setActivePage('Dashboard')
  }

  const syncOfflineQueue = useCallback(async () => {
    if (!token || !currentUserId) {
      return { status: 'skipped', hasRemainingPending: false }
    }

    if (activeSyncPromiseRef.current?.userId === currentUserId) {
      return activeSyncPromiseRef.current.promise
    }

    const capturedUserId = currentUserId
    setIsSyncingQueue(true)

    const syncPromise = (async () => {
      try {
        const result = await replayOfflineQueue({
          userId: capturedUserId,
          isAuthenticated: Boolean(token),
          executor: async (op) => {
            if (op.entity === 'project') {
              if (op.action === 'create') {
                return api.post('/projects', op.payload, {
                  headers: { 'X-Idempotency-Key': op.id },
                })
              }
              if (op.action === 'update') {
                return api.patch(`/projects/${op.targetId}`, op.payload)
              }
              if (op.action === 'delete') {
                return api.delete(`/projects/${op.targetId}`)
              }
            }
            if (op.entity === 'task') {
              if (op.action === 'create') {
                return api.post('/tasks', op.payload, {
                  headers: { 'X-Idempotency-Key': op.id },
                })
              }
              if (op.action === 'update') {
                return api.patch(`/tasks/${op.targetId}`, op.payload)
              }
              if (op.action === 'delete') {
                return api.delete(`/tasks/${op.targetId}`)
              }
            }
            throw new Error(
              `Unsupported offline operation: ${op.entity}:${op.action}`
            )
          },
        })

        if (currentUserIdRef.current !== capturedUserId) {
          return { ...result, hasRemainingPending: false }
        }

        const updatedQueue = readOfflineQueue(capturedUserId)
        setOfflineQueue(updatedQueue)

        return {
          ...result,
          hasRemainingPending: updatedQueue.some(
            (item) => item.status !== 'failed'
          ),
        }
      } finally {
        if (activeSyncPromiseRef.current?.promise === syncPromise) {
          activeSyncPromiseRef.current = null
          setIsSyncingQueue(false)
        }
      }
    })()

    activeSyncPromiseRef.current = {
      userId: capturedUserId,
      promise: syncPromise,
    }
    return syncPromise
  }, [token, currentUserId])

  useEffect(() => {
    const handleOnline = () => {
      setIsOnline(true)
      syncOfflineQueue()
    }
    const handleOffline = () => {
      setIsOnline(false)
    }

    window.addEventListener('online', handleOnline)
    window.addEventListener('offline', handleOffline)
    return () => {
      window.removeEventListener('online', handleOnline)
      window.removeEventListener('offline', handleOffline)
    }
  }, [syncOfflineQueue])

  const pendingOfflineCount = offlineQueue.filter(
    (item) => item.status !== 'failed'
  ).length
  const failedOfflineCount = offlineQueue.filter(
    (item) => item.status === 'failed'
  ).length

  const handleManualSync = async () => {
    if (!isOnline || isSyncingQueue || pendingOfflineCount === 0) return
    await syncOfflineQueue()
  }

  useEffect(() => {
    if (!token) {
      return
    }

    let isCancelled = false

    const initializeUserData = async () => {
      try {
        const userId = currentUser?.id
        if (userId) {
          const pendingBeforeFetch = readOfflineQueue(userId).some(
            (item) => item.status !== 'failed'
          )
          if (pendingBeforeFetch) {
            const syncRes = await syncOfflineQueue()
            if (isCancelled) return
            if (syncRes.hasRemainingPending) {
              setProjectsLoading(false)
              setTasksLoading(false)
              return
            }
          }
        }

        await Promise.all([fetchProjects(), fetchTasks()])
      } catch (err) {
        if (!isCancelled) {
          setProjectsError(
            err?.message || 'Failed to synchronize offline changes.'
          )
          setProjectsLoading(false)
          setTasksLoading(false)
        }
      } finally {
        if (!isCancelled) setIsAuthChecking(false)
      }
    }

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

    initializeUserData()

    return () => {
      isCancelled = true
    }
  }, [token, currentUser?.id, syncOfflineQueue])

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

  const queueOfflineChange = (operation, capturedUserId = currentUserId) => {
    if (!capturedUserId || currentUserIdRef.current !== capturedUserId) {
      return { status: 'stale_user' }
    }
    const { saved, queue } = enqueueOfflineOperation(capturedUserId, operation)
    if (!saved) {
      return { status: 'storage_error' }
    }
    if (currentUserIdRef.current !== capturedUserId) {
      return { status: 'stale_user' }
    }
    setOfflineQueue(queue)
    return { status: 'saved' }
  }

  const handleAddProject = async (newProject) => {
    const capturedUserId = currentUserId
    try {
      const result = await api.post('/projects', newProject)
      if (currentUserIdRef.current !== capturedUserId) return
      if (!result.data) {
        setProjectsError('Failed to create project.')
        return
      }
      setProjects((prev) => [result.data, ...prev])
      setProjectsError(null)
    } catch (err) {
      if (currentUserIdRef.current !== capturedUserId) return
      if (err.isNetworkError) {
        const tempId = `temp-project-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`
        const queueResult = queueOfflineChange(
          {
            entity: 'project',
            action: 'create',
            tempId,
            payload: newProject,
          },
          capturedUserId
        )
        if (queueResult.status === 'stale_user') return
        if (queueResult.status === 'storage_error') {
          setProjectsError('Unable to save offline project to local storage.')
          return
        }
        setProjects((prev) => [{ ...newProject, id: tempId }, ...prev])
      } else {
        setProjectsError(err.message)
      }
    }
  }

  const handleEditProject = async (updatedProject) => {
    const capturedUserId = currentUserId
    const updatePayload = {
      name: updatedProject.name,
      description: updatedProject.description,
      category: updatedProject.category,
      status: updatedProject.status,
      progress: updatedProject.progress,
      startDate: updatedProject.startDate,
      deadline: updatedProject.deadline,
    }
    try {
      const result = await api.patch(`/projects/${updatedProject.id}`, updatePayload)
      if (currentUserIdRef.current !== capturedUserId) return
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
      if (currentUserIdRef.current !== capturedUserId) return
      if (err.isNetworkError) {
        const queueResult = queueOfflineChange(
          {
            entity: 'project',
            action: 'update',
            targetId: updatedProject.id,
            payload: updatePayload,
          },
          capturedUserId
        )
        if (queueResult.status === 'stale_user') return
        if (queueResult.status === 'storage_error') {
          throw new Error(
            'Unable to save offline project changes to local storage.'
          )
        }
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
    const capturedUserId = currentUserId
    try {
      await api.delete(`/projects/${projectId}`)
      if (currentUserIdRef.current !== capturedUserId) return
      setProjects((prev) => prev.filter((project) => project.id !== projectId))
      setSelectedProject(null)
      setProjectsError(null)
    } catch (err) {
      if (currentUserIdRef.current !== capturedUserId) return
      if (err.isNetworkError) {
        const hasLinkedTasks = tasks.some(
          (task) => String(task.projectId) === String(projectId)
        )
        if (hasLinkedTasks) {
          throw new Error(
            'Cannot delete project because it still has associated tasks.'
          )
        }
        const queueResult = queueOfflineChange(
          {
            entity: 'project',
            action: 'delete',
            targetId: projectId,
          },
          capturedUserId
        )
        if (queueResult.status === 'stale_user') return
        if (queueResult.status === 'storage_error') {
          throw new Error(
            'Unable to save offline project deletion to local storage.'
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
    const capturedUserId = currentUserId
    try {
      const result = await api.post('/tasks', newTask)
      if (currentUserIdRef.current !== capturedUserId) return
      if (!result.data) {
        throw new Error('Failed to create task.')
      }
      setTasks((prev) => [result.data, ...prev])
      setTasksError(null)
    } catch (err) {
      if (currentUserIdRef.current !== capturedUserId) return
      if (err.isNetworkError) {
        const tempId = `temp-task-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`
        const queueResult = queueOfflineChange(
          {
            entity: 'task',
            action: 'create',
            tempId,
            payload: newTask,
          },
          capturedUserId
        )
        if (queueResult.status === 'stale_user') return
        if (queueResult.status === 'storage_error') {
          throw new Error('Unable to save offline task to local storage.')
        }
        setTasks((prev) => [{ ...newTask, id: tempId }, ...prev])
      } else {
        throw err
      }
    }
  }

  const handleUpdateTask = async (taskId, updatedStatus) => {
    const capturedUserId = currentUserId
    try {
      const result = await api.patch(`/tasks/${taskId}`, {
        status: updatedStatus,
      })
      if (currentUserIdRef.current !== capturedUserId) return
      if (!result.data) {
        setTasksError('Failed to update task.')
        return
      }
      setTasks((prev) =>
        prev.map((task) => (task.id === taskId ? result.data : task))
      )
      setTasksError(null)
    } catch (err) {
      if (currentUserIdRef.current !== capturedUserId) return
      if (err.isNetworkError) {
        const queueResult = queueOfflineChange(
          {
            entity: 'task',
            action: 'update',
            targetId: taskId,
            payload: { status: updatedStatus },
          },
          capturedUserId
        )
        if (queueResult.status === 'stale_user') return
        if (queueResult.status === 'storage_error') {
          setTasksError('Unable to save offline task update to local storage.')
          return
        }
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
    const capturedUserId = currentUserId
    const updatePayload = {
      title: updatedTask.title,
      description: updatedTask.description,
      projectId: updatedTask.projectId,
      priority: updatedTask.priority,
      status: updatedTask.status,
      dueDate: updatedTask.dueDate,
    }
    try {
      const result = await api.patch(`/tasks/${updatedTask.id}`, updatePayload)
      if (currentUserIdRef.current !== capturedUserId) return
      if (!result.data) {
        throw new Error('Failed to edit task.')
      }
      setTasks((prev) =>
        prev.map((task) => (task.id === updatedTask.id ? result.data : task))
      )
      setTasksError(null)
    } catch (err) {
      if (currentUserIdRef.current !== capturedUserId) return
      if (err.isNetworkError) {
        const queueResult = queueOfflineChange(
          {
            entity: 'task',
            action: 'update',
            targetId: updatedTask.id,
            payload: updatePayload,
          },
          capturedUserId
        )
        if (queueResult.status === 'stale_user') return
        if (queueResult.status === 'storage_error') {
          throw new Error(
            'Unable to save offline task changes to local storage.'
          )
        }
        setTasks((prev) =>
          prev.map((task) => (task.id === updatedTask.id ? updatedTask : task))
        )
      } else {
        throw err
      }
    }
  }

  const handleDeleteTask = async (taskId) => {
    const capturedUserId = currentUserId
    try {
      await api.delete(`/tasks/${taskId}`)
      if (currentUserIdRef.current !== capturedUserId) return
      setTasks((prev) => prev.filter((task) => task.id !== taskId))
      setTasksError(null)
    } catch (err) {
      if (currentUserIdRef.current !== capturedUserId) return
      if (err.isNetworkError) {
        const queueResult = queueOfflineChange(
          {
            entity: 'task',
            action: 'delete',
            targetId: taskId,
          },
          capturedUserId
        )
        if (queueResult.status === 'stale_user') return
        if (queueResult.status === 'storage_error') {
          throw new Error(
            'Unable to save offline task deletion to local storage.'
          )
        }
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
          {token &&
            currentUserId &&
            (!isOnline ||
              pendingOfflineCount > 0 ||
              failedOfflineCount > 0) && (
              <div
                role="status"
                className={`mb-4 flex flex-col gap-3 rounded-lg border px-4 py-3 text-sm sm:flex-row sm:items-center sm:justify-between ${
                  !isOnline
                    ? 'border-amber-200 bg-amber-50 text-amber-800'
                    : failedOfflineCount > 0
                      ? 'border-rose-200 bg-rose-50 text-rose-800'
                      : 'border-indigo-200 bg-indigo-50 text-indigo-800'
                }`}
              >
                <div className="space-y-0.5">
                  {!isOnline ? (
                    <p className="font-medium">
                      You are offline. Queued changes are saved locally and will
                      synchronize when connectivity returns.
                    </p>
                  ) : (
                    <p className="font-medium">
                      Offline synchronization status
                    </p>
                  )}
                  {(pendingOfflineCount > 0 || failedOfflineCount > 0) && (
                    <p className="text-xs opacity-90">
                      {pendingOfflineCount} pending{' '}
                      {pendingOfflineCount === 1 ? 'operation' : 'operations'}
                      {failedOfflineCount > 0 &&
                        ` • ${failedOfflineCount} failed ${failedOfflineCount === 1 ? 'operation' : 'operations'}`}
                    </p>
                  )}
                </div>

                {isOnline && pendingOfflineCount > 0 && (
                  <button
                    type="button"
                    onClick={handleManualSync}
                    disabled={!isOnline || isSyncingQueue}
                    className="inline-flex shrink-0 items-center justify-center rounded-lg bg-indigo-600 px-3.5 py-1.5 text-xs font-medium text-white transition hover:bg-indigo-700 disabled:cursor-not-allowed disabled:opacity-60"
                  >
                    {isSyncingQueue ? 'Syncing...' : 'Sync Now'}
                  </button>
                )}
              </div>
            )}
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
