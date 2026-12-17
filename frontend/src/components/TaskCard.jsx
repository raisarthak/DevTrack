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

export default function TaskCard({ task, onUpdateTask }) {
  if (!task) return null

  const priorityBadge =
    priorityStyles[task.priority] || 'bg-slate-100 text-slate-700'
  const statusBadge =
    statusStyles[task.status] || 'bg-slate-100 text-slate-600'

  return (
    <div className="flex flex-col justify-between rounded-xl border border-slate-200 bg-white p-5 shadow-xs transition-shadow hover:shadow-md">
      <div>
        <div className="flex flex-wrap items-start justify-between gap-2">
          <h3 className="font-semibold text-slate-900">{task.title}</h3>
          <span
            className={`shrink-0 rounded-full px-2.5 py-0.5 text-xs font-medium ${priorityBadge}`}
          >
            {task.priority}
          </span>
        </div>

        <p className="mt-2 text-sm text-slate-500">
          {task.description || 'No description provided.'}
        </p>
      </div>

      <div className="mt-4 flex flex-wrap items-center justify-between gap-2 border-t border-slate-100 pt-3">
        <select
          value={task.status}
          onClick={(e) => e.stopPropagation()}
          onChange={(e) => {
            e.stopPropagation()
            onUpdateTask?.(task.id, e.target.value)
          }}
          aria-label={`Status for ${task.title}`}
          className={`rounded-full px-2.5 py-0.5 text-xs font-medium focus:outline-none ${statusBadge}`}
        >
          <option value="To Do">To Do</option>
          <option value="In Progress">In Progress</option>
          <option value="Completed">Completed</option>
        </select>

        <div className="flex items-center gap-1.5 text-xs text-slate-500">
          <svg
            className="h-4 w-4 text-slate-400"
            fill="none"
            stroke="currentColor"
            viewBox="0 0 24 24"
          >
            <path
              strokeLinecap="round"
              strokeLinejoin="round"
              strokeWidth={1.8}
              d="M8 7V3m8 4V3m-9 8h10M5 21h14a2 2 0 002-2V7a2 2 0 00-2-2H5a2 2 0 00-2 2v12a2 2 0 002 2z"
            />
          </svg>
          <span>Due {task.dueDate}</span>
        </div>
      </div>
    </div>
  )
}
