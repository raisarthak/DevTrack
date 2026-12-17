import { useState } from 'react'
import CreateTaskModal from '../components/CreateTaskModal'
import TaskCard from '../components/TaskCard'

export default function Tasks({
  tasks = [],
  projects = [],
  searchQuery = '',
  onAddTask,
}) {
  const [isCreateModalOpen, setIsCreateModalOpen] = useState(false)
  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-2xl font-bold text-slate-900">Tasks</h1>
          <p className="mt-1 text-sm text-slate-500">
            Track and manage your daily development tasks across all projects.
          </p>
          <CreateTaskModal
        isOpen={isCreateModalOpen}
        onClose={() => setIsCreateModalOpen(false)}
        onAddTask={onAddTask}
        projects={projects}
      />
    </div>

        <div className="flex items-center gap-3 self-start sm:self-auto">
          <span className="rounded-full bg-slate-100 px-3 py-1 text-xs font-medium text-slate-600">
            {tasks.length} {tasks.length === 1 ? 'task' : 'tasks'}
          </span>
          <button
            type="button"
            onClick={() => setIsCreateModalOpen(true)}
            className="rounded-lg bg-indigo-600 px-4 py-2 text-sm font-medium text-white transition-colors hover:bg-indigo-700"
          >
            + Create Task
          </button>
        </div>
        <CreateTaskModal
        isOpen={isCreateModalOpen}
        onClose={() => setIsCreateModalOpen(false)}
        onAddTask={onAddTask}
        projects={projects}
      />
    </div>

      {tasks.length > 0 ? (
        <div className="grid grid-cols-1 gap-4 md:grid-cols-2 xl:grid-cols-3">
          {tasks.map((task) => (
            <TaskCard key={task.id} task={task} />
          ))}
          <CreateTaskModal
        isOpen={isCreateModalOpen}
        onClose={() => setIsCreateModalOpen(false)}
        onAddTask={onAddTask}
        projects={projects}
      />
    </div>
      ) : (
        <div className="rounded-xl border border-dashed border-slate-300 bg-white p-8 text-center">
          <p className="text-sm font-medium text-slate-700">
            No tasks available
          </p>
          <p className="mt-1 text-xs text-slate-400">
            Tasks you create will appear here.
          </p>
          <CreateTaskModal
        isOpen={isCreateModalOpen}
        onClose={() => setIsCreateModalOpen(false)}
        onAddTask={onAddTask}
        projects={projects}
      />
    </div>
      )}
      <CreateTaskModal
        isOpen={isCreateModalOpen}
        onClose={() => setIsCreateModalOpen(false)}
        onAddTask={onAddTask}
        projects={projects}
      />
    </div>
  )
}
