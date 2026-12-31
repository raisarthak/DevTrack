import { afterEach, describe, expect, it, vi } from 'vitest'
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react'
import TimeHistory from './TimeHistory'

afterEach(() => {
  cleanup()
  vi.restoreAllMocks()
})

const sampleProjects = [{ id: 'proj-1', name: 'DevTrack' }]
const sampleTasks = [{ id: 'task-1', projectId: 'proj-1', title: 'Build UI' }]

describe('TimeHistory', () => {
  it('renders loading and error states', () => {
    const { rerender } = render(<TimeHistory loading={true} />)
    expect(screen.getByText('Loading time entries...')).toBeInTheDocument()

    rerender(<TimeHistory loading={false} error="Failed to load entries" />)
    expect(screen.getByRole('alert')).toHaveTextContent('Failed to load entries')
  })

  it('renders empty and filtered-empty states', () => {
    const onClearFilters = vi.fn()
    const { rerender } = render(<TimeHistory entries={[]} hasActiveFilters={false} />)
    expect(screen.getByText('No time entries recorded yet.')).toBeInTheDocument()

    rerender(
      <TimeHistory
        entries={[]}
        hasActiveFilters={true}
        onClearFilters={onClearFilters}
      />
    )
    expect(screen.getByText('No matching time entries found.')).toBeInTheDocument()
    fireEvent.click(screen.getByRole('button', { name: /Clear filters/i }))
    expect(onClearFilters).toHaveBeenCalledTimes(1)
  })

  it('formats duration, resolves fallback names, and shows Delete only for Completed entries', () => {
    render(
      <TimeHistory
        projects={sampleProjects}
        tasks={sampleTasks}
        entries={[
          {
            id: 'e-1',
            projectId: 'proj-1',
            taskId: 'task-1',
            description: 'Completed work',
            entryType: 'Timer',
            workDate: '2026-12-30',
            durationSeconds: 3661,
            status: 'Completed',
          },
          {
            id: 'e-2',
            projectId: 'missing-proj',
            taskId: 'missing-task',
            description: '',
            entryType: 'Manual',
            workDate: '2026-12-31',
            durationSeconds: 120,
            status: 'Running',
          },
        ]}
      />
    )

    expect(screen.getByText('01:01:01')).toBeInTheDocument()
    expect(screen.getByText('DevTrack')).toBeInTheDocument()
    expect(screen.getByText('Build UI')).toBeInTheDocument()
    expect(screen.getByText('Unknown Project')).toBeInTheDocument()
    expect(screen.getAllByText('—').length).toBeGreaterThanOrEqual(2)
    expect(screen.getAllByRole('button', { name: /Delete/i })).toHaveLength(1)
  })

  it('confirms deletion and displays inline error if delete fails', async () => {
    vi.spyOn(window, 'confirm').mockReturnValue(true)
    const onDeleteEntry = vi.fn().mockRejectedValue(new Error('Delete failed'))

    render(
      <TimeHistory
        projects={sampleProjects}
        tasks={sampleTasks}
        onDeleteEntry={onDeleteEntry}
        entries={[
          {
            id: 'e-1',
            projectId: 'proj-1',
            taskId: null,
            description: 'Test',
            entryType: 'Timer',
            workDate: '2026-12-30',
            durationSeconds: 60,
            status: 'Completed',
          },
        ]}
      />
    )

    fireEvent.click(screen.getByRole('button', { name: /Delete/i }))
    await waitFor(() => expect(onDeleteEntry).toHaveBeenCalledWith('e-1'))
    expect(await screen.findByText('Delete failed')).toBeInTheDocument()
  })
})
