import StatCard from '../components/StatCard'

const stats = [
  {
    title: 'Total Projects',
    value: 6,
    subtitle: '2 updated today',
  },
  {
    title: 'Active Tasks',
    value: 14,
    subtitle: '5 due this week',
  },
  {
    title: 'Completed Tasks',
    value: 32,
    subtitle: 'Last 7 days',
  },
  {
    title: 'Pending Tasks',
    value: 8,
    subtitle: 'Waiting for review',
  },
]

const recentProjects = [
  {
    name: 'DevTrack Frontend',
    status: 'In Progress',
    tasksRemaining: 4,
    updated: '2 hours ago',
  },
  {
    name: 'API Gateway Service',
    status: 'In Progress',
    tasksRemaining: 7,
    updated: 'Yesterday',
  },
  {
    name: 'Portfolio Redesign',
    status: 'Completed',
    tasksRemaining: 0,
    updated: '3 days ago',
  },
]

export default function Dashboard() {
  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-slate-900">
          Welcome back to DevTrack
        </h1>
        <p className="mt-1 text-sm text-slate-500">
          Here is an overview of your projects and daily tasks.
        </p>
      </div>

      <section className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
        {stats.map((stat) => (
          <StatCard
            key={stat.title}
            title={stat.title}
            value={stat.value}
            subtitle={stat.subtitle}
          />
        ))}
      </section>

      <section className="rounded-xl border border-slate-200 bg-white p-5 shadow-xs">
        <div className="mb-4 flex items-center justify-between">
          <h2 className="text-lg font-semibold text-slate-900">
            Recent Projects
          </h2>
          <span className="text-xs font-medium text-slate-400">
            {recentProjects.length} projects
          </span>
        </div>

        <div className="divide-y divide-slate-100">
          {recentProjects.map((project) => (
            <div
              key={project.name}
              className="flex flex-col gap-2 py-3 sm:flex-row sm:items-center sm:justify-between"
            >
              <div>
                <p className="font-medium text-slate-800">{project.name}</p>
                <p className="text-xs text-slate-400">
                  Updated {project.updated}
                </p>
              </div>

              <div className="flex items-center gap-3">
                <span className="text-xs text-slate-500">
                  {project.tasksRemaining} tasks left
                </span>
                <span
                  className={`rounded-full px-2.5 py-0.5 text-xs font-medium ${
                    project.status === 'Completed'
                      ? 'bg-emerald-50 text-emerald-700'
                      : 'bg-indigo-50 text-indigo-700'
                  }`}
                >
                  {project.status}
                </span>
              </div>
            </div>
          ))}
        </div>
      </section>
    </div>
  )
}
