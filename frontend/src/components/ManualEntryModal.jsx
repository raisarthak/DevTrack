import { useMemo, useState } from 'react'

function getLocalTodayDate() {
  const now = new Date()
  const year = now.getFullYear()
  const month = String(now.getMonth() + 1).padStart(2, '0')
  const day = String(now.getDate()).padStart(2, '0')
  return `${year}-${month}-${day}`
}

export default function ManualEntryModal({
  isOpen,
  onClose,
  onCreateManualEntry,
  projects = [],
  tasks = [],
}) {
  const [mode, setMode] = useState('exact')
  const [projectId, setProjectId] = useState('')
  const [taskId, setTaskId] = useState('')
  const [description, setDescription] = useState('')
  const [workDate, setWorkDate] = useState(() => getLocalTodayDate())
  const [startTime, setStartTime] = useState('')
  const [endTime, setEndTime] = useState('')
  const [hours, setHours] = useState('0')
  const [minutes, setMinutes] = useState('30')
  const [error, setError] = useState('')
  const [isSubmitting, setIsSubmitting] = useState(false)

  const filteredTasks = useMemo(() => {
    if (!projectId) return []
    return tasks.filter((task) => String(task.projectId) === String(projectId))
  }, [tasks, projectId])

  if (!isOpen) return null

  const resetForm = () => {
    setMode('exact')
    setProjectId('')
    setTaskId('')
    setDescription('')
    setWorkDate(getLocalTodayDate())
    setStartTime('')
    setEndTime('')
    setHours('0')
    setMinutes('30')
    setError('')
    setIsSubmitting(false)
  }

  const handleClose = () => {
    if (isSubmitting) return
    resetForm()
    onClose()
  }

  const handleProjectChange = (event) => {
    setProjectId(event.target.value)
    setTaskId('')
    if (error) setError('')
  }

  const handleModeSwitch = (nextMode) => {
    if (isSubmitting || mode === nextMode) return
    setMode(nextMode)
    setError('')
  }

  const handleSubmit = async (event) => {
    event.preventDefault()
    if (isSubmitting) return

    if (!projectId || !workDate) {
      setError('Please select a project and work date.')
      return
    }

    const basePayload = {
      projectId,
      workDate,
      ...(taskId ? { taskId } : {}),
      ...(description.trim() ? { description: description.trim() } : {}),
    }

    let payload = null

    if (mode === 'exact') {
      if (!startTime || !endTime) {
        setError('Please provide both start and end times.')
        return
      }
      const startMs = Date.parse(startTime)
      const endMs = Date.parse(endTime)
      if (Number.isNaN(startMs) || Number.isNaN(endMs)) {
        setError('Please provide valid start and end times.')
        return
      }
      if (endMs <= startMs) {
        setError('End time must be later than start time.')
        return
      }

      payload = {
        ...basePayload,
        startedAt: new Date(startMs).toISOString(),
        endedAt: new Date(endMs).toISOString(),
      }
    } else {
      const parsedHours = Number(hours)
      const parsedMinutes = Number(minutes)

      if (
        !Number.isInteger(parsedHours) ||
        parsedHours < 0 ||
        !Number.isInteger(parsedMinutes) ||
        parsedMinutes < 0 ||
        parsedMinutes > 59
      ) {
        setError('Hours must be >= 0 and minutes must be between 0 and 59.')
        return
      }

      const durationSeconds = parsedHours * 3600 + parsedMinutes * 60
      if (durationSeconds <= 0) {
        setError('Total duration must be greater than zero.')
        return
      }

      payload = {
        ...basePayload,
        durationSeconds,
      }
    }

    setError('')
    setIsSubmitting(true)
    try {
      await onCreateManualEntry(payload)
      resetForm()
      onClose()
    } catch (err) {
      setError(err?.message || 'Failed to save manual time entry.')
    } finally {
      setIsSubmitting(false)
    }
  }

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="manual-entry-modal-title"
    >
      <div className="w-full max-w-lg rounded-2xl bg-white p-6 shadow-xl">
        <div className="flex items-center justify-between border-b border-slate-100 pb-4">
          <h2
            id="manual-entry-modal-title"
            className="text-lg font-semibold text-slate-900"
          >
            Log Manual Time
          </h2>
          <button
            type="button"
            onClick={handleClose}
            disabled={isSubmitting}
            aria-label="Close modal"
            className="rounded-lg px-2 py-1 text-sm text-slate-500 hover:bg-slate-100 disabled:opacity-50"
          >
            ✕
          </button>
        </div>

        <div className="mt-4 flex rounded-lg bg-slate-100 p-1">
          <button
            type="button"
            onClick={() => handleModeSwitch('exact')}
            disabled={isSubmitting}
            className={`flex-1 rounded-md px-3 py-1.5 text-xs font-medium transition ${
              mode === 'exact'
                ? 'bg-white text-slate-900 shadow-sm'
                : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            Exact Time
          </button>
          <button
            type="button"
            onClick={() => handleModeSwitch('duration')}
            disabled={isSubmitting}
            className={`flex-1 rounded-md px-3 py-1.5 text-xs font-medium transition ${
              mode === 'duration'
                ? 'bg-white text-slate-900 shadow-sm'
                : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            Duration Only
          </button>
        </div>

        {error && (
          <div
            role="alert"
            className="mt-4 rounded-lg border border-rose-200 bg-rose-50 px-3.5 py-2.5 text-sm text-rose-700"
          >
            {error}
          </div>
        )}

        <form onSubmit={handleSubmit} className="mt-4 space-y-4">
          <div className="grid gap-4 sm:grid-cols-2">
            <div>
              <label
                htmlFor="manual-project"
                className="mb-1 block text-xs font-medium text-slate-700"
              >
                Project <span className="text-rose-500">*</span>
              </label>
              <select
                id="manual-project"
                value={projectId}
                onChange={handleProjectChange}
                disabled={isSubmitting || projects.length === 0}
                className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 focus:border-indigo-500 focus:outline-none focus:ring-2 focus:ring-indigo-500/20 disabled:bg-slate-50"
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

            <div>
              <label
                htmlFor="manual-task"
                className="mb-1 block text-xs font-medium text-slate-700"
              >
                Task (optional)
              </label>
              <select
                id="manual-task"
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
          </div>

          <div className="grid gap-4 sm:grid-cols-2">
            <div>
              <label
                htmlFor="manual-work-date"
                className="mb-1 block text-xs font-medium text-slate-700"
              >
                Work Date <span className="text-rose-500">*</span>
              </label>
              <input
                id="manual-work-date"
                type="date"
                value={workDate}
                onChange={(event) => setWorkDate(event.target.value)}
                disabled={isSubmitting}
                className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 focus:border-indigo-500 focus:outline-none focus:ring-2 focus:ring-indigo-500/20 disabled:bg-slate-50"
              />
            </div>

            <div>
              <label
                htmlFor="manual-description"
                className="mb-1 block text-xs font-medium text-slate-700"
              >
                Description (optional)
              </label>
              <input
                id="manual-description"
                type="text"
                value={description}
                onChange={(event) => setDescription(event.target.value)}
                disabled={isSubmitting}
                placeholder="What did you work on?"
                className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 focus:border-indigo-500 focus:outline-none focus:ring-2 focus:ring-indigo-500/20 disabled:bg-slate-50"
              />
            </div>
          </div>

          {mode === 'exact' ? (
            <div className="grid gap-4 sm:grid-cols-2">
              <div>
                <label
                  htmlFor="manual-start-time"
                  className="mb-1 block text-xs font-medium text-slate-700"
                >
                  Start Time <span className="text-rose-500">*</span>
                </label>
                <input
                  id="manual-start-time"
                  type="datetime-local"
                  value={startTime}
                  onChange={(event) => setStartTime(event.target.value)}
                  disabled={isSubmitting}
                  className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 focus:border-indigo-500 focus:outline-none focus:ring-2 focus:ring-indigo-500/20 disabled:bg-slate-50"
                />
              </div>

              <div>
                <label
                  htmlFor="manual-end-time"
                  className="mb-1 block text-xs font-medium text-slate-700"
                >
                  End Time <span className="text-rose-500">*</span>
                </label>
                <input
                  id="manual-end-time"
                  type="datetime-local"
                  value={endTime}
                  onChange={(event) => setEndTime(event.target.value)}
                  disabled={isSubmitting}
                  className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 focus:border-indigo-500 focus:outline-none focus:ring-2 focus:ring-indigo-500/20 disabled:bg-slate-50"
                />
              </div>
            </div>
          ) : (
            <div className="grid gap-4 sm:grid-cols-2">
              <div>
                <label
                  htmlFor="manual-hours"
                  className="mb-1 block text-xs font-medium text-slate-700"
                >
                  Hours <span className="text-rose-500">*</span>
                </label>
                <input
                  id="manual-hours"
                  type="number"
                  min="0"
                  step="1"
                  value={hours}
                  onChange={(event) => setHours(event.target.value)}
                  disabled={isSubmitting}
                  className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 focus:border-indigo-500 focus:outline-none focus:ring-2 focus:ring-indigo-500/20 disabled:bg-slate-50"
                />
              </div>

              <div>
                <label
                  htmlFor="manual-minutes"
                  className="mb-1 block text-xs font-medium text-slate-700"
                >
                  Minutes (0–59) <span className="text-rose-500">*</span>
                </label>
                <input
                  id="manual-minutes"
                  type="number"
                  min="0"
                  max="59"
                  step="1"
                  value={minutes}
                  onChange={(event) => setMinutes(event.target.value)}
                  disabled={isSubmitting}
                  className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 focus:border-indigo-500 focus:outline-none focus:ring-2 focus:ring-indigo-500/20 disabled:bg-slate-50"
                />
              </div>
            </div>
          )}

          <div className="flex justify-end gap-2 border-t border-slate-100 pt-4">
            <button
              type="button"
              onClick={handleClose}
              disabled={isSubmitting}
              className="rounded-lg border border-slate-300 bg-white px-4 py-2 text-sm font-medium text-slate-700 transition hover:bg-slate-50 disabled:opacity-50"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={isSubmitting || projects.length === 0}
              className="rounded-lg bg-indigo-600 px-4 py-2 text-sm font-medium text-white transition hover:bg-indigo-700 disabled:cursor-not-allowed disabled:opacity-60"
            >
              {isSubmitting ? 'Saving...' : 'Save Entry'}
            </button>
          </div>
        </form>
      </div>
    </div>
  )
}
