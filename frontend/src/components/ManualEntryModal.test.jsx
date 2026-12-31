import { afterEach, describe, expect, it, vi } from 'vitest'
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react'
import ManualEntryModal from './ManualEntryModal'

afterEach(() => {
  cleanup()
})

const sampleProjects = [
  { id: 'proj-1', name: 'DevTrack' },
  { id: 'proj-2', name: 'Portfolio' },
]

const sampleTasks = [
  { id: 'task-1', projectId: 'proj-1', title: 'Implement Modal' },
  { id: 'task-2', projectId: 'proj-2', title: 'Deploy Site' },
]

describe('ManualEntryModal', () => {
  it('supports switching between Exact Time and Duration Only modes', () => {
    render(
      <ManualEntryModal
        isOpen={true}
        onClose={vi.fn()}
        onCreateManualEntry={vi.fn()}
        projects={sampleProjects}
        tasks={sampleTasks}
      />
    )

    expect(screen.getByLabelText(/Start Time/i)).toBeInTheDocument()
    expect(screen.getByLabelText(/End Time/i)).toBeInTheDocument()

    fireEvent.click(screen.getByRole('button', { name: 'Duration Only' }))
    expect(screen.getByLabelText(/Hours/i)).toBeInTheDocument()
    expect(screen.getByLabelText(/Minutes/i)).toBeInTheDocument()

    fireEvent.click(screen.getByRole('button', { name: 'Exact Time' }))
    expect(screen.getByLabelText(/Start Time/i)).toBeInTheDocument()
  })

  it('validates required fields before submission', async () => {
    const onCreateManualEntry = vi.fn()
    render(
      <ManualEntryModal
        isOpen={true}
        onClose={vi.fn()}
        onCreateManualEntry={onCreateManualEntry}
        projects={sampleProjects}
        tasks={sampleTasks}
      />
    )

    fireEvent.click(screen.getByRole('button', { name: /Save Entry/i }))
    expect(
      await screen.findByText('Please select a project and work date.')
    ).toBeInTheDocument()
    expect(onCreateManualEntry).not.toHaveBeenCalled()
  })

  it('filters tasks by project and resets task when project changes', () => {
    render(
      <ManualEntryModal
        isOpen={true}
        onClose={vi.fn()}
        onCreateManualEntry={vi.fn()}
        projects={sampleProjects}
        tasks={sampleTasks}
      />
    )

    const projectSelect = screen.getByLabelText(/Project/i)
    const taskSelect = screen.getByLabelText(/Task/i)

    fireEvent.change(projectSelect, { target: { value: 'proj-1' } })
    expect(screen.getByRole('option', { name: 'Implement Modal' })).toBeInTheDocument()
    expect(screen.queryByRole('option', { name: 'Deploy Site' })).not.toBeInTheDocument()

    fireEvent.change(taskSelect, { target: { value: 'task-1' } })
    expect(taskSelect.value).toBe('task-1')

    fireEvent.change(projectSelect, { target: { value: 'proj-2' } })
    expect(taskSelect.value).toBe('')
  })

  it('validates exact-time start and end timestamps', async () => {
    const onCreateManualEntry = vi.fn()
    render(
      <ManualEntryModal
        isOpen={true}
        onClose={vi.fn()}
        onCreateManualEntry={onCreateManualEntry}
        projects={sampleProjects}
        tasks={sampleTasks}
      />
    )

    fireEvent.change(screen.getByLabelText(/Project/i), { target: { value: 'proj-1' } })
    fireEvent.change(screen.getByLabelText(/Start Time/i), {
      target: { value: '2026-12-31T10:00' },
    })
    fireEvent.change(screen.getByLabelText(/End Time/i), {
      target: { value: '2026-12-31T09:00' },
    })
    fireEvent.click(screen.getByRole('button', { name: /Save Entry/i }))

    expect(
      await screen.findByText('End time must be later than start time.')
    ).toBeInTheDocument()
    expect(onCreateManualEntry).not.toHaveBeenCalled()
  })

  it('validates duration-only hours and minutes', async () => {
    const onCreateManualEntry = vi.fn()
    render(
      <ManualEntryModal
        isOpen={true}
        onClose={vi.fn()}
        onCreateManualEntry={onCreateManualEntry}
        projects={sampleProjects}
        tasks={sampleTasks}
      />
    )

    fireEvent.click(screen.getByRole('button', { name: 'Duration Only' }))
    fireEvent.change(screen.getByLabelText(/Project/i), { target: { value: 'proj-1' } })
    fireEvent.change(screen.getByLabelText(/Hours/i), { target: { value: '0' } })
    fireEvent.change(screen.getByLabelText(/Minutes/i), { target: { value: '0' } })
    fireEvent.click(screen.getByRole('button', { name: /Save Entry/i }))

    expect(
      await screen.findByText('Total duration must be greater than zero.')
    ).toBeInTheDocument()
    expect(onCreateManualEntry).not.toHaveBeenCalled()
  })

  it('submits exact-time payload with ISO timestamps and closes modal', async () => {
    const onCreateManualEntry = vi.fn().mockResolvedValue({})
    const onClose = vi.fn()

    render(
      <ManualEntryModal
        isOpen={true}
        onClose={onClose}
        onCreateManualEntry={onCreateManualEntry}
        projects={sampleProjects}
        tasks={sampleTasks}
      />
    )

    fireEvent.change(screen.getByLabelText(/Project/i), { target: { value: 'proj-1' } })
    fireEvent.change(screen.getByLabelText(/Task/i), { target: { value: 'task-1' } })
    fireEvent.change(screen.getByLabelText(/Work Date/i), {
      target: { value: '2026-12-30' },
    })
    fireEvent.change(screen.getByLabelText(/Description/i), {
      target: { value: '  Backend review  ' },
    })
    fireEvent.change(screen.getByLabelText(/Start Time/i), {
      target: { value: '2026-12-30T09:00' },
    })
    fireEvent.change(screen.getByLabelText(/End Time/i), {
      target: { value: '2026-12-30T10:30' },
    })

    fireEvent.click(screen.getByRole('button', { name: /Save Entry/i }))

    await waitFor(() => {
      expect(onCreateManualEntry).toHaveBeenCalledWith({
        projectId: 'proj-1',
        taskId: 'task-1',
        workDate: '2026-12-30',
        description: 'Backend review',
        startedAt: new Date('2026-12-30T09:00').toISOString(),
        endedAt: new Date('2026-12-30T10:30').toISOString(),
      })
    })
    expect(onClose).toHaveBeenCalledTimes(1)
  })

  it('submits duration-only payload with computed durationSeconds', async () => {
    const onCreateManualEntry = vi.fn().mockResolvedValue({})
    const onClose = vi.fn()

    render(
      <ManualEntryModal
        isOpen={true}
        onClose={onClose}
        onCreateManualEntry={onCreateManualEntry}
        projects={sampleProjects}
        tasks={sampleTasks}
      />
    )

    fireEvent.click(screen.getByRole('button', { name: 'Duration Only' }))
    fireEvent.change(screen.getByLabelText(/Project/i), { target: { value: 'proj-1' } })
    fireEvent.change(screen.getByLabelText(/Work Date/i), {
      target: { value: '2026-12-30' },
    })
    fireEvent.change(screen.getByLabelText(/Hours/i), { target: { value: '1' } })
    fireEvent.change(screen.getByLabelText(/Minutes/i), { target: { value: '45' } })

    fireEvent.click(screen.getByRole('button', { name: /Save Entry/i }))

    await waitFor(() => {
      expect(onCreateManualEntry).toHaveBeenCalledWith({
        projectId: 'proj-1',
        workDate: '2026-12-30',
        durationSeconds: 6300,
      })
    })
    expect(onClose).toHaveBeenCalledTimes(1)
  })

  it('displays inline error on API failure and keeps modal open', async () => {
    const onCreateManualEntry = vi
      .fn()
      .mockRejectedValue(new Error('Invalid manual entry'))
    const onClose = vi.fn()

    render(
      <ManualEntryModal
        isOpen={true}
        onClose={onClose}
        onCreateManualEntry={onCreateManualEntry}
        projects={sampleProjects}
        tasks={sampleTasks}
      />
    )

    fireEvent.click(screen.getByRole('button', { name: 'Duration Only' }))
    fireEvent.change(screen.getByLabelText(/Project/i), { target: { value: 'proj-1' } })
    fireEvent.click(screen.getByRole('button', { name: /Save Entry/i }))

    expect(await screen.findByText('Invalid manual entry')).toBeInTheDocument()
    expect(onClose).not.toHaveBeenCalled()
  })

  it('prevents duplicate submissions and closing while submitting', async () => {
    let resolveSubmit
    const onCreateManualEntry = vi.fn(
      () =>
        new Promise((resolve) => {
          resolveSubmit = resolve
        })
    )
    const onClose = vi.fn()

    render(
      <ManualEntryModal
        isOpen={true}
        onClose={onClose}
        onCreateManualEntry={onCreateManualEntry}
        projects={sampleProjects}
        tasks={sampleTasks}
      />
    )

    fireEvent.click(screen.getByRole('button', { name: 'Duration Only' }))
    fireEvent.change(screen.getByLabelText(/Project/i), { target: { value: 'proj-1' } })

    const submitButton = screen.getByRole('button', { name: /Save Entry/i })
    fireEvent.click(submitButton)
    fireEvent.click(submitButton)
    fireEvent.click(screen.getByRole('button', { name: /Cancel/i }))

    expect(onCreateManualEntry).toHaveBeenCalledTimes(1)
    expect(onClose).not.toHaveBeenCalled()

    resolveSubmit({})
    await waitFor(() => expect(onClose).toHaveBeenCalledTimes(1))
  })

  it('resets form and closes on Cancel', () => {
    const onClose = vi.fn()
    render(
      <ManualEntryModal
        isOpen={true}
        onClose={onClose}
        onCreateManualEntry={vi.fn()}
        projects={sampleProjects}
        tasks={sampleTasks}
      />
    )

    fireEvent.change(screen.getByLabelText(/Project/i), { target: { value: 'proj-1' } })
    fireEvent.click(screen.getByRole('button', { name: /Cancel/i }))

    expect(onClose).toHaveBeenCalledTimes(1)
  })
})
