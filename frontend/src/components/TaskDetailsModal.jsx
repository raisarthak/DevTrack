import { useState } from 'react'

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
  onDeleteTask,
}) {
  const [showDeleteConfirm, setShowDeleteConfirm] = useState(false)
  const [isDeleting, setIsDeleting] = useState(false)
  const [deleteError, setDeleteError] = useState('')

  if (!task) return null

  const handleClose = () => {
    if (isDeleting) return
    setShowDeleteConfirm(false)
    setDeleteError('')
    onClose()
  }

  const handleConfirmDelete = async () => {
    if (isDeleting) return
    setDeleteError('')
    setIsDeleting(true)
    try {
      await onDeleteTask?.(task.id)
      setShowDeleteConfirm(false)
      onClose()
    } catch (err) {
      setDeleteError(err.message || 'Failed to delete task.')
    } finally {
      setIsDeleting(false)
    }
  }

  const associatedProject = projects.find(
    (project) => String(project.id) === String(task.projectId)
  )

  const priorityBadge =
    priorityStyles[task.priority] || 'bg-slate-100 text-slate-700'
  const statusBadge =
    statusStyles[task.status] || 'bg-slate-100 text-slate-600'

  return (
    <div className="fixed inset-0 z-40 flex items-center justify-center bg-slate-900/40 p-4">
      <div className="max-h-[90vh] w-full max-w-lg overflow-y-auto rounded-xl bg-white p-5 shadow-xl sm:p-6">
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
            onClick={handleClose}
            disabled={isDeleting}
            className="rounded-lg p-1 text-slate-400 hover:bg-slate-100 hover:text-slate-600 disabled:opacity-50"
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

        {showDeleteConfirm && (
          <div className="mt-4 rounded-lg border border-red-200 bg-red-50 p-4">
            <p className="text-sm font-medium text-red-800">
              Are you sure you want to delete this task?
            </p>
            <p className="mt-1 text-xs text-red-600">
              This action cannot be undone.
            </p>
            {deleteError && (
              <p className="mt-2 rounded-md bg-white/80 px-2.5 py-1.5 text-xs font-medium text-red-700">
                {deleteError}
              </p>
            )}
            <div className="mt-3 flex justify-end gap-2">
              <button
                type="button"
                onClick={() => {
                  setShowDeleteConfirm(false)
                  setDeleteError('')
                }}
                disabled={isDeleting}
                className="rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50 disabled:opacity-50"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={handleConfirmDelete}
                disabled={isDeleting}
                className="rounded-lg bg-red-600 px-3 py-1.5 text-xs font-medium text-white hover:bg-red-700 disabled:opacity-50"
              >
                {isDeleting ? 'Deleting...' : 'Confirm Delete'}
              </button>
            </div>
          </div>
        )}

        <div className="mt-6 flex flex-wrap justify-end gap-3 border-t border-slate-100 pt-4">
          {onDeleteTask && !showDeleteConfirm && (
            <button
              type="button"
              onClick={() => setShowDeleteConfirm(true)}
              className="mr-auto rounded-lg border border-red-200 px-4 py-2 text-sm font-medium text-red-600 hover:bg-red-50"
            >
              Delete
            </button>
          )}
          {onEdit && (
            <button
              type="button"
              onClick={() => onEdit(task)}
              disabled={isDeleting}
              className="rounded-lg border border-slate-200 px-4 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50 disabled:opacity-50"
            >
              Edit
            </button>
          )}
          <button
            type="button"
            onClick={handleClose}
            disabled={isDeleting}
            className="rounded-lg bg-slate-900 px-4 py-2 text-sm font-medium text-white hover:bg-slate-800 disabled:opacity-50"
          >
            Close
          </button>
        </div>
      </div>
    </div>
  )
}
