import { useMemo, useState } from 'react'
import { formatDuration } from '../utils/time'

const STATUS_BADGE_CLASSES = {
  Running: 'bg-emerald-50 text-emerald-700',
  Paused: 'bg-amber-50 text-amber-700',
  Completed: 'bg-slate-100 text-slate-700',
}

const ENTRY_TYPE_BADGE_CLASSES = {
  Timer: 'bg-indigo-50 text-indigo-700',
  Manual: 'bg-purple-50 text-purple-700',
}

function TimeHistory({
  entries = [],
  projects = [],
  tasks = [],
  loading = false,
  error = null,
  hasActiveFilters = false,
  onDeleteEntry,
  onClearFilters,
}) {
  const [deletingId, setDeletingId] = useState(null)
  const [deleteError, setDeleteError] = useState('')

  const projectMap = useMemo(() => {
    const map = new Map()
    projects.forEach((p) => map.set(String(p.id), p.name))
    return map
  }, [projects])

  const taskMap = useMemo(() => {
    const map = new Map()
    tasks.forEach((t) => map.set(String(t.id), t.title))
    return map
  }, [tasks])

  const handleDelete = async (entryId) => {
    if (deletingId) return
    if (!window.confirm('Are you sure you want to delete this time entry?')) {
      return
    }

    setDeleteError('')
    setDeletingId(entryId)
    try {
      await onDeleteEntry(entryId)
    } catch (err) {
      setDeleteError(err?.message || 'Failed to delete time entry.')
    } finally {
      setDeletingId(null)
    }
  }

  return (
    <section className="rounded-xl border border-slate-200 bg-white shadow-sm">
      <div className="flex items-center justify-between border-b border-slate-100 px-6 py-4">
        <div>
          <h2 className="text-base font-semibold text-slate-900">
            Time Entries History
          </h2>
          <p className="text-xs text-slate-500">
            {entries.length} {entries.length === 1 ? 'entry' : 'entries'}
          </p>
        </div>
      </div>

      {deleteError && (
        <div
          role="alert"
          className="mx-6 mt-4 rounded-lg border border-rose-200 bg-rose-50 px-3.5 py-2.5 text-sm text-rose-700"
        >
          {deleteError}
        </div>
      )}

      {error && (
        <div
          role="alert"
          className="mx-6 mt-4 rounded-lg border border-rose-200 bg-rose-50 px-3.5 py-2.5 text-sm text-rose-700"
        >
          {error}
        </div>
      )}

      {loading ? (
        <div className="px-6 py-10 text-center text-sm text-slate-500">
          Loading time entries...
        </div>
      ) : entries.length === 0 ? (
        <div className="px-6 py-10 text-center">
          <p className="text-sm font-medium text-slate-700">
            {hasActiveFilters
              ? 'No matching time entries found.'
              : 'No time entries recorded yet.'}
          </p>
          <p className="mt-1 text-xs text-slate-500">
            {hasActiveFilters
              ? 'Try adjusting or clearing your filters.'
              : 'Start the live timer above to record your first session.'}
          </p>
          {hasActiveFilters && onClearFilters && (
            <button
              type="button"
              onClick={onClearFilters}
              className="mt-3 inline-flex items-center rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs font-medium text-slate-700 transition hover:bg-slate-50"
            >
              Clear filters
            </button>
          )}
        </div>
      ) : (
        <div className="overflow-x-auto">
          <table className="w-full text-left text-sm">
            <thead className="border-b border-slate-100 bg-slate-50/70 text-xs font-medium uppercase tracking-wide text-slate-500">
              <tr>
                <th className="px-6 py-3">Date</th>
                <th className="px-4 py-3">Project</th>
                <th className="px-4 py-3">Task</th>
                <th className="px-4 py-3">Description</th>
                <th className="px-4 py-3">Type</th>
                <th className="px-4 py-3">Duration</th>
                <th className="px-4 py-3">Status</th>
                <th className="px-6 py-3 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {entries.map((entry) => {
                const projectName =
                  projectMap.get(String(entry.projectId)) || 'Unknown Project'
                const taskTitle = entry.taskId
                  ? taskMap.get(String(entry.taskId)) || '—'
                  : '—'
                const isDeleting = deletingId === entry.id

                return (
                  <tr key={entry.id} className="hover:bg-slate-50/60">
                    <td className="whitespace-nowrap px-6 py-3.5 text-slate-700">
                      {entry.workDate}
                    </td>
                    <td className="px-4 py-3.5 font-medium text-slate-900">
                      {projectName}
                    </td>
                    <td className="px-4 py-3.5 text-slate-600">{taskTitle}</td>
                    <td className="max-w-xs truncate px-4 py-3.5 text-slate-600">
                      {entry.description || '—'}
                    </td>
                    <td className="whitespace-nowrap px-4 py-3.5">
                      <span
                        className={`inline-flex rounded-full px-2.5 py-0.5 text-xs font-medium ${
                          ENTRY_TYPE_BADGE_CLASSES[entry.entryType] ||
                          'bg-slate-100 text-slate-700'
                        }`}
                      >
                        {entry.entryType}
                      </span>
                    </td>
                    <td className="whitespace-nowrap px-4 py-3.5 font-mono text-slate-900">
                      {formatDuration(entry.durationSeconds)}
                    </td>
                    <td className="whitespace-nowrap px-4 py-3.5">
                      <span
                        className={`inline-flex rounded-full px-2.5 py-0.5 text-xs font-medium ${
                          STATUS_BADGE_CLASSES[entry.status] ||
                          'bg-slate-100 text-slate-700'
                        }`}
                      >
                        {entry.status}
                      </span>
                    </td>
                    <td className="whitespace-nowrap px-6 py-3.5 text-right">
                      {entry.status === 'Completed' && (
                        <button
                          type="button"
                          onClick={() => handleDelete(entry.id)}
                          disabled={Boolean(deletingId)}
                          className="rounded-md px-2.5 py-1 text-xs font-medium text-rose-600 transition hover:bg-rose-50 disabled:cursor-not-allowed disabled:opacity-50"
                        >
                          {isDeleting ? 'Deleting...' : 'Delete'}
                        </button>
                      )}
                    </td>
                  </tr>
                )
              })}
            </tbody>
          </table>
        </div>
      )}
    </section>
  )
}

export default TimeHistory
