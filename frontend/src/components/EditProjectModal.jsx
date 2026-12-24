import { useEffect, useState } from 'react'

export default function EditProjectModal({
  isOpen,
  project,
  onClose,
  onSaveProject,
}) {
  const [name, setName] = useState('')
  const [description, setDescription] = useState('')
  const [category, setCategory] = useState('')
  const [status, setStatus] = useState('In Progress')
  const [progress, setProgress] = useState(0)
  const [startDate, setStartDate] = useState('')
  const [deadline, setDeadline] = useState('')
  const [error, setError] = useState('')
  const [isSaving, setIsSaving] = useState(false)

  useEffect(() => {
    if (isOpen && project) {
      setName(project.name || '')
      setDescription(project.description || '')
      setCategory(project.category || '')
      setStatus(project.status || 'In Progress')
      setProgress(project.progress ?? 0)
      setStartDate(project.startDate || '')
      setDeadline(project.deadline || '')
      setError('')
      setIsSaving(false)
    }
  }, [isOpen, project])

  if (!isOpen || !project) return null

  const handleSubmit = async (e) => {
    e.preventDefault()

    if (!name.trim() || !category.trim() || !startDate || !deadline) {
      setError('Please fill in all required fields.')
      return
    }

    if (deadline < startDate) {
      setError('Deadline cannot be earlier than the start date.')
      return
    }

    const parsedProgress = Number(progress)
    if (Number.isNaN(parsedProgress) || parsedProgress < 0 || parsedProgress > 100) {
      setError('Progress must be a number between 0 and 100.')
      return
    }

    setError('')
    setIsSaving(true)

    try {
      await onSaveProject({
        ...project,
        name: name.trim(),
        description: description.trim(),
        category: category.trim(),
        status,
        progress: parsedProgress,
        startDate,
        deadline,
      })
      onClose()
    } catch (err) {
      setError(err.message || 'Failed to update project.')
    } finally {
      setIsSaving(false)
    }
  }

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/40 p-4">
      <div className="max-h-[90vh] w-full max-w-lg overflow-y-auto rounded-xl bg-white p-5 shadow-xl sm:p-6">
        <div className="flex items-center justify-between border-b border-slate-100 pb-3">
          <h2 className="text-lg font-semibold text-slate-900">
            Edit Project
          </h2>
          <button
            type="button"
            onClick={onClose}
            disabled={isSaving}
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

        <form onSubmit={handleSubmit} className="mt-4 space-y-4">
          {error && (
            <div className="rounded-lg bg-red-50 px-3 py-2 text-xs font-medium text-red-700">
              {error}
            </div>
          )}

          <div>
            <label
              htmlFor="edit-project-name"
              className="mb-1 block text-sm font-medium text-slate-700"
            >
              Project Name <span className="text-red-500">*</span>
            </label>
            <input
              id="edit-project-name"
              type="text"
              required
              value={name}
              onChange={(e) => setName(e.target.value)}
              className="w-full rounded-lg border border-slate-200 px-3 py-2 text-sm text-slate-800 focus:border-indigo-500 focus:outline-none"
            />
          </div>

          <div>
            <label
              htmlFor="edit-project-description"
              className="mb-1 block text-sm font-medium text-slate-700"
            >
              Description
            </label>
            <textarea
              id="edit-project-description"
              rows={3}
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              className="w-full rounded-lg border border-slate-200 px-3 py-2 text-sm text-slate-800 focus:border-indigo-500 focus:outline-none"
            />
          </div>

          <div>
            <label
              htmlFor="edit-project-category"
              className="mb-1 block text-sm font-medium text-slate-700"
            >
              Category <span className="text-red-500">*</span>
            </label>
            <input
              id="edit-project-category"
              type="text"
              required
              value={category}
              onChange={(e) => setCategory(e.target.value)}
              className="w-full rounded-lg border border-slate-200 px-3 py-2 text-sm text-slate-800 focus:border-indigo-500 focus:outline-none"
            />
          </div>

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div>
              <label
                htmlFor="edit-project-status"
                className="mb-1 block text-sm font-medium text-slate-700"
              >
                Status
              </label>
              <select
                id="edit-project-status"
                value={status}
                onChange={(e) => setStatus(e.target.value)}
                className="w-full rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm text-slate-800 focus:border-indigo-500 focus:outline-none"
              >
                <option value="In Progress">In Progress</option>
                <option value="Completed">Completed</option>
                <option value="On Hold">On Hold</option>
              </select>
            </div>

            <div>
              <label
                htmlFor="edit-project-progress"
                className="mb-1 block text-sm font-medium text-slate-700"
              >
                Progress (%)
              </label>
              <input
                id="edit-project-progress"
                type="number"
                min={0}
                max={100}
                value={progress}
                onChange={(e) => setProgress(e.target.value)}
                className="w-full rounded-lg border border-slate-200 px-3 py-2 text-sm text-slate-800 focus:border-indigo-500 focus:outline-none"
              />
            </div>
          </div>

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div>
              <label
                htmlFor="edit-project-start-date"
                className="mb-1 block text-sm font-medium text-slate-700"
              >
                Start Date <span className="text-red-500">*</span>
              </label>
              <input
                id="edit-project-start-date"
                type="date"
                required
                value={startDate}
                onChange={(e) => setStartDate(e.target.value)}
                className="w-full rounded-lg border border-slate-200 px-3 py-2 text-sm text-slate-800 focus:border-indigo-500 focus:outline-none"
              />
            </div>

            <div>
              <label
                htmlFor="edit-project-deadline"
                className="mb-1 block text-sm font-medium text-slate-700"
              >
                Deadline <span className="text-red-500">*</span>
              </label>
              <input
                id="edit-project-deadline"
                type="date"
                required
                value={deadline}
                onChange={(e) => setDeadline(e.target.value)}
                className="w-full rounded-lg border border-slate-200 px-3 py-2 text-sm text-slate-800 focus:border-indigo-500 focus:outline-none"
              />
            </div>
          </div>

          <div className="flex items-center justify-end gap-3 border-t border-slate-100 pt-4">
            <button
              type="button"
              onClick={onClose}
              disabled={isSaving}
              className="rounded-lg border border-slate-200 px-4 py-2 text-sm font-medium text-slate-600 hover:bg-slate-50 disabled:opacity-50"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={isSaving}
              className="rounded-lg bg-indigo-600 px-4 py-2 text-sm font-medium text-white hover:bg-indigo-700 disabled:opacity-50"
            >
              {isSaving ? 'Saving...' : 'Save Changes'}
            </button>
          </div>
        </form>
      </div>
    </div>
  )
}
