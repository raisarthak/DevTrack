const statusStyles = {
  Completed: 'bg-emerald-50 text-emerald-700',
  'In Progress': 'bg-indigo-50 text-indigo-700',
  'On Hold': 'bg-amber-50 text-amber-700',
}

export default function ProjectDetailsModal({ project, onClose }) {
  if (!project) return null

  const badgeStyle =
    statusStyles[project.status] || 'bg-slate-100 text-slate-700'

  return (
    <div className="fixed inset-0 z-40 flex items-center justify-center bg-slate-900/40 p-4">
      <div className="w-full max-w-lg rounded-xl bg-white p-6 shadow-xl">
        <div className="flex items-start justify-between gap-3 border-b border-slate-100 pb-4">
          <div>
            <div className="flex flex-wrap items-center gap-2">
              <h2 className="text-lg font-semibold text-slate-900">
                {project.name}
              </h2>
              <span
                className={`rounded-full px-2.5 py-0.5 text-xs font-medium ${badgeStyle}`}
              >
                {project.status}
              </span>
            </div>
            <p className="mt-0.5 text-xs text-slate-500">{project.category}</p>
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
              {project.description || 'No description provided.'}
            </p>
          </div>

          <div>
            <div className="mb-1.5 flex items-center justify-between text-xs">
              <span className="font-medium text-slate-600">Progress</span>
              <span className="font-semibold text-slate-800">
                {project.progress}%
              </span>
            </div>
            <div className="h-2.5 w-full overflow-hidden rounded-full bg-slate-100">
              <div
                className={`h-full rounded-full transition-all duration-300 ${
                  project.status === 'Completed'
                    ? 'bg-emerald-500'
                    : 'bg-indigo-600'
                }`}
                style={{ width: `${project.progress}%` }}
              />
            </div>
          </div>

          <div className="grid grid-cols-2 gap-3 rounded-lg bg-slate-50 p-4 text-sm">
            <div>
              <p className="text-xs text-slate-400">Start Date</p>
              <p className="mt-0.5 font-medium text-slate-800">
                {project.startDate || 'Not set'}
              </p>
            </div>
            <div>
              <p className="text-xs text-slate-400">Deadline</p>
              <p className="mt-0.5 font-medium text-slate-800">
                {project.deadline || 'Not set'}
              </p>
            </div>
            <div>
              <p className="text-xs text-slate-400">Tasks Remaining</p>
              <p className="mt-0.5 font-medium text-slate-800">
                {project.tasksRemaining}
              </p>
            </div>
            <div>
              <p className="text-xs text-slate-400">Last Updated</p>
              <p className="mt-0.5 font-medium text-slate-800">
                {project.updated}
              </p>
            </div>
          </div>
        </div>

        <div className="mt-6 flex justify-end border-t border-slate-100 pt-4">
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
