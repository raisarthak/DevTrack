import ProjectCard from '../components/ProjectCard'
import StatCard from '../components/StatCard'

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
