import { useState } from 'react'
import EditProjectModal from './EditProjectModal'

const statusStyles = {
  Completed: 'bg-emerald-50 text-emerald-700',
  'In Progress': 'bg-indigo-50 text-indigo-700',
  'On Hold': 'bg-amber-50 text-amber-700',
}

export default function ProjectDetailsModal({
  project,
  onClose,
  onEditProject,
  onDeleteProject,
}) {
  const [isEditOpen, setIsEditOpen] = useState(false)
  const [showDeleteConfirm, setShowDeleteConfirm] = useState(false)
  const [isDeleting, setIsDeleting] = useState(false)
  const [deleteError, setDeleteError] = useState('')

  if (!project) return null

  const handleClose = () => {
    setShowDeleteConfirm(false)
    setIsDeleting(false)
    setDeleteError('')
    onClose()
  }

  const handleConfirmDelete = async () => {
    setDeleteError('')
    setIsDeleting(true)
    try {
      await onDeleteProject?.(project.id)
      setShowDeleteConfirm(false)
    } catch (err) {
      setDeleteError(err.message || 'Failed to delete project.')
    } finally {
      setIsDeleting(false)
    }
  }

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

        {showDeleteConfirm && (
          <div className="mt-4 rounded-lg border border-red-200 bg-red-50 p-4">
            <p className="text-sm font-medium text-red-800">
              Are you sure you want to delete this project?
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
          {onDeleteProject && !showDeleteConfirm && (
            <button
              type="button"
              onClick={() => setShowDeleteConfirm(true)}
              className="mr-auto rounded-lg border border-red-200 px-4 py-2 text-sm font-medium text-red-600 hover:bg-red-50"
            >
              Delete Project
            </button>
          )}
          {onEditProject && (
            <button
              type="button"
              onClick={() => setIsEditOpen(true)}
              disabled={isDeleting}
              className="rounded-lg border border-slate-200 px-4 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50 disabled:opacity-50"
            >
              Edit Project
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

      {isEditOpen && (
        <EditProjectModal
          key={project.id}
          isOpen={true}
          project={project}
          onClose={() => setIsEditOpen(false)}
          onSaveProject={onEditProject}
        />
      )}
    </div>
  )
}
