import { useState } from 'react'
import CreateProjectModal from '../components/CreateProjectModal'
import ProjectCard from '../components/ProjectCard'

export default function Projects({
  projects = [],
  searchQuery = '',
  onSearchChange,
  onAddProject,
  onSelectProject,
}) {
  const [isCreateOpen, setIsCreateOpen] = useState(false)
  const filteredProjects = projects.filter(
    (project) =>
      project.name.toLowerCase().includes(searchQuery.toLowerCase()) ||
      project.category.toLowerCase().includes(searchQuery.toLowerCase())
  )

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-2xl font-bold text-slate-900">Projects</h1>
          <p className="mt-1 text-sm text-slate-500">
            Browse and track progress across all your active and completed
            projects.
          </p>
          <CreateProjectModal
        isOpen={isCreateOpen}
        onClose={() => setIsCreateOpen(false)}
        onAddProject={onAddProject}
      />
    </div>

        <div className="flex items-center gap-3 self-start sm:self-auto">
          <span className="rounded-full bg-slate-100 px-3 py-1 text-xs font-medium text-slate-600">
            {filteredProjects.length} of {projects.length} projects
          </span>
          <button
            type="button"
            onClick={() => setIsCreateOpen(true)}
            className="rounded-lg bg-indigo-600 px-4 py-2 text-sm font-medium text-white transition-colors hover:bg-indigo-700"
          >
            + Create Project
          </button>
        </div>
        <CreateProjectModal
        isOpen={isCreateOpen}
        onClose={() => setIsCreateOpen(false)}
        onAddProject={onAddProject}
      />
    </div>

      <div className="sm:hidden">
        <input
          type="text"
          value={searchQuery}
          onChange={(e) => onSearchChange?.(e.target.value)}
          placeholder="Search projects..."
          className="w-full rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm text-slate-700 placeholder-slate-400 focus:border-indigo-500 focus:outline-none"
        />
        <CreateProjectModal
        isOpen={isCreateOpen}
        onClose={() => setIsCreateOpen(false)}
        onAddProject={onAddProject}
      />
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
          <CreateProjectModal
        isOpen={isCreateOpen}
        onClose={() => setIsCreateOpen(false)}
        onAddProject={onAddProject}
      />
    </div>
      ) : (
        <div className="rounded-xl border border-dashed border-slate-300 bg-white p-8 text-center">
          <p className="text-sm font-medium text-slate-700">
            No projects match &ldquo;{searchQuery}&rdquo;
          </p>
          <p className="mt-1 text-xs text-slate-400">
            Try searching with a different keyword.
          </p>
          <CreateProjectModal
        isOpen={isCreateOpen}
        onClose={() => setIsCreateOpen(false)}
        onAddProject={onAddProject}
      />
    </div>
      )}
      <CreateProjectModal
        isOpen={isCreateOpen}
        onClose={() => setIsCreateOpen(false)}
        onAddProject={onAddProject}
      />
    </div>
  )
}
