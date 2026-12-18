import ProjectCard from '../components/ProjectCard'
import StatCard from '../components/StatCard'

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

export default function Dashboard({
  projects = [],
  tasks = [],
  searchQuery = '',
  onSearchChange,
  onSelectProject,
}) {
  const totalProjects = projects.length
  const totalTasks = tasks.length
  const completedTasks = tasks.filter((t) => t.status === 'Completed').length
  const pendingTasks = tasks.filter((t) => t.status === 'To Do').length
  const inProgressTasks = tasks.filter((t) => t.status === 'In Progress').length

  const stats = [
    {
      title: 'Total Projects',
      value: totalProjects,
      subtitle: 'Across workspace',
    },
    {
      title: 'Total Tasks',
      value: totalTasks,
      subtitle: 'All tracked tasks',
    },
    {
      title: 'Completed Tasks',
      value: completedTasks,
      subtitle: 'Finished',
    },
    {
      title: 'Pending Tasks',
      value: pendingTasks,
      subtitle: 'To Do',
    },
    {
      title: 'In-Progress Tasks',
      value: inProgressTasks,
      subtitle: 'Currently active',
    },
  ]
  const getPercentage = (count) =>
    totalTasks === 0 ? 0 : Math.round((count / totalTasks) * 100)

  const statusOverview = [
    {
      label: 'To Do',
      count: pendingTasks,
      percentage: getPercentage(pendingTasks),
      barColor: 'bg-slate-500',
    },
    {
      label: 'In Progress',
      count: inProgressTasks,
      percentage: getPercentage(inProgressTasks),
      barColor: 'bg-indigo-600',
    },
    {
      label: 'Completed',
      count: completedTasks,
      percentage: getPercentage(completedTasks),
      barColor: 'bg-emerald-500',
    },
  ]

  const recentTasks = [...tasks]
    .sort((a, b) => (b.createdAt || '').localeCompare(a.createdAt || ''))
    .slice(0, 3)

  const filteredProjects = projects.filter(
    (project) =>
      project.name.toLowerCase().includes(searchQuery.toLowerCase()) ||
      project.category.toLowerCase().includes(searchQuery.toLowerCase())
  )

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-2xl font-bold text-slate-900">
            Welcome back to DevTrack
          </h1>
          <p className="mt-1 text-sm text-slate-500">
            Here is an overview of your projects and daily tasks.
          </p>
        </div>

        <div className="sm:hidden">
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => onSearchChange?.(e.target.value)}
            placeholder="Search projects..."
            className="w-full rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm text-slate-700 placeholder-slate-400 focus:border-indigo-500 focus:outline-none"
          />
        </div>
      </div>

      <section className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-5">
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
            Task Status Overview
          </h2>
          <span className="text-xs font-medium text-slate-400">
            {totalTasks} {totalTasks === 1 ? 'task' : 'tasks'} total
          </span>
        </div>

        <div className="space-y-4">
          {statusOverview.map((item) => (
            <div key={item.label}>
              <div className="mb-1.5 flex items-center justify-between text-sm">
                <span className="font-medium text-slate-700">{item.label}</span>
                <span className="text-xs font-medium text-slate-500">
                  {item.count} ({item.percentage}%)
                </span>
              </div>
              <div className="h-2.5 w-full overflow-hidden rounded-full bg-slate-100">
                <div
                  className={`h-full rounded-full transition-all duration-300 ${item.barColor}`}
                  style={{ width: `${item.percentage}%` }}
                />
              </div>
            </div>
          ))}
        </div>
      </section>

      <section className="rounded-xl border border-slate-200 bg-white p-5 shadow-xs">
        <div className="mb-4 flex items-center justify-between">
          <h2 className="text-lg font-semibold text-slate-900">Recent Tasks</h2>
          <span className="text-xs font-medium text-slate-400">
            Latest {recentTasks.length} of {totalTasks}
          </span>
        </div>

        {recentTasks.length > 0 ? (
          <div className="divide-y divide-slate-100">
            {recentTasks.map((task) => {
              const priorityBadge =
                priorityStyles[task.priority] || 'bg-slate-100 text-slate-700'
              const statusBadge =
                statusStyles[task.status] || 'bg-slate-100 text-slate-600'

              return (
                <div
                  key={task.id}
                  className="flex flex-col gap-2 py-3 sm:flex-row sm:items-center sm:justify-between"
                >
                  <div>
                    <p className="font-medium text-slate-800">{task.title}</p>
                    <p className="text-xs text-slate-400">
                      {task.dueDate ? `Due ${task.dueDate}` : 'No due date'}
                    </p>
                  </div>

                  <div className="flex flex-wrap items-center gap-2">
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
                </div>
              )
            })}
          </div>
        ) : (
          <div className="rounded-lg border border-dashed border-slate-200 p-6 text-center">
            <p className="text-sm font-medium text-slate-700">No tasks yet</p>
            <p className="mt-1 text-xs text-slate-400">
              Create a task on the Tasks page to see it here.
            </p>
          </div>
        )}
      </section>

      <section className="space-y-4">
        <div className="flex items-center justify-between">
          <h2 className="text-lg font-semibold text-slate-900">
            Recent Projects
          </h2>
          <span className="text-xs font-medium text-slate-400">
            {filteredProjects.length} of {projects.length} projects
          </span>
        </div>

        {filteredProjects.length > 0 ? (
          <div className="grid grid-cols-1 gap-4 md:grid-cols-2 xl:grid-cols-3">
            {filteredProjects.map((project) => (
              <ProjectCard
                key={project.id ?? project.name}
                {...project}
                onClick={() => onSelectProject?.(project)}
              />
            ))}
          </div>
        ) : (
          <div className="rounded-xl border border-dashed border-slate-300 bg-white p-8 text-center">
            <p className="text-sm font-medium text-slate-700">
              No projects match &ldquo;{searchQuery}&rdquo;
            </p>
            <p className="mt-1 text-xs text-slate-400">
              Try searching with a different keyword.
            </p>
          </div>
        )}
      </section>
    </div>
  )
}
