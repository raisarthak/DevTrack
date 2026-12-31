import { useEffect, useMemo, useState } from 'react'
import { calculateElapsedSeconds, formatDuration } from '../utils/time'

function TimerPanel({
  projects = [],
  tasks = [],
  activeTimer = null,
  onStartTimer,
  onPauseTimer,
  onResumeTimer,
  onStopTimer,
}) {
  const [projectId, setProjectId] = useState('')
  const [taskId, setTaskId] = useState('')
  const [description, setDescription] = useState('')
  const [isSubmitting, setIsSubmitting] = useState(false)
  const [error, setError] = useState('')
  const [now, setNow] = useState(() => Date.now())

  const isRunning = activeTimer?.status === 'Running'

  useEffect(() => {
    if (!isRunning) return undefined

    const intervalId = setInterval(() => {
      setNow(Date.now())
    }, 1000)

    return () => {
      clearInterval(intervalId)
    }
  }, [isRunning])

  const filteredTasks = useMemo(() => {
    if (!projectId) return []
    return tasks.filter((task) => String(task.projectId) === String(projectId))
  }, [tasks, projectId])

  const activeProject = useMemo(() => {
    if (!activeTimer) return null
    return projects.find(
      (project) => String(project.id) === String(activeTimer.projectId)
    )
  }, [projects, activeTimer])

  const activeTask = useMemo(() => {
    if (!activeTimer?.taskId) return null
    return tasks.find((task) => String(task.id) === String(activeTimer.taskId))
  }, [tasks, activeTimer])

  const handleProjectChange = (event) => {
    setProjectId(event.target.value)
    setTaskId('')
    if (error) setError('')
  }

  const handleStart = async (event) => {
    event.preventDefault()
    if (isSubmitting) return

    if (!projectId) {
      setError('Please select a project before starting the timer.')
      return
    }

    setError('')
    setIsSubmitting(true)
    try {
      const payload = {
        projectId,
        ...(taskId ? { taskId } : {}),
        ...(description.trim() ? { description: description.trim() } : {}),
      }
      await onStartTimer(payload)
      setProjectId('')
      setTaskId('')
      setDescription('')
      setNow(Date.now())
    } catch (err) {
      setError(err?.message || 'Failed to start timer. Please try again.')
    } finally {
      setIsSubmitting(false)
    }
  }

  const handlePause = async () => {
    if (!activeTimer || isSubmitting) return
    setError('')
    setIsSubmitting(true)
    try {
      await onPauseTimer(activeTimer.id)
    } catch (err) {
      setError(err?.message || 'Failed to pause timer. Please try again.')
    } finally {
      setIsSubmitting(false)
    }
  }

  const handleResume = async () => {
    if (!activeTimer || isSubmitting) return
    setError('')
    setIsSubmitting(true)
    try {
      await onResumeTimer(activeTimer.id)
      setNow(Date.now())
    } catch (err) {
      setError(err?.message || 'Failed to resume timer. Please try again.')
    } finally {
      setIsSubmitting(false)
    }
  }

  const handleStop = async () => {
    if (!activeTimer || isSubmitting) return
    setError('')
    setIsSubmitting(true)
    try {
      await onStopTimer(activeTimer.id)
    } catch (err) {
      setError(err?.message || 'Failed to stop timer. Please try again.')
    } finally {
      setIsSubmitting(false)
    }
  }

  const elapsedSeconds = calculateElapsedSeconds(activeTimer, now)

  return (
    <section className="rounded-xl border border-slate-200 bg-white p-6 shadow-sm">
      <div className="flex items-center justify-between gap-4 border-b border-slate-100 pb-4">
        <div className="flex items-center gap-2.5">
          <div className="flex h-9 w-9 items-center justify-center rounded-lg bg-indigo-50 text-indigo-600">
            <svg className="h-5 w-5" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
              <circle cx="12" cy="12" r="10" />
              <polyline points="12 6 12 12 16 14" />
            </svg>
          </div>
          <div>
            <h2 className="text-base font-semibold text-slate-900">
              Live Timer
            </h2>
            <p className="text-xs text-slate-500">
              Track time against your projects and tasks
            </p>
          </div>
        </div>

        {activeTimer && (
          <span
            className={`inline-flex items-center rounded-full px-2.5 py-1 text-xs font-medium ${
              isRunning
                ? 'bg-emerald-50 text-emerald-700'
                : 'bg-amber-50 text-amber-700'
            }`}
          >
            {activeTimer.status}
          </span>
        )}
      </div>

      {error && (
        <div
          role="alert"
          className="mt-4 flex items-center gap-2 rounded-lg border border-rose-200 bg-rose-50 px-3.5 py-2.5 text-sm text-rose-700"
        >
          <svg className="h-4 w-4 shrink-0" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
            <circle cx="12" cy="12" r="10" />
            <line x1="12" y1="8" x2="12" y2="12" />
            <line x1="12" y1="16" x2="12.01" y2="16" />
          </svg>
          <span>{error}</span>
        </div>
      )}

      {activeTimer ? (
        <div className="mt-5 flex flex-col gap-5 sm:flex-row sm:items-center sm:justify-between">
          <div className="space-y-1">
            <p className="text-sm font-semibold text-slate-900">
              {activeProject?.name || 'Unknown Project'}
            </p>
            {activeTask && (
              <p className="text-xs font-medium text-indigo-600">
                Task: {activeTask.title}
              </p>
            )}
            {activeTimer.description && (
              <p className="text-sm text-slate-600">
                {activeTimer.description}
              </p>
            )}
          </div>

          <div className="flex flex-wrap items-center gap-4">
            <div
              data-testid="timer-display"
              className="font-mono text-2xl font-bold tracking-tight text-slate-900"
            >
              {formatDuration(elapsedSeconds)}
            </div>

            <div className="flex items-center gap-2">
              {isRunning ? (
                <button
                  type="button"
                  onClick={handlePause}
                  disabled={isSubmitting}
                  className="inline-flex items-center gap-1.5 rounded-lg bg-amber-500 px-3.5 py-2 text-sm font-medium text-white transition hover:bg-amber-600 disabled:cursor-not-allowed disabled:opacity-60"
                >
                  <svg className="h-4 w-4" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                    <rect x="6" y="4" width="4" height="16" />
                    <rect x="14" y="4" width="4" height="16" />
                  </svg>
                  Pause
                </button>
              ) : (
                <button
                  type="button"
                  onClick={handleResume}
                  disabled={isSubmitting}
                  className="inline-flex items-center gap-1.5 rounded-lg bg-emerald-600 px-3.5 py-2 text-sm font-medium text-white transition hover:bg-emerald-700 disabled:cursor-not-allowed disabled:opacity-60"
                >
                  <svg className="h-4 w-4" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                    <polygon points="5 3 19 12 5 21 5 3" />
                  </svg>
                  Resume
                </button>
              )}

              <button
                type="button"
                onClick={handleStop}
                disabled={isSubmitting}
                className="inline-flex items-center gap-1.5 rounded-lg bg-rose-600 px-3.5 py-2 text-sm font-medium text-white transition hover:bg-rose-700 disabled:cursor-not-allowed disabled:opacity-60"
              >
                <svg className="h-4 w-4" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                  <rect x="4" y="4" width="16" height="16" rx="2" />
                </svg>
                Stop
              </button>
            </div>
          </div>
        </div>
      ) : (
        <form onSubmit={handleStart} className="mt-5 grid gap-4 sm:grid-cols-12">
          <div className="sm:col-span-4">
            <label
              htmlFor="timer-project"
              className="mb-1.5 block text-xs font-medium text-slate-700"
            >
              Project <span className="text-rose-500">*</span>
            </label>
            <select
              id="timer-project"
              value={projectId}
              onChange={handleProjectChange}
              disabled={isSubmitting || projects.length === 0}
              className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 focus:border-indigo-500 focus:outline-none focus:ring-2 focus:ring-indigo-500/20 disabled:bg-slate-50 disabled:text-slate-400"
            >
              <option value="">
                {projects.length === 0
                  ? 'No projects available'
                  : 'Select a project'}
              </option>
              {projects.map((project) => (
                <option key={project.id} value={project.id}>
                  {project.name}
                </option>
              ))}
            </select>
          </div>

          <div className="sm:col-span-3">
            <label
              htmlFor="timer-task"
              className="mb-1.5 block text-xs font-medium text-slate-700"
            >
              Task (optional)
            </label>
            <select
              id="timer-task"
              value={taskId}
              onChange={(event) => setTaskId(event.target.value)}
              disabled={
                isSubmitting || !projectId || filteredTasks.length === 0
              }
              className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 focus:border-indigo-500 focus:outline-none focus:ring-2 focus:ring-indigo-500/20 disabled:bg-slate-50 disabled:text-slate-400"
            >
              <option value="">
                {!projectId
                  ? 'Select project first'
                  : filteredTasks.length === 0
                    ? 'No tasks for project'
                    : 'No specific task'}
              </option>
              {filteredTasks.map((task) => (
                <option key={task.id} value={task.id}>
                  {task.title}
                </option>
              ))}
            </select>
          </div>

          <div className="sm:col-span-3">
            <label
              htmlFor="timer-description"
              className="mb-1.5 block text-xs font-medium text-slate-700"
            >
              Description (optional)
            </label>
            <input
              id="timer-description"
              type="text"
              value={description}
              onChange={(event) => setDescription(event.target.value)}
              disabled={isSubmitting}
              placeholder="What are you working on?"
              className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 placeholder:text-slate-400 focus:border-indigo-500 focus:outline-none focus:ring-2 focus:ring-indigo-500/20 disabled:bg-slate-50"
            />
          </div>

          <div className="flex items-end sm:col-span-2">
            <button
              type="submit"
              disabled={isSubmitting || projects.length === 0}
              className="inline-flex w-full items-center justify-center gap-1.5 rounded-lg bg-indigo-600 px-4 py-2 text-sm font-medium text-white transition hover:bg-indigo-700 disabled:cursor-not-allowed disabled:opacity-60"
            >
              <svg className="h-4 w-4" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                <polygon points="5 3 19 12 5 21 5 3" />
              </svg>
              {isSubmitting ? 'Starting...' : 'Start'}
            </button>
          </div>
        </form>
      )}
    </section>
  )
}

export default TimerPanel
