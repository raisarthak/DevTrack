import { useState } from 'react'
import CreateTaskModal from '../components/CreateTaskModal'
import EditTaskModal from '../components/EditTaskModal'
import TaskCard from '../components/TaskCard'
import TaskDetailsModal from '../components/TaskDetailsModal'

export default function Tasks({
  tasks = [],
  projects = [],
  searchQuery = '',
  onSearchChange,
  onAddTask,
  onUpdateTask,
  onEditTask,
  onDeleteTask,
}) {
  const [isCreateModalOpen, setIsCreateModalOpen] = useState(false)
  const [selectedTask, setSelectedTask] = useState(null)
  const [editingTask, setEditingTask] = useState(null)
  const [statusFilter, setStatusFilter] = useState('All Statuses')
  const [priorityFilter, setPriorityFilter] = useState('All Priorities')
  const [projectFilter, setProjectFilter] = useState('All Projects')
  const [sortBy, setSortBy] = useState('default')

  const handleClearFilters = () => {
    setStatusFilter('All Statuses')
    setPriorityFilter('All Priorities')
    setProjectFilter('All Projects')
  }

  const normalizedQuery = searchQuery.toLowerCase()
  const filteredTasks = tasks.filter((task) => {
    const matchesSearch =
      task.title.toLowerCase().includes(normalizedQuery) ||
      (task.description || '').toLowerCase().includes(normalizedQuery)
    const matchesStatus =
      statusFilter === 'All Statuses' || task.status === statusFilter
    const matchesPriority =
      priorityFilter === 'All Priorities' || task.priority === priorityFilter
    const matchesProject =
      projectFilter === 'All Projects' ||
      String(task.projectId) === projectFilter

    return matchesSearch && matchesStatus && matchesPriority && matchesProject
  })

  const priorityRank = { High: 3, Medium: 2, Low: 1 }

  const sortedTasks = [...filteredTasks].sort((a, b) => {
    if (sortBy === 'dueDateAsc' || sortBy === 'dueDateDesc') {
      if (!a.dueDate && !b.dueDate) return 0
      if (!a.dueDate) return 1
      if (!b.dueDate) return -1
      return sortBy === 'dueDateAsc'
        ? a.dueDate.localeCompare(b.dueDate)
        : b.dueDate.localeCompare(a.dueDate)
    }

    if (sortBy === 'priorityDesc') {
      return (priorityRank[b.priority] || 0) - (priorityRank[a.priority] || 0)
    }

    if (sortBy === 'priorityAsc') {
      return (priorityRank[a.priority] || 0) - (priorityRank[b.priority] || 0)
    }

    if (sortBy === 'titleAsc') {
      return a.title.localeCompare(b.title)
    }

    if (sortBy === 'titleDesc') {
      return b.title.localeCompare(a.title)
    }

    return 0
  })

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-2xl font-bold text-slate-900">Tasks</h1>
          <p className="mt-1 text-sm text-slate-500">
            Track and manage your daily development tasks across all projects.
          </p>
        </div>

        <div className="flex items-center gap-3 self-start sm:self-auto">
          <span className="rounded-full bg-slate-100 px-3 py-1 text-xs font-medium text-slate-600">
            {filteredTasks.length}{' '}
            {filteredTasks.length === 1 ? 'task' : 'tasks'}
          </span>
          <button
            type="button"
            onClick={() => setIsCreateModalOpen(true)}
            className="rounded-lg bg-indigo-600 px-4 py-2 text-sm font-medium text-white transition-colors hover:bg-indigo-700"
          >
            + Create Task
          </button>
        </div>
      </div>

      <div className="sm:hidden">
        <input
          type="text"
          value={searchQuery}
          onChange={(e) => onSearchChange?.(e.target.value)}
          placeholder="Search tasks..."
          className="w-full rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm text-slate-700 placeholder-slate-400 focus:border-indigo-500 focus:outline-none"
        />
      </div>

      <div className="flex flex-col gap-3 rounded-xl border border-slate-200 bg-white p-4 sm:flex-row sm:flex-wrap sm:items-center">
        <select
          value={statusFilter}
          onChange={(e) => setStatusFilter(e.target.value)}
          aria-label="Filter by status"
          className="rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm text-slate-700 focus:border-indigo-500 focus:outline-none"
        >
          <option value="All Statuses">All Statuses</option>
          <option value="To Do">To Do</option>
          <option value="In Progress">In Progress</option>
          <option value="Completed">Completed</option>
        </select>

        <select
          value={priorityFilter}
          onChange={(e) => setPriorityFilter(e.target.value)}
          aria-label="Filter by priority"
          className="rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm text-slate-700 focus:border-indigo-500 focus:outline-none"
        >
          <option value="All Priorities">All Priorities</option>
          <option value="Low">Low</option>
          <option value="Medium">Medium</option>
          <option value="High">High</option>
        </select>

        <select
          value={projectFilter}
          onChange={(e) => setProjectFilter(e.target.value)}
          aria-label="Filter by project"
          className="rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm text-slate-700 focus:border-indigo-500 focus:outline-none"
        >
          <option value="All Projects">All Projects</option>
          {projects.map((project) => (
            <option key={project.id} value={String(project.id)}>
              {project.name}
            </option>
          ))}
        </select>

        <select
          value={sortBy}
          onChange={(e) => setSortBy(e.target.value)}
          aria-label="Sort tasks"
          className="rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm text-slate-700 focus:border-indigo-500 focus:outline-none"
        >
          <option value="default">Default Order</option>
          <option value="dueDateAsc">Due Date: Earliest First</option>
          <option value="dueDateDesc">Due Date: Latest First</option>
          <option value="priorityDesc">Priority: High to Low</option>
          <option value="priorityAsc">Priority: Low to High</option>
          <option value="titleAsc">Title: A to Z</option>
          <option value="titleDesc">Title: Z to A</option>
        </select>

        <button
          type="button"
          onClick={handleClearFilters}
          className="rounded-lg border border-slate-200 px-3 py-2 text-sm font-medium text-slate-600 transition-colors hover:bg-slate-50 sm:ml-auto"
        >
          Clear Filters
        </button>
      </div>

      {sortedTasks.length > 0 ? (
        <div className="grid grid-cols-1 gap-4 md:grid-cols-2 xl:grid-cols-3">
          {sortedTasks.map((task) => (
            <div
              key={task.id}
              onClick={() => setSelectedTask(task)}
              className="cursor-pointer"
            >
              <TaskCard task={task} onUpdateTask={onUpdateTask} />
            </div>
          ))}
        </div>
      ) : (
        <div className="rounded-xl border border-dashed border-slate-300 bg-white p-8 text-center">
          <p className="text-sm font-medium text-slate-700">
            {tasks.length === 0
              ? 'No tasks available'
              : 'No tasks match your current search or filters'}
          </p>
          <p className="mt-1 text-xs text-slate-400">
            {tasks.length === 0
              ? 'Tasks you create will appear here.'
              : 'Try adjusting your search query or clearing the filters.'}
          </p>
        </div>
      )}

      <CreateTaskModal
        isOpen={isCreateModalOpen}
        onClose={() => setIsCreateModalOpen(false)}
        onAddTask={onAddTask}
        projects={projects}
      />

      <TaskDetailsModal
        task={selectedTask}
        projects={projects}
        onClose={() => setSelectedTask(null)}
        onEdit={(task) => setEditingTask(task)}
        onDeleteTask={(taskId) => {
          onDeleteTask?.(taskId)
          setSelectedTask(null)
        }}
      />

      {editingTask && (
        <EditTaskModal
          key={editingTask.id}
          isOpen={true}
          task={editingTask}
          onClose={() => setEditingTask(null)}
          onSaveTask={async (updatedTask) => {
            await onEditTask?.(updatedTask)
            setSelectedTask(updatedTask)
          }}
          projects={projects}
        />
      )}
    </div>
  )
}
