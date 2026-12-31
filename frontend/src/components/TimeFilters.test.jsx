import { afterEach, describe, expect, it, vi } from 'vitest'
import { cleanup, fireEvent, render, screen } from '@testing-library/react'
import TimeFilters from './TimeFilters'

afterEach(() => {
  cleanup()
})

const sampleProjects = [
  { id: 'proj-1', name: 'DevTrack' },
  { id: 'proj-2', name: 'Portfolio' },
]

const sampleTasks = [
  { id: 'task-1', projectId: 'proj-1', title: 'Build History' },
  { id: 'task-2', projectId: 'proj-2', title: 'Write Bio' },
]

describe('TimeFilters', () => {
  it('filters tasks by selected project and resets task when project changes', () => {
    render(
      <TimeFilters
        projects={sampleProjects}
        tasks={sampleTasks}
        onApplyFilters={vi.fn()}
      />
    )

    const projectSelect = screen.getByLabelText(/Project/i)
    const taskSelect = screen.getByLabelText(/Task/i)

    fireEvent.change(projectSelect, { target: { value: 'proj-1' } })
    expect(screen.getByRole('option', { name: 'Build History' })).toBeInTheDocument()
    expect(screen.queryByRole('option', { name: 'Write Bio' })).not.toBeInTheDocument()

    fireEvent.change(taskSelect, { target: { value: 'task-1' } })
    expect(taskSelect.value).toBe('task-1')

    fireEvent.change(projectSelect, { target: { value: 'proj-2' } })
    expect(taskSelect.value).toBe('')
    expect(screen.getByRole('option', { name: 'Write Bio' })).toBeInTheDocument()
  })

  it('validates that endDate is not earlier than startDate', () => {
    const onApplyFilters = vi.fn()
    render(
      <TimeFilters
        projects={sampleProjects}
        tasks={sampleTasks}
        onApplyFilters={onApplyFilters}
      />
    )

    fireEvent.change(screen.getByLabelText(/Start Date/i), {
      target: { value: '2026-12-20' },
    })
    fireEvent.change(screen.getByLabelText(/End Date/i), {
      target: { value: '2026-12-10' },
    })
    fireEvent.click(screen.getByRole('button', { name: /Apply/i }))

    expect(
      screen.getByText('End date cannot be earlier than start date.')
    ).toBeInTheDocument()
    expect(onApplyFilters).not.toHaveBeenCalled()
  })

  it('passes only non-empty filter values on Apply and resets on Clear', () => {
    const onApplyFilters = vi.fn()
    const onClearFilters = vi.fn()

    render(
      <TimeFilters
        projects={sampleProjects}
        tasks={sampleTasks}
        onApplyFilters={onApplyFilters}
        onClearFilters={onClearFilters}
      />
    )

    fireEvent.change(screen.getByLabelText(/Project/i), {
      target: { value: 'proj-1' },
    })
    fireEvent.click(screen.getByRole('button', { name: /Apply/i }))

    expect(onApplyFilters).toHaveBeenCalledWith({ projectId: 'proj-1' })

    fireEvent.click(screen.getByRole('button', { name: /Clear/i }))
    expect(screen.getByLabelText(/Project/i).value).toBe('')
    expect(onClearFilters).toHaveBeenCalledTimes(1)
  })
})
