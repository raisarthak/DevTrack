const priorityStyles = {
  High: 'bg-red-50 text-red-700',
  Medium: 'bg-amber-50 text-amber-700',
  Low: 'bg-slate-100 text-slate-700',
}

const statusStyles = {
  Completed: 'bg-emerald-50 text-emerald-700',
  'In Progress': 'bg-indigo-50 text-indigo-700',
  'To Do': 'bg-slate-100 text-slate-600',
}

export default function TaskDetailsModal({
  task,
  projects = [],
  onClose,
  onEdit,
}) {
  if (!task) return null

  const associatedProject = projects.find(
    (project) => String(project.id) === String(task.projectId)
  )

  const priorityBadge =
    priorityStyles[task.priority] || 'bg-slate-100 text-slate-700'
  const statusBadge =
    statusStyles[task.status] || 'bg-slate-100 text-slate-600'

  return (
    <div className="fixed inset-0 z-40 flex items-center justify-center bg-slate-900/40 p-4">
      <div className="w-full max-w-lg rounded-xl bg-white p-6 shadow-xl">
        <div className="flex items-start justify-between gap-3 border-b border-slate-100 pb-4">
          <div>
            <div className="flex flex-wrap items-center gap-2">
              <h2 className="text-lg font-semibold text-slate-900">
                {task.title}
              </h2>
              <span
                className={`rounded-full px-2.5 py-0.5 text-xs font-medium ${priorityBadge}`}
              >
                {task.priority}
              </span>
              <span
                className={`rounded-full px-2.5 py-0.5 text-xs font-medium ${statusBadge}`}
              >
                {task.status}
              </span>
            </div>
            <p className="mt-1 text-xs text-slate-500">
              Project:{' '}
              <span className="font-medium text-slate-700">
                {associatedProject ? associatedProject.name : 'Unassigned'}
              </span>
            </p>
          </div>

          <button
            type="button"
            onClick={onClose}
            className="rounded-lg p-1 text-slate-400 hover:bg-slate-100 hover:text-slate-600"
            aria-label="Close modal"
          >
            <svg
              className="h-5 w-5"
              fill="none"
              stroke="currentColor"
              viewBox="0 0 24 24"
            >
              <path
                strokeLinecap="round"
                strokeLinejoin="round"
                strokeWidth={2}
                d="M6 18L18 6M6 6l12 12"
              />
            </svg>
          </button>
        </div>

        <div className="mt-4 space-y-4">
          <div>
            <p className="text-xs font-medium uppercase tracking-wider text-slate-400">
              Description
            </p>
            <p className="mt-1 text-sm text-slate-600">
              {task.description || 'No description provided.'}
            </p>
          </div>

          <div className="grid grid-cols-2 gap-3 rounded-lg bg-slate-50 p-4 text-sm">
            <div>
              <p className="text-xs text-slate-400">Due Date</p>
              <p className="mt-0.5 font-medium text-slate-800">
                {task.dueDate || 'Not set'}
              </p>
            </div>
            <div>
              <p className="text-xs text-slate-400">Created At</p>
              <p className="mt-0.5 font-medium text-slate-800">
                {task.createdAt || 'Not set'}
              </p>
            </div>
          </div>
        </div>

        <div className="mt-6 flex justify-end gap-3 border-t border-slate-100 pt-4">
          {onEdit && (
            <button
              type="button"
              onClick={() => onEdit(task)}
              className="rounded-lg border border-slate-200 px-4 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50"
            >
              Edit
            </button>
          )}
          <button
            type="button"
            onClick={onClose}
            className="rounded-lg bg-slate-900 px-4 py-2 text-sm font-medium text-white hover:bg-slate-800"
          >
            Close
          </button>
        </div>
      </div>
    </div>
  )
}
