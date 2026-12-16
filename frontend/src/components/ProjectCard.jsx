const statusStyles = {
  Completed: 'bg-emerald-50 text-emerald-700',
  'In Progress': 'bg-indigo-50 text-indigo-700',
  'On Hold': 'bg-amber-50 text-amber-700',
}

export default function ProjectCard({
  name,
  category,
  status,
  progress,
  tasksRemaining,
  updated,
  onClick,
}) {
  const badgeStyle = statusStyles[status] || 'bg-slate-100 text-slate-700'

  return (
    <div
      onClick={onClick}
      className={`flex flex-col justify-between rounded-xl border border-slate-200 bg-white p-5 shadow-xs transition-shadow hover:shadow-md ${
        onClick ? 'cursor-pointer' : ''
      }`}
    >
      <div>
        <div className="flex items-start justify-between gap-3">
          <div>
            <h3 className="font-semibold text-slate-900">{name}</h3>
            <p className="mt-0.5 text-xs text-slate-500">{category}</p>
          </div>
          <span
            className={`shrink-0 rounded-full px-2.5 py-0.5 text-xs font-medium ${badgeStyle}`}
          >
            {status}
          </span>
        </div>

        <div className="mt-4">
          <div className="mb-1.5 flex items-center justify-between text-xs">
            <span className="font-medium text-slate-600">Progress</span>
            <span className="font-semibold text-slate-800">{progress}%</span>
          </div>
          <div className="h-2 w-full overflow-hidden rounded-full bg-slate-100">
            <div
              className={`h-full rounded-full transition-all duration-300 ${
                status === 'Completed' ? 'bg-emerald-500' : 'bg-indigo-600'
              }`}
              style={{ width: `${progress}%` }}
            />
          </div>
        </div>
      </div>

      <div className="mt-4 flex items-center justify-between border-t border-slate-100 pt-3 text-xs text-slate-500">
        <span>{tasksRemaining} tasks left</span>
        <span>Updated {updated}</span>
      </div>
    </div>
  )
}
