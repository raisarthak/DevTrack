import { useMemo, useState } from 'react'

function TimeFilters({
  projects = [],
  tasks = [],
  loading = false,
  onApplyFilters,
  onClearFilters,
}) {
  const [projectId, setProjectId] = useState('')
  const [taskId, setTaskId] = useState('')
  const [startDate, setStartDate] = useState('')
  const [endDate, setEndDate] = useState('')
  const [error, setError] = useState('')

  const filteredTasks = useMemo(() => {
    if (!projectId) return []
    return tasks.filter((task) => String(task.projectId) === String(projectId))
  }, [tasks, projectId])

  const handleProjectChange = (event) => {
    setProjectId(event.target.value)
    setTaskId('')
    if (error) setError('')
  }

  const handleApply = (event) => {
    event.preventDefault()

    if (startDate && endDate && endDate < startDate) {
      setError('End date cannot be earlier than start date.')
      return
    }

    setError('')
    const activeFilters = {}
    if (projectId) activeFilters.projectId = projectId
    if (taskId) activeFilters.taskId = taskId
    if (startDate) activeFilters.startDate = startDate
    if (endDate) activeFilters.endDate = endDate

    onApplyFilters(activeFilters)
  }

  const handleClear = () => {
    setProjectId('')
    setTaskId('')
    setStartDate('')
    setEndDate('')
    setError('')
    if (onClearFilters) {
      onClearFilters()
    } else {
      onApplyFilters({})
    }
  }

  return (
    <section className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm">
      <h2 className="text-sm font-semibold text-slate-900">Filter History</h2>

      {error && (
        <div
          role="alert"
          className="mt-3 rounded-lg border border-rose-200 bg-rose-50 px-3 py-2 text-xs text-rose-700"
        >
          {error}
        </div>
      )}

      <form onSubmit={handleApply} className="mt-4 grid gap-3 sm:grid-cols-12">
        <div className="sm:col-span-3">
          <label
            htmlFor="filter-project"
            className="mb-1 block text-xs font-medium text-slate-700"
          >
            Project
          </label>
          <select
            id="filter-project"
            value={projectId}
            onChange={handleProjectChange}
            disabled={loading}
            className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 focus:border-indigo-500 focus:outline-none focus:ring-2 focus:ring-indigo-500/20 disabled:bg-slate-50"
          >
            <option value="">All projects</option>
            {projects.map((project) => (
              <option key={project.id} value={project.id}>
                {project.name}
              </option>
            ))}
          </select>
        </div>

        <div className="sm:col-span-3">
          <label
            htmlFor="filter-task"
            className="mb-1 block text-xs font-medium text-slate-700"
          >
            Task
          </label>
          <select
            id="filter-task"
            value={taskId}
            onChange={(event) => setTaskId(event.target.value)}
            disabled={loading || !projectId || filteredTasks.length === 0}
            className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 focus:border-indigo-500 focus:outline-none focus:ring-2 focus:ring-indigo-500/20 disabled:bg-slate-50 disabled:text-slate-400"
          >
            <option value="">
              {!projectId
                ? 'Select project first'
                : filteredTasks.length === 0
                  ? 'No tasks for project'
                  : 'All tasks'}
            </option>
            {filteredTasks.map((task) => (
              <option key={task.id} value={task.id}>
                {task.title}
              </option>
            ))}
          </select>
        </div>

        <div className="sm:col-span-2">
          <label
            htmlFor="filter-start-date"
            className="mb-1 block text-xs font-medium text-slate-700"
          >
            Start Date
          </label>
          <input
            id="filter-start-date"
            type="date"
            value={startDate}
            onChange={(event) => {
              setStartDate(event.target.value)
              if (error) setError('')
            }}
            disabled={loading}
            className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 focus:border-indigo-500 focus:outline-none focus:ring-2 focus:ring-indigo-500/20 disabled:bg-slate-50"
          />
        </div>

        <div className="sm:col-span-2">
          <label
            htmlFor="filter-end-date"
            className="mb-1 block text-xs font-medium text-slate-700"
          >
            End Date
          </label>
          <input
            id="filter-end-date"
            type="date"
            value={endDate}
            onChange={(event) => {
              setEndDate(event.target.value)
              if (error) setError('')
            }}
            disabled={loading}
            className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 focus:border-indigo-500 focus:outline-none focus:ring-2 focus:ring-indigo-500/20 disabled:bg-slate-50"
          />
        </div>

        <div className="flex items-end gap-2 sm:col-span-2">
          <button
            type="submit"
            disabled={loading}
            className="inline-flex flex-1 items-center justify-center rounded-lg bg-indigo-600 px-3 py-2 text-sm font-medium text-white transition hover:bg-indigo-700 disabled:cursor-not-allowed disabled:opacity-60"
          >
            Apply
          </button>
          <button
            type="button"
            onClick={handleClear}
            disabled={loading}
            className="inline-flex items-center justify-center rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm font-medium text-slate-700 transition hover:bg-slate-50 disabled:cursor-not-allowed disabled:opacity-60"
          >
            Clear
          </button>
        </div>
      </form>
    </section>
  )
}

export default TimeFilters
